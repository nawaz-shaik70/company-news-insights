import asyncio
from datetime import datetime, timezone

import httpx
import pytest

from app.core.errors import (
    NewsAuthenticationError,
    NewsConfigurationError,
    NewsProviderError,
    NewsRateLimitError,
    NewsTimeoutError,
)
from app.providers.newsapi import NewsAPIProvider


def run_provider(
    handler: httpx.MockTransport,
    api_key: str | None = "test-key",
):
    async def fetch():
        async with httpx.AsyncClient(
            transport=handler,
            base_url="https://newsapi.test",
        ) as client:
            provider = NewsAPIProvider(api_key=api_key, client=client)
            return await provider.fetch_articles(
                company="Acme Corporation",
                from_date=datetime(2026, 7, 1, tzinfo=timezone.utc),
                to_date=datetime(2026, 7, 31, tzinfo=timezone.utc),
                page_size=20,
            )

    return asyncio.run(fetch())


def test_provider_normalizes_articles_and_uses_everything_endpoint() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/v2/everything"
        assert request.url.params["q"] == '"Acme Corporation"'
        assert request.url.params["language"] == "en"
        assert request.url.params["sortBy"] == "publishedAt"
        assert request.url.params["apiKey"] == "test-key"
        return httpx.Response(
            200,
            json={
                "status": "ok",
                "articles": [
                    {
                        "title": "Acme Corporation opens a new office",
                        "description": "The expansion starts this month.",
                        "source": {"name": "Business Daily"},
                        "author": "Reporter",
                        "url": "https://example.com/acme-office",
                        "publishedAt": "2026-07-30T12:00:00Z",
                    },
                    {
                        "title": "[Removed]",
                        "url": "https://example.com/removed",
                        "publishedAt": "2026-07-29T12:00:00Z",
                    },
                ],
            },
        )

    articles = run_provider(httpx.MockTransport(handler))

    assert len(articles) == 1
    assert articles[0].source == "Business Daily"
    assert articles[0].title == "Acme Corporation opens a new office"


def test_provider_rejects_missing_credentials_without_an_http_request() -> None:
    def unexpected_request(_: httpx.Request) -> httpx.Response:
        raise AssertionError("No HTTP request should be made without credentials")

    with pytest.raises(NewsConfigurationError):
        run_provider(httpx.MockTransport(unexpected_request), api_key=None)


@pytest.mark.parametrize(
    ("status_code", "code", "expected_error"),
    [
        (401, "apiKeyInvalid", NewsAuthenticationError),
        (429, "rateLimited", NewsRateLimitError),
        (500, "unexpectedError", NewsProviderError),
    ],
)
def test_provider_maps_newsapi_errors(
    status_code: int,
    code: str,
    expected_error: type[Exception],
) -> None:
    transport = httpx.MockTransport(
        lambda _: httpx.Response(
            status_code,
            json={"status": "error", "code": code, "message": "Provider detail"},
        )
    )

    with pytest.raises(expected_error):
        run_provider(transport)


def test_provider_maps_timeouts() -> None:
    def timeout(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    with pytest.raises(NewsTimeoutError):
        run_provider(httpx.MockTransport(timeout))
