import re
from datetime import datetime, timedelta, timezone
from typing import Protocol
from urllib.parse import urlsplit, urlunsplit

from app.models.article import Article

IGNORED_COMPANY_TERMS = {
    "and",
    "company",
    "corp",
    "corporation",
    "inc",
    "llc",
    "ltd",
    "plc",
    "the",
}


class NewsProvider(Protocol):
    async def fetch_articles(
        self,
        company: str,
        from_date: datetime,
        to_date: datetime,
        page_size: int,
    ) -> list[Article]: ...


class NewsService:
    def __init__(self, provider: NewsProvider) -> None:
        self._provider = provider

    async def get_company_news(
        self,
        company: str,
        days: int = 30,
        limit: int = 10,
    ) -> list[Article]:
        now = datetime.now(timezone.utc)
        candidates = await self._provider.fetch_articles(
            company=company,
            from_date=now - timedelta(days=days),
            to_date=now,
            page_size=min(max(limit * 3, 20), 100),
        )

        relevant = [
            article
            for article in candidates
            if self._is_relevant(article=article, company=company)
        ]
        deduplicated = self._deduplicate(relevant)
        deduplicated.sort(key=lambda article: article.published_at, reverse=True)
        return deduplicated[:limit]

    @staticmethod
    def _is_relevant(article: Article, company: str) -> bool:
        company_words = NewsService._words(company)
        meaningful_terms = [
            word for word in company_words if word not in IGNORED_COMPANY_TERMS
        ]
        if not meaningful_terms:
            meaningful_terms = company_words

        article_words = set(
            NewsService._words(f"{article.title} {article.description or ''}")
        )
        return bool(meaningful_terms) and all(
            term in article_words for term in meaningful_terms
        )

    @staticmethod
    def _deduplicate(articles: list[Article]) -> list[Article]:
        unique: list[Article] = []
        seen_urls: set[str] = set()
        seen_titles: set[str] = set()

        for article in articles:
            canonical_url = NewsService._canonical_url(str(article.url))
            normalized_title = " ".join(NewsService._words(article.title))
            if canonical_url in seen_urls or normalized_title in seen_titles:
                continue
            seen_urls.add(canonical_url)
            seen_titles.add(normalized_title)
            unique.append(article)
        return unique

    @staticmethod
    def _canonical_url(url: str) -> str:
        parsed = urlsplit(url)
        return urlunsplit(
            (parsed.scheme.lower(), parsed.netloc.lower(), parsed.path.rstrip("/"), "", "")
        )

    @staticmethod
    def _words(value: str) -> list[str]:
        return re.findall(r"[a-z0-9]+", value.lower())
