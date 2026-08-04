from typing import Literal

from pydantic import BaseModel, Field, HttpUrl, field_validator, model_validator

from app.models.briefing import BriefingContent, SourceReference

MAX_CONTEXT_CHARACTERS = 30_000


class FollowUpArticle(BaseModel):
    title: str = Field(min_length=1, max_length=500)
    description: str | None = Field(max_length=2000)
    source: str = Field(min_length=1, max_length=200)
    url: HttpUrl


class FollowUpAnswer(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    sources: list[SourceReference] = Field(default_factory=list, max_length=5)


class FollowUpTurn(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    answer: FollowUpAnswer

    @field_validator("question", mode="before")
    @classmethod
    def strip_question(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class FollowUpRequest(BaseModel):
    company: str = Field(min_length=2, max_length=100)
    question: str = Field(min_length=1, max_length=500)
    articles: list[FollowUpArticle] = Field(max_length=10)
    briefing: BriefingContent | None
    history: list[FollowUpTurn] = Field(default_factory=list, max_length=6)

    @field_validator("company", "question", mode="before")
    @classmethod
    def strip_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    # The cap prevents an oversized browser history from becoming a huge model prompt.
    @model_validator(mode="after")
    def limit_context_size(self) -> "FollowUpRequest":
        context_characters = sum(
            len(article.title)
            + len(article.description or "")
            + len(article.source)
            + len(str(article.url))
            for article in self.articles
        )
        if self.briefing is not None:
            context_characters += len(self.briefing.model_dump_json())
        context_characters += sum(
            len(turn.question) + len(turn.answer.text)
            for turn in self.history
        )
        if context_characters > MAX_CONTEXT_CHARACTERS:
            raise ValueError("Follow-up context is too large.")
        return self


class GeminiFollowUpAnswer(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    source_urls: list[HttpUrl] = Field(default_factory=list, max_length=5)
    answer_mode: Literal["general", "company", "mixed"]


class FollowUpResponse(BaseModel):
    answer: FollowUpAnswer
