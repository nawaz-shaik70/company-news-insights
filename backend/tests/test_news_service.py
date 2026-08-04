import asyncio
from datetime import datetime, timezone

import pytest

from app.core.errors import NewsProviderError
from app.models.article import Article, ArticleProvider
from app.services.news import NewsService


class FakeProvider:
    fetch_limit = 20

    def __init__(
        self,
        name: ArticleProvider,
        articles: list[Article] | None = None,
        error: Exception | None = None,
    ) -> None:
        self.name = name
        self.articles = articles or []
        self.error = error
        self.calls = []

    async def fetch_articles(self, **kwargs) -> list[Article]:
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        return self.articles


def article(
    title: str,
    url: str,
    published_at: str,
    provider: ArticleProvider = "NewsAPI",
    description: str | None = "A detailed business update about strategy and growth.",
    source: str = "Test Source",
) -> Article:
    return Article(
        title=title,
        description=description,
        source=source,
        url=url,
        published_at=published_at,
        provider=provider,
    )


def test_service_combines_filters_deduplicates_and_ranks_articles() -> None:
    newsapi = FakeProvider(
        "NewsAPI",
        [
            article(
                "Acme launches a growth initiative",
                "https://example.com/product?utm_source=email&id=4",
                "2026-08-02T12:00:00Z",
            ),
            article(
                "Unrelated market update",
                "https://example.com/market",
                "2026-08-02T13:00:00Z",
            ),
        ],
    )
    google = FakeProvider(
        "Google News RSS",
        [
            article(
                "Acme launches a growth initiative",
                "https://example.com/product?id=4&utm_campaign=news",
                "2026-08-03T12:00:00Z",
                provider="Google News RSS",
                description="A more complete description of Acme's growth strategy and customer expansion.",
            ),
            article(
                "Acme announces an acquisition",
                "https://example.com/acquisition",
                "2026-08-03T13:00:00Z",
                provider="Google News RSS",
            ),
        ],
    )

    collection = asyncio.run(
        NewsService([newsapi, google]).get_company_news("Acme Corporation", limit=10)
    )

    assert [result.title for result in collection.articles] == [
        "Acme launches a growth initiative",
        "Acme announces an acquisition",
    ]
    assert str(collection.articles[0].url) == "https://example.com/product?id=4"
    assert collection.providers_used == ["Google News RSS"]
    assert newsapi.calls[0]["page_size"] == 20
    assert google.calls[0]["page_size"] == 20


def test_one_provider_failure_does_not_discard_other_provider_results() -> None:
    failed = FakeProvider("NewsAPI", error=NewsProviderError("private detail"))
    successful = FakeProvider(
        "Google News RSS",
        [
            article(
                "Acme reports revenue growth",
                "https://example.com/results",
                "2026-08-03T13:00:00Z",
                provider="Google News RSS",
            )
        ],
    )

    collection = asyncio.run(
        NewsService([failed, successful]).get_company_news("Acme")
    )

    assert len(collection.articles) == 1
    assert collection.providers_used == ["Google News RSS"]


def test_service_starts_all_provider_requests_concurrently() -> None:
    started = 0
    all_started = asyncio.Event()

    class CoordinatedProvider(FakeProvider):
        async def fetch_articles(self, **kwargs) -> list[Article]:
            nonlocal started
            started += 1
            if started == 2:
                all_started.set()
            await asyncio.wait_for(all_started.wait(), timeout=0.2)
            return self.articles

    headlines = [
        "Acme reports quarterly earnings growth",
        "Acme names a new chief executive",
        "Acme opens a new manufacturing facility",
    ]
    providers = [
        CoordinatedProvider(
            name,
            [
                article(
                    headlines[index - 1],
                    f"https://example.com/{index}",
                    "2026-08-03T13:00:00Z",
                    provider=name,
                )
            ],
        )
        for index, name in enumerate(
            ("NewsAPI", "Google News RSS"),
            start=1,
        )
    ]

    collection = asyncio.run(NewsService(providers).get_company_news("Acme"))

    assert started == 2
    assert len(collection.articles) == 2


def test_service_fails_when_every_provider_fails() -> None:
    providers = [
        FakeProvider("NewsAPI", error=NewsProviderError("one")),
        FakeProvider("Google News RSS", error=NewsProviderError("two")),
    ]

    with pytest.raises(NewsProviderError, match="All enabled news providers failed"):
        asyncio.run(NewsService(providers).get_company_news("Acme"))


def test_service_fails_when_no_usable_articles_remain() -> None:
    provider = FakeProvider(
        "Google News RSS",
        [
            article(
                "Unrelated market update",
                "https://example.com/market",
                "2026-08-03T13:00:00Z",
                provider="Google News RSS",
            )
        ],
    )

    with pytest.raises(NewsProviderError, match="No usable company news"):
        asyncio.run(NewsService([provider]).get_company_news("Acme Corporation"))
