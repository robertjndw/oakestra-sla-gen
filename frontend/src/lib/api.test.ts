import { createFakeBackend, json, type FakeBackend, type FakeRouteHandler } from "@oakestra/dashboard-sdk/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addonClient } from "@/test/utils";
import { createPlaygroundApi, newTurnId, type PlaygroundApi, type SessionResult } from "./api";
import { DEFAULT_SETTINGS, TURN_POLL_GIVE_UP_MS, TURN_POLL_INTERVAL_MS } from "./constants";

const networkFailure = () => {
  throw new TypeError("Failed to fetch");
};

function apiFor(backend: FakeBackend): PlaygroundApi {
  return createPlaygroundApi(addonClient(backend));
}

const bodies = (backend: FakeBackend) => backend.calls.map((call) => call.body);

afterEach(() => vi.unstubAllGlobals());

describe("api", () => {
  it("reports a network failure as status 0", async () => {
    const api = apiFor(createFakeBackend({ "POST /validate": networkFailure }));
    const res = await api.validate({});
    expect(res.status).toBe(0);
    expect(res.body.detail).toMatch(/Could not reach the .* backend/);
  });

  it("survives a non-JSON error page", async () => {
    const api = apiFor(
      createFakeBackend({ "POST /playground/sessions/:id/answer": () => new Response("<html>500</html>", { status: 500 }) }),
    );
    const res = await api.answerSession("id", "hi");
    expect(res.status).toBe(500);
    expect(res.body.detail).toMatch(/backend ran into an error/);
  });

  it("passes a JSON error body through with its status", async () => {
    const api = apiFor(
      createFakeBackend({ "POST /playground/sessions/:id/answer": () => json({ detail: "busy" }, { status: 409 }) }),
    );
    expect(await api.answerSession("id", "hi")).toEqual({ status: 409, body: { detail: "busy" } });
  });

  it("treats a proxy gateway error as an unreachable API", async () => {
    const api = apiFor(
      createFakeBackend({ "POST /playground/sessions/:id/answer": () => new Response("<html>502</html>", { status: 502 }) }),
    );
    expect((await api.answerSession("id", "hi")).status).toBe(0);
  });

  it("sends snake_case settings to the sessions route", async () => {
    const backend = createFakeBackend({ "POST /playground/sessions": () => json({ session_id: "s" }) });
    await apiFor(backend).startSession({ ...DEFAULT_SETTINGS, customerId: "  " }, "desc", {
      name: "compose.yaml",
      text: "services: {}",
      kind: "compose",
    });
    expect(backend.calls).toEqual([
      {
        method: "POST",
        path: "/playground/sessions",
        body: { max_retries: 3, check_images: true, description: "desc", compose: "services: {}" },
      },
    ]);
  });

  it("sends an uploaded SLA under the sla key", async () => {
    const backend = createFakeBackend({ "POST /playground/sessions": () => json({ session_id: "s" }) });
    await apiFor(backend).startSession(DEFAULT_SETTINGS, "", { name: "sla.json", text: "{}", kind: "sla" });
    const body = bodies(backend)[0] as Record<string, unknown>;
    expect(body.sla).toBe("{}");
    expect(body).not.toHaveProperty("compose");
    // Left out so the server can keep the uploaded SLA's own customerID.
    expect(body).not.toHaveProperty("customer_id");
  });

  it("sends a customer id only when one is set", async () => {
    const backend = createFakeBackend({ "POST /playground/sessions": () => json({ session_id: "s" }) });
    await apiFor(backend).startSession({ ...DEFAULT_SETTINGS, customerId: " acme " }, "desc");
    expect((bodies(backend)[0] as Record<string, unknown>).customer_id).toBe("acme");
  });

  it("sends a turn id only when one is given", async () => {
    const backend = createFakeBackend({
      "POST /playground/sessions": () => json({}),
      "POST /playground/sessions/:id/answer": () => json({}),
    });
    const api = apiFor(backend);
    await api.startSession(DEFAULT_SETTINGS, "desc", null, "turn-1234");
    await api.answerSession("s", "x", "turn-5678");
    await api.answerSession("s", "x");
    const sent = bodies(backend) as Record<string, unknown>[];
    expect(sent[0]?.turn_id).toBe("turn-1234");
    expect(sent[1]).toEqual({ text: "x", turn_id: "turn-5678" });
    expect(sent[2]).toEqual({ text: "x" });
  });

  it("polls a turn's progress with a GET", async () => {
    const backend = createFakeBackend({
      "GET /playground/turns/:id": () => json({ attempts: [{ attempt: 1, errors: ["e"] }] }),
    });
    const res = await apiFor(backend).fetchTurnProgress("t/1");
    expect(backend.calls).toEqual([{ method: "GET", path: "/playground/turns/t%2F1" }]);
    expect(res).toEqual({ status: 200, body: { attempts: [{ attempt: 1, errors: ["e"] }] } });
  });

  it("makes turn ids the server accepts, without crypto.randomUUID", () => {
    // randomUUID is missing outside secure contexts, e.g. a dashboard on plain http.
    vi.stubGlobal("crypto", { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) });
    const a = newTurnId();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(newTurnId()).not.toBe(a);
  });

  it("encodes the session id", async () => {
    const backend = createFakeBackend({ "POST /playground/sessions/:id/answer": () => json({}) });
    await apiFor(backend).answerSession("a/b", "x");
    expect(backend.calls[0]?.path).toBe("/playground/sessions/a%2Fb/answer");
  });

  it("deletes a session", async () => {
    const backend = createFakeBackend({ "DELETE /playground/sessions/:id": () => undefined });
    expect((await apiFor(backend).deleteSession("s1")).status).toBe(204);
    expect(backend.calls).toEqual([{ method: "DELETE", path: "/playground/sessions/s1" }]);
  });
});

