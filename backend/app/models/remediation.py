from pydantic import BaseModel
from typing import Any, Dict, List, Optional


class SuggestedPatch(BaseModel):
    targetFile: str
    language: str
    patchTitle: str
    beforeCode: str
    afterCode: str
    unifiedPatch: str
    # "gemini" when the hardened code was model-generated, "template" otherwise
    patchSource: str = "template"


class ReviewRecord(BaseModel):
    experimentId: str
    decision: str
    status: str
    notes: str = ""
    reviewer: str
    reviewedAt: str


class ReviewSubmissionRequest(BaseModel):
    decision: str
    notes: Optional[str] = ""
    reviewerName: Optional[str] = ""


class RemediationResponse(BaseModel):
    experimentId: str
    applicationId: str
    applicationName: str
    rootCause: str
    targetService: str
    targetServiceId: str
    faultType: str
    runtime: str
    affectedCallers: List[str] = []
    recommendedAction: str
    priority: str
    confidence: str
    rationale: str
    suggestedPatch: SuggestedPatch
    reviewStatus: str
    reviewDetails: Optional[ReviewRecord] = None
    # Optional Gemini AI enrichment (present only when GEMINI_API_KEY is set)
    aiEnhanced: bool = False
    aiInsights: Optional[Dict[str, Any]] = None

