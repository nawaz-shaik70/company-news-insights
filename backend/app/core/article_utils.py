import html
import re
from datetime import datetime, timezone
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from app.models.article import Article

HTML_TAG_PATTERN = re.compile(r"<[^>]+>")
WHITESPACE_PATTERN = re.compile(r"\s+")
TRACKING_PARAMETERS = {
    "fbclid",
    "gclid",
    "ref",
    "utm_campaign",
    "utm_content",
    "utm_medium",
    "utm_source",
    "utm_term",
}


def clean_text(value: object | None) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str):
        return None
    without_tags = HTML_TAG_PATTERN.sub(" ", html.unescape(value))
    cleaned = WHITESPACE_PATTERN.sub(" ", without_tags).strip()
    return cleaned or None


def normalize_source_name(value: object | None) -> str:
    return clean_text(value) or "Unknown source"


def normalize_url(value: str) -> str | None:
    try:
        parsed = urlsplit(value.strip())
    except ValueError:
        return None
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc:
        return None

    # Tracking parameters would make the same story look like different URLs.
    query = urlencode(
        [
            (key, item)
            for key, item in parse_qsl(parsed.query, keep_blank_values=True)
            if key.lower() not in TRACKING_PARAMETERS
        ],
        doseq=True,
    )
    path = parsed.path.rstrip("/")
    return urlunsplit(
        (
            parsed.scheme.lower(),
            parsed.netloc.lower(),
            path,
            query,
            "",
        )
    )


def normalize_article(article: Article) -> Article | None:
    title = clean_text(article.title)
    url = normalize_url(str(article.url))
    if not title or not url:
        return None

    # Provider timestamps are normalized before recency scoring and comparisons.
    published_at = article.published_at
    if published_at.tzinfo is None:
        published_at = published_at.replace(tzinfo=timezone.utc)
    else:
        published_at = published_at.astimezone(timezone.utc)

    return Article(
        title=title,
        description=clean_text(article.description),
        source=normalize_source_name(article.source),
        url=url,
        published_at=published_at,
        provider=article.provider,
    )


def normalized_words(value: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", html.unescape(value).lower())


def normalized_title(value: str) -> str:
    return " ".join(normalized_words(value))


def ensure_aware(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)
