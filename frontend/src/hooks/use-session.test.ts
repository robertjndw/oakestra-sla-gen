import { createFakeBackend, json, type FakeBackend } from "@oakestra/dashboard-sdk/testing";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  initialState,
  isEdited,
  selectActiveForm,
  sessionReducer,
  useSessionController,
  type Round,
  type SessionAction,
  type SessionState,
} from "./use-session";
import type { SessionResult } from "@/lib/api";
import { TURN_POLL_INTERVAL_MS } from "@/lib/constants";
import type { Attempt, Sla } from "@/lib/types";
import { hostWrapper } from "@/test/utils";

const slaV1: Sla = { applications: [{ application_name: "a", microservices: [{ microservice_name: "web", memory: 512 }] }] };
const slaV2: Sla = { applications: [{ application_name: "a", microservices: [{ microservice_name: "web", memory: 1024 }] }] };

const run = (state: SessionState, ...actions: SessionAction[]) => actions.reduce(sessionReducer, state);

const start = (
  token: number,
  first = true,
  freeze: Extract<SessionAction, { type: "turn-start" }>["freeze"] = null,
  userText: string | null = "hi",
): SessionAction => ({
  type: "turn-start",
  token,
  first,
  userText,
  freeze,
  now: 0,
});

const respond = (token: number, res: SessionResult, first = true, message = "hi"): SessionAction => ({
  type: "response",
  token,
  res,
  first,
  message,
  file: null,
});

const ok = (sla: Sla | null, questions = [] as { topic: string; question: string; assumption: string | null }[]): SessionResult => ({
  status: 200,
  body: { session_id: "s1", sla, questions, attempts: [{ attempt: 1, errors: [] }] },
});

const kinds = (s: SessionState) => s.rounds.map((r) => r.kind);

describe("turn lifecycle", () => {
  it("shows a user bubble and a pending round while running", () => {
    const s = run(initialState(), start(1));
    expect(s.turnRunning).toBe(true);
    expect(kinds(s)).toEqual(["user", "pending"]);
  });

  it("turns a 200 with an SLA into a draft and adopts the session", () => {
    const s = run(initialState(), start(1), respond(1, ok(slaV1)));
    expect(s.turnRunning).toBe(false);
    expect(s.sessionId).toBe("s1");
    expect(kinds(s)).toEqual(["user", "draft"]);
    expect(s.draftCount).toBe(1);
    expect(s.modelSla).toBe(slaV1);
    expect(s.editedSla).toBe(JSON.stringify(slaV1, null, 2));
    const draft = s.rounds[1];
    expect(draft.kind === "draft" && draft.changes).toEqual(["1 service: web"]);
  });

  it("describes changes against the previous draft", () => {
    const s = run(
      initialState(),
      start(1),
      respond(1, ok(slaV1)),
      start(2, false),
      respond(2, ok(slaV2), false),
    );
    expect(s.previousModelSla).toBe(slaV1);
    const draft = s.rounds.at(-1);
    expect(draft?.kind === "draft" && draft.changes).toEqual(["web: memory 512 MB to 1 GB"]);
  });

  it("says so when nothing changed", () => {
    const s = run(initialState(), start(1), respond(1, ok(slaV1)), start(2, false), respond(2, ok(slaV1), false));
    const draft = s.rounds.at(-1);
    expect(draft?.kind === "draft" && draft.changes).toEqual(["No changes to the SLA"]);
  });

  it("makes an ask round when there is no SLA yet", () => {
    const q = [{ topic: "t", question: "?", assumption: null }];
    const s = run(initialState(), start(1), respond(1, ok(null, q)));
    expect(s.rounds.at(-1)?.kind).toBe("ask");
    expect(s.modelSla).toBeNull();
    expect(selectActiveForm(s)?.questions).toEqual(q);
  });

  it("freezes the open question list when the next turn starts", () => {
    const q = [{ topic: "t", question: "?", assumption: "x" }];
    let s = run(initialState(), start(1), respond(1, ok(slaV1, q)));
    expect(selectActiveForm(s)).not.toBeNull();
    s = run(s, start(2, false, { answers: [], keepAll: false }));
    expect(selectActiveForm(s)).toBeNull();
  });
});

describe("request token", () => {
  it("drops a response that arrives after New session", () => {
    const s = run(initialState(), start(1), { type: "new-session", token: 2 }, respond(1, ok(slaV1)));
    expect(s.rounds).toEqual([]);
    expect(s.sessionId).toBeNull();
    expect(s.turnRunning).toBe(false);
  });

  it("drops a response from a superseded request", () => {
    const s = run(initialState(), start(1), start(2), respond(1, ok(slaV1)));
    expect(s.turnRunning).toBe(true);
    expect(s.modelSla).toBeNull();
  });
});

