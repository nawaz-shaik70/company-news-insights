import re
from typing import Protocol

from app.core.article_utils import normalize_url
from app.models.briefing import BriefingContent, SourceReference
from app.models.follow_up import (
    FollowUpAnswer,
    FollowUpArticle,
    FollowUpRequest,
    FollowUpResponse,
    FollowUpTurn,
    GeminiFollowUpAnswer,
)

LIMITED_SUPPORT_ANSWER = (
    "Recent reporting does not provide enough visibility to answer that "
    "confidently. This should be validated directly with management."
)

MARKDOWN_LINK_PATTERN = re.compile(
    r"\[([^\]]+)\]\(https?://[^\s)]+\)",
    re.IGNORECASE,
)
PARENTHETICAL_URL_PATTERN = re.compile(
    r"\(\s*https?://[^)]*\)",
    re.IGNORECASE,
)
RAW_URL_PATTERN = re.compile(r"https?://\S+", re.IGNORECASE)


class FollowUpGenerator(Protocol):
    async def answer_follow_up(
        self,
        company: str,
        question: str,
        articles: list[FollowUpArticle],
        briefing: BriefingContent | None,
        history: list[FollowUpTurn],
    ) -> GeminiFollowUpAnswer: ...


class FollowUpService:
    def __init__(self, generator: FollowUpGenerator) -> None:
        self._generator = generator

    async def answer_question(self, request: FollowUpRequest) -> FollowUpResponse:
        generated = await self._generator.answer_follow_up(
            company=request.company,
            question=request.question,
            articles=request.articles,
            briefing=request.briefing,
            history=request.history,
        )
        # Company-specific answers must cite one of the retained briefing articles.
        sources = self._validate_sources(generated, request.articles)
        if generated.answer_mode != "general" and not sources:
            return self._limited_response()

        clean_text = self._clean_answer_text(generated.text)
        if not clean_text:
            return self._limited_response()

        return FollowUpResponse(answer=FollowUpAnswer(text=clean_text, sources=sources))

    @staticmethod
    def _clean_answer_text(text: str) -> str:
        # Links live in structured source chips, so remove any URLs from the prose.
        text = MARKDOWN_LINK_PATTERN.sub(r"\1", text)
        text = PARENTHETICAL_URL_PATTERN.sub("", text)
        text = RAW_URL_PATTERN.sub("", text)
        text = re.sub(r"\(\s*\)", "", text)
        text = re.sub(r"[ \t]+", " ", text)
        text = re.sub(r" *\n *", "\n", text)
        text = re.sub(r"\n{3,}", "\n\n", text)
        text = re.sub(r"\s+([,.;:!?])", r"\1", text)
        return text.strip()

    @staticmethod
    def _validate_sources(
        generated: GeminiFollowUpAnswer,
        articles: list[FollowUpArticle],
    ) -> list[SourceReference]:
        article_by_url = {
            normalized: article
            for article in articles
            if (normalized := normalize_url(str(article.url))) is not None
        }
        sources: list[SourceReference] = []
        seen: set[str] = set()
        for url in generated.source_urls:
            key = normalize_url(str(url))
            if key is None:
                continue
            article = article_by_url.get(key)
            if article is None or key in seen:
                continue
            seen.add(key)
            sources.append(
                SourceReference(
                    title=article.title,
                    source=article.source,
                    url=article.url,
                )
            )
        return sources

    @staticmethod
    def _limited_response() -> FollowUpResponse:
        return FollowUpResponse(
            answer=FollowUpAnswer(text=LIMITED_SUPPORT_ANSWER, sources=[])
        )
