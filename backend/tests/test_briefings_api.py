from fastapi.testclient import TestClient

from app.api.briefings import get_briefing_service
from app.core.errors import GeminiTimeoutError
from app.main import app
from app.models.briefing import BriefingResponse

client = TestClient(app)


class FakeBriefingService:
    def __init__(
        self,
        result: BriefingResponse | None = None,
        error: Exception | None = None,
    ) -> None:
        self.result = result
        self.error = error

    async def create_briefing(self, _company: str) -> BriefingResponse:
        if self.error:
            raise self.error
        assert self.result is not None
        return self.result


def insufficient_response() -> BriefingResponse:
    return BriefingResponse(
        company="Acme",
        status="insufficient_evidence",
        article_count=0,
        providers_used=[],
        articles=[],
        briefing=None,
    )


def test_briefing_endpoint_returns_insufficient_evidence_response() -> None:
    app.dependency_overrides[get_briefing_service] = lambda: FakeBriefingService(
        result=insufficient_response()
    )
    try:
        response = client.post("/api/briefings", json={"company": "  Acme  "})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["company"] == "Acme"
    assert response.json()["status"] == "insufficient_evidence"
    assert response.json()["briefing"] is None
    assert set(response.json()) == {
        "company",
        "status",
        "article_count",
        "providers_used",
        "articles",
        "briefing",
    }


def test_briefing_endpoint_validates_company() -> None:
    response = client.post("/api/briefings", json={"company": " "})

    assert response.status_code == 422


def test_briefing_endpoint_maps_gemini_timeout() -> None:
    app.dependency_overrides[get_briefing_service] = lambda: FakeBriefingService(
        error=GeminiTimeoutError("Gemini request timed out.")
    )
    try:
        response = client.post("/api/briefings", json={"company": "Acme"})
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 504
    assert response.json() == {"detail": "Gemini request timed out."}