describe("runTurn", () => {
  const draft = { session_id: "s1", sla: {}, questions: [], attempts: [{ attempt: 1, errors: [] }] };
  const attempts = [{ attempt: 1, errors: ["bad port"] }];

  type Reply = () => unknown;
  let postReply: Reply;
  /** Progress replies in order; the last one repeats. */
  let pollReplies: Reply[];
  let postHeaders: Headers | undefined;
  let backend: FakeBackend;
  let api: PlaygroundApi;
  const polls = () => backend.calls.filter((call) => call.method === "GET");
  const post: FakeRouteHandler = (request) => {
    postHeaders = request.headers;
    return postReply();
  };

  beforeEach(() => {
    postReply = () => json({ session_id: "s1", turn_id: "t1" }, { status: 202 });
    pollReplies = [() => json({ attempts: [] })];
    postHeaders = undefined;
    backend = createFakeBackend({
      "POST /playground/sessions": post,
      "POST /playground/sessions/:id/answer": post,
      "GET /playground/turns/:id": () => (pollReplies.length > 1 ? pollReplies.shift()! : pollReplies[0])(),
    });
    api = apiFor(backend);
    vi.useFakeTimers();
  });

  afterEach(() => vi.useRealTimers());

  /** Starts a turn and lets fake time run until it settles. */
  async function settle(p: Promise<SessionResult>, maxMs = TURN_POLL_GIVE_UP_MS * 2): Promise<SessionResult> {
    let out: SessionResult | undefined;
    void p.then((r) => (out = r));
    for (let t = 0; out === undefined && t <= maxMs; t += TURN_POLL_INTERVAL_MS) {
      await vi.advanceTimersByTimeAsync(TURN_POLL_INTERVAL_MS);
    }
    if (out === undefined) throw new Error("runTurn never settled");
    return out;
  }

  it("asks for an async turn and sends the turn id in the body", async () => {
    postReply = () => json(draft);
    await settle(api.runTurn({ kind: "answer", sessionId: "a/b", text: "x" }, { turnId: "t1" }));
    expect(backend.calls[0]).toEqual({
      method: "POST",
      path: "/playground/sessions/a%2Fb/answer",
      body: { text: "x", turn_id: "t1" },
    });
    expect(postHeaders?.get("prefer")).toBe("respond-async");
    expect(postHeaders?.get("content-type")).toMatch(/application\/json/);
  });

  it("polls a 202 turn until it is done and returns its result as the response", async () => {
    pollReplies = [
      () => json({ attempts: [], done: false }),
      () => json({ attempts, done: false }),
      () => json({ attempts, done: true, status: 200, result: draft }),
    ];
    const onAttempts = vi.fn();
    const res = await settle(
      api.runTurn({ kind: "start", settings: DEFAULT_SETTINGS, description: "nginx" }, { turnId: "t1", onAttempts }),
    );
    expect(res).toEqual({ status: 200, body: draft });
    expect(polls().map((call) => call.path)).toEqual(Array(3).fill("/playground/turns/t1"));
    expect(onAttempts).toHaveBeenCalledWith(attempts);
  });

  it("returns a failed turn's status and body like the blocking call would", async () => {
    const failed = { detail: "no valid SLA", errors: ["e"], last_candidate: null, attempts, session_id: "s1" };
    pollReplies = [() => json({ attempts, done: true, status: 422, result: failed })];
    const res = await settle(api.runTurn({ kind: "answer", sessionId: "s1", text: "x" }));
    expect(res).toEqual({ status: 422, body: failed });
  });

  it("passes a blocking server's answer straight through, without waiting for a poll", async () => {
    postReply = () => json(draft);
    const p = api.runTurn({ kind: "answer", sessionId: "s1", text: "x" });
    let out: SessionResult | undefined;
    void p.then((r) => (out = r));
    await vi.advanceTimersByTimeAsync(0);
    expect(out).toEqual({ status: 200, body: draft });
    expect(polls()).toHaveLength(0);
  });

  it("passes an error from before the turn started straight through", async () => {
    postReply = () => json({ detail: "busy" }, { status: 409 });
    expect(await settle(api.runTurn({ kind: "answer", sessionId: "s1", text: "x" }))).toEqual({
      status: 409,
      body: { detail: "busy" },
    });
  });

  it("reports progress while a blocking request is still open", async () => {
    let answerPost!: (r: Response) => void;
    postReply = () => new Promise((resolve) => (answerPost = resolve));
    pollReplies = [() => json({ detail: "unknown turn" }, { status: 404 }), () => json({ attempts })];
    const onAttempts = vi.fn();
    const p = api.runTurn({ kind: "answer", sessionId: "s1", text: "x" }, { onAttempts });
    await vi.advanceTimersByTimeAsync(TURN_POLL_INTERVAL_MS * 2);
    expect(onAttempts).toHaveBeenCalledWith(attempts);
    answerPost(json(draft));
    expect(await p).toEqual({ status: 200, body: draft });
  });

  it("gives up with status 0 when the turn is lost after the 202", async () => {
    pollReplies = [() => json({ detail: "unknown turn" }, { status: 404 })];
    const res = await settle(api.runTurn({ kind: "answer", sessionId: "s1", text: "x" }));
    expect(res.status).toBe(0);
    expect(res.body.detail).toMatch(/Lost track of the turn/);
    expect(polls()).toHaveLength(1);
  });

  it("rides out network errors and proxy errors while polling", async () => {
    pollReplies = [
      networkFailure,
      () => new Response("<html>502</html>", { status: 502 }),
      () => new Response("<html>500</html>", { status: 500, statusText: "Server Error" }),
      () => json({ attempts, done: true, status: 200, result: draft }),
    ];
    expect(await settle(api.runTurn({ kind: "answer", sessionId: "s1", text: "x" }))).toEqual({ status: 200, body: draft });
  });

  it("stops after about a minute of failing polls", async () => {
    pollReplies = [networkFailure];
    const res = await settle(api.runTurn({ kind: "answer", sessionId: "s1", text: "x" }));
    expect(res.status).toBe(0);
    expect(res.body.detail).toMatch(/Lost contact with the server/);
    const n = polls().length;
    expect(n).toBeGreaterThanOrEqual(TURN_POLL_GIVE_UP_MS / TURN_POLL_INTERVAL_MS);
    expect(n).toBeLessThanOrEqual(TURN_POLL_GIVE_UP_MS / TURN_POLL_INTERVAL_MS + 2);
  });

  it("stops polling once the caller abandons the turn", async () => {
    let stopped = false;
    const p = api.runTurn({ kind: "answer", sessionId: "s1", text: "x" }, { stopped: () => stopped });
    await vi.advanceTimersByTimeAsync(TURN_POLL_INTERVAL_MS * 2);
    stopped = true;
    const res = await settle(p);
    const n = polls().length;
    await vi.advanceTimersByTimeAsync(TURN_POLL_INTERVAL_MS * 3);
    expect(polls()).toHaveLength(n);
    expect(res.status).toBe(0);
  });
});
