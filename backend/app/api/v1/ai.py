from fastapi import APIRouter

from app.services.gemini_client import ai_status

router = APIRouter(
    prefix="/api/v1/ai",
    tags=["AI Integration"],
)


@router.get(
    "/status",
    summary="Report status",
)
async def get_ai_status():
    return ai_status()
