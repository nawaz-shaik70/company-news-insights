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


class GeminiError(Exception):
    """Base exception for expected Gemini failures."""


class GeminiConfigurationError(GeminiError):
    """Raised when Gemini is not configured."""


class GeminiAuthenticationError(GeminiError):
    """Raised when Gemini rejects the configured credentials."""


class GeminiRateLimitError(GeminiError):
    """Raised when Gemini reports that its request quota is exhausted."""


class GeminiTimeoutError(GeminiError):
    """Raised when Gemini does not respond within the configured timeout."""


class GeminiResponseError(GeminiError):
    """Raised when Gemini returns an unusable structured response."""


class GeminiProviderError(GeminiError):
    """Raised for other Gemini service or network failures."""
