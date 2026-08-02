from datetime import datetime

from pydantic import BaseModel, HttpUrl


class Article(BaseModel):
    title: str
    description: str | None = None
    source: str
    author: str | None = None
    url: HttpUrl
    published_at: datetime