describe("status branches", () => {
  const fail = (status: number, body: SessionResult["body"] = {}, first = true) =>
    respond(1, { status, body }, first);
  const last = (s: SessionState) => s.rounds.at(-1)!;

  it("422 with errors becomes a failed round and keeps the candidate", () => {
    const s = run(
      initialState(),
      start(1),
      fail(422, { detail: "x", errors: ["e1"], last_candidate: slaV1, attempts: [], session_id: "s9" }),
    );
    const r = last(s);
    expect(r.kind).toBe("failed");
    expect(r.kind === "failed" && r.lastCandidate).toBe(slaV1);
    expect(s.sessionId).toBe("s9");
    expect(s.restoredInput).toBeNull();
  });

  it("other 422 lists the server's messages and restores the first message", () => {
    const s = run(initialState(), start(1), fail(422, { detail: [{ msg: "bad value" }] }));
    const r = last(s);
    expect(r.kind === "notice" && r.detail).toBe("bad value");
    expect(s.restoredInput?.text).toBe("hi");
    expect(s.sessionId).toBeNull();
  });

  it("404 offers a new session", () => {
    const s = run(initialState(), start(1, false), fail(404, { detail: "gone" }, false));
    const r = last(s);
    expect(r.kind === "notice" && r.action).toBe("new-session");
    expect(s.restoredInput).toBeNull();
  });

  describe("a failed reply to open questions", () => {
    const q = [{ topic: "t", question: "?", assumption: "x" }];
    const answered = { answers: [], keepAll: false };
    const replyFails = (res: SessionResult, userText: string | null) =>
      run(
        initialState(),
        start(1),
        respond(1, ok(slaV1, q)),
        start(2, false, answered, userText),
        respond(2, res, false),
      );

    it.each([
      ["422 with errors", { status: 422, body: { detail: "x", errors: ["e"], last_candidate: null, attempts: [], session_id: "s1" } }],
      ["502", { status: 502, body: { detail: "down" } }],
      ["network error", { status: 0, body: { detail: "offline" } }],
    ] as [string, SessionResult][])("reopens the list after %s", (_, res) => {
      const s = replyFails(res, null);
      expect(selectActiveForm(s)?.questions).toEqual(q);
      expect(s.restoredInput).toBeNull();
    });

    it("moves text sent beside the answers back into the composer", () => {
      const s = replyFails({ status: 502, body: { detail: "down" } }, "also add redis");
      expect(selectActiveForm(s)?.questions).toEqual(q);
      expect(kinds(s)).toEqual(["user", "draft", "notice"]);
      expect(s.restoredInput).toEqual({ text: "also add redis", file: null });
    });

    it("reopens it again when the retry fails too", () => {
      let s = replyFails({ status: 502, body: { detail: "down" } }, null);
      s = run(s, start(3, false, answered, null), respond(3, { status: 502, body: {} }, false));
      expect(selectActiveForm(s)?.questions).toEqual(q);
    });
  });

  it.each([
    [409, "Still working on the previous message"],
    [502, "Could not get a draft from the model server"],
    [0, "Could not reach the playground server"],
    [500, "Could not get a reply from the server"],
  ])("status %i", (status, title) => {
    const s = run(initialState(), start(1), fail(status, { detail: "d" }));
    const r = last(s);
    expect(r.kind === "notice" && r.title).toBe(title);
    expect(s.turnRunning).toBe(false);
    expect(kinds(s)).not.toContain("pending");
  });
});

describe("editor", () => {
  const withDraft = () => run(initialState(), start(1), respond(1, ok(slaV1)));

  it("replaces untouched editor text with a new draft", () => {
    const s = run(withDraft(), start(2, false), respond(2, ok(slaV2), false));
    expect(s.editedSla).toBe(JSON.stringify(slaV2, null, 2));
    expect(s.pendingDraft).toBeNull();
  });

  it("keeps hand edits and asks before replacing them", () => {
    let s = run(withDraft(), { type: "set-editor-text", text: "{\"mine\": true}" });
    expect(isEdited(s)).toBe(true);
    s = run(s, start(2, false), respond(2, ok(slaV2), false));
    expect(s.editedSla).toBe("{\"mine\": true}");
    expect(s.pendingDraft).toBe(slaV2);
    expect(s.baselineText).toBe(JSON.stringify(slaV2, null, 2));
    expect(run(s, { type: "reset-to-model" }).editedSla).toBe(JSON.stringify(slaV2, null, 2));
    expect(run(s, { type: "dismiss-pending-draft" }).pendingDraft).toBeNull();
  });

  it("resets to the model draft", () => {
    const s = run(withDraft(), { type: "set-editor-text", text: "x" }, { type: "reset-to-model" });
    expect(isEdited(s)).toBe(false);
  });

  it("loads a failed candidate without moving the baseline", () => {
    const s = run(withDraft(), { type: "load-candidate", sla: slaV2 });
    expect(s.editedSla).toBe(JSON.stringify(slaV2, null, 2));
    expect(s.baselineText).toBe(JSON.stringify(slaV1, null, 2));
    expect(s.codeViewRequest).toBe(1);
  });
});

