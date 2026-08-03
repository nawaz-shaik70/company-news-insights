import asyncio
from contextlib import suppress
from typing import Any, NoReturn, Protocol

import httpx
from google import genai
from google.genai import errors, types
from pydantic import ValidationError

from app.core.errors import (
    GeminiAuthenticationError,
    GeminiConfigurationError,
    GeminiProviderError,
    GeminiRateLimitError,
    GeminiResponseError,
    GeminiTimeoutError,
)
from app.models.article import Article
from app.models.briefing import GeminiBriefing
from app.prompts.briefing import BRIEFING_SYSTEM_INSTRUCTION, build_briefing_prompt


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
        if not self._api_key:
            raise GeminiConfigurationError("Gemini credentials are not configured.")
        if not self._model:
            raise GeminiConfigurationError("A Gemini model is not configured.")

        client: genai.Client | None = None
        async_client: Any = None
        interactions = self._interactions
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
                    input=build_briefing_prompt(company, articles),
                    system_instruction=BRIEFING_SYSTEM_INSTRUCTION,
                    store=False,
                    background=False,
                    response_format={
                        "type": "text",
                        "mime_type": "application/json",
                        "schema": GeminiBriefing.model_json_schema(),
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
            return GeminiBriefing.model_validate_json(output_text)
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
