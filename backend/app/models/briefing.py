from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, HttpUrl, field_validator

from app.models.article import Article

BriefingStatus = Literal["complete", "limited_evidence", "insufficient_evidence"]


class BriefingRequest(BaseModel):
    company: str = Field(min_length=2, max_length=100)

    @field_validator("company", mode="before")
    @classmethod
    def strip_company(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class GeminiCitedNarrative(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    source_urls: list[HttpUrl] = Field(min_length=1, max_length=10)


class GeminiFinding(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    detail: str = Field(min_length=1, max_length=1200)
    source_urls: list[HttpUrl] = Field(min_length=1, max_length=10)


class GeminiRecommendation(BaseModel):
    action: str = Field(min_length=1, max_length=500)
    rationale: str = Field(min_length=1, max_length=1000)
    source_urls: list[HttpUrl] = Field(min_length=1, max_length=10)


class GeminiBriefing(BaseModel):
    executive_summary: GeminiCitedNarrative
    key_developments: list[GeminiFinding] = Field(max_length=6)
    risks_and_uncertainties: list[GeminiFinding] = Field(max_length=6)
    insights: list[GeminiFinding] = Field(max_length=6)
    recommendations: list[GeminiRecommendation] = Field(max_length=6)
    client_questions: list[str] = Field(max_length=8)
    limitations: list[str] = Field(max_length=6)


class SourceReference(BaseModel):
    title: str
    source: str
    url: HttpUrl


class CitedNarrative(BaseModel):
    text: str
    sources: list[SourceReference]


class BriefingFinding(BaseModel):
    title: str
    detail: str
    sources: list[SourceReference]


class BriefingRecommendation(BaseModel):
    action: str
    rationale: str
    sources: list[SourceReference]


class BriefingContent(BaseModel):
    executive_summary: CitedNarrative | None
    key_developments: list[BriefingFinding]
    risks_and_uncertainties: list[BriefingFinding]
    insights: list[BriefingFinding]
    recommendations: list[BriefingRecommendation]
    client_questions: list[str]
    limitations: list[str]


class BriefingResponse(BaseModel):
    company: str
    generated_at: datetime
    status: BriefingStatus
    article_count: int
    warnings: list[str]
    articles: list[Article]
    briefing: BriefingContent | None
