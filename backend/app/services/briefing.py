from typing import Protocol

from pydantic import HttpUrl

from app.core.article_utils import normalize_url
from app.models.article import Article, ArticleProvider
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
        collection = await self._news_service.get_company_news(
            company,
            days=30,
            limit=10,
        )
        articles = collection.articles
        usable_articles = articles

        if not usable_articles:
            return self._response(
                company=company,
                articles=articles,
                providers_used=collection.providers_used,
                status="insufficient_evidence",
                briefing=None,
            )

        generated = await self._generator.generate_briefing(company, usable_articles)
        # Model citations are accepted only when they point to an article we supplied.
        briefing, unsupported_content = self._validate_citations(
            generated,
            usable_articles,
        )
        status: BriefingStatus = (
            "limited_evidence" if len(usable_articles) < 3 else "complete"
        )

        if unsupported_content:
            status = "limited_evidence"

        if briefing is None:
            status = "limited_evidence"

        return self._response(
            company=company,
            articles=articles,
            providers_used=collection.providers_used,
            status=status,
            briefing=briefing,
        )

    @staticmethod
    def _validate_citations(
        generated: GeminiBriefing,
        articles: list[Article],
    ) -> tuple[BriefingContent | None, bool]:
        # URL normalization handles tracking parameters and trailing slashes consistently.
        article_by_url = {
            normalized: article
            for article in articles
            if (normalized := normalize_url(str(article.url))) is not None
        }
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
            # Unsupported findings are dropped rather than shown without evidence.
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
            key = normalize_url(str(url))
            if key is None:
                had_invalid = True
                continue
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
        providers_used: list[ArticleProvider],
        status: BriefingStatus,
        briefing: BriefingContent | None,
    ) -> BriefingResponse:
        return BriefingResponse(
            company=company,
            status=status,
            article_count=len(articles),
            providers_used=providers_used,
            articles=articles,
            briefing=briefing,
        )
