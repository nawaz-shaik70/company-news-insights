from dataclasses import dataclass
from datetime import datetime, timezone
from difflib import SequenceMatcher

from app.core.article_utils import (
    normalize_article,
    normalized_title,
    normalized_words,
)
from app.models.article import Article, ArticleProvider

IGNORED_COMPANY_TERMS = {
    "and",
    "co",
    "company",
    "corp",
    "corporation",
    "group",
    "holdings",
    "inc",
    "llc",
    "ltd",
    "of",
    "plc",
    "the",
}
AMBIGUOUS_COMPANY_NAMES = {
    "apple",
    "ford",
    "gap",
    "meta",
    "square",
    "target",
}

TOPIC_TERMS: dict[str, tuple[str, ...]] = {
    "financial performance": (
        "earnings",
        "revenue",
        "margin",
        "profit",
        "guidance",
        "forecast",
        "financial results",
    ),
    "strategy and growth": (
        "strategy",
        "growth",
        "expansion",
        "new market",
        "investment",
    ),
    "M&A and partnerships": (
        "acquisition",
        "acquire",
        "merger",
        "deal",
        "partnership",
        "joint venture",
    ),
    "leadership": (
        "chief executive",
        "ceo",
        "cfo",
        "leadership",
        "appoints",
        "resigns",
    ),
    "regulation and litigation": (
        "regulation",
        "regulator",
        "lawsuit",
        "litigation",
        "antitrust",
        "investigation",
    ),
    "operations and supply chain": (
        "operations",
        "supply chain",
        "factory",
        "manufacturing",
        "restructuring",
        "layoffs",
    ),
    "customers and pricing": (
        "customer",
        "demand",
        "pricing",
        "price increase",
        "subscription",
    ),
    "competition and technology": (
        "competitor",
        "competition",
        "market share",
        "technology",
        "artificial intelligence",
        " ai ",
        "cloud",
    ),
    "capital allocation": (
        "buyback",
        "dividend",
        "capital allocation",
        "debt",
        "financing",
    ),
    "material risk": (
        "risk",
        "recall",
        "breach",
        "cyberattack",
        "esg",
        "emissions",
    ),
}

NEGATIVE_TERMS: dict[str, int] = {
    "affiliate": -24,
    "auction": -24,
    "best price": -20,
    "coupon": -26,
    "deal of the day": -24,
    "discount code": -26,
    "for sale": -18,
    "hands on": -22,
    "history of": -18,
    "how to": -26,
    "market roundup": -18,
    "price drop": -20,
    "promo code": -26,
    "review": -32,
    "shopping": -18,
    "used": -20,
    "where to buy": -22,
}

EXACT_TITLE_WEIGHT = 24
EXACT_DESCRIPTION_WEIGHT = 12
ALL_COMPANY_TOKENS_TITLE_WEIGHT = 14
BUSINESS_TOPIC_WEIGHT = 6
MAX_TOPIC_SCORE = 24
DESCRIPTION_WEIGHT = 4
RECENCY_WEIGHT = 10
MINIMUM_RELEVANCE_SCORE = 8
NEAR_DUPLICATE_THRESHOLD = 0.90
STORY_CLUSTER_THRESHOLD = 0.72
MAX_PER_PROVIDER = 5
MAX_PER_STORY_CLUSTER = 2


@dataclass(frozen=True)
class ScoredArticle:
    article: Article
    relevance_score: int
    matched_topics: tuple[str, ...]
    normalized_title: str
    normalized_url: str


def select_articles(
    articles: list[Article],
    company: str,
    limit: int,
    now: datetime | None = None,
) -> list[Article]:
    # Selection runs in three passes: relevance, duplicate removal, then diversity.
    selection_time = now or datetime.now(timezone.utc)
    scored: list[ScoredArticle] = []
    for article in articles:
        normalized = normalize_article(article)
        if normalized is None or not is_company_relevant(normalized, company):
            continue
        candidate = score_article(normalized, company, selection_time)
        if candidate.relevance_score >= MINIMUM_RELEVANCE_SCORE:
            scored.append(candidate)

    deduplicated = deduplicate_articles(scored)
    selected = diversify_articles(deduplicated, limit)
    return [candidate.article for candidate in selected]


