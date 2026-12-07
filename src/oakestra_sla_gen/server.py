"""HTTP API around the generator and validator. Needs the `server` extra (FastAPI)."""

from collections.abc import Callable
from typing import Any, Literal

import openai
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, PrivateAttr, model_validator

from .compose import MAX_COMPOSE_CHARS, compose_message
from .defaults import DEFAULT_MAX_RETRIES, DEFAULT_METHOD, OutputMethod
from .existing_sla import MAX_SLA_CHARS, existing_sla_message, resolve_customer_id
from .generator import NeedsClarification, SLAGenerationError, generate_sla
from .validation import validate_sla


class GenerateRequest(BaseModel):
    description: str = ""
    compose: str | None = Field(default=None, max_length=MAX_COMPOSE_CHARS)
    # The raw JSON text rather than a parsed object, for the same reason as `compose`: image
    # names have to reach the LLM exactly as the user wrote them.
    sla: str | None = Field(default=None, max_length=MAX_SLA_CHARS)
    # Normally left out so the server's configured method applies; kept for scripting and
    # for comparing methods against the same server.
    method: OutputMethod | None = None
    # None (or blank) means "not chosen": an uploaded SLA's own customerID is kept then.
    customer_id: str | None = None
    # Capped so a single request can't keep a worker busy with an LLM for minutes.
    max_retries: int = Field(default=DEFAULT_MAX_RETRIES, ge=1, le=10)
    _message: str = PrivateAttr()
    _customer_id: str = PrivateAttr()

    @model_validator(mode="after")
    def _require_description_or_input_file(self) -> "GenerateRequest":
        if self.compose is not None and self.sla is not None:
            raise ValueError("send either compose or sla, not both")
        if not self.description.strip() and not self.compose and not self.sla:
            raise ValueError("description, compose or sla is required")
        # Built here so the file is parsed once, and a ComposeError or ExistingSLAError (both
        # ValueErrors) is reported by pydantic as a regular 422.
        if self.compose is not None:
            self._message = compose_message(self.compose, self.description)
        elif self.sla is not None:
            self._message = existing_sla_message(self.sla, self.description)
        else:
            self._message = self.description
        self._customer_id = resolve_customer_id(self.customer_id, self.sla)
        return self

    def message(self) -> str:
        return self._message

    def resolved_customer_id(self) -> str:
        return self._customer_id


# Both of these are 422s, as is FastAPI's own response to a bad request body. `kind` lets a
# client tell them apart without guessing from which keys are present.
class GenerationFailure(BaseModel):
    kind: Literal["generation_failed"] = "generation_failed"
    detail: str
    errors: list[str]
    last_candidate: dict[str, Any] | None

    @classmethod
    def from_error(cls, error: SLAGenerationError) -> "GenerationFailure":
        return cls(
            detail="could not produce a valid SLA",
            errors=error.errors,
            last_candidate=error.last_candidate,
        )


def llm_error_body(error: openai.APIError) -> dict[str, str]:
    """The 502 body for an error from the LLM server."""
    return {"detail": f"LLM server error: {error}"}


class ClarificationNeeded(BaseModel):
    kind: Literal["needs_clarification"] = "needs_clarification"
    detail: str
    questions: list[dict[str, Any]]


class ValidateResponse(BaseModel):
    valid: bool
    errors: list[str]


def create_app(
    structured_llm_factory: Callable[[str], Any],
    *,
    model: str | None = None,
    default_method: OutputMethod = DEFAULT_METHOD,
    run_in_background: Callable[[Callable[[], None]], Any] | None = None,
) -> FastAPI:
    """Build the app around `structured_llm_factory(method)`.

    The LLM connection is set up once at startup, but a request may still pick its own
    `method`, so we need a factory rather than a ready-made runnable. Requests that don't
    get `default_method`. Tests pass a factory that returns a fake.

    `run_in_background` runs playground turns requested with `Prefer: respond-async`; None
    means a thread pool.
    """

    def llm_for(method: str | None) -> Any:
        return structured_llm_factory(method or default_method)

    app = FastAPI(
        title="oakestra-sla-gen",
        description="Generate a verified Oakestra SLA from a free-text description.",
    )

    @app.exception_handler(openai.APIError)
    def llm_error(_request: Request, error: openai.APIError) -> JSONResponse:
        return JSONResponse(status_code=502, content=llm_error_body(error))

    # Don't make these `async def`. generate_sla blocks while waiting on the LLM, and
    # FastAPI only moves plain `def` endpoints off the event loop into a thread pool.
    @app.post(
        "/generate",
        responses={
            422: {
                "model": GenerationFailure | ClarificationNeeded,
                "description": "No valid SLA within max_retries, or the input needs clarification",
            },
            502: {"description": "The LLM server could not be reached or returned an error"},
        },
    )
    def generate(request: GenerateRequest) -> dict[str, Any]:
        try:
            return generate_sla(
                request.message(),
                structured_llm=llm_for(request.method),
                customer_id=request.resolved_customer_id(),
                max_retries=request.max_retries,
            )
        except SLAGenerationError as error:
            failure = GenerationFailure.from_error(error)
            return JSONResponse(status_code=422, content=failure.model_dump())
        except NeedsClarification as error:
            failure = ClarificationNeeded(
                detail="the description needs clarification before an SLA can be produced",
                questions=[q.model_dump() for q in error.questions],
            )
            return JSONResponse(status_code=422, content=failure.model_dump())

    @app.post("/validate")
    def validate(sla: dict[str, Any]) -> ValidateResponse:
        errors = validate_sla(sla)
        return ValidateResponse(valid=not errors, errors=errors)

    # Imported lazily: playground.py imports GenerateRequest back from this module, so
    # importing it at module scope here would be a circular import at load time.
    from .playground import add_playground

    add_playground(app, llm_for, model=model, run_in_background=run_in_background)

    return app
