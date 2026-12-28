import { renderInHost } from "@oakestra/dashboard-sdk/testing";
import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PlaygroundContext, playgroundStorageKey, type PlaygroundConfig } from "@/playground/playground-context";
import { readPreference, savedPreferences } from "@/test/utils";
import { useSessionContext } from "./session-context";
import { SessionProvider } from "./session-provider";

function Probe() {
  const { state, newSession, openFromHistory, setSettings } = useSessionContext();
  return (
    <>
      <output data-testid="probe">
        {JSON.stringify({ seed: state.historySeed, sla: state.editedSla, retries: state.settings.maxRetries })}
      </output>
      <button onClick={() => openFromHistory({ title: "other", sla: "{}" })}>open other</button>
      <button onClick={newSession}>new session</button>
      <button onClick={() => setSettings({ ...state.settings, maxRetries: 4 })}>four attempts</button>
    </>
  );
}

interface Probed {
  seed: string | null;
  sla: string;
  retries: number;
}
const probe = () => JSON.parse(screen.getByTestId("probe").textContent) as Probed;
const click = (name: string) => act(() => screen.getByRole("button", { name }).click());

const storageKey = playgroundStorageKey("test-addon", "org-1", "test-user", "page");
const SESSION_STORAGE_KEY = storageKey("session");

function renderWith(config: Partial<PlaygroundConfig>, preferences = savedPreferences({})) {
  renderInHost(
    <PlaygroundContext value={{ storageKey, fixedCustomerId: null, ...config }}>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </PlaygroundContext>,
    { preferences },
  );
  return probe();
}

const seed = { title: "from the dashboard", sla: '{"applications":[]}' };

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("SessionProvider", () => {
  it("opens the page's seed SLA when nothing was restored", () => {
    expect(renderWith({ seed })).toMatchObject({ seed: "from the dashboard", sla: seed.sla });
  });

  it("starts a new session from the seed again", () => {
    renderWith({ seed });
    click("open other");
    expect(probe()).toMatchObject({ seed: "other", sla: "{}" });
    click("new session");
    expect(probe()).toMatchObject({ seed: "from the dashboard", sla: seed.sla });
  });

  it("starts a new session blank without a seed", () => {
    renderWith({});
    click("open other");
    click("new session");
    expect(probe()).toMatchObject({ seed: null, sla: "" });
  });

  it("leaves a restored conversation alone", () => {
    const snap = { ...JSON.parse(JSON.stringify(baseSnapshot)), editedSla: "{}" };
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(snap));
    expect(renderWith({ seed })).toMatchObject({ seed: null, sla: "{}" });
  });

  it("starts with the settings the user chose last, and remembers new ones", () => {
    const preferences = savedPreferences({ "session-settings": { maxRetries: 7, customerId: "", checkImages: true } });
    expect(renderWith({}, preferences).retries).toBe(7);
    click("four attempts");
    expect(readPreference(preferences, "session-settings")).toMatchObject({ maxRetries: 4 });
  });

  it("falls back to the defaults for saved settings that are no longer valid", () => {
    const preferences = savedPreferences({ "session-settings": { maxRetries: 99, customerId: "", checkImages: true } });
    expect(renderWith({}, preferences).retries).toBe(3);
  });
});

// The smallest snapshot restoreSession accepts.
const baseSnapshot = {
  version: 1,
  sessionId: null,
  rounds: [],
  settings: { maxRetries: 3, customerId: "", checkImages: true },
  modelSla: null,
  previousModelSla: null,
  draftCount: 0,
  editedSla: "",
  baselineText: "",
  pendingDraft: null,
  accepted: false,
  historySeed: null,
  nextId: 1,
};
