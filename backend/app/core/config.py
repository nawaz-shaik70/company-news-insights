from functools import lru_cache

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Company News Insights API"
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ]
    news_api_key: SecretStr | None = None
    news_api_base_url: str = "https://newsapi.org"
    news_api_timeout_seconds: float = 5.0
    google_news_enabled: bool = True
    google_news_base_url: str = "https://news.google.com"
    google_news_timeout_seconds: float = 5.0
    gemini_api_key: SecretStr | None = None
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_timeout_seconds: float = 30.0

    model_config = SettingsConfigDict(
        env_file=(".env", "backend/.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


# Settings are immutable during a process, so reading the env once is enough.
@lru_cache
def get_settings() -> Settings:
    return Settings()
