from __future__ import annotations

import time
from typing import Any, Callable

from google import genai
from google.genai import types

from app.core.config import settings


class GeminiServiceError(Exception):
    """Base error for Gemini service operations."""


class GeminiConfigurationError(GeminiServiceError):
    pass


class GeminiAuthenticationError(GeminiServiceError):
    pass


class GeminiRateLimitError(GeminiServiceError):
    pass


class GeminiTimeoutError(GeminiServiceError):
    pass


class GeminiInvalidInputError(GeminiServiceError):
    pass


_client = None
MAX_INPUT_CHARS = 1_000_000


def _get_client():
    global _client
    if not settings.GEMINI_API_KEY:
        raise GeminiConfigurationError(
            "GEMINI_API_KEY is not configured in the backend environment."
        )
    if _client is None:
        options = types.HttpOptions(
            api_version="v1beta",
            timeout=settings.GEMINI_TIMEOUT_MS,
            retry_options=types.HttpRetryOptions(attempts=1),
        )
        _client = genai.Client(
            api_key=settings.GEMINI_API_KEY,
            http_options=options,
        )
    return _client


def _validate_text(value: str, field: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise GeminiInvalidInputError(f"{field} cannot be empty.")
    if len(value) > MAX_INPUT_CHARS:
        raise GeminiInvalidInputError(
            f"{field} exceeds the {MAX_INPUT_CHARS}-character limit."
        )
    return value.strip()


def _run_with_retries(operation: Callable[[], Any]):
    attempts = max(1, min(int(settings.GEMINI_MAX_RETRIES), 5))
    for attempt in range(attempts):
        try:
            return operation()
        except GeminiServiceError:
            raise
        except Exception as exc:
            status = getattr(exc, "status_code", None)
            message = str(exc).upper()
            name = type(exc).__name__.lower()

            if status in (401, 403):
                raise GeminiAuthenticationError(
                    "Gemini authentication failed. Check the backend API key."
                ) from exc
            if status == 429 or "RESOURCE_EXHAUSTED" in message:
                raise GeminiRateLimitError(
                    "Gemini rate limit reached. Try again later."
                ) from exc
            if status == 400:
                raise GeminiInvalidInputError(
                    "Gemini rejected the request input."
                ) from exc
            if "timeout" in name or "timedout" in name:
                raise GeminiTimeoutError(
                    "Gemini request timed out."
                ) from exc

            if attempt == attempts - 1:
                raise GeminiServiceError(
                    "Gemini request failed after the configured retry attempts."
                ) from exc

            time.sleep(min(2 ** attempt, 8))


def generate_text(prompt: str) -> str:
    prompt = _validate_text(prompt, "Prompt")
    client = _get_client()
    response = _run_with_retries(
        lambda: client.models.generate_content(
            model=settings.GEMINI_TEXT_MODEL,
            contents=prompt,
        )
    )
    text = getattr(response, "text", None)
    if not text:
        raise GeminiServiceError("Gemini returned an empty text response.")
    return text


def embed_query(query: str) -> list[float]:
    query = _validate_text(query, "Query")
    contents = f"task: search result | query: {query}"
    return _embed(contents)


def embed_document(content: str, title: str | None = None) -> list[float]:
    content = _validate_text(content, "Document content")
    safe_title = (title or "none").strip() or "none"
    if len(safe_title) > 500:
        raise GeminiInvalidInputError("Document title is too long.")
    contents = f"title: {safe_title} | text: {content}"
    return _embed(contents)


def _embed(contents: str) -> list[float]:
    client = _get_client()
    response = _run_with_retries(
        lambda: client.models.embed_content(
            model=settings.GEMINI_EMBEDDING_MODEL,
            contents=contents,
        )
    )
    embeddings = getattr(response, "embeddings", None)
    if not embeddings:
        raise GeminiServiceError("Gemini returned no embedding.")
    values = getattr(embeddings[0], "values", None)
    if not values:
        raise GeminiServiceError("Gemini returned an empty embedding.")
    return list(values)
