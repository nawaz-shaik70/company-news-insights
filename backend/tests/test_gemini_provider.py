import asyncio
import json
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from google.genai import errors

from app.core.errors import (
    GeminiAuthenticationError,
    GeminiConfigurationError,
    GeminiRateLimitError,
    GeminiResponseError,
    GeminiTimeoutError,
)
from app.models.article import Article
from app.models.briefing import GeminiBriefing, SourceReference
from app.models.follow_up import (
    FollowUpAnswer,
    FollowUpArticle,
    FollowUpTurn,
    GeminiFollowUpAnswer,
)
from app.prompts.briefing import BRIEFING_SYSTEM_INSTRUCTION
from app.prompts.follow_up import FOLLOW_UP_SYSTEM_INSTRUCTION
from app.providers.gemini import GeminiProvider


def article() -> Article:
    return Article(
        title="Acme announces an expansion",
        description="The company will open a new regional office.",
        source="Business Daily",
        url="https://example.com/expansion",
        published_at=datetime(2026, 8, 1, tzinfo=timezone.utc),
    )


def generated_payload(url: str = "https://example.com/expansion") -> dict:
    return {
        "executive_summary": {
            "text": "Acme announced a regional expansion.",
            "source_urls": [url],
        },
        "key_developments": [],
        "risks_and_uncertainties": [],
        "insights": [],
        "recommendations": [],
    }


class FakeInteractions:
    def __init__(self, output: str | None = None, error: Exception | None = None):
        self.output = output
        self.error = error
        self.kwargs = None

    async def create(self, **kwargs):
        self.kwargs = kwargs
        if self.error:
            raise self.error
        return SimpleNamespace(output_text=self.output)


def run_provider(provider: GeminiProvider) -> GeminiBriefing:
    return asyncio.run(provider.generate_briefing("Acme", [article()]))


def run_follow_up(provider: GeminiProvider) -> GeminiFollowUpAnswer:
    source = article()
    follow_up_article = FollowUpArticle(
        title=source.title,
        description=source.description,
        source=source.source,
        url=source.url,
    )
    return asyncio.run(
        provider.answer_follow_up(
            company="Acme",
            question="What should we ask management?",
            articles=[follow_up_article],
            briefing=None,
            history=[
                FollowUpTurn(
                    question="What did we discuss previously?",
                    answer=FollowUpAnswer(
                        text="We discussed execution priorities.",
                        sources=[
                            SourceReference(
                                title="Historical source",
                                source="Historical publisher",
                                url="https://history.example/source",
                            )
                        ],
                    ),
                )
            ],
        )
    )


def test_provider_uses_configured_model_structured_output_and_safe_input() -> None:
    interactions = FakeInteractions(output=json.dumps(generated_payload()))
    provider = GeminiProvider(
        api_key="test-key",
        model="configured-model",
        interactions=interactions,
    )

    result = run_provider(provider)

    assert result.executive_summary.text == "Acme announced a regional expansion."
    assert interactions.kwargs["model"] == "configured-model"
    assert interactions.kwargs["store"] is False
    assert interactions.kwargs["background"] is False
    assert "tools" not in interactions.kwargs
    assert interactions.kwargs["system_instruction"] == BRIEFING_SYSTEM_INSTRUCTION
    assert interactions.kwargs["response_format"] == {
        "type": "text",
        "mime_type": "application/json",
        "schema": GeminiBriefing.model_json_schema(),
    }

    evidence_json = interactions.kwargs["input"].split("\n\nArticles:\n", 1)[1]
    assert interactions.kwargs["input"].startswith(
        "Prepare a material, source-grounded briefing for Acme."
    )
    assert "what changed, why it may matter" in interactions.kwargs["input"]
    assert "what an adviser should validate or monitor" in interactions.kwargs["input"]
    evidence = json.loads(evidence_json)
    assert set(evidence[0]) == {
        "title",
        "description",
        "source",
        "url",
        "published_at",
    }


