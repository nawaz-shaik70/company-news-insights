from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel

from app.core.config import Settings, get_settings
from app.core.errors import (
    NewsAuthenticationError,
    NewsConfigurationError,
    NewsProviderError,
    NewsRateLimitError,
    NewsTimeoutError,
)
from app.models.article import Article
from app.providers.google_news import GoogleNewsProvider
from app.providers.newsapi import NewsAPIProvider
from app.services.news import NewsProvider, NewsService

router = APIRouter(prefix="/api", tags=["news"])


class CompanyNewsResponse(BaseModel):
    company: str
    article_count: int
    articles: list[Article]


def get_news_service(settings: Annotated[Settings, Depends(get_settings)]) -> NewsService:
    api_key = (
        settings.news_api_key.get_secret_value() if settings.news_api_key else None
    )
    providers: list[NewsProvider] = []
    # NewsAPI is optional; Google News keeps local setup usable without a paid key.
    if api_key:
        providers.append(
            NewsAPIProvider(
                api_key=api_key,
                base_url=settings.news_api_base_url,
                timeout_seconds=settings.news_api_timeout_seconds,
            )
        )
    if settings.google_news_enabled:
        providers.append(
            GoogleNewsProvider(
                base_url=settings.google_news_base_url,
                timeout_seconds=settings.google_news_timeout_seconds,
            )
        )
    return NewsService(providers)


@router.get("/news", response_model=CompanyNewsResponse)
async def get_company_news(
    company: Annotated[str, Query(min_length=2, max_length=100)],
    days: Annotated[int, Query(ge=1, le=30)] = 30,
    limit: Annotated[int, Query(ge=1, le=50)] = 10,
    service: NewsService = Depends(get_news_service),
) -> CompanyNewsResponse:
    company = company.strip()
    if len(company) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Company name must contain at least two characters.",
        )

    try:
        collection = await service.get_company_news(company, days=days, limit=limit)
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

    return CompanyNewsResponse(
        company=company,
        article_count=len(collection.articles),
        articles=collection.articles,
    )
