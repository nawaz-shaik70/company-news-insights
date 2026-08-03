import asyncio
from datetime import datetime, timezone

from app.models.article import Article
from app.models.briefing import GeminiBriefing
from app.services.briefing import BriefingService, UNSUPPORTED_CONTENT_WARNING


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
            "client_questions": ["What does this development mean for Acme?"],
            "limitations": [],
        }
    )


class FakeNewsService:
    def __init__(self, articles: list[Article]) -> None:
        self.articles = articles
        self.kwargs = None

    async def get_company_news(self, company: str, **kwargs) -> list[Article]:
        self.kwargs = {"company": company, **kwargs}
        return self.articles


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


def test_articles_without_descriptions_do_not_call_gemini() -> None:
    generator = FakeGenerator()

    response = run_service(
        BriefingService(FakeNewsService([article(1, description=None)]), generator)
    )

    assert response.status == "insufficient_evidence"
    assert response.article_count == 1
    assert generator.calls == []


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
    assert response.warnings == []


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
    assert response.warnings == [UNSUPPORTED_CONTENT_WARNING]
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
    assert UNSUPPORTED_CONTENT_WARNING in response.warnings
    assert "No source-supported generated content remained after validation." in (
        response.warnings
    )
