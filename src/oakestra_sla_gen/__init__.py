import importlib
from typing import TYPE_CHECKING

from .models import Clarification
from .validation import validate_sla

if TYPE_CHECKING:
    from .generator import Draft, NeedsClarification, SLAGenerationError, SLASession, generate_sla

# Loaded on first use: the generator imports LangChain and the OpenAI client, which is most of
# the import time, and a caller that only validates SLAs needs neither.
_GENERATOR_NAMES = {
    "Draft",
    "NeedsClarification",
    "SLAGenerationError",
    "SLASession",
    "generate_sla",
}


def __getattr__(name: str):
    if name in _GENERATOR_NAMES:
        return getattr(importlib.import_module(".generator", __name__), name)
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")


__all__ = [
    "Clarification",
    "Draft",
    "NeedsClarification",
    "SLAGenerationError",
    "SLASession",
    "generate_sla",
    "validate_sla",
]
