import asyncio
import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Protocol

from app.core.errors import NewsProviderError
from app.models.article import Article, ArticleProvider
from app.services.article_selection import select_articles

logger = logging.getLogger(__name__)


class NewsProvider(Protocol):
    name: ArticleProvider
    fetch_limit: int

    async def fetch_articles(
        self,
        company: str,
        from_date: datetime,
        to_date: datetime,
        page_size: int,
    ) -> list[Article]: ...


@dataclass(frozen=True)
class NewsCollection:
    articles: list[Article]
    providers_used: list[ArticleProvider]


class NewsService:
    def __init__(self, providers: list[NewsProvider]) -> None:
        self._providers = providers

    async def get_company_news(
        self,
        company: str,
        days: int = 30,
        limit: int = 10,
    ) -> NewsCollection:
        if not self._providers:
            raise NewsProviderError("No news providers are enabled.")

        now = datetime.now(timezone.utc)
        from_date = now - timedelta(days=days)
        # Providers run together so a slow source does not delay the other one.
        results = await asyncio.gather(
            *(
                provider.fetch_articles(
                    company=company,
                    from_date=from_date,
                    to_date=now,
                    page_size=provider.fetch_limit,
                )
                for provider in self._providers
            ),
            return_exceptions=True,
        )

        candidates: list[Article] = []
        successful_providers = 0
        for provider, result in zip(self._providers, results, strict=True):
            if isinstance(result, asyncio.CancelledError):
                raise result
            # One provider may fail while another still returns enough usable coverage.
            if isinstance(result, Exception):
                logger.warning(
                    "News provider %s failed (%s).",
                    provider.name,
                    type(result).__name__,
                )
                continue
            successful_providers += 1
            candidates.extend(result)

        if successful_providers == 0:
            raise NewsProviderError("All enabled news providers failed.")

        retained = select_articles(
            candidates,
            company=company,
            limit=limit,
            now=now,
        )
        if not retained:
            raise NewsProviderError("No usable company news was found.")

        providers_used = sorted({article.provider for article in retained})
        return NewsCollection(
            articles=retained,
            providers_used=providers_used,
        )
