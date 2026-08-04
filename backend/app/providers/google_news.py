import asyncio
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from typing import Any
from xml.etree import ElementTree

import httpx
from pydantic import ValidationError

from app.core.article_utils import clean_text, normalize_source_name
from app.core.errors import NewsProviderError, NewsTimeoutError
from app.models.article import Article


class GoogleNewsProvider:
    name = "Google News RSS"
    fetch_limit = 20

    def __init__(
        self,
        base_url: str = "https://news.google.com",
        timeout_seconds: float = 5.0,
        client: httpx.AsyncClient | None = None,
    ) -> None:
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
        # Google RSS supports a relative window in the query rather than from/to fields.
        days = max(1, min(30, (to_date - from_date).days + 1))
        params = {
            "q": f'"{company}" when:{days}d',
            "hl": "en-US",
            "gl": "US",
            "ceid": "US:en",
        }
        try:
            async with asyncio.timeout(self._timeout):
                if self._client is not None:
                    response = await self._client.get("/rss/search", params=params)
                else:
                    async with httpx.AsyncClient(
                        base_url=self._base_url,
                        timeout=self._timeout,
                    ) as client:
                        response = await client.get("/rss/search", params=params)
        except TimeoutError as exc:
            raise NewsTimeoutError("Google News RSS request timed out.") from exc
        except httpx.TimeoutException as exc:
            raise NewsTimeoutError("Google News RSS request timed out.") from exc
        except httpx.RequestError as exc:
            raise NewsProviderError("Could not connect to Google News RSS.") from exc

        if response.status_code >= 400:
            raise NewsProviderError("Google News RSS returned an error.")

        try:
            root = ElementTree.fromstring(response.content)
        except ElementTree.ParseError as exc:
            raise NewsProviderError("Google News RSS returned invalid XML.") from exc

        # A malformed feed item is skipped so one bad entry does not fail the feed.
        articles: list[Article] = []
        for item in root.findall("./channel/item")[: max(1, page_size)]:
            article = self._normalize_item(item)
            if (
                article is not None
                and article.published_at >= from_date
                and article.published_at <= to_date
            ):
                articles.append(article)
        return articles

    @staticmethod
    def _normalize_item(item: Any) -> Article | None:
        title = clean_text(item.findtext("title"))
        url = clean_text(item.findtext("link"))
        published = clean_text(item.findtext("pubDate"))
        source_element = item.find("source")
        source = normalize_source_name(
            source_element.text if source_element is not None else None
        )
        if not title or not url or not published:
            return None
        suffix = f" - {source}"
        if title.endswith(suffix):
            title = title[: -len(suffix)].strip()

        try:
            published_at = parsedate_to_datetime(published)
            if published_at.tzinfo is None:
                published_at = published_at.replace(tzinfo=timezone.utc)
            published_at = published_at.astimezone(timezone.utc)
            return Article(
                title=title,
                description=clean_text(item.findtext("description")),
                source=source,
                url=url,
                published_at=published_at,
                provider="Google News RSS",
            )
        except (TypeError, ValueError, ValidationError):
            return None
