"""
AI enrichment layer for FaultLens.

Sits between the deterministic engines (rca_engine.py, patch_generator.py)
and the Gemini client. When Gemini is configured it upgrades the RCA
narrative and the remediation patch with model-generated content; when it is
not configured (or any error occurs) the deterministic output is returned
unchanged, so the platform keeps working exactly as before.
"""

import json
from typing import Any, Dict, List, Optional

from app.services import gemini_client

RCA_SYSTEM_INSTRUCTION = (
    "You are FaultLens, an expert Site Reliability Engineering analyst. "
    "You receive structured chaos-experiment evidence produced by a "
    "deterministic dependency-graph engine. Write precise, factual, "
    "engineering-grade English grounded ONLY in the provided data. "
    "Do not invent telemetry numbers, service names, or events. "
    "Respond with a single JSON object, no prose outside the JSON."
)

REMEDIATION_SYSTEM_INSTRUCTION = (
    "You are FaultLens, a senior resilience engineer generating a production "
    "code patch. You receive the failing service, fault mode, calling "
    "service, runtime language, and the existing unprotected code. "
    "Return complete, compilable code for the caller service that adds "
    "timeouts, retries with exponential backoff, circuit breaking, and a "
    "graceful fallback appropriate to the language and the fault mode. "
    "Keep the same public function names and signatures as the input code. "
    "Respond with a single JSON object, no prose outside the JSON."
)


def _rca_context(response) -> Dict[str, Any]:
    """Flatten a RootCauseResponse into a compact, safe prompt context."""
    return {
        "experimentId": response.experimentId,
        "applicationName": response.applicationName,
        "targetService": response.targetServiceName,
        "faultType": response.faultType,
        "severity": response.severity,
        "confidence": response.confidence,
        "confidenceLevel": response.confidenceLevel,
        "probableRootCause": response.probableRootCause,
        "downstreamSymptoms": [
            {"name": s.name, "level": s.level, "role": s.role, "symptom": s.symptom}
            for s in (response.downstreamSymptoms or [])[:12]
        ],
        "unaffectedServices": [
            {"name": u.name, "reason": u.reason}
            for u in (response.unaffectedServices or [])[:12]
        ],
        "propagationPath": [
            {"name": p.name, "role": p.role, "impact": p.impact, "level": p.level}
            for p in (response.propagationPath or [])[:10]
        ],
        "recommendations": [
            {"title": r.title, "category": r.category, "priority": r.priority, "description": r.description}
            for r in (response.recommendations or [])
        ],
    }


def enrich_rca_with_ai(response):
    """
    Optionally upgrades a RootCauseResponse with a Gemini narrative.

    Adds (Pydantic models expose these as optional fields):
      aiEnhanced: bool
      aiAnalysis: { summary, whyAnalysis, riskAssessment, confidenceNote, model }
    """
    if not gemini_client.is_gemini_enabled():
        return response

    context = _rca_context(response)

    prompt = (
        "Analyze this chaos-engineering root cause trace and produce an "
        "incident narrative for the on-call engineer.\n\n"
        f"Evidence:\n{json.dumps(context, indent=2)}\n\n"
        "Respond with exactly this JSON shape:\n"
        "{\n"
        '  "summary": "3-5 sentence incident narrative naming the root cause, '
        'the affected callers, and the blast radius",\n'
        '  "whyAnalysis": "2-4 sentences explaining WHY the identified service is '
        'the root cause based on the dependency topology and evidence",\n'
        '  "riskAssessment": "1-2 sentences on residual risk if left unfixed",\n'
        '  "confidenceNote": "1 sentence interpreting the confidence score"\n'
        "}\n"
    )

    text, error = gemini_client.generate_text(
        prompt,
        system_instruction=RCA_SYSTEM_INSTRUCTION,
        max_output_tokens=2048,
    )

    if error:
        # Never fail the RCA because of the AI layer, but make the
        # fallback visible in the server log for debugging.
        print(f"[FaultLens AI] RCA enrichment fallback: {error}", flush=True)
        response.aiEnhanced = False
        response.aiAnalysis = None
        return response

    parsed = gemini_client.extract_json_block(text) or {}

    response.aiEnhanced = True
    response.aiAnalysis = {
        "summary": str(parsed.get("summary") or response.summary),
        "whyAnalysis": str(parsed.get("whyAnalysis") or ""),
        "riskAssessment": str(parsed.get("riskAssessment") or ""),
        "confidenceNote": str(parsed.get("confidenceNote") or ""),
        "model": gemini_client.get_model(),
    }
    return response


def enrich_patch_with_ai(
    fault_category: str,
    language: str,
    caller_name: str,
    caller_id: str,
    target_name: str,
    target_id: str,
    target_file: str,
    before_code: str,
    template_after_code: str,
    recommended_action: str,
    severity: str,
    affected_callers: List[str],
) -> Dict[str, Any]:
    """
    Optionally generates a Gemini remediation patch.

    Returns a dict:
      {
        "aiEnhanced": bool,
        "afterCode": str,          # Gemini code, or the deterministic template
        "patchSource": "gemini"|"template",
        "aiInsights": {...}|None,  # narrative, config notes
      }
    """
    result = {
        "aiEnhanced": False,
        "afterCode": template_after_code,
        "patchSource": "template",
        "aiInsights": None,
    }

    if not gemini_client.is_gemini_enabled():
        return result

    prompt = (
        "Harden the calling service against this failure mode.\n\n"
        f"Fault category: {fault_category}\n"
        f"Runtime language: {language}\n"
        f"Calling service: {caller_name} (id: {caller_id})\n"
        f"Failing dependency: {target_name} (id: {target_id})\n"
        f"Severity: {severity}\n"
        f"Other affected callers: {', '.join(affected_callers) or 'none'}\n"
        f"Target file: {target_file}\n"
        f"Recommended action: {recommended_action}\n\n"
        f"Current UNPROTECTED code in {target_file}:\n"
        f"```{language}\n{before_code}\n```\n\n"
        "Rewrite the code with resilience protection (timeouts, retries, "
        "circuit breaker, graceful fallback) appropriate to the language and "
        "fault category. Keep function names and signatures unchanged.\n\n"
        "Respond with exactly this JSON shape:\n"
        "{\n"
        '  "afterCode": "the complete hardened code as a single string",\n'
        '  "rationale": "why this hardening prevents the observed cascade",\n'
        '  "configurationNotes": ["threshold value: reason", ...],\n'
        '  "mttrNote": "estimated mean-time-to-recovery impact in 1 sentence"\n'
        "}\n"
    )

    text, error = gemini_client.generate_text(
        prompt,
        system_instruction=REMEDIATION_SYSTEM_INSTRUCTION,
        max_output_tokens=6144,
        temperature=0.2,
    )

    if error:
        print(f"[FaultLens AI] patch enrichment fallback: {error}", flush=True)
        return result

    parsed = gemini_client.extract_json_block(text) or {}

    after_code = str(parsed.get("afterCode") or "").strip()
    if after_code and after_code != before_code:
        result["afterCode"] = after_code
        result["patchSource"] = "gemini"
        result["aiEnhanced"] = True

    result["aiInsights"] = {
        "rationale": str(parsed.get("rationale") or ""),
        "configurationNotes": [
            str(note) for note in (parsed.get("configurationNotes") or [])[:8]
        ],
        "mttrNote": str(parsed.get("mttrNote") or ""),
        "model": gemini_client.get_model(),
    }
    return result
