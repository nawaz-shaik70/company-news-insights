from datetime import datetime
from typing import Literal

from pydantic import BaseModel, HttpUrl

ArticleProvider = Literal["NewsAPI", "Google News RSS"]


class Article(BaseModel):
    title: str
    description: str | None = None
    source: str
    url: HttpUrl
    published_at: datetime
    provider: ArticleProvider = "NewsAPI"
