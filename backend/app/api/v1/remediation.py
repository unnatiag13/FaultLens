from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, status

from app.models.remediation import (
    RemediationResponse,
    ReviewRecord,
    ReviewSubmissionRequest,
)
from app.services.patch_generator import generate_code_patch
from app.services.rca_engine import validate_experiment_id
from app.services.store import store_instance

router = APIRouter(
    prefix="/api/v1/remediation",
    tags=["Remediation"],
)


def _normalize_decision(raw_decision: str) -> tuple[str, str]:
    normalized = (raw_decision or "").strip().lower()
    if normalized in ("approve", "approved"):
        return "Approved", "Approved for Staging Deployment"
    if normalized in ("modify", "modified"):
        return "Modified", "Revision Requested"
    if normalized in ("reject", "rejected"):
        return "Rejected", "Rejected by Developer"
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid decision. Must be Approve, Modify, or Reject.",
    )


@router.get(
    "/{experiment_id}",
    response_model=RemediationResponse,
    status_code=status.HTTP_200_OK,
    summary="Get RCA-derived code patch and review status for an experiment",
)
# Note: plain `def` so FastAPI runs this in the worker threadpool (blocking
# engine + optional Gemini call).
def get_remediation(experiment_id: str):
    return generate_code_patch(experiment_id)


@router.get(
    "",
    response_model=RemediationResponse,
    status_code=status.HTTP_200_OK,
    summary="Get RCA-derived code patch (Query or Most Recent fallback)",
)
def get_remediation_query(
    experiment_id: Optional[str] = Query(None, description="Optional experiment ID"),
):
    if experiment_id:
        return generate_code_patch(experiment_id)

    if store_instance.experiments:
        recent_id = store_instance.experiments[0].get("id")
        if recent_id:
            return generate_code_patch(recent_id)

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="No experiments found in the system to generate a remediation patch",
    )


@router.post(
    "/{experiment_id}/review",
    response_model=ReviewRecord,
    status_code=status.HTTP_200_OK,
    summary="Persist developer review sign-off for a remediation patch",
)
async def submit_remediation_review(experiment_id: str, payload: ReviewSubmissionRequest):
    sanitized_id = validate_experiment_id(experiment_id)
    if not store_instance.get_experiment_by_id(sanitized_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Experiment '{sanitized_id}' not found",
        )

    decision_label, status_label = _normalize_decision(payload.decision)
    record = {
        "experimentId": sanitized_id,
        "decision": decision_label,
        "status": status_label,
        "notes": (payload.notes or "").strip(),
        # The signed-in engineer's name is provided by the frontend; this
        # fallback only applies when the client omitted it.
        "reviewer": (payload.reviewerName or "").strip() or "Anonymous Reviewer",
        "reviewedAt": datetime.now(timezone.utc).isoformat(),
    }
    store_instance.save_remediation_review(sanitized_id, record)
    return ReviewRecord(**record)


alias_router = APIRouter(
    prefix="/api/remediation",
    tags=["Remediation"],
)

alias_router.add_api_route(
    "/{experiment_id}",
    get_remediation,
    methods=["GET"],
    response_model=RemediationResponse,
    include_in_schema=False,
)
alias_router.add_api_route(
    "/{experiment_id}/review",
    submit_remediation_review,
    methods=["POST"],
    response_model=ReviewRecord,
    include_in_schema=False,
)

