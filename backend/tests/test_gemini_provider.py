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
from app.models.briefing import GeminiBriefing
from app.providers.gemini import GeminiProvider


def article() -> Article:
    return Article(
        title="Acme announces an expansion",
        description="The company will open a new regional office.",
        source="Business Daily",
        author="Author must not be sent",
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
        "client_questions": ["What outcomes does Acme expect from the expansion?"],
        "limitations": ["Only publisher descriptions were available."],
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
    assert interactions.kwargs["response_format"] == {
        "type": "text",
        "mime_type": "application/json",
        "schema": GeminiBriefing.model_json_schema(),
    }

    evidence_json = interactions.kwargs["input"].split("evidence:\n", 1)[1]
    evidence = json.loads(evidence_json)
    assert set(evidence[0]) == {
        "title",
        "description",
        "source",
        "url",
        "published_at",
    }
    assert "Author must not be sent" not in interactions.kwargs["input"]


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
