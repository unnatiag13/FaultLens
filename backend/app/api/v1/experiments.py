
from datetime import datetime
from uuid import uuid4
from typing import Optional, Dict, Any, List
import re

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, field_validator, model_validator

from app.services.store import store_instance, is_demo_app_id, is_demo_service_id
from app import config
from app.api.v1.docker_faults import (
    execute_demo_frontend_fault,
    recover_demo_frontend,
    execute_demo_backend_fault,
    recover_demo_backend,
    execute_demo_database_fault,
    recover_demo_database,
)

# Legacy demo application id — kept only as a fallback marker; runtime
# resolution now goes through store.is_demo_app_id() so the demo app survives
# store resets. Do not add new usages of this constant.
DEMO_APPLICATION_ID = "app-1a1204bcde7"
DEMO_FRONTEND_SERVICE_ID = "frontend"

router = APIRouter(
    prefix="/api/v1/experiments",
    tags=["Experiments"]
)

# Validation limits live in app/config.py (single source of truth, mirrored
# by the frontend in src/config/faultConfig.js).
CUSTOM_NAME_REGEX = re.compile(
    r"^[A-Za-z0-9 _-]{"
    rf"{config.NAME_MIN_LENGTH},{config.NAME_MAX_LENGTH}"
    r"}$"
)

VALID_CUSTOM_CATEGORIES = set(config.CUSTOM_CATEGORIES)

CATEGORY_NORMALIZATION = {
    **{slug: config.CATEGORY_DISPLAY[slug] for slug in config.CUSTOM_CATEGORIES},
    **{
        config.CATEGORY_DISPLAY[slug].lower(): config.CATEGORY_DISPLAY[slug]
        for slug in config.CUSTOM_CATEGORIES
    },
}


def map_category_to_behavior(category: Optional[str]) -> str:
    """
    Helper mapping custom fault category to existing behavior:
    Process Termination -> Service Failure (target marked FAILED / red).
    All others -> High Latency (degraded cascade / amber).
    """
    if not category:
        return "High Latency"
    cat_lower = category.lower().replace(" ", "_")
    if "process_termination" in cat_lower or "termination" in cat_lower or "kill" in cat_lower:
        return "Service Failure"
    return "High Latency"


