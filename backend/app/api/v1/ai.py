from fastapi import APIRouter

from app.services.gemini_client import ai_status

router = APIRouter(
    prefix="/api/v1/ai",
    tags=["AI Integration"],
)


@router.get(
    "/status",
    summary="Report Gemini AI integration status (never exposes the API key)",
)
async def get_ai_status():
    return ai_status()
