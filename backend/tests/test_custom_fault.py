import unittest
import sys
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from pydantic import ValidationError
from fastapi import HTTPException
from app.services.store import store_instance
from app.api.v1.experiments import (
    map_category_to_behavior,
    create_experiment,
    get_experiment_timeline,
    ExperimentCreate,
    CustomFaultPayload,
)
from app.services.rca_engine import generate_root_cause_analysis
from app.services.patch_generator import generate_code_patch


def run_coro(coro):
    """Executes a synchronous coroutine directly without event loop overhead."""
    try:
        coro.send(None)
    except StopIteration as e:
        return e.value


class TestCustomFaultInjection(unittest.TestCase):
    def setUp(self):
        # Reset any running experiments to Completed so test runs are isolated
        for exp in store_instance.experiments:
            if exp.get("status") == "Running":
                exp["status"] = "Completed"

    def test_category_mapping(self):
        """Helper correctly maps Process Termination -> Service Failure, and all others -> High Latency."""
        self.assertEqual(map_category_to_behavior("process_termination"), "Service Failure")
        self.assertEqual(map_category_to_behavior("Process Termination"), "Service Failure")
        self.assertEqual(map_category_to_behavior("process_kill"), "Service Failure")
        self.assertEqual(map_category_to_behavior("network_latency"), "High Latency")
        self.assertEqual(map_category_to_behavior("packet_loss"), "High Latency")
        self.assertEqual(map_category_to_behavior("http_error"), "High Latency")
        self.assertEqual(map_category_to_behavior("resource_exhaustion"), "High Latency")
        self.assertEqual(map_category_to_behavior("database_issues"), "High Latency")
        self.assertEqual(map_category_to_behavior(None), "High Latency")

    def test_valid_custom_fault_process_termination(self):
        """Valid custom fault with process_termination category."""
        payload = ExperimentCreate(
            applicationId="app-ecommerce",
            targetServiceId="payment-service",
            faultType="custom",
            duration=45,
            severity="High",
            custom_fault={
                "name": "Graceful Kill Test",
                "category": "process_termination",
                "parameters": {"signal": "SIGTERM"},
                "hypothesis": "Payment worker should gracefully drain queue before shutting down.",
                "sandboxIsolated": True,
            },
        )
        data = run_coro(create_experiment(payload))
        self.assertEqual(data["faultType"], "Custom Fault")
        self.assertIn("Graceful Kill Test", data["name"])
        self.assertEqual(data["customFault"]["parameters"]["signal"], "SIGTERM")
        self.assertEqual(data["status"], "Running")
        self.assertFalse(data["dockerFaultExecuted"])  # Simulation only

    def test_valid_custom_fault_network_latency(self):
        """Valid custom fault with network_latency category."""
        payload = ExperimentCreate(
            applicationId="app-ecommerce",
            targetServiceId="order-service",
            faultType="custom",
            duration=90,
            severity="Medium",
            custom_fault={
                "name": "WAN Delay Surge",
                "category": "network_latency",
                "parameters": {"latencyMs": 2500},
                "hypothesis": "Order service should back off and not drop active user checkouts.",
                "sandboxIsolated": True,
            },
        )
        data = run_coro(create_experiment(payload))
        self.assertEqual(data["customFault"]["parameters"]["latencyMs"], 2500)
        self.assertEqual(data["simulatedBehavior"], "High Latency")

    def test_valid_custom_fault_packet_loss(self):
        """Valid custom fault with packet_loss category."""
        payload = ExperimentCreate(
            applicationId="app-ecommerce",
            targetServiceId="inventory-service",
            faultType="custom",
            duration=60,
            custom_fault={
                "name": "Intermittent Flap",
                "category": "packet_loss",
                "parameters": {"packetLossPercent": 35},
                "hypothesis": "TCP retransmission should handle packet drops up to 35% without failing requests.",
                "sandboxIsolated": True,
            },
        )
        data = run_coro(create_experiment(payload))
        self.assertEqual(data["customFault"]["parameters"]["packetLossPercent"], 35.0)

    def test_valid_custom_fault_http_error(self):
        """Valid custom fault with http_error category."""
        payload = ExperimentCreate(
            applicationId="app-ecommerce",
            targetServiceId="notification-service",
            faultType="custom",
            duration=120,
            custom_fault={
                "name": "Rate Limit 429 Surge",
                "category": "http_error",
                "parameters": {"httpCode": 429, "errorRate": 80},
                "hypothesis": "Shipping gateway should trigger rate limit backoff on 429 responses.",
                "sandboxIsolated": True,
            },
        )
        data = run_coro(create_experiment(payload))
        self.assertEqual(data["customFault"]["parameters"]["httpCode"], 429)

    def test_valid_custom_fault_resource_exhaustion(self):
        """Valid custom fault with resource_exhaustion category."""
        payload = ExperimentCreate(
            applicationId="app-ecommerce",
            targetServiceId="catalog-service",
            faultType="custom",
            duration=60,
            custom_fault={
                "name": "CPU Core Spike",
                "category": "resource_exhaustion",
                "parameters": {"resourceType": "CPU", "intensity": 90},
                "hypothesis": "Heavy analytical aggregations should shed background load automatically.",
                "sandboxIsolated": True,
            },
        )
        data = run_coro(create_experiment(payload))
        self.assertEqual(data["customFault"]["parameters"]["resourceType"], "CPU")

    def test_invalid_name_too_short(self):
        """Custom fault name < 3 chars raises ValidationError."""
        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                custom_fault={
                    "name": "ab",
                    "category": "process_termination",
                    "parameters": {"signal": "SIGTERM"},
                    "hypothesis": "Valid length hypothesis description for resilience test.",
                    "sandboxIsolated": True,
                },
            )
        self.assertIn("Custom fault name must be between 3 and 60 characters", str(ctx.exception))

    def test_invalid_name_special_characters(self):
        """Custom fault name with invalid symbols raises ValidationError."""
        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                custom_fault={
                    "name": "Drop;rm -rf / *",
                    "category": "process_termination",
                    "parameters": {"signal": "SIGTERM"},
                    "hypothesis": "Valid length hypothesis description for resilience test.",
                    "sandboxIsolated": True,
                },
            )
        self.assertIn("Custom fault name may only contain alphanumeric characters", str(ctx.exception))

    def test_invalid_category(self):
        """Unknown category raises ValidationError."""
        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                custom_fault={
                    "name": "Valid Name",
                    "category": "cosmic_ray_perturbation",
                    "parameters": {},
                    "hypothesis": "Valid length hypothesis description for resilience test.",
                    "sandboxIsolated": True,
                },
            )
        self.assertIn("Invalid fault category", str(ctx.exception))

    def test_invalid_latency_range(self):
        """Latency < 50ms or > 10000ms raises ValidationError."""
        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                custom_fault={
                    "name": "Too Fast Latency",
                    "category": "network_latency",
                    "parameters": {"latencyMs": 10},
                    "hypothesis": "Valid length hypothesis description for resilience test.",
                    "sandboxIsolated": True,
                },
            )
        self.assertIn("Network latency must be between 50 and 10000 ms", str(ctx.exception))

        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                custom_fault={
                    "name": "Too Slow Latency",
                    "category": "network_latency",
                    "parameters": {"latencyMs": 50000},
                    "hypothesis": "Valid length hypothesis description for resilience test.",
                    "sandboxIsolated": True,
                },
            )
        self.assertIn("Network latency must be between 50 and 10000 ms", str(ctx.exception))

    def test_invalid_packet_loss_range(self):
        """Packet loss < 1% or > 100% raises ValidationError."""
        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                custom_fault={
                    "name": "Invalid Packet Loss",
                    "category": "packet_loss",
                    "parameters": {"packetLossPercent": 150},
                    "hypothesis": "Valid length hypothesis description for resilience test.",
                    "sandboxIsolated": True,
                },
            )
        self.assertIn("Packet loss percentage must be between 1 and 100%", str(ctx.exception))

    def test_invalid_http_code(self):
        """HTTP code not in allowlist raises ValidationError."""
        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                custom_fault={
                    "name": "Teapot Code",
                    "category": "http_error",
                    "parameters": {"httpCode": 418, "errorRate": 50},
                    "hypothesis": "Valid length hypothesis description for resilience test.",
                    "sandboxIsolated": True,
                },
            )
        self.assertIn("HTTP error code must be one of: 400, 404, 429, 500, 502, 503, 504", str(ctx.exception))

    def test_invalid_duration_exceeds_max(self):
        """Custom fault duration > 600s raises ValidationError."""
        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                duration=1200,
                custom_fault={
                    "name": "Excessive Duration",
                    "category": "network_latency",
                    "parameters": {"latencyMs": 500},
                    "hypothesis": "Valid length hypothesis description for resilience test.",
                    "sandboxIsolated": True,
                },
            )
        self.assertIn("Custom fault duration must be between 1 and 600 seconds", str(ctx.exception))

    def test_invalid_hypothesis_too_short(self):
        """Hypothesis < 15 chars raises ValidationError."""
        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                duration=60,
                custom_fault={
                    "name": "Short Hypo Test",
                    "category": "network_latency",
                    "parameters": {"latencyMs": 500},
                    "hypothesis": "Too short",
                    "sandboxIsolated": True,
                },
            )
        self.assertIn("Hypothesis / description for custom fault must be at least 15 characters", str(ctx.exception))

    def test_invalid_sandbox_not_isolated(self):
        """Sandbox isolated set to False raises ValidationError."""
        with self.assertRaises(ValidationError) as ctx:
            ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="payment-service",
                faultType="custom",
                custom_fault={
                    "name": "Unconfined Fault",
                    "category": "network_latency",
                    "parameters": {"latencyMs": 500},
                    "hypothesis": "Valid length hypothesis description for resilience test.",
                    "sandboxIsolated": False,
                },
            )
        self.assertIn("Custom fault execution must be confirmed to run only inside sandbox", str(ctx.exception))

    def test_duplicate_running_experiment_blocked(self):
        """Creating an experiment on a target that already has a Running experiment raises 409 Conflict."""
        payload = ExperimentCreate(
            applicationId="app-ecommerce",
            targetServiceId="payment-service",
            faultType="High Latency",
            duration=60,
        )
        exp1 = run_coro(create_experiment(payload))
        self.assertEqual(exp1["status"], "Running")

        # Attempt to run another experiment on the same target while still Running
        with self.assertRaises(HTTPException) as ctx:
            run_coro(create_experiment(payload))
        self.assertEqual(ctx.exception.status_code, 409)
        self.assertIn("already has an active running experiment", ctx.exception.detail)

    def test_builtin_faults_unaffected(self):
        """Existing 4 built-in faults behave exactly as before."""
        for fault in ["Service Failure", "High Latency", "HTTP/API Failure", "Database Failure"]:
            # Mark previous ones completed so target is free
            for exp in store_instance.experiments:
                exp["status"] = "Completed"

            payload = ExperimentCreate(
                applicationId="app-ecommerce",
                targetServiceId="inventory-service",
                faultType=fault,
                duration=60,
                severity="Medium",
                description=f"Standard test for {fault}",
            )
            data = run_coro(create_experiment(payload))
            self.assertEqual(data["faultType"], fault)
            self.assertIsNone(data.get("customFault"))

    def test_custom_fault_timeline_and_rca_integration(self):
        """Custom fault details flow into signal timeline and dynamic RCA engine."""
        payload = ExperimentCreate(
            applicationId="app-ecommerce",
            targetServiceId="payment-service",
            faultType="custom",
            duration=60,
            custom_fault={
                "name": "Integration Circuit Test",
                "category": "network_latency",
                "parameters": {"latencyMs": 3000},
                "hypothesis": "Validate that caller gracefully degrades during 3000ms socket timeouts.",
                "sandboxIsolated": True,
            },
        )
        exp = run_coro(create_experiment(payload))
        exp_id = exp["id"]

        # 1. Timeline check
        tl_data = run_coro(get_experiment_timeline(exp_id))
        self.assertGreaterEqual(len(tl_data), 2)
        self.assertIn("Integration Circuit Test", tl_data[0]["event"])
        self.assertIn("3000", tl_data[0]["detail"])

        # 2. Dynamic RCA check
        rca = generate_root_cause_analysis(exp_id)
        self.assertEqual(rca.experimentId, exp_id)
        self.assertIn("Integration Circuit Test", rca.probableRootCause)
        self.assertIn("Custom Fault: Integration Circuit Test", rca.faultType)
        self.assertGreaterEqual(len(rca.evidence), 4)

        # 3. Remediation check
        remediation = generate_code_patch(exp_id)
        self.assertEqual(remediation.experimentId, exp_id)
        self.assertIsNotNone(remediation.suggestedPatch)


if __name__ == "__main__":
    unittest.main()
