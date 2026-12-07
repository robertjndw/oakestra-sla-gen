"""LLM and generation defaults, apart from the generator so reading them doesn't load LangChain."""

from typing import Literal, get_args

# From our evaluation over 18 descriptions: qwen3.8 at low reasoning effort got 18/18 valid
# SLAs, found real images for 6/8 held-out cases (vs. 4/8 for gpt-oss-20b) and took about
# 76s per SLA. At the default effort it sometimes burned its whole token budget reasoning
# and ran up to 13 minutes. gpt-oss-20b stays available via --model as the fast option
# (~10s/SLA, less accurate on image names). See README.
DEFAULT_MODEL = "qwen/qwen3.8-27b"
DEFAULT_REASONING_EFFORT = "low"
# Per LLM call, not per turn. Generous for the ~76s a normal call takes, but it stops a single
# hung or runaway call before the playground's nginx proxy gives up at 600s. A turn that needs
# correction rounds makes several calls, so it can still outlast the proxy.
DEFAULT_TIMEOUT_SECONDS = 300.0

OutputMethod = Literal["prompt", "json_schema", "function_calling"]
OUTPUT_METHODS: tuple[str, ...] = get_args(OutputMethod)
# Which method works depends on the LLM server, not on the request, so this is set per
# deployment next to the model. See build_structured_llm for why `prompt` is the default.
DEFAULT_METHOD: OutputMethod = "prompt"

# LM Studio's local server. Local servers ignore the key, but the client requires one.
DEFAULT_BASE_URL = "http://127.0.0.1:1234/v1"
DEFAULT_API_KEY = "lm-studio"

DEFAULT_MAX_RETRIES = 3
