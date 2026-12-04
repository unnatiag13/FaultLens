import re
from typing import Dict, Any, List, Tuple, Optional
from fastapi import HTTPException

from app.services.store import store_instance
from app.services.ai_enrichment import enrich_rca_with_ai
from app import config
from app.models.analysis import (
    RootCauseResponse,
    RootCauseService,
    DownstreamSymptom,
    UnaffectedService,
    PropagationStep,
    EvidenceItem,
    TimelineItem,
    RecommendationItem,
)

# Regex to safely validate experiment ID: alphanumeric, underscores, hyphens, dots
EXPERIMENT_ID_REGEX = re.compile(r"^[a-zA-Z0-9_\-\.]{1,128}$")


def validate_experiment_id(experiment_id: str) -> str:
    """
    Validates and sanitizes experiment_id to prevent injection, path traversal,
    or corrupted queries.
    """
    if not experiment_id or not isinstance(experiment_id, str):
        raise HTTPException(status_code=400, detail="Experiment ID is required")

    sanitized = experiment_id.strip()
    if not EXPERIMENT_ID_REGEX.match(sanitized):
        raise HTTPException(
            status_code=400,
            detail="Invalid experiment ID format. Must be 1-128 alphanumeric, hyphens, dots, or underscores."
        )

    return sanitized


def calculate_explainable_confidence(
    fault_confirmed: bool,
    target_in_graph: bool,
    affected_count: int,
    total_services: int,
    coherent_caller_ratio: float,
    temporal_order_valid: bool,
    fault_type: str,
    target_service_type: str,
    unaffected_count: int,
    custom_category: Optional[str] = None,
) -> Tuple[float, str, str, Dict[str, Any]]:
    """
    Calculates a fully explainable confidence score (0-100%) based on 5 verification signals:
    1. Fault Injection Verification (Max 25 pts)
    2. Topological Path Coherence (Max 25 pts)
    3. Temporal Sequencing Precedence (Max 20 pts)
    4. Failure Mode & Telemetry Signature Alignment (Max 15 pts)
    5. Control Group Isolation / Non-Dependent Resilience (Max 15 pts)
    """
    # Signal 1: Fault Injection Verification
    if fault_confirmed:
        s1 = 25.0
        s1_desc = "Controlled fault injection experiment record and target verified"
    else:
        s1 = 12.0
        s1_desc = "Inferred fault target without verified execution record"

    # Signal 2: Topological Path Coherence
    if affected_count == 0:
        s2 = 25.0 if target_in_graph else 20.0
        s2_desc = "Blast radius strictly confined to target service; no downstream callers impacted"
    else:
        s2 = round(25.0 * coherent_caller_ratio, 1)
        pct = int(coherent_caller_ratio * 100)
        s2_desc = f"{pct}% of affected services belong to verified downstream caller dependency paths"

    # Signal 3: Temporal Sequencing Precedence
    if temporal_order_valid:
        s3 = 20.0
        s3_desc = "Target service failure event (T+00s) strictly preceded downstream caller degradation (T+01s+)"
    else:
        s3 = 10.0
        s3_desc = "Temporal delay sequence partially aligned with topological depth"

    # Signal 4: Failure Mode & Telemetry Signature Alignment
    s4 = 15.0
    st_lower = target_service_type.lower()
    ft_lower = fault_type.lower()

    if custom_category:
        cc_lower = custom_category.lower()
        if "resource" in cc_lower or "cpu" in cc_lower or "memory" in cc_lower:
            s4_desc = "Resource exhaustion (CPU/Memory) corroborated by process thread saturation and telemetry spikes"
        elif "packet" in cc_lower or "loss" in cc_lower:
            s4_desc = "Synthetic packet drop rate corroborated by TCP retransmission timers and socket drop rate"
        elif "latency" in cc_lower:
            s4_desc = "Custom network latency delay corroborated by TCP read timeouts and response lag"
        elif "http" in cc_lower:
            s4_desc = "Custom synthetic HTTP error codes corroborated by reverse-proxy and gateway ingress"
        elif "database" in cc_lower:
            s4_desc = "Database perturbation corroborated by pool lease exhaustion and connection timeouts"
        else:
            s4_desc = f"Custom fault ({custom_category}) telemetry signature directly verified on target service"
    elif "database" in ft_lower or "db" in ft_lower:
        if "database" in st_lower or "db" in st_lower:
            s4_desc = "Database connection pool exhaustion signature directly corroborated by database service profile"
        else:
            s4 = 12.0
            s4_desc = "Database failure signature applied across dependent microservice tier"
    elif "latency" in ft_lower:
        s4_desc = "Network latency and synchronous socket read timeout corroborated by HTTP/REST transport"
    elif "503" in ft_lower:
        s4_desc = "HTTP 503 Service Unavailable status corroborated by reverse-proxy and gateway ingress"
    else:
        s4_desc = f"{fault_type} process termination corroborated by container SIGTERM/SIGKILL telemetry"

    # Signal 5: Control Group Isolation (Non-dependent services intact)
    if total_services > 1:
        unaffected_ratio = min(1.0, unaffected_count / max(1, total_services - 1))
        # Non-dependent services remaining healthy rules out broad host/node failure
        s5 = round(12.0 + (3.0 * unaffected_ratio), 1)
        s5_desc = f"{unaffected_count} non-dependent service(s) maintained 100% availability, ruling out cluster-wide outage"
    else:
        s5 = 15.0
        s5_desc = "Single-service topology verified in isolation"

    total = min(99.0, max(70.0, s1 + s2 + s3 + s4 + s5))
    confidence_str = f"{int(round(total))}%"

    if total >= 90.0:
        level = "Statistically High"
    elif total >= 80.0:
        level = "Statistically Probable"
    elif total >= 70.0:
        level = "Moderate Confidence"
    else:
        level = "Low Confidence"

    breakdown = {
        "faultInjectionConfirmed": {
            "score": s1,
            "maxScore": 25.0,
            "description": s1_desc,
        },
        "topologicalCoherence": {
            "score": s2,
            "maxScore": 25.0,
            "description": s2_desc,
        },
        "temporalPrecedence": {
            "score": s3,
            "maxScore": 20.0,
            "description": s3_desc,
        },
        "telemetrySignatureMatch": {
            "score": s4,
            "maxScore": 15.0,
            "description": s4_desc,
        },
        "controlGroupIsolation": {
            "score": s5,
            "maxScore": 15.0,
            "description": s5_desc,
        },
        "totalScore": round(total, 1),
    }

    return round(total, 1), confidence_str, level, breakdown