def is_company_relevant(article: Article, company: str) -> bool:
    company_words = [
        word
        for word in normalized_words(company)
        if word not in IGNORED_COMPANY_TERMS
    ]
    if not company_words:
        company_words = normalized_words(company)
    if not company_words:
        return False

    title_words = set(normalized_words(article.title))
    text_words = set(
        normalized_words(f"{article.title} {article.description or ''}")
    )
    text = f" {normalized_title(article.title)} {normalized_title(article.description or '')} "
    phrase = " ".join(company_words)
    matched_count = sum(word in text_words for word in company_words)
    topics = matched_topics(article)

    # Names like Apple or Target need a business topic match to avoid unrelated stories.
    if len(company_words) == 1 and company_words[0] in AMBIGUOUS_COMPANY_NAMES:
        return company_words[0] in text_words and bool(topics)
    if f" {phrase} " in text:
        return True
    if all(word in text_words for word in company_words):
        return True
    required = max(2, (len(company_words) + 1) // 2)
    return matched_count >= required and bool(topics) and bool(title_words & set(company_words))


def matched_topics(article: Article) -> tuple[str, ...]:
    text = f" {normalized_title(article.title)} {normalized_title(article.description or '')} "
    return tuple(
        topic
        for topic, terms in TOPIC_TERMS.items()
        if any(term in text for term in terms)
    )


def score_article(
    article: Article,
    company: str,
    now: datetime,
) -> ScoredArticle:
    company_words = [
        word
        for word in normalized_words(company)
        if word not in IGNORED_COMPANY_TERMS
    ] or normalized_words(company)
    phrase = " ".join(company_words)
    title = normalized_title(article.title)
    description = normalized_title(article.description or "")
    title_text = f" {title} "
    description_text = f" {description} "
    topics = matched_topics(article)

    score = 0
    if f" {phrase} " in title_text:
        score += EXACT_TITLE_WEIGHT
    if f" {phrase} " in description_text:
        score += EXACT_DESCRIPTION_WEIGHT
    if company_words and all(word in set(title.split()) for word in company_words):
        score += ALL_COMPANY_TOKENS_TITLE_WEIGHT
    score += min(len(topics) * BUSINESS_TOPIC_WEIGHT, MAX_TOPIC_SCORE)
    if article.description and len(article.description) >= 80:
        score += DESCRIPTION_WEIGHT

    # Newer stories receive a small boost, but relevance still carries most of the score.
    age_days = max(0, (now - article.published_at).days)
    score += max(0, RECENCY_WEIGHT - min(age_days, RECENCY_WEIGHT))

    combined = f" {title} {description} "
    score += sum(weight for term, weight in NEGATIVE_TERMS.items() if term in combined)

    return ScoredArticle(
        article=article,
        relevance_score=score,
        matched_topics=topics,
        normalized_title=title,
        normalized_url=str(article.url),
    )


def deduplicate_articles(articles: list[ScoredArticle]) -> list[ScoredArticle]:
    # Keep the strongest copy when providers publish near-identical headlines.
    ordered = sorted(articles, key=_strength_key, reverse=True)
    unique: list[ScoredArticle] = []
    for candidate in ordered:
        if any(
            candidate.normalized_url == existing.normalized_url
            or candidate.normalized_title == existing.normalized_title
            or SequenceMatcher(
                None,
                candidate.normalized_title,
                existing.normalized_title,
            ).ratio()
            >= NEAR_DUPLICATE_THRESHOLD
            for existing in unique
        ):
            continue
        unique.append(candidate)
    return unique


def diversify_articles(
    articles: list[ScoredArticle],
    limit: int,
) -> list[ScoredArticle]:
    remaining = list(articles)
    selected: list[ScoredArticle] = []
    provider_counts: dict[ArticleProvider, int] = {}
    selected_sources: set[str] = set()
    selected_topics: set[str] = set()
    multiple_providers = len({item.article.provider for item in articles}) > 1

    # Small bonuses spread results across providers, publishers, and business topics.
    while remaining and len(selected) < limit:
        eligible = [
            item
            for item in remaining
            if not (
                multiple_providers
                and provider_counts.get(item.article.provider, 0) >= MAX_PER_PROVIDER
            )
            and _story_cluster_count(item, selected) < MAX_PER_STORY_CLUSTER
        ]
        if not eligible:
            break
        chosen = max(
            eligible,
            key=lambda item: (
                item.relevance_score
                + (2 if item.article.provider not in provider_counts else 0)
                + (2 if item.article.source not in selected_sources else 0)
                + (2 if set(item.matched_topics) - selected_topics else 0),
                *_strength_key(item),
            ),
        )
        remaining.remove(chosen)
        selected.append(chosen)
        provider_counts[chosen.article.provider] = (
            provider_counts.get(chosen.article.provider, 0) + 1
        )
        selected_sources.add(chosen.article.source)
        selected_topics.update(chosen.matched_topics)

    if len(selected) < limit:
        for candidate in sorted(remaining, key=_strength_key, reverse=True):
            if _story_cluster_count(candidate, selected) >= MAX_PER_STORY_CLUSTER:
                continue
            selected.append(candidate)
            if len(selected) == limit:
                break
    return selected


def _story_cluster_count(
    candidate: ScoredArticle,
    selected: list[ScoredArticle],
) -> int:
    return sum(
        SequenceMatcher(
            None,
            candidate.normalized_title,
            existing.normalized_title,
        ).ratio()
        >= STORY_CLUSTER_THRESHOLD
        for existing in selected
    )


def _strength_key(candidate: ScoredArticle) -> tuple:
    return (
        candidate.relevance_score,
        candidate.article.published_at,
        len(candidate.article.description or ""),
        0 if "news.google.com" in candidate.normalized_url else 1,
        1 if candidate.article.source != "Unknown source" else 0,
    )
