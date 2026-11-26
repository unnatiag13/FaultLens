from pydantic import BaseModel
from typing import List, Optional


class SuggestedPatch(BaseModel):
    targetFile: str
    language: str
    patchTitle: str
    beforeCode: str
    afterCode: str
    unifiedPatch: str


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
    reviewerName: Optional[str] = "Alex Rivera (SRE)"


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

