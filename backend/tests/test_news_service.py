import asyncio
from datetime import datetime, timezone

from app.models.article import Article
from app.services.news import NewsService


class FakeProvider:
    def __init__(self, articles: list[Article]) -> None:
        self.articles = articles

    async def fetch_articles(self, **_kwargs) -> list[Article]:
        return self.articles


def article(title: str, url: str, published_at: str) -> Article:
    return Article(
        title=title,
        description=None,
        source="Test Source",
        url=url,
        published_at=published_at,
    )


def test_service_filters_deduplicates_and_sorts_articles() -> None:
    provider = FakeProvider(
        [
            article(
                "Acme launches a product",
                "https://example.com/product?tracking=1",
                "2026-07-29T12:00:00Z",
            ),
            article(
                "Acme launches a product",
                "https://example.com/product?tracking=2",
                "2026-07-30T12:00:00Z",
            ),
            article(
                "Acme announces an acquisition",
                "https://example.com/acquisition",
                "2026-07-31T12:00:00Z",
            ),
            article(
                "Unrelated market update",
                "https://example.com/market",
                "2026-07-31T13:00:00Z",
            ),
        ]
    )

    results = asyncio.run(
        NewsService(provider).get_company_news("Acme Corporation", limit=10)
    )

    assert [result.title for result in results] == [
        "Acme announces an acquisition",
        "Acme launches a product",
    ]


def test_service_returns_an_empty_list_when_nothing_is_relevant() -> None:
    provider = FakeProvider(
        [
            article(
                "Unrelated market update",
                "https://example.com/market",
                "2026-07-31T13:00:00Z",
            )
        ]
    )

    results = asyncio.run(NewsService(provider).get_company_news("Acme Corporation"))

    assert results == []
