import re
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response

from app.api.news import get_news_service
from app.core.config import Settings, get_settings
from app.core.errors import (
    GeminiAuthenticationError,
    GeminiConfigurationError,
    GeminiProviderError,
    GeminiRateLimitError,
    GeminiResponseError,
    GeminiTimeoutError,
    NewsAuthenticationError,
    NewsConfigurationError,
    NewsProviderError,
    NewsRateLimitError,
    NewsTimeoutError,
)
from app.models.briefing import BriefingRequest, BriefingResponse
from app.models.follow_up import FollowUpRequest, FollowUpResponse
from app.providers.gemini import GeminiProvider
from app.services.briefing import BriefingService
from app.services.follow_up import FollowUpService
from app.services.news import NewsService
from app.services.report_service import ReportService

router = APIRouter(prefix="/api", tags=["briefings"])


def get_briefing_service(
    settings: Annotated[Settings, Depends(get_settings)],
    news_service: Annotated[NewsService, Depends(get_news_service)],
) -> BriefingService:
    api_key = (
        settings.gemini_api_key.get_secret_value()
        if settings.gemini_api_key
        else None
    )
    # Build the provider per request so dependency overrides stay simple in tests.
    provider = GeminiProvider(
        api_key=api_key,
        model=settings.gemini_model,
        timeout_seconds=settings.gemini_timeout_seconds,
    )
    return BriefingService(news_service=news_service, generator=provider)


def get_follow_up_service(
    settings: Annotated[Settings, Depends(get_settings)],
) -> FollowUpService:
    api_key = (
        settings.gemini_api_key.get_secret_value()
        if settings.gemini_api_key
        else None
    )
    provider = GeminiProvider(
        api_key=api_key,
        model=settings.gemini_model,
        timeout_seconds=settings.gemini_timeout_seconds,
    )
    return FollowUpService(generator=provider)


@router.post("/briefings", response_model=BriefingResponse)
async def create_briefing(
    request: BriefingRequest,
    service: Annotated[BriefingService, Depends(get_briefing_service)],
) -> BriefingResponse:
    try:
        return await service.create_briefing(request.company)
    except NewsConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except NewsAuthenticationError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except NewsRateLimitError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    except NewsTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except NewsProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except GeminiConfigurationError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except GeminiAuthenticationError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except GeminiRateLimitError as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc
    except GeminiTimeoutError as exc:
        raise HTTPException(status_code=504, detail=str(exc)) from exc
    except (GeminiResponseError, GeminiProviderError) as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.post("/briefings/ask", response_model=FollowUpResponse)
async def ask_briefing(
    request: FollowUpRequest,
    service: Annotated[FollowUpService, Depends(get_follow_up_service)],
) -> FollowUpResponse:
    try:
        return await service.answer_question(request)
    except GeminiConfigurationError as exc:
        raise HTTPException(
            status_code=503,
            detail="Follow-up answers are not configured.",
        ) from exc
    except GeminiAuthenticationError as exc:
        raise HTTPException(
            status_code=502,
            detail="Unable to answer this question right now.",
        ) from exc
    except GeminiRateLimitError as exc:
        raise HTTPException(
            status_code=429,
            detail="The follow-up service is busy. Please try again shortly.",
        ) from exc
    except GeminiTimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail="The follow-up request timed out. Please try again.",
        ) from exc
    except (GeminiResponseError, GeminiProviderError) as exc:
        raise HTTPException(
            status_code=502,
            detail="Unable to answer this question right now.",
        ) from exc


@router.post("/briefings/export.pdf")
def export_briefing_pdf(request: BriefingResponse) -> Response:
    try:
        pdf = ReportService.build_pdf(request)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to generate the PDF report.",
        ) from exc

    # Restrict the attachment name to portable ASCII filename characters.
    safe_name = re.sub(r"[^a-z0-9]+", "-", request.company.casefold()).strip("-")
    filename = f"{safe_name or 'company'}-signal-brief.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
