from datetime import UTC, datetime
from io import BytesIO
from xml.sax.saxutils import escape, quoteattr

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.briefing import BriefingResponse


class ReportService:
    @staticmethod
    def build_pdf(response: BriefingResponse) -> bytes:
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=letter,
            rightMargin=0.65 * inch,
            leftMargin=0.65 * inch,
            topMargin=0.65 * inch,
            bottomMargin=0.65 * inch,
            title=f"{response.company} - Company Signal Brief",
            author="Company Signal Brief",
        )
        # Custom styles keep the PDF close to the web layout without embedding fonts.
        styles = getSampleStyleSheet()
        styles.add(
            ParagraphStyle(
                name="SignalSection",
                parent=styles["Heading2"],
                fontName="Helvetica-Bold",
                fontSize=13,
                leading=16,
                textColor=colors.HexColor("#16324F"),
                spaceBefore=12,
                spaceAfter=7,
            )
        )
        styles.add(
            ParagraphStyle(
                name="SignalSmall",
                parent=styles["BodyText"],
                fontSize=8.5,
                leading=11,
                textColor=colors.HexColor("#52606D"),
            )
        )
        styles.add(
            ParagraphStyle(
                name="SignalBody",
                parent=styles["BodyText"],
                fontSize=10,
                leading=14,
                spaceAfter=7,
            )
        )
        styles.add(
            ParagraphStyle(
                name="SignalTableHeader",
                parent=styles["BodyText"],
                fontName="Helvetica-Bold",
                fontSize=8.5,
                leading=10.5,
                textColor=colors.HexColor("#16324F"),
            )
        )
        styles.add(
            ParagraphStyle(
                name="SignalTableCell",
                parent=styles["BodyText"],
                fontSize=8.5,
                leading=10.5,
                textColor=colors.HexColor("#243445"),
            )
        )

        generated_at = datetime.now(UTC).strftime("%B %d, %Y at %H:%M UTC")
        status = response.status.replace("_", " ").title()
        providers = ", ".join(response.providers_used) or "No provider returned usable coverage"
        # ReportLab builds the document from flowables and handles page breaks for us.
        story = [
            Paragraph("COMPANY SIGNAL BRIEF", styles["SignalSmall"]),
            Paragraph(escape(response.company), styles["Title"]),
            Paragraph(
                f"Generated {generated_at} | {response.article_count} articles | {escape(status)}",
                styles["SignalSmall"],
            ),
            Spacer(1, 14),
        ]

        signal_data = [
            [
                Paragraph("Briefing status", styles["SignalTableHeader"]),
                Paragraph("Evidence base", styles["SignalTableHeader"]),
                Paragraph("Sources used", styles["SignalTableHeader"]),
            ],
            [
                Paragraph(escape(status), styles["SignalTableCell"]),
                Paragraph(f"{response.article_count} recent articles", styles["SignalTableCell"]),
                Paragraph(escape(providers), styles["SignalTableCell"]),
            ],
        ]
        table = Table(signal_data, colWidths=[1.5 * inch, 1.5 * inch, 4.2 * inch])
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#E9F0F7")),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                    ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#B8C7D9")),
                    ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D8E1EA")),
                    ("LEFTPADDING", (0, 0), (-1, -1), 7),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 7),
                    ("TOPPADDING", (0, 0), (-1, -1), 7),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ]
            )
        )
        story.extend([table, Spacer(1, 10)])

        briefing = response.briefing
        if briefing is not None:
            # Skip empty generated sections instead of printing blank headings.
            if briefing.executive_summary and briefing.executive_summary.text.strip():
                story.append(Paragraph("Executive summary", styles["SignalSection"]))
                story.append(
                    Paragraph(
                        escape(briefing.executive_summary.text),
                        styles["SignalBody"],
                    )
                )
                ReportService._add_sources(
                    story,
                    styles,
                    briefing.executive_summary.sources,
                )

            ReportService._add_findings(
                story,
                styles,
                "Key developments",
                briefing.key_developments,
            )
            ReportService._add_findings(
                story,
                styles,
                "Business insights",
                briefing.insights,
            )
            ReportService._add_findings(
                story,
                styles,
                "Risks and uncertainties",
                briefing.risks_and_uncertainties,
            )

            visible_recommendations = [
                item
                for item in briefing.recommendations
                if item.action.strip() or item.rationale.strip()
            ]
            if visible_recommendations:
                story.append(Paragraph("Recommendations", styles["SignalSection"]))
                for index, item in enumerate(visible_recommendations, start=1):
                    story.append(
                        Paragraph(
                            f"<b>{index}. {escape(item.action)}</b><br/>{escape(item.rationale)}",
                            styles["SignalBody"],
                        )
                    )
                    ReportService._add_sources(story, styles, item.sources)

        if response.articles:
            story.append(Paragraph("Supporting news", styles["SignalSection"]))
            for index, article in enumerate(response.articles, start=1):
                published = article.published_at.strftime("%B %d, %Y")
                story.append(
                    Paragraph(
                        f"<b>{index}. {escape(article.title)}</b><br/>"
                        f"{escape(article.source)} | {escape(published)} | {escape(article.provider)}<br/>"
                        f"<link href={quoteattr(str(article.url))}>Open source article</link>",
                        styles["SignalBody"],
                    )
                )

        story.extend(
            [
                Spacer(1, 10),
                Paragraph(
                    "Decision-support material generated from recent public reporting. "
                    "Verify important claims with primary sources before using them in client advice.",
                    styles["SignalSmall"],
                ),
            ]
        )
        doc.build(story)
        return buffer.getvalue()

    @staticmethod
    def _add_findings(story, styles, title: str, findings) -> None:
        visible = [item for item in findings if item.title.strip() or item.detail.strip()]
        if not visible:
            return
        story.append(Paragraph(title, styles["SignalSection"]))
        for index, item in enumerate(visible, start=1):
            story.append(
                Paragraph(
                    f"<b>{index}. {escape(item.title)}</b><br/>{escape(item.detail)}",
                    styles["SignalBody"],
                )
            )
            ReportService._add_sources(story, styles, item.sources)

    @staticmethod
    def _add_sources(story, styles, sources) -> None:
        if not sources:
            return
        # quoteattr and escape keep source URLs and labels safe inside ReportLab markup.
        links = " | ".join(
            f"<link href={quoteattr(str(source.url))}>{escape(source.source)}</link>"
            for source in sources
        )
        story.append(Paragraph(f"Sources: {links}", styles["SignalSmall"]))