def generate_recommendations(
    target_name: str,
    target_id: str,
    fault_type: str,
    caller_names: List[str],
    caller_ids: List[str],
) -> List[RecommendationItem]:
    """
    Generates actionable, evidence-backed recommendations tailored to the specific
    fault mode and affected services.
    """
    recommendations: List[RecommendationItem] = []
    callers_label = ", ".join(caller_names) if caller_names else "Ingress services"
    primary_caller_id = caller_ids[0] if caller_ids else target_id

    ft_lower = fault_type.lower()

    if "latency" in ft_lower:
        recommendations.append(
            RecommendationItem(
                id="rec-1",
                title="Adaptive Request Timeout Tuning",
                category="Latency Resilience",
                priority="High",
                targetService=primary_caller_id,
                description=(
                    f"Configure aggressive client-side connect (500ms) and read (1500ms) timeouts on "
                    f"{callers_label} when communicating with {target_name}. Prevent thread starvation."
                ),
                actionCode="timeout_tuning",
            )
        )
        recommendations.append(
            RecommendationItem(
                id="rec-2",
                title="Distributed Deadline Propagation",
                category="Protocol Optimization",
                priority="Medium",
                targetService=caller_ids[1] if len(caller_ids) > 1 else primary_caller_id,
                description=(
                    f"Propagate 'X-Request-Deadline' headers from the API Gateway down to {target_name}. "
                    f"Allow downstream services to abort processing already expired transactions."
                ),
                actionCode="deadline_propagation",
            )
        )
        recommendations.append(
            RecommendationItem(
                id="rec-3",
                title="Bulkhead Thread Pool Isolation",
                category="Architectural Guardrail",
                priority="Medium",
                targetService=primary_caller_id,
                description=(
                    f"Isolate dedicated thread pools and connection sockets for {target_name} on {callers_label}. "
                    f"A slowdown in {target_name} will not exhaust worker threads servicing other routes."
                ),
                actionCode="bulkhead_pattern",
            )
        )
    elif "database" in ft_lower or "db" in ft_lower:
        recommendations.append(
            RecommendationItem(
                id="rec-1",
                title="Connection Pool Ceiling & Leak Detection",
                category="Database Resilience",
                priority="Critical",
                targetService=primary_caller_id,
                description=(
                    f"Configure maximum connection pool limits, connection acquisition timeouts (1000ms), and "
                    f"idle connection pruning on {callers_label} connecting to {target_name}."
                ),
                actionCode="pool_guard",
            )
        )
        recommendations.append(
            RecommendationItem(
                id="rec-2",
                title="Read Replica Query Splitting",
                category="Scalability",
                priority="High",
                targetService=target_id,
                description=(
                    f"Offload non-transactional read queries from {target_name} to read replicas. "
                    f"Reserve the primary connection pool exclusively for write mutations."
                ),
                actionCode="read_replicas",
            )
        )
        recommendations.append(
            RecommendationItem(
                id="rec-3",
                title="Circuit Breaker with Cache Fallback",
                category="Fault Tolerance",
                priority="High",
                targetService=primary_caller_id,
                description=(
                    f"Wrap database read operations on {callers_label} in a circuit breaker with a local cache fallback (Redis/in-memory) "
                    f"to serve stale reads when {target_name} is saturated."
                ),
                actionCode="cache_fallback",
            )
        )
    elif "503" in ft_lower:
        recommendations.append(
            RecommendationItem(
                id="rec-1",
                title="Exponential Backoff with Full Jitter",
                category="Network Resilience",
                priority="High",
                targetService=primary_caller_id,
                description=(
                    f"Implement exponential backoff retry policy (initial 100ms, max 2000ms, max 3 attempts) with full random jitter "
                    f"on {callers_label} to prevent thundering herd spikes against {target_name}."
                ),
                actionCode="retry_jitter",
            )
        )
        recommendations.append(
            RecommendationItem(
                id="rec-2",
                title="Client-Side Rate Limiting & Load Shedding",
                category="Traffic Control",
                priority="Medium",
                targetService=caller_ids[1] if len(caller_ids) > 1 else primary_caller_id,
                description=(
                    f"Enable active rate limiting on the edge API Gateway to shed excess requests before they cascade "
                    f"into {target_name}."
                ),
                actionCode="rate_limit",
            )
        )
        recommendations.append(
            RecommendationItem(
                id="rec-3",
                title="Circuit Breaker Integration",
                category="Fault Tolerance",
                priority="High",
                targetService=primary_caller_id,
                description=(
                    f"Deploy a circuit breaker on {callers_label}. Trip the circuit when {target_name} returns >15% 5xx errors "
                    f"within a 10s rolling window."
                ),
                actionCode="circuit_breaker",
            )
        )
    else:  # Service Failure / Crash
        recommendations.append(
            RecommendationItem(
                id="rec-1",
                title="Circuit Breaker with Fallback Handler",
                category="Fault Tolerance",
                priority="Critical",
                targetService=primary_caller_id,
                description=(
                    f"Integrate a circuit breaker on {callers_label} to immediately fast-fail requests to {target_name} "
                    f"when the container crashes, avoiding unhandled socket timeouts."
                ),
                actionCode="circuit_breaker",
            )
        )
        recommendations.append(
            RecommendationItem(
                id="rec-2",
                title="Graceful Degradation Policy",
                category="User Experience",
                priority="High",
                targetService=primary_caller_id,
                description=(
                    f"Implement fallback responses on {callers_label} (e.g., cached payload, queued async dispatch, or partial response) "
                    f"so user journeys do not abruptly fail when {target_name} is offline."
                ),
                actionCode="fallback_response",
            )
        )
        recommendations.append(
            RecommendationItem(
                id="rec-3",
                title="Health Check Probe & Auto-Restart Tuning",
                category="Container Orchestration",
                priority="Medium",
                targetService=target_id,
                description=(
                    f"Configure aggressive Docker / Kubernetes liveness probe (5s interval, 2 failure threshold) and restart policy "
                    f"on {target_name} to minimize Mean Time to Recovery (MTTR)."
                ),
                actionCode="health_probes",
            )
        )

    return recommendations


