import asyncio
from datetime import datetime, timezone

import httpx
import pytest

from app.core.errors import NewsProviderError, NewsTimeoutError
from app.providers.google_news import GoogleNewsProvider


def run_provider(handler: httpx.MockTransport):
    async def fetch():
        async with httpx.AsyncClient(
            transport=handler,
            base_url="https://news.google.test",
        ) as client:
            provider = GoogleNewsProvider(client=client)
            return await provider.fetch_articles(
                company="Acme Corporation",
                from_date=datetime(2026, 7, 1, tzinfo=timezone.utc),
                to_date=datetime(2026, 7, 31, 23, 59, tzinfo=timezone.utc),
                page_size=20,
            )

    return asyncio.run(fetch())


def test_provider_parses_and_normalizes_rss_without_resolving_links() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/rss/search"
        assert request.url.params["q"].startswith('"Acme Corporation"')
        assert request.url.params["ceid"] == "US:en"
        return httpx.Response(
            200,
            text="""
                <rss><channel>
                  <item>
                    <title>Acme &amp; partners expand &lt;b&gt;operations&lt;/b&gt; - Reuters</title>
                    <link>https://news.google.com/rss/articles/example</link>
                    <pubDate>Thu, 30 Jul 2026 12:00:00 GMT</pubDate>
                    <description><![CDATA[<p>Acme expands&nbsp;its network.</p>]]></description>
                    <source url="https://reuters.com">Reuters</source>
                  </item>
                  <item><title>Malformed item</title></item>
                </channel></rss>
            """,
        )

    articles = run_provider(httpx.MockTransport(handler))

    assert len(articles) == 1
    assert articles[0].title == "Acme & partners expand operations"
    assert articles[0].description == "Acme expands its network."
    assert articles[0].source == "Reuters"
    assert articles[0].provider == "Google News RSS"
    assert str(articles[0].url) == "https://news.google.com/rss/articles/example"


def test_provider_rejects_invalid_xml() -> None:
    with pytest.raises(NewsProviderError):
        run_provider(
            httpx.MockTransport(lambda _: httpx.Response(200, text="<not-closed"))
        )


def test_provider_maps_timeouts() -> None:
    def timeout(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    with pytest.raises(NewsTimeoutError):
        run_provider(httpx.MockTransport(timeout))
