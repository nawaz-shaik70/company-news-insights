from types import SimpleNamespace

from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.api.news import get_news_service
from app.core.errors import NewsTimeoutError
from app.main import app
from app.services.news import NewsCollection

client = TestClient(app)


class FakeNewsService:
    def __init__(self, result=None, error: Exception | None = None) -> None:
        self.result = result if result is not None else []
        self.error = error

    async def get_company_news(self, *_args, **_kwargs):
        if self.error:
            raise self.error
        return NewsCollection(articles=self.result, providers_used=[])


def test_news_endpoint_returns_200_with_empty_articles() -> None:
    app.dependency_overrides[get_news_service] = lambda: FakeNewsService()
    try:
        response = client.get("/api/news", params={"company": "Acme Corporation"})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {
        "company": "Acme Corporation",
        "article_count": 0,
        "articles": [],
    }


def test_news_endpoint_maps_provider_timeout() -> None:
    app.dependency_overrides[get_news_service] = lambda: FakeNewsService(
        error=NewsTimeoutError("NewsAPI request timed out.")
    )
    try:
        response = client.get("/api/news", params={"company": "Acme Corporation"})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 504
    assert response.json() == {"detail": "NewsAPI request timed out."}


def test_newsapi_is_optional_while_keyless_providers_remain_enabled() -> None:
    settings = SimpleNamespace(
        news_api_key=None,
        news_api_base_url="https://newsapi.test",
        news_api_timeout_seconds=5,
        google_news_enabled=True,
        google_news_base_url="https://google.test",
        google_news_timeout_seconds=5,
    )

    service = get_news_service(settings)

    assert [provider.name for provider in service._providers] == [
        "Google News RSS",
    ]

    settings.news_api_key = SecretStr("configured-key")
    service = get_news_service(settings)
    assert [provider.name for provider in service._providers] == [
        "NewsAPI",
        "Google News RSS",
    ]
