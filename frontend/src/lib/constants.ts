import type { Settings } from "./types";

/** Mirrors MAX_COMPOSE_CHARS in compose.py and MAX_SLA_CHARS in existing_sla.py; checked here so a
 * huge file fails fast. */
export const MAX_UPLOAD_CHARS = 64_000;

/** Each entry is at most an upload-sized SLA, so this stays well inside the ~5 MB quota. */
export const MAX_HISTORY_ENTRIES = 20;
/** Hand edits are saved to the history once typing pauses, not on every keystroke. */
export const HISTORY_SAVE_DEBOUNCE_MS = 1000;

/** The session snapshot is also flushed on pagehide, so a reload doesn't lose the last edits. */
export const SESSION_SAVE_DEBOUNCE_MS = 300;

export const VALIDATE_DEBOUNCE_MS = 400;

export const TURN_POLL_INTERVAL_MS = 1000;
/**
 * How long an async turn's polls may keep failing (network down, proxy errors while the API
 * restarts) before the turn counts as lost. The server keeps working on it meanwhile.
 */
export const TURN_POLL_GIVE_UP_MS = 60_000;

export const MIN_RETRIES = 1;
export const MAX_RETRIES = 10;

export const DEFAULT_SETTINGS: Settings = {
  maxRetries: 3,
  // Empty means "not chosen": the server keeps an uploaded SLA's own ID, otherwise uses Admin.
  customerId: "",
  checkImages: true,
};

export const EXAMPLE_PROMPTS: { text: string; note?: string }[] = [
  { text: "A single nginx web server on port 80 with 1 CPU and 512 MB of memory" },
  {
    text: "My Flask API ghcr.io/acme/orders:2.1 on port 8000, backed by a Postgres database with password ordersecret",
  },
  { text: "A Redis cache and a Python worker that pulls jobs from it, both pinned to the cluster edge1" },
  { text: "Deploy my app", note: "Too vague on purpose, so you can see the model ask questions first" },
];