describe("accept, settings, new session", () => {
  const withDraft = () => run(initialState(), start(1), respond(1, ok(slaV1)));

  it("accepts only when there is a draft", () => {
    expect(run(initialState(), { type: "accept" }).accepted).toBe(false);
    const s = run(withDraft(), { type: "accept" });
    expect(s.accepted).toBe(true);
    expect(s.rounds.at(-1)).toMatchObject({ kind: "accepted", draft: 1 });
    expect(run(s, { type: "keep-refining" }).accepted).toBe(false);
  });

  it("locks settings once a session exists", () => {
    const changed = { ...initialState().settings, maxRetries: 5 };
    expect(run(initialState(), { type: "set-settings", settings: changed }).settings.maxRetries).toBe(5);
    expect(run(withDraft(), { type: "set-settings", settings: changed }).settings.maxRetries).toBe(3);
  });

  it("new session resets everything but the settings are open again", () => {
    const s = run(withDraft(), { type: "new-session", token: 5 });
    expect(s).toEqual({ ...initialState(), requestToken: 5 });
  });

  it("new session keeps the chosen settings", () => {
    const changed = { ...initialState().settings, maxRetries: 5 };
    const s = run(
      initialState(),
      { type: "set-settings", settings: changed },
      start(1),
      respond(1, ok(slaV1)),
      { type: "new-session", token: 5 },
    );
    expect(s.settings.maxRetries).toBe(5);
    expect(run(s, { type: "set-settings", settings: initialState().settings }).settings.maxRetries).toBe(3);
  });

  it("opening from the history replaces the session with the saved SLA as the baseline", () => {
    const s = run(withDraft(), { type: "open-history", token: 6, title: "shop", sla: "{}" });
    expect(s).toEqual({
      ...initialState(),
      requestToken: 6,
      editedSla: "{}",
      baselineText: "{}",
      historySeed: "shop",
    });
    expect(isEdited(s)).toBe(false);
  });
});

describe("turn progress", () => {
  const rejected: Attempt = { attempt: 1, errors: ["e1", "e2"] };
  const pending = (s: SessionState) => s.rounds.find((r): r is Extract<Round, { kind: "pending" }> => r.kind === "pending");
  const progress = (token: number, attempts: Attempt[]): SessionAction => ({ type: "turn-progress", token, attempts });

  it("adds finished attempts to the pending round", () => {
    const s = run(initialState(), start(1), progress(1, [rejected]));
    expect(pending(s)?.attempts).toEqual([rejected]);
  });

  it("takes the attempt count from the settings at turn-start", () => {
    const changed = { ...initialState().settings, maxRetries: 5 };
    let s = run(initialState(), { type: "set-settings", settings: changed }, start(1));
    // The first turn's settings are still editable while it runs.
    s = run(s, { type: "set-settings", settings: initialState().settings });
    expect(pending(s)?.maxAttempts).toBe(5);
  });

  it("returns the same state for a poll with nothing new", () => {
    const s = run(initialState(), start(1), progress(1, [rejected]));
    expect(run(s, progress(1, [rejected]))).toBe(s);
    expect(run(s, progress(1, []))).toBe(s);
  });

  it("ignores a poll that returns after the turn ended", () => {
    const done = run(initialState(), start(1), respond(1, ok(slaV1)));
    expect(run(done, progress(1, [rejected]))).toBe(done);
    const replaced = run(initialState(), start(1), { type: "new-session", token: 2 });
    expect(run(replaced, progress(1, [rejected]))).toBe(replaced);
    const superseded = run(initialState(), start(1), start(2));
    expect(run(superseded, progress(1, [rejected]))).toBe(superseded);
  });
});

