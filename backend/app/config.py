"""
FaultLens shared configuration.

Single source of truth for experiment limits, fault enums, and platform
constants. The frontend mirrors these values in src/config/faultConfig.js —
keep both files in sync when changing a limit.

Values are also overridable via environment variables so the platform can
be tuned per deployment without code changes.
"""

import os
from typing import Dict, List

def _int_env(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, str(default)))
    except (TypeError, ValueError):
        return default


# ---------------------------------------------------------------------------
# Experiment limits
# ---------------------------------------------------------------------------
NAME_MIN_LENGTH = 3
NAME_MAX_LENGTH = 60

BUILTIN_DURATION_MIN_SECONDS = 1
CUSTOM_DURATION_MIN_SECONDS = 1
CUSTOM_DURATION_MAX_SECONDS = _int_env("FAULTLENS_MAX_CUSTOM_DURATION", 600)

MIN_HYPOTHESIS_LENGTH = 15

NETWORK_LATENCY_MIN_MS = 50
NETWORK_LATENCY_MAX_MS = _int_env("FAULTLENS_MAX_LATENCY_MS", 10000)

PACKET_LOSS_MIN_PERCENT = 1
PACKET_LOSS_MAX_PERCENT = 100

HTTP_ERROR_RATE_MIN_PERCENT = 1
HTTP_ERROR_RATE_MAX_PERCENT = 100

RESOURCE_INTENSITY_MIN_PERCENT = 10
RESOURCE_INTENSITY_MAX_PERCENT = 100

# ---------------------------------------------------------------------------
# Custom fault categories
# ---------------------------------------------------------------------------
CUSTOM_CATEGORIES: List[str] = [
    "process_termination",
    "network_latency",
    "packet_loss",
    "http_error",
    "resource_exhaustion",
    "database_issues",
]

CATEGORY_DISPLAY: Dict[str, str] = {
    "process_termination": "Process Termination",
    "network_latency": "Network Latency",
    "packet_loss": "Packet Loss",
    "http_error": "HTTP Error",
    "resource_exhaustion": "Resource Exhaustion",
    "database_issues": "Database Issues",
}

TERMINATION_SIGNALS: List[str] = ["SIGTERM", "SIGKILL"]

HTTP_ERROR_CODES: List[int] = [400, 404, 429, 500, 502, 503, 504]

RESOURCE_TYPES: List[str] = ["CPU", "MEMORY"]

# ---------------------------------------------------------------------------
# Built-in fault types (must match the frontend dropdown exactly)
# ---------------------------------------------------------------------------
BUILTIN_FAULT_TYPES: List[str] = [
    "Service Failure",
    "High Latency",
    "HTTP/API Failure",
    "Database Failure",
]

# The guide documents High Latency as a 1500ms synthetic TCP delay.
BUILTIN_LATENCY_MS = 1500

SEVERITY_LEVELS: List[str] = ["Low", "Medium", "High", "Critical"]

# ---------------------------------------------------------------------------
# Experiment name pattern (shared with the frontend form)
# ---------------------------------------------------------------------------
# Kept as a plain description because the regex itself lives in each layer.
NAME_ALLOWED_CHARS_DESC = "alphanumerics, spaces, hyphens, underscores"