class CustomFaultPayload(BaseModel):
    name: str
    category: str
    parameters: Dict[str, Any]
    hypothesis: Optional[str] = None
    sandboxIsolated: bool = True

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        trimmed = (v or "").strip()
        if not (
            config.NAME_MIN_LENGTH
            <= len(trimmed)
            <= config.NAME_MAX_LENGTH
        ):
            raise ValueError(
                f"Custom fault name must be between "
                f"{config.NAME_MIN_LENGTH} and {config.NAME_MAX_LENGTH} characters."
            )
        if not CUSTOM_NAME_REGEX.match(trimmed):
            raise ValueError("Custom fault name may only contain alphanumeric characters, spaces, hyphens, and underscores.")
        return trimmed

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: str) -> str:
        trimmed = (v or "").strip()
        slug = trimmed.lower().replace(" ", "_")
        matched = None
        for valid_key in VALID_CUSTOM_CATEGORIES:
            if valid_key in slug or slug in valid_key:
                matched = valid_key
                break
        if not matched:
            raise ValueError(
                f"Invalid fault category '{v}'. Must be one of: Process Termination, Network Latency, "
                f"Packet Loss, HTTP Error, Resource Exhaustion, Database Issues."
            )
        return matched

    @field_validator("sandboxIsolated")
    @classmethod
    def validate_sandbox(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Custom fault execution must be confirmed to run only inside sandbox isolation.")
        return v

    @model_validator(mode="after")
    def validate_category_parameters(self) -> "CustomFaultPayload":
        cat = self.category
        params = self.parameters or {}

        if cat == "process_termination":
            sig = str(params.get("signal", "SIGTERM")).upper()
            if sig not in config.TERMINATION_SIGNALS:
                raise ValueError(f"Process Termination signal must be {' or '.join(config.TERMINATION_SIGNALS)}.")
            self.parameters["signal"] = sig

        elif cat == "network_latency":
            lat = params.get("latencyMs") or params.get("latency") or params.get("delay")
            if lat is None:
                raise ValueError("Network Latency requires 'latencyMs' parameter.")
            try:
                lat_int = int(lat)
            except (ValueError, TypeError):
                raise ValueError("Network latency must be a valid number.")
            if not (
                config.NETWORK_LATENCY_MIN_MS
                <= lat_int
                <= config.NETWORK_LATENCY_MAX_MS
            ):
                raise ValueError(
                    f"Network latency must be between "
                    f"{config.NETWORK_LATENCY_MIN_MS} and {config.NETWORK_LATENCY_MAX_MS} ms."
                )
            self.parameters["latencyMs"] = lat_int

        elif cat == "packet_loss":
            loss = params.get("packetLossPercent") or params.get("rate") or params.get("loss")
            if loss is None:
                raise ValueError("Packet Loss requires 'packetLossPercent' parameter.")
            try:
                loss_num = float(loss)
            except (ValueError, TypeError):
                raise ValueError("Packet loss percentage must be a valid number.")
            if not (
                config.PACKET_LOSS_MIN_PERCENT
                <= loss_num
                <= config.PACKET_LOSS_MAX_PERCENT
            ):
                raise ValueError(
                    f"Packet loss percentage must be between "
                    f"{config.PACKET_LOSS_MIN_PERCENT} and {config.PACKET_LOSS_MAX_PERCENT}%."
                )
            self.parameters["packetLossPercent"] = loss_num

        elif cat == "http_error":
            code = params.get("httpCode") or params.get("statusCode") or params.get("code")
            if code is None:
                raise ValueError("HTTP Error requires 'httpCode' parameter.")
            try:
                code_int = int(code)
            except (ValueError, TypeError):
                raise ValueError("HTTP code must be a valid integer.")
            if code_int not in config.HTTP_ERROR_CODES:
                raise ValueError(
                    f"HTTP error code must be one of: {', '.join(str(c) for c in config.HTTP_ERROR_CODES)}."
                )

            rate = params.get("errorRate") or params.get("rate") or 100
            try:
                rate_num = float(rate)
            except (ValueError, TypeError):
                raise ValueError("HTTP error rate must be a valid number.")
            if not (
                config.HTTP_ERROR_RATE_MIN_PERCENT
                <= rate_num
                <= config.HTTP_ERROR_RATE_MAX_PERCENT
            ):
                raise ValueError(
                    f"HTTP error rate must be between "
                    f"{config.HTTP_ERROR_RATE_MIN_PERCENT} and {config.HTTP_ERROR_RATE_MAX_PERCENT}%."
                )
            self.parameters["httpCode"] = code_int
            self.parameters["errorRate"] = rate_num

        elif cat == "resource_exhaustion":
            res_type = str(params.get("resourceType") or params.get("type") or "CPU").upper()
            if res_type not in config.RESOURCE_TYPES:
                raise ValueError(f"Resource exhaustion type must be {' or '.join(config.RESOURCE_TYPES)}.")
            intensity = params.get("intensity") or params.get("utilization") or 50
            try:
                intensity_num = float(intensity)
            except (ValueError, TypeError):
                raise ValueError("Resource intensity must be a valid number.")
            if not (
                config.RESOURCE_INTENSITY_MIN_PERCENT
                <= intensity_num
                <= config.RESOURCE_INTENSITY_MAX_PERCENT
            ):
                raise ValueError(
                    f"Resource intensity must be between "
                    f"{config.RESOURCE_INTENSITY_MIN_PERCENT} and {config.RESOURCE_INTENSITY_MAX_PERCENT}%."
                )
            self.parameters["resourceType"] = res_type
            self.parameters["intensity"] = intensity_num

        elif cat == "database_issues":
            issue = str(params.get("issueType") or params.get("type") or "Connection Pool Saturation")
            self.parameters["issueType"] = issue

        return self


class ExperimentCreate(BaseModel):
    name: Optional[str] = None
    applicationId: str
    applicationName: Optional[str] = None
    targetServiceId: str
    targetServiceName: Optional[str] = None
    faultType: str
    severity: str = "High"
    duration: int = 60
    description: Optional[str] = None
    custom_fault: Optional[CustomFaultPayload] = None
    customFault: Optional[CustomFaultPayload] = None

    @model_validator(mode="after")
    def validate_custom_fault_rules(self) -> "ExperimentCreate":
        ft_lower = (self.faultType or "").strip().lower()
        is_custom = ft_lower in ("custom", "custom fault", "custom fault injection")

        # Extract custom fault payload if provided via either camelCase or snake_case
        cf = self.custom_fault or self.customFault

        if is_custom:
            if not cf:
                raise ValueError(
                    "Custom Fault Injection requires 'custom_fault' configuration with name, category, and parameters."
                )
            # Duration check for custom faults: bounded max
            if not (
                config.CUSTOM_DURATION_MIN_SECONDS
                <= self.duration
                <= config.CUSTOM_DURATION_MAX_SECONDS
            ):
                raise ValueError(
                    f"Custom fault duration must be between "
                    f"{config.CUSTOM_DURATION_MIN_SECONDS} and "
                    f"{config.CUSTOM_DURATION_MAX_SECONDS} seconds."
                )

            # Hypothesis check: minimum length (can be in description or custom_fault.hypothesis)
            hyp = (self.description or cf.hypothesis or "").strip()
            if len(hyp) < config.MIN_HYPOTHESIS_LENGTH:
                raise ValueError(
                    f"Hypothesis / description for custom fault must be at least "
                    f"{config.MIN_HYPOTHESIS_LENGTH} characters."
                )

            # Harmonize fields
            self.custom_fault = cf
            self.customFault = cf
        else:
            # Built-in faults: duration must be at least 1 second
            if self.duration < 1:
                raise ValueError("Duration must be at least 1 second.")

        return self


@router.get("")
async def get_experiments(application_id: Optional[str] = None):
    experiments = store_instance.experiments

    if application_id:
        experiments = [
            exp for exp in experiments
            if exp.get("applicationId") == application_id
        ]

    return experiments


@router.get("/{experiment_id}")
async def get_experiment(experiment_id: str):
    experiment = store_instance.get_experiment_by_id(experiment_id)
    if experiment:
        return experiment

    raise HTTPException(
        status_code=404,
        detail="Experiment not found"
    )


@router.post("", status_code=201)
async def create_experiment(payload: ExperimentCreate):
    application = store_instance.get_application_by_id(
        payload.applicationId
    )

    if not application:
        raise HTTPException(
            status_code=404,
            detail="Application not found"
        )

    services = store_instance.get_services(payload.applicationId)

    target_service = next(
        (
            service for service in services
            if service.get("id") == payload.targetServiceId
        ),
        None
    )

    if not target_service:
        raise HTTPException(
            status_code=404,
            detail="Target service not found in this application"
        )

    # Duplicate running check: Block if target service already has a Running experiment
    active_running = [
        exp for exp in store_instance.experiments
        if exp.get("targetServiceId") == payload.targetServiceId
        and exp.get("status") == "Running"
    ]
    if active_running:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Target service '{payload.targetServiceId}' already has an active running experiment "
                f"'{active_running[0].get('id')}'. Stop the active experiment first."
            )
        )

    ft_lower = (payload.faultType or "").strip().lower()
    is_custom = ft_lower in ("custom", "custom fault", "custom fault injection")

    # If demo application and built-in fault: preserve existing demo container rule
    if not is_custom:
        if (
            is_demo_app_id(payload.applicationId)
            and (
                not is_demo_service_id(payload.targetServiceId)
                or payload.faultType != "Service Failure"
            )
        ):
            raise HTTPException(
                status_code=400,
                detail=(
                    "Actual fault injection currently supports only "
                    "Service Failure on the Demo app Frontend ,Backend, and Database."
                )
            )

    docker_fault_executed = False

    # Physical Docker Container Chaos is only for built-in Service Failure on Demo App.
    # Simulation only: never call docker_faults.py for custom faults.
    if (
        not is_custom
        and is_demo_app_id(payload.applicationId)
        and payload.faultType == "Service Failure"
    ):
        try:
            if payload.targetServiceId == "frontend":
                execute_demo_frontend_fault(payload.faultType)
                docker_fault_executed = True

            elif payload.targetServiceId == "backend":
                execute_demo_backend_fault(payload.faultType)
                docker_fault_executed = True

            elif payload.targetServiceId == "database":
                execute_demo_database_fault(payload.faultType)
                docker_fault_executed = True
        except Exception as e:
            print(f"Notice: Docker container command not executed ({e})")
            docker_fault_executed = False

    now = datetime.now().astimezone().isoformat()

    # Calculate actual topological affected services
    affected_services, level_map = store_instance.compute_affected_services(
        payload.applicationId,
        payload.targetServiceId
    )

    custom_cfg = payload.custom_fault or payload.customFault
    custom_dict = custom_cfg.model_dump() if custom_cfg else None

    if is_custom and custom_dict:
        norm_cat = CATEGORY_NORMALIZATION.get(custom_dict.get("category", "").lower(), custom_dict.get("category"))
        custom_dict["categoryDisplay"] = norm_cat
        effective_fault_type = "Custom Fault"
        exp_name = payload.name or f"{payload.targetServiceName or target_service.get('name', 'Service')} - {custom_dict.get('name')}"
        exp_desc = payload.description or custom_dict.get("hypothesis") or ""
        behavior = map_category_to_behavior(custom_dict.get("category"))
        exp_result = f"Custom fault '{custom_dict.get('name')}' ({norm_cat}) injected into {target_service.get('name', 'Service')}; blast radius active"
    else:
        effective_fault_type = payload.faultType
        norm_cat = None
        behavior = payload.faultType
        exp_name = payload.name or (
            f"{payload.targetServiceName or target_service.get('name', 'Service')} "
            f"{payload.faultType} Test"
        )
        exp_desc = payload.description or ""
        exp_result = f"Fault injected into {target_service.get('name', 'Service')}; blast radius active"

    experiment = {
        "id": f"exp-{uuid4().hex[:12]}",
        "name": exp_name,
        "applicationId": payload.applicationId,
        "applicationName": (
            payload.applicationName or application.get("name", "Application")
        ),
        "targetServiceId": payload.targetServiceId,
        "targetServiceName": (
            payload.targetServiceName or target_service.get("name", "Service")
        ),
        "faultType": effective_fault_type,
        "severity": payload.severity,
        "duration": max(1, payload.duration),
        "elapsed": 0,
        "status": "Running",
        "result": exp_result,
        "confidence": "Evaluated (Active Topology)",
        "date": "Just now",
        "timestamp": now,
        "description": exp_desc,
        "environment": "Docker Compose (Isolated)",
        "dockerFaultExecuted": docker_fault_executed,
        "affectedServices": affected_services,
        "levelMap": level_map,
        "customFault": custom_dict,
        "customCategory": norm_cat,
        "simulatedBehavior": behavior,
    }

    store_instance.experiments.insert(0, experiment)
    store_instance._save_to_disk()

    return experiment


