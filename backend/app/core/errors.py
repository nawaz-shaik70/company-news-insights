class NewsError(Exception):
    """Base exception for expected news retrieval failures."""


class NewsConfigurationError(NewsError):
    """Raised when NewsAPI is not configured."""


class NewsAuthenticationError(NewsError):
    """Raised when NewsAPI rejects the configured credentials."""


class NewsRateLimitError(NewsError):
    """Raised when NewsAPI reports that its request quota is exhausted."""


class NewsTimeoutError(NewsError):
    """Raised when NewsAPI does not respond within the configured timeout."""


class NewsProviderError(NewsError):
    """Raised for other NewsAPI or network failures."""
