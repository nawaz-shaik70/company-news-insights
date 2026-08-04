from datetime import datetime, timezone

from app.core.article_utils import clean_text, normalize_url
from app.models.article import Article, ArticleProvider
from app.services.article_selection import is_company_relevant, select_articles

NOW = datetime(2026, 8, 3, 15, tzinfo=timezone.utc)


def article(
    title: str,
    url: str,
    provider: ArticleProvider = "NewsAPI",
    description: str = "Business strategy, revenue growth, customers, and operations.",
    source: str = "Publisher",
) -> Article:
    return Article(
        title=title,
        description=description,
        source=source,
        url=url,
        published_at=NOW,
        provider=provider,
    )


def test_text_and_url_normalization_preserve_meaningful_query_parameters() -> None:
    assert clean_text(" <b>Acme&nbsp;growth</b>   update ") == "Acme growth update"
    assert normalize_url(
        "HTTPS://Example.COM/story/?id=42&utm_source=email&fbclid=abc#section"
    ) == "https://example.com/story?id=42"


def test_relevance_handles_ambiguous_and_multi_word_company_names() -> None:
    assert not is_company_relevant(
        article(
            "Apple pie recipe for summer",
            "https://example.com/recipe",
            description="A guide to baking fruit desserts at home.",
        ),
        "Apple",
    )
    assert is_company_relevant(
        article(
            "Apple reports higher revenue and updates guidance",
            "https://example.com/apple-results",
        ),
        "Apple",
    )
    assert is_company_relevant(
        article(
            "Bank of America outlines a new growth strategy",
            "https://example.com/bank-strategy",
        ),
        "Bank of America Corporation",
    )


def test_deduplication_handles_urls_titles_and_near_duplicate_headlines() -> None:
    candidates = [
        article(
            "Acme reports record quarterly revenue growth",
            "https://example.com/results?utm_source=a&id=7",
            provider="NewsAPI",
        ),
        article(
            "Acme reports record quarterly revenue growth",
            "https://example.com/results?id=7&utm_campaign=b",
            provider="Google News RSS",
        ),
        article(
            "Acme reports record quarterly revenue growth today",
            "https://another.example/results",
            provider="Google News RSS",
        ),
        article(
            "Acme revenue guidance rises as European demand improves",
            "https://example.com/guidance",
            provider="NewsAPI",
        ),
    ]

    retained = select_articles(candidates, "Acme", limit=10, now=NOW)

    assert len(retained) == 2
    assert {item.title for item in retained} == {
        "Acme reports record quarterly revenue growth",
        "Acme revenue guidance rises as European demand improves",
    }


def test_negative_content_is_deprioritized_and_provider_diversity_is_bounded() -> None:
    distinct_newsapi_headlines = [
        "Acme revenue beats quarterly guidance",
        "Acme expands operations into Brazil",
        "Acme names a new chief financial officer",
        "Acme restructures its global supply chain",
        "Acme faces a new antitrust investigation",
        "Acme raises subscription pricing for customers",
        "Acme increases cloud technology investment",
    ]
    candidates = [
        article(
            headline,
            f"https://newsapi.example/{index}",
            provider="NewsAPI",
            source=f"Publisher {index}",
        )
        for index, headline in enumerate(distinct_newsapi_headlines)
    ]
    candidates.extend(
        [
            article(
                "Acme announces a material supply chain partnership",
                "https://google.example/partnership",
                provider="Google News RSS",
                source="Other Publisher",
            ),
            article(
                "Acme coupon and shopping discount code review",
                "https://google.example/coupon",
                provider="Google News RSS",
                description="Where to buy Acme with the best price and coupon.",
            ),
        ]
    )

    retained = select_articles(candidates, "Acme", limit=6, now=NOW)

    assert len(retained) == 6
    assert sum(item.provider == "NewsAPI" for item in retained) == 5
    assert any(item.provider == "Google News RSS" for item in retained)
    assert all("coupon" not in item.title.lower() for item in retained)


def test_story_diversity_keeps_at_most_two_similar_event_articles() -> None:
    candidates = [
        article(
            title,
            f"https://example.com/cloud-deal-{index}",
            provider=provider,
        )
        for index, (title, provider) in enumerate(
            [
                (
                    "Acme cloud acquisition expands enterprise strategy",
                    "NewsAPI",
                ),
                (
                    "Acme cloud acquisition strengthens enterprise growth",
                    "Google News RSS",
                ),
                (
                    "Acme cloud acquisition advances enterprise operations",
                    "NewsAPI",
                ),
            ]
        )
    ]

    retained = select_articles(candidates, "Acme", limit=10, now=NOW)

    assert len(retained) == 2
