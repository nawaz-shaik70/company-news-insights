from datetime import datetime, timezone
from typing import Protocol

from pydantic import HttpUrl

from app.models.article import Article
from app.models.briefing import (
    BriefingContent,
    BriefingFinding,
    BriefingRecommendation,
    BriefingResponse,
    BriefingStatus,
    CitedNarrative,
    GeminiBriefing,
    GeminiFinding,
    GeminiRecommendation,
    SourceReference,
)
from app.services.news import NewsService

UNSUPPORTED_CONTENT_WARNING = (
    "One or more unsupported generated items were omitted."
)


class BriefingGenerator(Protocol):
    async def generate_briefing(
        self,
        company: str,
        articles: list[Article],
    ) -> GeminiBriefing: ...


class BriefingService:
    def __init__(
        self,
        news_service: NewsService,
        generator: BriefingGenerator,
    ) -> None:
        self._news_service = news_service
        self._generator = generator

    async def create_briefing(self, company: str) -> BriefingResponse:
        articles = await self._news_service.get_company_news(
            company,
            days=30,
            limit=10,
        )
        usable_articles = [
            article
            for article in articles
            if article.description and article.description.strip()
        ]

        if not usable_articles:
            message = (
                "No relevant articles were found in the last 30 days."
                if not articles
                else "Recent articles did not include usable publisher descriptions."
            )
            return self._response(
                company=company,
                articles=articles,
                status="insufficient_evidence",
                warnings=[message],
                briefing=None,
            )

        generated = await self._generator.generate_briefing(company, usable_articles)
        briefing, unsupported_content = self._validate_citations(
            generated,
            usable_articles,
        )
        warnings: list[str] = []
        status: BriefingStatus = (
            "limited_evidence" if len(usable_articles) < 3 else "complete"
        )

        if unsupported_content:
            warnings.append(UNSUPPORTED_CONTENT_WARNING)
            status = "limited_evidence"

        if briefing is None:
            warnings.append(
                "No source-supported generated content remained after validation."
            )
            status = "limited_evidence"

        return self._response(
            company=company,
            articles=articles,
            status=status,
            warnings=warnings,
            briefing=briefing,
        )

    @staticmethod
    def _validate_citations(
        generated: GeminiBriefing,
        articles: list[Article],
    ) -> tuple[BriefingContent | None, bool]:
        article_by_url = {str(article.url): article for article in articles}
        unsupported_content = False

        summary_sources, invalid = BriefingService._source_references(
            generated.executive_summary.source_urls,
            article_by_url,
        )
        unsupported_content |= invalid
        executive_summary = (
            CitedNarrative(
                text=generated.executive_summary.text,
                sources=summary_sources,
            )
            if summary_sources
            else None
        )

        key_developments, invalid = BriefingService._findings(
            generated.key_developments,
            article_by_url,
        )
        unsupported_content |= invalid
        risks, invalid = BriefingService._findings(
            generated.risks_and_uncertainties,
            article_by_url,
        )
        unsupported_content |= invalid
        insights, invalid = BriefingService._findings(
            generated.insights,
            article_by_url,
        )
        unsupported_content |= invalid
        recommendations, invalid = BriefingService._recommendations(
            generated.recommendations,
            article_by_url,
        )
        unsupported_content |= invalid

        meaningful_content = bool(
            executive_summary
            or key_developments
            or risks
            or insights
            or recommendations
        )
        if not meaningful_content:
            return None, True

        return (
            BriefingContent(
                executive_summary=executive_summary,
                key_developments=key_developments,
                risks_and_uncertainties=risks,
                insights=insights,
                recommendations=recommendations,
                client_questions=generated.client_questions,
                limitations=generated.limitations,
            ),
            unsupported_content,
        )

    @staticmethod
    def _findings(
        items: list[GeminiFinding],
        article_by_url: dict[str, Article],
    ) -> tuple[list[BriefingFinding], bool]:
        findings: list[BriefingFinding] = []
        had_invalid = False
        for item in items:
            sources, invalid = BriefingService._source_references(
                item.source_urls,
                article_by_url,
            )
            had_invalid |= invalid
            if not sources:
                had_invalid = True
                continue
            findings.append(
                BriefingFinding(
                    title=item.title,
                    detail=item.detail,
                    sources=sources,
                )
            )
        return findings, had_invalid

    @staticmethod
    def _recommendations(
        items: list[GeminiRecommendation],
        article_by_url: dict[str, Article],
    ) -> tuple[list[BriefingRecommendation], bool]:
        recommendations: list[BriefingRecommendation] = []
        had_invalid = False
        for item in items:
            sources, invalid = BriefingService._source_references(
                item.source_urls,
                article_by_url,
            )
            had_invalid |= invalid
            if not sources:
                had_invalid = True
                continue
            recommendations.append(
                BriefingRecommendation(
                    action=item.action,
                    rationale=item.rationale,
                    sources=sources,
                )
            )
        return recommendations, had_invalid

    @staticmethod
    def _source_references(
        urls: list[HttpUrl],
        article_by_url: dict[str, Article],
    ) -> tuple[list[SourceReference], bool]:
        sources: list[SourceReference] = []
        seen: set[str] = set()
        had_invalid = False
        for url in urls:
            key = str(url)
            article = article_by_url.get(key)
            if article is None:
                had_invalid = True
                continue
            if key in seen:
                continue
            seen.add(key)
            sources.append(
                SourceReference(
                    title=article.title,
                    source=article.source,
                    url=article.url,
                )
            )
        return sources, had_invalid

    @staticmethod
    def _response(
        company: str,
        articles: list[Article],
        status: BriefingStatus,
        warnings: list[str],
        briefing: BriefingContent | None,
    ) -> BriefingResponse:
        return BriefingResponse(
            company=company,
            generated_at=datetime.now(timezone.utc),
            status=status,
            article_count=len(articles),
            warnings=warnings,
            articles=articles,
            briefing=briefing,
        )
