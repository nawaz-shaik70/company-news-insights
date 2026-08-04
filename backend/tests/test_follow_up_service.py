import asyncio
from app.models.follow_up import (
    FollowUpArticle,
    FollowUpRequest,
    GeminiFollowUpAnswer,
)
from app.services.follow_up import FollowUpService, LIMITED_SUPPORT_ANSWER


def article(number: int = 1) -> FollowUpArticle:
    return FollowUpArticle(
        title=f"Acme article {number}",
        description="Acme announced a commercially relevant development.",
        source="Business Daily",
        url=f"https://example.com/article-{number}",
    )


def request_with(articles: list[FollowUpArticle]) -> FollowUpRequest:
    return FollowUpRequest(
        company="Acme",
        question="What should we ask management?",
        articles=articles,
        briefing=None,
    )


class FakeGenerator:
    def __init__(self, result: GeminiFollowUpAnswer | None = None) -> None:
        self.result = result
        self.calls = []

    async def answer_follow_up(self, **kwargs) -> GeminiFollowUpAnswer:
        self.calls.append(kwargs)
        assert self.result is not None
        return self.result


def run_service(service: FollowUpService, request: FollowUpRequest):
    return asyncio.run(service.answer_question(request))


def test_general_question_without_articles_uses_gemini_and_needs_no_citations() -> None:
    generator = FakeGenerator(
        GeminiFollowUpAnswer(
            text="EBITDA is earnings before interest, taxes, depreciation, and amortization.",
            source_urls=[],
            answer_mode="general",
        )
    )

    response = run_service(FollowUpService(generator), request_with([]))

    assert response.answer.text.startswith("EBITDA is earnings before")
    assert response.answer.sources == []
    assert len(generator.calls) == 1
    assert generator.calls[0]["articles"] == []


def test_valid_citations_are_returned_as_canonical_sources() -> None:
    articles = [article(1), article(2)]
    generator = FakeGenerator(
        GeminiFollowUpAnswer(
            text="Management should clarify execution priorities.",
            source_urls=[articles[1].url, articles[1].url],
            answer_mode="company",
        )
    )

    response = run_service(FollowUpService(generator), request_with(articles))

    assert response.answer.text == "Management should clarify execution priorities."
    assert len(response.answer.sources) == 1
    assert response.answer.sources[0].title == articles[1].title
    assert response.answer.sources[0].source == articles[1].source
    assert response.answer.sources[0].url == articles[1].url
    assert generator.calls[0]["articles"] == articles


def test_unsupported_citations_are_removed_when_valid_sources_remain() -> None:
    articles = [article(1)]
    generator = FakeGenerator(
        GeminiFollowUpAnswer(
            text="A source-grounded answer.",
            source_urls=[
                "https://fabricated.example/claim",
                articles[0].url,
            ],
            answer_mode="company",
        )
    )

    response = run_service(FollowUpService(generator), request_with(articles))

    assert [str(source.url) for source in response.answer.sources] == [
        str(articles[0].url)
    ]


def test_no_valid_citations_replace_generated_text_with_safe_answer() -> None:
    articles = [article(1)]
    generator = FakeGenerator(
        GeminiFollowUpAnswer(
            text="An unsupported generated answer.",
            source_urls=["https://fabricated.example/claim"],
            answer_mode="company",
        )
    )

    response = run_service(FollowUpService(generator), request_with(articles))

    assert response.answer.text == LIMITED_SUPPORT_ANSWER
    assert response.answer.sources == []


def test_follow_up_citations_match_after_tracking_parameters_are_removed() -> None:
    source_article = FollowUpArticle(
        title="Acme reports revenue growth",
        description="Acme reported higher revenue.",
        source="Business Daily",
        url="https://example.com/results?id=7&utm_source=feed",
    )
    generator = FakeGenerator(
        GeminiFollowUpAnswer(
            text="Management should discuss the updated outlook.",
            source_urls=[
                "https://example.com/results?utm_campaign=answer&id=7#details"
            ],
            answer_mode="mixed",
        )
    )

    response = run_service(
        FollowUpService(generator),
        request_with([source_article]),
    )

    assert response.answer.text == "Management should discuss the updated outlook."
    assert response.answer.sources[0].url == source_article.url


def test_raw_and_markdown_urls_are_removed_from_answer_text() -> None:
    articles = [article(1)]
    generator = FakeGenerator(
        GeminiFollowUpAnswer(
            text=(
                "Acme announced an update "
                "(https://news.google.com/rss/articles/very-long-url). "
                "See [the retained source](https://example.com/article-1)."
            ),
            source_urls=[articles[0].url],
            answer_mode="company",
        )
    )

    response = run_service(FollowUpService(generator), request_with(articles))

    assert "http" not in response.answer.text
    assert response.answer.text == "Acme announced an update. See the retained source."
    assert response.answer.sources[0].url == articles[0].url