@router.get("/{experiment_id}/timeline")
async def get_experiment_timeline(experiment_id: str):
    experiment = store_instance.get_experiment_by_id(experiment_id)

    if not experiment:
        raise HTTPException(
            status_code=404,
            detail="Experiment not found"
        )

    target_name = experiment.get("targetServiceName", "Target Service")
    fault_type = experiment.get("faultType", "Service Failure")
    timestamp = experiment.get("timestamp", "Just now")
    affected = experiment.get("affectedServices", [])
    status = experiment.get("status", "Running")
    custom_fault = experiment.get("customFault")

    if custom_fault:
        cf_name = custom_fault.get("name") or "Custom Fault"
        cf_cat = custom_fault.get("categoryDisplay") or custom_fault.get("category") or "Custom Category"
        cf_params = custom_fault.get("parameters") or {}
        params_str = ", ".join(f"{k}: {v}" for k, v in cf_params.items()) if cf_params else "standard profile"
        behavior = map_category_to_behavior(cf_cat)

        first_event = {
            "time": "T+00s",
            "event": f"Controlled Custom Fault Injected: {cf_name} ({cf_cat})",
            "detail": f"Target service {target_name} injected with custom parameters ({params_str}) in isolated sandbox.",
            "type": "critical",
            "badge": "INJECTED"
        }
        if behavior == "Service Failure":
            second_event = {
                "time": "T+01s",
                "event": f"{target_name} Process Halted",
                "detail": f"Process signal sent to {target_name}. Ingress socket connection refused. Service node marked FAILED in red.",
                "type": "critical",
                "badge": "FAILED"
            }
        else:
            second_event = {
                "time": "T+01s",
                "event": f"{target_name} Perturbation Detected",
                "detail": f"Synthetic {cf_cat.lower()} active on {target_name}. Thresholds breached. Service node marked DEGRADED in amber.",
                "type": "warning",
                "badge": "DEGRADED"
            }
    else:
        first_event = {
            "time": "T+00s",
            "event": f"Controlled Fault Injected ({fault_type})",
            "detail": f"Target service {target_name} injected with synthetic failure in isolated environment.",
            "type": "critical",
            "badge": "INJECTED"
        }
        second_event = {
            "time": "T+01s",
            "event": f"{target_name} Health Probe Timeout",
            "detail": f"Ingress socket connection refused on {target_name}. Service node marked FAILED in red.",
            "type": "critical",
            "badge": "FAILED"
        }

    timeline = [first_event, second_event]

    for idx, aff_id in enumerate(affected, start=1):
        timeline.append({
            "time": f"T+{idx * 2:02d}s",
            "event": f"Cascading Delays Propagated to {aff_id.replace('-', ' ').title()}",
            "detail": f"Synchronous caller {aff_id} experienced latency surge and socket timeout waiting on downstream dependency.",
            "type": "warning",
            "badge": "DEGRADED"
        })

    if status in {"Recovered", "Completed", "Stopped"}:
        timeline.append({
            "time": "Window End",
            "event": "Teardown & Recovery Completed",
            "detail": f"Teardown executed for {target_name}. Microservices recovered; final blast radius impact preserved on dependency graph.",
            "type": "info",
            "badge": "RECOVERED"
        })

    return timeline


