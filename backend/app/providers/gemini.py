import asyncio
from contextlib import suppress
from typing import Any, NoReturn, Protocol, TypeVar

import httpx
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.core.errors import (
    GeminiAuthenticationError,
    GeminiConfigurationError,
    GeminiProviderError,
    GeminiRateLimitError,
    GeminiResponseError,
    GeminiTimeoutError,
)
from app.models.article import Article
from app.models.briefing import BriefingContent, GeminiBriefing
from app.models.follow_up import (
    FollowUpArticle,
    FollowUpTurn,
    GeminiFollowUpAnswer,
)
from app.prompts.briefing import BRIEFING_SYSTEM_INSTRUCTION, build_briefing_prompt
from app.prompts.follow_up import FOLLOW_UP_SYSTEM_INSTRUCTION, build_follow_up_prompt

StructuredResponse = TypeVar("StructuredResponse", bound=BaseModel)


class AsyncInteractions(Protocol):
    async def create(self, **kwargs: Any) -> Any: ...


class GeminiProvider:
    def __init__(
        self,
        api_key: str | None,
        model: str,
        timeout_seconds: float = 30.0,
        interactions: AsyncInteractions | None = None,
    ) -> None:
        self._api_key = api_key.strip() if api_key else None
        self._model = model.strip()
        self._timeout_seconds = timeout_seconds
        self._interactions = interactions

    async def generate_briefing(
        self,
        company: str,
        articles: list[Article],
    ) -> GeminiBriefing:
        return await self._generate_structured(
            prompt=build_briefing_prompt(company, articles),
            system_instruction=BRIEFING_SYSTEM_INSTRUCTION,
            response_model=GeminiBriefing,
        )

    async def answer_follow_up(
        self,
        company: str,
        question: str,
        articles: list[FollowUpArticle],
        briefing: BriefingContent | None,
        history: list[FollowUpTurn],
    ) -> GeminiFollowUpAnswer:
        return await self._generate_structured(
            prompt=build_follow_up_prompt(
                company=company,
                question=question,
                articles=articles,
                briefing=briefing,
                history=history,
            ),
            system_instruction=FOLLOW_UP_SYSTEM_INSTRUCTION,
            response_model=GeminiFollowUpAnswer,
        )

    async def _generate_structured(
        self,
        prompt: str,
        system_instruction: str,
        response_model: type[StructuredResponse],
    ) -> StructuredResponse:
        if not self._api_key:
            raise GeminiConfigurationError("Gemini credentials are not configured.")
        if not self._model:
            raise GeminiConfigurationError("A Gemini model is not configured.")

        client: genai.Client | None = None
        async_client: Any = None
        interactions = self._interactions
        # An injected interaction client is used by tests; production creates the SDK client.
        if interactions is None:
            client = genai.Client(
                api_key=self._api_key,
                http_options=types.HttpOptions(api_version="v1"),
            )
            async_client = client.aio
            interactions = async_client.interactions

        try:
            async with asyncio.timeout(self._timeout_seconds):
                interaction = await interactions.create(
                    model=self._model,
                    input=prompt,
                    system_instruction=system_instruction,
                    store=False,
                    background=False,
                    # The schema lets Pydantic validate the model output without manual parsing.
                    response_format={
                        "type": "text",
                        "mime_type": "application/json",
                        "schema": response_model.model_json_schema(),
                    },
                )
        except TimeoutError as exc:
            raise GeminiTimeoutError("Gemini request timed out.") from exc
        except httpx.TimeoutException as exc:
            raise GeminiTimeoutError("Gemini request timed out.") from exc
        except errors.APIError as exc:
            self._raise_api_error(exc)
        except Exception as exc:
            raise GeminiProviderError("Could not complete the Gemini request.") from exc
        finally:
            if async_client is not None:
                with suppress(Exception):
                    await async_client.aclose()
            if client is not None:
                with suppress(Exception):
                    client.close()

        output_text = getattr(interaction, "output_text", None)
        if not isinstance(output_text, str) or not output_text.strip():
            raise GeminiResponseError("Gemini returned an empty response.")

        try:
            # Treat malformed structured output as a provider failure, not partial data.
            return response_model.model_validate_json(output_text)
        except ValidationError as exc:
            raise GeminiResponseError(
                "Gemini returned an invalid structured response."
            ) from exc

    @staticmethod
    def _raise_api_error(exc: errors.APIError) -> NoReturn:
        status = (exc.status or "").upper()
        if exc.code in {401, 403} or status in {
            "UNAUTHENTICATED",
            "PERMISSION_DENIED",
        }:
            raise GeminiAuthenticationError(
                "Gemini rejected the configured credentials."
            ) from exc
        if exc.code == 429 or status == "RESOURCE_EXHAUSTED":
            raise GeminiRateLimitError("Gemini rate limit has been reached.") from exc
        raise GeminiProviderError("Gemini returned a provider error.") from exc
