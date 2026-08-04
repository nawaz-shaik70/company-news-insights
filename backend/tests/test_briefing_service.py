import asyncio
from datetime import datetime, timezone

from app.models.article import Article
from app.models.briefing import GeminiBriefing
from app.services.briefing import BriefingService
from app.services.news import NewsCollection


def article(number: int, description: str | None = "Publisher description") -> Article:
    return Article(
        title=f"Acme article {number}",
        description=description,
        source="Business Daily",
        url=f"https://example.com/article-{number}",
        published_at=datetime(2026, 8, number, tzinfo=timezone.utc),
    )


def generated(summary_url: str, finding_urls: list[str] | None = None) -> GeminiBriefing:
    return GeminiBriefing.model_validate(
        {
            "executive_summary": {
                "text": "Acme reported a recent development.",
                "source_urls": [summary_url],
            },
            "key_developments": [
                {
                    "title": "Development",
                    "detail": "A source-supported development.",
                    "source_urls": finding_urls or [summary_url],
                }
            ],
            "risks_and_uncertainties": [],
            "insights": [],
            "recommendations": [],
        }
    )


class FakeNewsService:
    def __init__(
        self,
        articles: list[Article],
        providers_used: list[str] | None = None,
    ) -> None:
        self.articles = articles
        self.providers_used = providers_used or []
        self.kwargs = None

    async def get_company_news(self, company: str, **kwargs) -> NewsCollection:
        self.kwargs = {"company": company, **kwargs}
        return NewsCollection(
            articles=self.articles,
            providers_used=self.providers_used,
        )


class FakeGenerator:
    def __init__(self, result: GeminiBriefing | None = None) -> None:
        self.result = result
        self.calls = []

    async def generate_briefing(
        self,
        company: str,
        articles: list[Article],
    ) -> GeminiBriefing:
        self.calls.append((company, articles))
        assert self.result is not None
        return self.result


def run_service(service: BriefingService):
    return asyncio.run(service.create_briefing("Acme"))


def test_zero_articles_returns_insufficient_evidence_without_gemini() -> None:
    news = FakeNewsService([])
    generator = FakeGenerator()

    response = run_service(BriefingService(news, generator))

    assert response.status == "insufficient_evidence"
    assert response.article_count == 0
    assert response.briefing is None
    assert generator.calls == []
    assert news.kwargs == {"company": "Acme", "days": 30, "limit": 10}


def test_article_titles_without_descriptions_can_support_a_limited_briefing() -> None:
    source_article = article(1, description=None)
    generator = FakeGenerator(generated(str(source_article.url)))

    response = run_service(
        BriefingService(FakeNewsService([source_article]), generator)
    )

    assert response.status == "limited_evidence"
    assert response.article_count == 1
    assert len(generator.calls) == 1


def test_one_or_two_usable_articles_return_limited_evidence() -> None:
    articles = [article(1), article(2)]
    generator = FakeGenerator(generated(str(articles[0].url)))

    response = run_service(BriefingService(FakeNewsService(articles), generator))

    assert response.status == "limited_evidence"
    assert response.briefing is not None
    assert generator.calls[0][1] == articles


def test_three_usable_articles_normally_return_complete() -> None:
    articles = [article(1), article(2), article(3)]
    generator = FakeGenerator(generated(str(articles[0].url)))

    response = run_service(BriefingService(FakeNewsService(articles), generator))

    assert response.status == "complete"


def test_response_reports_only_providers_that_contributed_retained_articles() -> None:
    articles = [article(1), article(2), article(3)]
    generator = FakeGenerator(generated(str(articles[0].url)))

    response = run_service(
        BriefingService(
            FakeNewsService(
                articles,
                providers_used=["Google News RSS", "NewsAPI"],
            ),
            generator,
        )
    )

    assert response.providers_used == ["Google News RSS", "NewsAPI"]


def test_citation_validation_uses_normalized_urls() -> None:
    source_article = Article(
        title="Acme reports revenue growth",
        description="Acme reported higher revenue and updated guidance.",
        source="Business Daily",
        url="https://example.com/results?id=7&utm_source=feed",
        published_at=datetime(2026, 8, 1, tzinfo=timezone.utc),
    )
    result = generated(
        "https://example.com/results?utm_campaign=briefing&id=7#summary"
    )

    response = run_service(
        BriefingService(FakeNewsService([source_article]), FakeGenerator(result))
    )

    assert response.briefing is not None
    assert response.briefing.executive_summary is not None
    assert response.briefing.executive_summary.sources[0].url == source_article.url


def test_invalid_citations_are_removed_without_discarding_valid_items() -> None:
    articles = [article(1), article(2), article(3)]
    invalid_url = "https://fabricated.example/claim"
    result = generated(
        str(articles[0].url),
        finding_urls=[invalid_url, str(articles[1].url)],
    )
    result_data = result.model_dump(mode="json")
    result_data["insights"] = [
        {
            "title": "Unsupported insight",
            "detail": "This should be omitted.",
            "source_urls": [invalid_url],
        }
    ]
    result = GeminiBriefing.model_validate(result_data)

    response = run_service(
        BriefingService(FakeNewsService(articles), FakeGenerator(result))
    )

    assert response.status == "limited_evidence"
    assert response.briefing is not None
    assert len(response.briefing.key_developments) == 1
    assert [str(source.url) for source in response.briefing.key_developments[0].sources] == [
        str(articles[1].url)
    ]
    assert response.briefing.insights == []


def test_all_unsupported_generated_content_returns_safe_limited_response() -> None:
    articles = [article(1), article(2), article(3)]
    result = generated(
        "https://fabricated.example/summary",
        finding_urls=["https://fabricated.example/finding"],
    )

    response = run_service(
        BriefingService(FakeNewsService(articles), FakeGenerator(result))
    )

    assert response.status == "limited_evidence"
    assert response.briefing is None