def test_provider_configures_the_sdk_for_stable_v1(monkeypatch) -> None:
    captured = {}
    interactions = FakeInteractions(output=json.dumps(generated_payload()))

    class FakeAsyncClient:
        def __init__(self) -> None:
            self.interactions = interactions

        async def aclose(self) -> None:
            return None

    class FakeClient:
        def __init__(self, **kwargs) -> None:
            captured.update(kwargs)
            self.aio = FakeAsyncClient()

        def close(self) -> None:
            return None

    monkeypatch.setattr("app.providers.gemini.genai.Client", FakeClient)

    run_provider(GeminiProvider(api_key="test-key", model="configured-model"))

    assert captured["api_key"] == "test-key"
    assert captured["http_options"].api_version == "v1"


def test_provider_uses_structured_stateless_follow_up_request() -> None:
    interactions = FakeInteractions(
        output=json.dumps(
            {
                "text": "Ask management how it will measure execution.",
                "source_urls": ["https://example.com/expansion"],
                "answer_mode": "company",
            }
        )
    )
    provider = GeminiProvider(
        api_key="test-key",
        model="configured-model",
        interactions=interactions,
    )

    result = run_follow_up(provider)

    assert result.text == "Ask management how it will measure execution."
    assert result.answer_mode == "company"
    assert interactions.kwargs["model"] == "configured-model"
    assert interactions.kwargs["store"] is False
    assert interactions.kwargs["background"] is False
    assert interactions.kwargs["system_instruction"] == FOLLOW_UP_SYSTEM_INSTRUCTION
    assert "tools" not in interactions.kwargs
    assert interactions.kwargs["response_format"]["schema"] == (
        GeminiFollowUpAnswer.model_json_schema()
    )
    prompt = interactions.kwargs["input"]
    reporting_json = prompt.split("Retained article reporting:\n", 1)[1].split(
        "\n\nAnswer general questions normally",
        1,
    )[0]
    reporting = json.loads(reporting_json)
    assert set(reporting[0]) == {"title", "description", "url"}
    assert "We discussed execution priorities." in prompt
    assert "https://history.example/source" not in prompt
    assert "never in the answer text" in prompt
    assert "structured source_urls field" in FOLLOW_UP_SYSTEM_INSTRUCTION


def test_provider_rejects_missing_credentials_without_a_request() -> None:
    interactions = FakeInteractions(output=json.dumps(generated_payload()))

    with pytest.raises(GeminiConfigurationError):
        run_provider(
            GeminiProvider(
                api_key=None,
                model="configured-model",
                interactions=interactions,
            )
        )

    assert interactions.kwargs is None


@pytest.mark.parametrize(
    ("error", "expected"),
    [
        (
            errors.ClientError(
                401,
                {"error": {"message": "invalid", "status": "UNAUTHENTICATED"}},
            ),
            GeminiAuthenticationError,
        ),
        (
            errors.ClientError(
                429,
                {
                    "error": {
                        "message": "limited",
                        "status": "RESOURCE_EXHAUSTED",
                    }
                },
            ),
            GeminiRateLimitError,
        ),
    ],
)
def test_provider_maps_api_errors(error: Exception, expected: type[Exception]) -> None:
    provider = GeminiProvider(
        api_key="test-key",
        model="configured-model",
        interactions=FakeInteractions(error=error),
    )

    with pytest.raises(expected):
        run_provider(provider)


def test_provider_maps_timeouts() -> None:
    class SlowInteractions:
        async def create(self, **_kwargs):
            await asyncio.sleep(0.1)

    provider = GeminiProvider(
        api_key="test-key",
        model="configured-model",
        timeout_seconds=0.001,
        interactions=SlowInteractions(),
    )

    with pytest.raises(GeminiTimeoutError):
        run_provider(provider)


def test_provider_rejects_invalid_structured_output() -> None:
    provider = GeminiProvider(
        api_key="test-key",
        model="configured-model",
        interactions=FakeInteractions(output="{}"),
    )

    with pytest.raises(GeminiResponseError):
        run_provider(provider)
