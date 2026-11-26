import unittest
import sys
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from fastapi import HTTPException
from app.services.rca_engine import (
    validate_experiment_id,
    calculate_explainable_confidence,
    generate_root_cause_analysis,
)
from app.services.patch_generator import generate_code_patch, _classify_fault
from app.services.store import store_instance


class TestRCAEngine(unittest.TestCase):
    def test_validate_experiment_id_valid(self):
        valid_ids = ["exp-101", "exp-102", "exp_test_123", "exp.custom.1"]
        for exp_id in valid_ids:
            self.assertEqual(validate_experiment_id(exp_id), exp_id)

    def test_validate_experiment_id_invalid(self):
        invalid_ids = ["", "   ", "exp;rm -rf", "../../../etc/passwd", "exp<script>", "exp$bad"]
        for exp_id in invalid_ids:
            with self.assertRaises(HTTPException):
                validate_experiment_id(exp_id)

    def test_calculate_confidence_score(self):
        score, score_str, level, breakdown = calculate_explainable_confidence(
            fault_confirmed=True,
            target_in_graph=True,
            affected_count=2,
            total_services=8,
            coherent_caller_ratio=1.0,
            temporal_order_valid=True,
            fault_type="Service Failure",
            target_service_type="Microservice",
            unaffected_count=5,
        )
        self.assertGreaterEqual(score, 70.0)
        self.assertLessEqual(score, 100.0)
        self.assertIn("%", score_str)
        self.assertIn("faultInjectionConfirmed", breakdown)
        self.assertIn("topologicalCoherence", breakdown)

    def test_rca_seed_experiment(self):
        rca = generate_root_cause_analysis("exp-101")
        self.assertEqual(rca.experimentId, "exp-101")
        self.assertIsNotNone(rca.probableRootCause)
        self.assertGreaterEqual(len(rca.evidence), 4)
        self.assertGreaterEqual(len(rca.recommendations), 1)

    def test_rca_not_found(self):
        with self.assertRaises(HTTPException) as ctx:
            generate_root_cause_analysis("exp-non-existent-999")
        self.assertEqual(ctx.exception.status_code, 404)

    def test_remediation_patch_generation(self):
        remediation = generate_code_patch("exp-101")
        self.assertEqual(remediation.experimentId, "exp-101")
        self.assertIsNotNone(remediation.suggestedPatch)
        self.assertTrue(len(remediation.suggestedPatch.unifiedPatch) > 0)

    def test_fault_classification(self):
        self.assertEqual(_classify_fault("Service Failure", "Microservice"), "service_failure")
        self.assertEqual(_classify_fault("High Latency", "Microservice"), "high_latency")
        self.assertEqual(_classify_fault("HTTP/API Failure", "Gateway"), "http_api_failure")
        self.assertEqual(_classify_fault("Database Failure", "Database"), "database_failure")


if __name__ == "__main__":
    unittest.main()
