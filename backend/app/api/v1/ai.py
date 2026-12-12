from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import get_current_user
from app.schemas.ai import AIAnalyzeRequest, AIAnalyzeResponse
from app.services.ai_service import analyze_concern_for_unicare

router = APIRouter(prefix="/api/ai", tags=["AI Analysis"])


@router.post("/analyze", response_model=AIAnalyzeResponse)
def analyze_endpoint(
    payload: AIAnalyzeRequest,
    _current_user: dict = Depends(get_current_user),
):
    try:
        return analyze_concern_for_unicare(payload.message)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="AI analysis service is temporarily unavailable.",
        )