describe("progress polling", () => {
  interface Deferred {
    resolve: (res: Response) => void;
  }
  let post: Deferred | null;
  let attempts: Attempt[];
  /** Answers each progress poll; tests swap it to delay or fail one. */
  let pollReply: () => unknown;
  let backend: FakeBackend;
  const polls = () => backend.calls.filter((call) => call.method === "GET").map((call) => call.path);
  const postBodies = () =>
    backend.calls.filter((call) => call.method === "POST").map((call) => call.body as Record<string, unknown>);

  beforeEach(() => {
    vi.useFakeTimers();
    post = null;
    attempts = [];
    pollReply = () => json({ attempts });
    const deferPost = () =>
      new Promise<Response>((resolve) => {
        post = { resolve };
      });
    backend = createFakeBackend({
      "GET /playground/turns/:id": () => pollReply(),
      "DELETE /playground/sessions/:id": () => undefined,
      "POST /playground/sessions": deferPost,
      "POST /playground/sessions/:id/answer": deferPost,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** The controller as a page has it: on the addon client of a host talking to the fake backend. */
  const renderController = (...args: Parameters<typeof useSessionController>) =>
    renderHook(() => useSessionController(...args), { wrapper: hostWrapper(backend) });

  const tick = () => act(() => vi.advanceTimersByTimeAsync(TURN_POLL_INTERVAL_MS));
  // The fake backend records a request once it has read the body, a few microtasks after the send.
  const flush = () => act(() => vi.advanceTimersByTimeAsync(0));
  const pendingAttempts = (s: SessionState) => {
    const r = s.rounds.find((x) => x.kind === "pending");
    return r?.kind === "pending" ? r.attempts : null;
  };

  it("polls the turn the request was sent with until the response arrives", async () => {
    const { result } = renderController();
    let sent!: Promise<void>;
    act(() => {
      sent = result.current.send("an nginx server");
    });
    await flush();
    const turnId = postBodies()[0]?.turn_id as string;
    expect(turnId).toMatch(/^[0-9a-f]{32}$/);

    await tick();
    expect(polls()).toEqual([`/playground/turns/${turnId}`]);
    expect(pendingAttempts(result.current.state)).toEqual([]);

    attempts = [{ attempt: 1, errors: ["bad port"] }];
    await tick();
    expect(pendingAttempts(result.current.state)).toEqual(attempts);

    await act(async () => {
      post!.resolve(json({ session_id: "s1", sla: slaV1, questions: [], attempts: [...attempts, { attempt: 2, errors: [] }] }));
      await sent;
    });
    const count = polls().length;
    await tick();
    await tick();
    expect(polls()).toHaveLength(count);
    expect(result.current.state.rounds.at(-1)?.kind).toBe("draft");
  });

  it("sends the playground's fixed customer ID instead of the setting", async () => {
    const { result } = renderController(() => ({ ...initialState(), settings: { ...initialState().settings, customerId: "mine" } }), {
      fixedCustomerId: "acme",
    });
    act(() => {
      void result.current.send("hi");
    });
    await flush();
    expect(postBodies()[0]?.customer_id).toBe("acme");
  });

  it("keeps polling through a 404 from before the request reached the server", async () => {
    pollReply = () => {
      pollReply = () => json({ attempts });
      return json({ detail: "unknown turn" }, { status: 404 });
    };
    const { result } = renderController();
    act(() => {
      void result.current.send("hi");
    });
    attempts = [{ attempt: 1, errors: ["e"] }];
    await tick();
    expect(pendingAttempts(result.current.state)).toEqual([]);
    await tick();
    expect(pendingAttempts(result.current.state)).toEqual(attempts);
  });

  it("stops polling on New session", async () => {
    const { result } = renderController();
    act(() => {
      void result.current.send("hi");
    });
    await tick();
    act(() => result.current.newSession());
    const count = polls().length;
    await tick();
    await tick();
    expect(polls()).toHaveLength(count);
    expect(result.current.state.rounds).toEqual([]);
  });

  it("drops a poll that comes back after the response", async () => {
    let answerPoll: ((res: Response) => void) | null = null;
    pollReply = () =>
      new Promise<Response>((resolve) => {
        answerPoll = resolve;
      });
    const { result } = renderController();
    let sent!: Promise<void>;
    act(() => {
      sent = result.current.send("hi");
    });
    await tick();
    expect(answerPoll).not.toBeNull();
    await act(async () => {
      post!.resolve(json({ session_id: "s1", sla: slaV1, questions: [], attempts: [{ attempt: 1, errors: [] }] }));
      await sent;
    });
    const settled = result.current.state;
    await act(() => {
      answerPoll!(json({ attempts: [{ attempt: 1, errors: ["late"] }] }));
      return Promise.resolve();
    });
    expect(result.current.state).toBe(settled);
    await tick();
    expect(polls()).toHaveLength(1);
  });
});
