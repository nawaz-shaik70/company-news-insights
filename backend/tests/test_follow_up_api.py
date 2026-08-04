from fastapi.testclient import TestClient

from app.api.briefings import get_follow_up_service
from app.core.errors import GeminiTimeoutError
from app.main import app
from app.models.follow_up import FollowUpAnswer, FollowUpResponse

client = TestClient(app)


class FakeFollowUpService:
    def __init__(
        self,
        result: FollowUpResponse | None = None,
        error: Exception | None = None,
    ) -> None:
        self.result = result
        self.error = error
        self.request = None

    async def answer_question(self, request):
        self.request = request
        if self.error:
            raise self.error
        assert self.result is not None
        return self.result


def payload(question: str = "What should we ask management?") -> dict:
    return {
        "company": "Acme",
        "question": question,
        "articles": [],
        "briefing": None,
        "history": [],
    }


def test_follow_up_endpoint_returns_answer() -> None:
    service = FakeFollowUpService(
        result=FollowUpResponse(
            answer=FollowUpAnswer(text="Ask about execution priorities.", sources=[])
        )
    )
    app.dependency_overrides[get_follow_up_service] = lambda: service
    try:
        response = client.post("/api/briefings/ask", json=payload())
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json() == {
        "answer": {"text": "Ask about execution priorities.", "sources": []}
    }
    assert service.request.company == "Acme"


def test_follow_up_endpoint_rejects_blank_question() -> None:
    response = client.post("/api/briefings/ask", json=payload("   "))

    assert response.status_code == 422


def test_follow_up_endpoint_rejects_too_many_history_turns() -> None:
    request_payload = payload()
    request_payload["history"] = [
        {
            "question": f"Question {number}",
            "answer": {"text": "Answer", "sources": []},
        }
        for number in range(7)
    ]

    response = client.post("/api/briefings/ask", json=request_payload)

    assert response.status_code == 422


def test_follow_up_endpoint_maps_gemini_timeout() -> None:
    service = FakeFollowUpService(error=GeminiTimeoutError("Gemini timed out."))
    app.dependency_overrides[get_follow_up_service] = lambda: service
    try:
        response = client.post("/api/briefings/ask", json=payload())
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 504
    assert response.json() == {
        "detail": "The follow-up request timed out. Please try again."
    }
