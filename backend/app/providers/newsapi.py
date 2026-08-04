import asyncio
from datetime import datetime
from typing import Any

import httpx
from pydantic import ValidationError

from app.core.article_utils import clean_text, normalize_source_name
from app.core.errors import (
    NewsAuthenticationError,
    NewsConfigurationError,
    NewsProviderError,
    NewsRateLimitError,
    NewsTimeoutError,
)
from app.models.article import Article


class NewsAPIProvider:
    name = "NewsAPI"
    fetch_limit = 15

    def __init__(
        self,
        api_key: str | None,
        base_url: str = "https://newsapi.org",
        timeout_seconds: float = 5.0,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self._api_key = api_key.strip() if api_key else None
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout_seconds
        self._client = client

    async def fetch_articles(
        self,
        company: str,
        from_date: datetime,
        to_date: datetime,
        page_size: int,
    ) -> list[Article]:
        if not self._api_key:
            raise NewsConfigurationError("NewsAPI credentials are not configured.")

        # Keep the provider request narrow; the service performs final relevance ranking.
        params = {
            "q": f'"{company}"',
            "from": from_date.isoformat(),
            "to": to_date.isoformat(),
            "language": "en",
            "sortBy": "publishedAt",
            "pageSize": min(max(page_size, 1), 100),
            "apiKey": self._api_key,
        }

        try:
            async with asyncio.timeout(self._timeout):
                if self._client is not None:
                    response = await self._client.get("/v2/everything", params=params)
                else:
                    async with httpx.AsyncClient(
                        base_url=self._base_url,
                        timeout=self._timeout,
                    ) as client:
                        response = await client.get("/v2/everything", params=params)
        except TimeoutError as exc:
            raise NewsTimeoutError("NewsAPI request timed out.") from exc
        except httpx.TimeoutException as exc:
            raise NewsTimeoutError("NewsAPI request timed out.") from exc
        except httpx.RequestError as exc:
            raise NewsProviderError("Could not connect to NewsAPI.") from exc

        payload = self._read_payload(response)
        self._raise_for_error(response.status_code, payload)

        raw_articles = payload.get("articles", [])
        if not isinstance(raw_articles, list):
            raise NewsProviderError("NewsAPI returned an invalid articles payload.")

        # NewsAPI occasionally returns removed or incomplete records, so normalize defensively.
        articles: list[Article] = []
        for item in raw_articles:
            article = self._normalize_article(item)
            if article is not None:
                articles.append(article)
        return articles

    @staticmethod
    def _read_payload(response: httpx.Response) -> dict[str, Any]:
        try:
            payload = response.json()
        except ValueError as exc:
            raise NewsProviderError("NewsAPI returned an invalid response.") from exc
        if not isinstance(payload, dict):
            raise NewsProviderError("NewsAPI returned an invalid response.")
        return payload

    @staticmethod
    def _raise_for_error(status_code: int, payload: dict[str, Any]) -> None:
        code = str(payload.get("code", ""))
        if status_code in {401, 403} or code in {
            "apiKeyDisabled",
            "apiKeyInvalid",
            "apiKeyMissing",
        }:
            raise NewsAuthenticationError("NewsAPI rejected the configured credentials.")
        if status_code == 429 or code == "rateLimited":
            raise NewsRateLimitError("NewsAPI rate limit has been reached.")
        if status_code >= 400 or payload.get("status") == "error":
            raise NewsProviderError("NewsAPI returned an error.")

    @staticmethod
    def _normalize_article(item: Any) -> Article | None:
        if not isinstance(item, dict):
            return None

        title = item.get("title")
        url = item.get("url")
        published_at = item.get("publishedAt")
        if not title or title == "[Removed]" or not url or not published_at:
            return None

        source_data = item.get("source")
        source = source_data.get("name") if isinstance(source_data, dict) else None

        try:
            return Article(
                title=clean_text(str(title)) or "",
                description=clean_text(item.get("description")),
                source=normalize_source_name(source),
                url=url,
                published_at=published_at,
                provider="NewsAPI",
            )
        except ValidationError:
            return None