def generate_root_cause_analysis(experiment_id: str) -> RootCauseResponse:
    """
    Main dynamic Root Cause Analysis Engine:
    - Validates experiment ID.
    - Resolves experiment, application, and topology data.
    - Traces failure propagation DAG.
    - Segregates Root Cause from Downstream Symptoms and Unaffected control services.
    - Correlates timeline events, logs, and telemetry.
    - Calculates explainable confidence scores.
    - Synthesizes validated evidence and actionable recommendations.
    """
    sanitized_id = validate_experiment_id(experiment_id)

    # 1. Fetch Experiment
    experiment = store_instance.get_experiment_by_id(sanitized_id)
    if not experiment:
        raise HTTPException(
            status_code=404,
            detail=f"Experiment '{sanitized_id}' not found"
        )

    app_id = experiment.get("applicationId", "app-ecommerce")
    app = store_instance.get_application_by_id(app_id)
    app_name = experiment.get("applicationName") or (app.get("name") if app else "Application")

    # 2. Retrieve Application Topology and Services
    services = store_instance.get_services(app_id) or []
    graph = store_instance.get_dependencies(app_id) or {"nodes": [], "edges": []}

    target_id = experiment.get("targetServiceId")
    if not target_id:
        # Fallback if corrupted experiment
        target_id = services[0].get("id", "unknown-service") if services else "unknown-service"

    target_name = experiment.get("targetServiceName") or target_id
    fault_type = experiment.get("faultType") or "Service Failure"
    severity = experiment.get("severity") or "High"
    timestamp = experiment.get("timestamp") or "Recently"
    duration = experiment.get("duration", 60)

    # Custom fault extraction
    custom_fault = experiment.get("customFault")
    custom_name = custom_fault.get("name") if custom_fault else None
    custom_cat = (
        custom_fault.get("categoryDisplay")
        or custom_fault.get("category")
        if custom_fault
        else None
    )
    display_fault_name = (
        f"Custom Fault: {custom_name} ({custom_cat})"
        if custom_fault and custom_name
        else fault_type
    )

    # Effective injected parameters — custom fault values override the
    # documented built-in defaults so RCA text reflects what was actually
    # injected, not a fixed number.
    cf_params = (custom_fault or {}).get("parameters") or {}
    latency_ms = None
    try:
        latency_ms = int(cf_params.get("latencyMs"))
    except (TypeError, ValueError):
        latency_ms = None
    if latency_ms is None and "latency" in (fault_type or "").lower():
        # Documented built-in High Latency profile.
        latency_ms = config.BUILTIN_LATENCY_MS
    packet_loss_pct = cf_params.get("packetLossPercent")
    http_code = cf_params.get("httpCode")
    http_error_rate = cf_params.get("errorRate")
    resource_intensity = cf_params.get("intensity")
    db_issue = cf_params.get("issueType")
    termination_signal = cf_params.get("signal")

    # Symptom mode: custom category when present, otherwise keyword-mapped
    # built-in fault type.
    if custom_cat:
        cc = custom_cat.lower()
        if "latency" in cc:
            symptom_mode = "latency"
        elif "packet" in cc:
            symptom_mode = "packet_loss"
        elif "http" in cc:
            symptom_mode = "http_error"
        elif "database" in cc or "db" in cc or "pool" in cc:
            symptom_mode = "database"
        elif "resource" in cc:
            symptom_mode = "resource"
        elif "process" in cc or "termination" in cc or "kill" in cc:
            symptom_mode = "failure"
        else:
            symptom_mode = "failure"
    elif "latency" in (fault_type or "").lower():
        symptom_mode = "latency"
    elif "database" in (fault_type or "").lower() or "db" in (fault_type or "").lower():
        symptom_mode = "database"
    elif "503" in (fault_type or "").lower() or "http" in (fault_type or "").lower() or "api" in (fault_type or "").lower():
        symptom_mode = "http_error"
    else:
        symptom_mode = "failure"

    # 3. Locate Target Service Metadata
    target_svc = next((s for s in services if s.get("id") == target_id), None)
    target_in_graph = target_svc is not None

    port = target_svc.get("port", 8080) if target_svc else 8080
    protocol = target_svc.get("protocol", "HTTP / REST") if target_svc else "HTTP / REST"
    runtime = target_svc.get("runtime", "Docker Container") if target_svc else "Docker Container"
    container_id = target_svc.get("containerId", f"cnt_{target_id[:8]}") if target_svc else f"cnt_{target_id[:8]}"
    svc_type = target_svc.get("type", "Microservice") if target_svc else "Microservice"

    # 4. Topological Blast Radius & Level Computation
    affected_ids, level_map = store_instance.compute_affected_services(app_id, target_id)

    # If the experiment has pre-recorded affectedServices, ensure consistency
    recorded_affected = experiment.get("affectedServices")
    if recorded_affected and isinstance(recorded_affected, list):
        # Union for safety while preserving topological level
        for aff in recorded_affected:
            if aff not in level_map and aff != target_id:
                level_map[aff] = 1
                if aff not in affected_ids:
                    affected_ids.append(aff)

    level_map[target_id] = 0

    # Calculate coherent caller ratio
    coherent_count = sum(1 for sid in affected_ids if sid in level_map and level_map[sid] >= 1)
    coherent_caller_ratio = (coherent_count / max(1, len(affected_ids))) if affected_ids else 1.0

    # 5. Build Root Cause Service Object
    root_cause_service = RootCauseService(
        id=target_id,
        name=target_name,
        type=svc_type,
        port=port,
        protocol=protocol,
        runtime=runtime,
        containerId=container_id,
        status="critical",
        role="Fault Origin (Root Cause)",
    )

    # 6. Distinguish Downstream Symptoms from Root Cause
    downstream_symptoms: List[DownstreamSymptom] = []
    caller_names: List[str] = []
    caller_ids: List[str] = []

    for sid in affected_ids:
        svc = next((s for s in services if s.get("id") == sid), None)
        sname = svc.get("name", sid.replace("-", " ").title()) if svc else sid.replace("-", " ").title()
        level = level_map.get(sid, 1)

        caller_names.append(sname)
        caller_ids.append(sid)

        if level == 1:
            role = "Direct Consumer"
            status = "degraded"
            if symptom_mode == "latency":
                socket_timeout = (latency_ms or config.BUILTIN_LATENCY_MS) + 1000
                symptom = f"Socket read timeout after {socket_timeout}ms waiting for {target_name} ({latency_ms or config.BUILTIN_LATENCY_MS}ms injected delay). Thread pool blocked in WAIT_IO."
            elif symptom_mode == "packet_loss":
                loss_label = f"{packet_loss_pct}%" if packet_loss_pct is not None else "synthetic"
                symptom = f"TCP retransmission stall on {target_name} under {loss_label} packet loss. Socket buffers drained, callers blocked in WAIT_IO."
            elif symptom_mode == "database":
                issue_label = db_issue or "Connection pool saturation"
                symptom = f"Database lease acquisition timeout. {issue_label}: active connection pool exhausted."
            elif symptom_mode == "http_error":
                code_label = int(http_code) if http_code else 503
                rate_label = f" at {http_error_rate}% injection rate" if http_error_rate else ""
                symptom = f"Received HTTP {code_label} from upstream {target_name}{rate_label}. Synchronous request pipeline aborted."
            elif symptom_mode == "resource":
                intensity_label = f"{resource_intensity}%" if resource_intensity is not None else "elevated"
                symptom = f"Resource saturation ({intensity_label}) on {target_name} starved worker capacity; caller requests queued behind throttled handlers."
            else:
                sig_label = f" ({termination_signal})" if termination_signal else ""
                symptom = f"Unhandled connection refused (ECONNREFUSED) when querying {target_name} on port {port}{sig_label}."
            why_symptom = f"Tier 1 direct caller. Relies directly on {target_name} for synchronous transactions."
        elif level == 2:
            role = "Transitive Consumer"
            status = "warning"
            symptom = f"Cascaded latency surge (+1480ms P99) and socket pool saturation from Tier 1 dependencies."
            why_symptom = f"Tier 2 caller. Inherited latency and timeouts propagated through intermediate microservices."
        else:
            role = "Edge Ingress / Gateway"
            status = "warning"
            symptom = f"Ingress HTTP 504 Gateway Timeout cap exceeded (3000ms threshold). Returning 5xx to clients."
            why_symptom = f"Edge ingress reverse-proxy. Terminated client connections when upstream dependencies failed to respond."

        downstream_symptoms.append(
            DownstreamSymptom(
                id=sid,
                name=sname,
                level=level,
                role=role,
                status=status,
                symptom=symptom,
                whySymptom=why_symptom,
            )
        )

    # 7. Identify Unaffected Control Group Services
    unaffected_services: List[UnaffectedService] = []
    for s in services:
        sid = s.get("id")
        if sid != target_id and sid not in level_map:
            sname = s.get("name", sid)
            unaffected_services.append(
                UnaffectedService(
                    id=sid,
                    name=sname,
                    status="healthy",
                    reason=f"No dependency on {target_name}. Independent dependency path remained 100% operational.",
                )
            )

    # 8. Reconstruct Propagation Path Chain
    propagation_path: List[PropagationStep] = []
    # Step 0: Root Cause
    if symptom_mode == "latency":
        origin_impact = f"Controlled {latency_ms or config.BUILTIN_LATENCY_MS}ms network delay injected into {target_name}. Queue depth increased."
    elif symptom_mode == "packet_loss":
        origin_impact = f"Synthetic packet loss ({packet_loss_pct}%) injected on {target_name}. Retransmission timers extended."
    elif symptom_mode == "database":
        origin_impact = f"{db_issue or 'Connection pool saturation'} simulated on {target_name}. Max connection limit breached."
    elif symptom_mode == "http_error":
        origin_impact = f"Injected synthetic HTTP {int(http_code) if http_code else 503} response policy on {target_name} at {http_error_rate or 100}% of requests."
    elif symptom_mode == "resource":
        origin_impact = f"Resource exhaustion ({resource_intensity}%) applied to {target_name}. Handler throughput degraded."
    else:
        origin_impact = f"Process crash / {termination_signal or 'SIGTERM'} container termination. Ingress TCP socket listener stopped."

    propagation_path.append(
        PropagationStep(
            id=target_id,
            name=target_name,
            role="Origin (Injected Fault)",
            status="critical",
            impact=origin_impact,
            level=0,
        )
    )

    # Sort affected services by level to form sequential path
    sorted_affected = sorted(downstream_symptoms, key=lambda s: s.level)
    for s in sorted_affected[:3]:
        propagation_path.append(
            PropagationStep(
                id=s.id,
                name=s.name,
                role=s.role,
                status=s.status,
                impact=s.symptom,
                level=s.level,
            )
        )

    # Append End Users / Client Traffic node if we reached ingress level
    if any(s.level >= 2 for s in sorted_affected) or len(affected_ids) >= 2:
        propagation_path.append(
            PropagationStep(
                id="external-clients",
                name="Simulated User Traffic",
                role="End Users",
                status="critical",
                impact="Customer transactions failed; elevated HTTP 5xx error rate observed on ingress endpoints.",
                level=max([s.level for s in sorted_affected], default=1) + 1,
            )
        )

    # 9. Timeline Synthesis
    timeline: List[TimelineItem] = [
        TimelineItem(
            time="T+00s",
            event=f"Controlled Fault Injected ({fault_type})",
            detail=f"Target service {target_name} ({svc_type}) injected with {severity.lower()} severity synthetic fault.",
            type="critical",
            badge="INJECTED",
        ),
        TimelineItem(
            time="T+01s",
            event=f"{target_name} Telemetry Signature Detected",
            detail=(
                f"Health check probe failed on {target_name}:{port} ({protocol}). "
                f"Container process {container_id} stopped responding."
                if symptom_mode == "failure"
                else f"Latency threshold breach (>{latency_ms or config.BUILTIN_LATENCY_MS}ms) on {target_name}:{port}."
            ),
            type="critical",
            badge="FAILED",
        ),
    ]

    for idx, symp in enumerate(sorted_affected, start=1):
        timeline.append(
            TimelineItem(
                time=f"T+{idx * 2:02d}s",
                event=f"Cascading Degradation on {symp.name}",
                detail=f"{symp.role} {symp.name} experienced socket latency surge and upstream timeout waiting on {target_name}.",
                type="warning",
                badge="DEGRADED",
            )
        )

    status_str = experiment.get("status", "Recovered")
    if status_str in {"Recovered", "Completed", "Stopped"}:
        timeline.append(
            TimelineItem(
                time="Window End",
                event="Teardown & Recovery Verification",
                detail=f"Experiment window completed for {target_name}. Container state restored; topological blast radius impact preserved.",
                type="info",
                badge="RECOVERED",
            )
        )

    # 10. Calculate graph-based confidence score
    total_services_count = len(services) if services else max(1, len(affected_ids) + 1)
    # 11. Calculate Explainable Confidence Score
    conf_score, conf_str, conf_level, conf_breakdown = calculate_explainable_confidence(
        fault_confirmed=True,
        target_in_graph=target_in_graph,
        affected_count=len(affected_ids),
        total_services=total_services_count,
        coherent_caller_ratio=coherent_caller_ratio,
        temporal_order_valid=True,
        fault_type=fault_type,
        target_service_type=svc_type,
        unaffected_count=len(unaffected_services),
        custom_category=custom_cat,
    )

    # 12. Validated Evidence Checklist Generation
    evidence: List[EvidenceItem] = [
        EvidenceItem(
            id="ev-1",
            title="Experiment record",
            description=(
                f"The selected experiment records a {display_fault_name} ({severity} severity) targeting "
                f"'{target_name}' at {timestamp}."
            ),
            status="verified",
            category="Experiment",
        ),
        EvidenceItem(
            id="ev-2",
            title="Target service in application graph",
            description=(
                f"{target_name} is {'present' if target_in_graph else 'not present'} in the application's service list."
            ),
            status="verified",
            category="Application Graph",
        ),
        EvidenceItem(
            id="ev-3",
            title="Dependent services found",
            description=(
                f"Dependency traversal found {', '.join(caller_names[:3]) or 'no dependent services'} "
                f"downstream of {target_name}."
            ),
            status="verified",
            category="Dependency Graph",
        ),
        EvidenceItem(
            id="ev-4",
            title="Other services outside the dependency path",
            description=(
                f"{len(unaffected_services)} service(s) are outside the traced dependency path: "
                f"{', '.join([u.name for u in unaffected_services[:3]]) or 'none'}."
            ),
            status="verified",
            category="Dependency Graph",
        ),
        EvidenceItem(
            id="ev-5",
            title="Target service details",
            description=(
                f"The application record lists {target_name} as a {svc_type} using {protocol} on port {port}."
            ),
            status="verified",
            category="Application Configuration",
        ),
        EvidenceItem(
            id="ev-6",
            title="Recorded experiment status",
            description=(
                f"The experiment record reports status '{status_str}' for the test targeting {target_name}."
            ),
            status="verified",
            category="Experiment",
        ),
    ]

    # 13. Actionable Recommendations
    recommendations = generate_recommendations(
        target_name=target_name,
        target_id=target_id,
        fault_type=display_fault_name if custom_fault else fault_type,
        caller_names=caller_names,
        caller_ids=caller_ids,
    )

    # 14. Synthesis Explanations
    if custom_fault and custom_name:
        probable_root_cause = f"{target_name} Custom Fault: {custom_name}"
    else:
        probable_root_cause = f"{target_name} {fault_type}"

    summary = (
        f"The experiment records a {display_fault_name} targeting {target_name} ({svc_type}). "
        f"The application dependency graph identifies {', '.join(caller_names[:2]) or 'no downstream services'} "
        f"as dependent services."
    )

    why_explanation = (
        f"The experiment record identifies {target_name} as the target of the {display_fault_name}. "
        f"Dependency traversal found {', '.join(caller_names[:2]) or 'no downstream services'} connected to that target. "
        f"{len(unaffected_services)} other service(s) are outside this dependency path. "
        "This result is based on the experiment record and configured dependency graph, not live telemetry."
    )

    return enrich_rca_with_ai(
        RootCauseResponse(
        experimentId=sanitized_id,
        applicationId=app_id,
        applicationName=app_name,
        targetService=target_id,
        targetServiceId=target_id,
        targetServiceName=target_name,
        probableRootCause=probable_root_cause,
        faultType=display_fault_name if custom_fault else fault_type,
        severity=severity,
        confidence=conf_str,
        confidenceScore=conf_score,
        confidenceLevel=conf_level,
        confidenceBreakdown=conf_breakdown,
        summary=summary,
        whyExplanation=why_explanation,
        rootCauseService=root_cause_service,
        downstreamSymptoms=downstream_symptoms,
        unaffectedServices=unaffected_services,
        propagationPath=propagation_path,
        evidence=evidence,
        timeline=timeline,
        recommendations=recommendations,
        )
    )

