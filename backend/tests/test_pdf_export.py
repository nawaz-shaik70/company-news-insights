from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_pdf_export_returns_downloadable_pdf() -> None:
    payload = {
        "company": "Acme Corp",
        "status": "complete",
        "article_count": 1,
        "providers_used": ["NewsAPI"],
        "articles": [
            {
                "title": "Acme announces expansion",
                "description": "Acme announced a new expansion program.",
                "source": "Business Daily",
                "url": "https://example.com/acme",
                "published_at": "2026-08-03T10:00:00Z",
                "provider": "NewsAPI",
            }
        ],
        "briefing": {
            "executive_summary": {
                "text": "Acme is expanding its operating footprint.",
                "sources": [
                    {
                        "title": "Acme announces expansion",
                        "source": "Business Daily",
                        "url": "https://example.com/acme",
                    }
                ],
            },
            "key_developments": [],
            "risks_and_uncertainties": [],
            "insights": [],
            "recommendations": [],
        },
    }

    response = client.post("/api/briefings/export.pdf", json=payload)

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert "acme-corp-signal-brief.pdf" in response.headers["content-disposition"]
    assert response.content.startswith(b"%PDF")

