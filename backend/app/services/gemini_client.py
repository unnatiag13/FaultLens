"""
Gemini AI client for FaultLens.

Provides an optional, fail-safe bridge to the Google Gemini API used to
enhance Root Cause Analysis narratives and remediation patch quality.

Design constraints (do not break existing behavior):
- Zero new dependencies: uses Python stdlib (urllib) only.
- Every public helper is defensive: on any failure it returns None and the
  caller transparently falls back to the existing deterministic engine.
- The API key is read from the GEMINI_API_KEY environment variable (or a
  backend/.env file). It is never logged or included in error details.
"""

import json
import os
import re
import urllib.request
import urllib.error
from typing import Any, Dict, Optional, Tuple

# Locate backend/.env (two levels above this file's package) without
# importing any third-party dependency.
_ENV_FILE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    ".env",
)

DEFAULT_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
REQUEST_TIMEOUT_SECONDS = 25


def _load_dotenv_file(path: str) -> Dict[str, str]:
    values: Dict[str, str] = {}
    try:
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, val = line.partition("=")
                values.setdefault(key.strip(), val.strip().strip('"').strip("'"))
    except OSError:
        pass
    return values


def _env(name: str, default: str = "") -> str:
    value = os.environ.get(name)
    if value:
        return value
    return _load_dotenv_file(_ENV_FILE).get(name, default)


def get_api_key() -> str:
    return _env("GEMINI_API_KEY", "")


def get_model() -> str:
    return _env("GEMINI_MODEL", DEFAULT_MODEL)


def is_gemini_enabled() -> bool:
    return bool(get_api_key())


def ai_status() -> Dict[str, Any]:
    return {
        "provider": "google",
        "model": get_model(),
        "enabled": is_gemini_enabled(),
        "keyConfigured": is_gemini_enabled(),
    }


def _sanitize_error(exc: Exception) -> str:
    text = str(exc)
    key = get_api_key()
    if key:
        text = text.replace(key, "***")
    return text[:300]


def generate_text(
    prompt: str,
    system_instruction: Optional[str] = None,
    max_output_tokens: int = 2048,
    temperature: float = 0.3,
) -> Tuple[Optional[str], Optional[str]]:
    """
    Calls the Gemini generateContent REST endpoint.

    Returns (text, None) on success or (None, sanitized_error) on failure.
    Never raises.
    """
    api_key = get_api_key()
    if not api_key:
        return None, "GEMINI_API_KEY is not configured"

    model = get_model()
    url = f"{API_BASE}/{model}:generateContent"

    contents = [{"role": "user", "parts": [{"text": prompt}]}]
    generation_config: Dict[str, Any] = {
        "temperature": temperature,
        "maxOutputTokens": max_output_tokens,
    }
    # Only Gemini 2.5 "thinking" models support thinkingConfig.
    # Sending it to other models causes a 400 INVALID_ARGUMENT error.
    if "2.5" in model and "flash" in model.lower():
        generation_config["thinkingConfig"] = {"thinkingBudget": 0}
    payload: Dict[str, Any] = {
        "contents": contents,
        "generationConfig": generation_config,
    }
    if system_instruction:
        payload["systemInstruction"] = {
            "parts": [{"text": system_instruction}]
        }

    body = json.dumps(payload).encode("utf-8")
    # API key travels as a query parameter (official REST contract).
    request = urllib.request.Request(
        f"{url}?key={api_key}",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    try:
        # Pass the Request OBJECT (not a URL string) so the POST body and
        # headers are preserved.
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            raw = response.read().decode("utf-8")
        data = json.loads(raw)

        candidates = data.get("candidates") or []
        if not candidates:
            return None, "Gemini returned no candidates"

        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(part.get("text", "") for part in parts).strip()
        if not text:
            return None, "Gemini returned an empty response"

        return text, None
    except urllib.error.HTTPError as exc:
        try:
            detail = exc.read().decode("utf-8", errors="replace")[:300]
        except Exception:
            detail = ""
        text = f"Gemini HTTP {exc.code}: {detail or _sanitize_error(exc)}"
        key = get_api_key()
        if key:
            text = text.replace(key, "***")
        return None, text
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        return None, f"Gemini request failed: {_sanitize_error(exc)}"
    except Exception as exc:  # absolute safety net: AI must never break the API
        return None, f"Gemini unexpected error: {_sanitize_error(exc)}"


def extract_json_block(text: str) -> Optional[Dict[str, Any]]:
    """
    Extracts the first JSON object from a model response. The model is asked
    to answer with a fenced ```json block, but plain JSON is also accepted.
    """
    if not text:
        return None

    fenced = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    candidate = fenced.group(1) if fenced else None

    if candidate is None:
        start = text.find("{")
        end = text.rfind("}")
        if start != -1 and end > start:
            candidate = text[start : end + 1]

    if candidate is None:
        return None

    try:
        parsed = json.loads(candidate)
        return parsed if isinstance(parsed, dict) else None
    except (ValueError, TypeError):
        return None