@router.post("/{experiment_id}/stop")
async def stop_experiment(experiment_id: str):
    for experiment in store_instance.experiments:
        if experiment.get("id") == experiment_id:
            if experiment.get("status") == "Running":
                if experiment.get("dockerFaultExecuted"):
                    try:
                        if experiment.get("targetServiceId") == "frontend":
                            recover_demo_frontend()
                        elif experiment.get("targetServiceId") == "backend":
                            recover_demo_backend()
                        elif experiment.get("targetServiceId") == "database":
                            recover_demo_database()
                    except Exception as e:
                        print(f"Notice: Docker recovery not executed ({e})")

                experiment["status"] = "Recovered"
                experiment["result"] = "Stopped by Operator; target service recovered"
                experiment["timestampUpdated"] = (
                    datetime.now().astimezone().isoformat()
                )

                store_instance._save_to_disk()

            return experiment

    raise HTTPException(
        status_code=404,
        detail="Experiment not found"
    )


@router.post("/{experiment_id}/complete")
async def complete_experiment(experiment_id: str):
    for experiment in store_instance.experiments:
        if experiment.get("id") == experiment_id:
            if experiment.get("status") == "Running":
                if experiment.get("dockerFaultExecuted"):
                    try:
                        if experiment.get("targetServiceId") == "frontend":
                            recover_demo_frontend()
                        elif experiment.get("targetServiceId") == "backend":
                            recover_demo_backend()
                        elif experiment.get("targetServiceId") == "database":
                            recover_demo_database()
                    except Exception as e:
                        print(f"Notice: Docker recovery not executed ({e})")

                experiment["status"] = "Recovered"
                experiment["elapsed"] = experiment.get("duration", 60)
                experiment["result"] = (
                    "Experiment window ended; recovery completed successfully"
                    if experiment.get("dockerFaultExecuted")
                    else "Experiment window ended; service recovered and final impact preserved"
                )
                experiment["timestampUpdated"] = (
                    datetime.now().astimezone().isoformat()
                )
                store_instance._save_to_disk()

            return experiment

    raise HTTPException(
        status_code=404,
        detail="Experiment not found"
    )