import { renderInHost } from "@oakestra/dashboard-sdk/testing";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearViewedDraft, type DraftRound } from "@/components/output/draft-view";
import { EditorValidationProvider } from "@/hooks/editor-validation-provider";
import { SessionContext } from "@/hooks/session-context";
import { initialState, type SessionApi, type SessionState } from "@/hooks/use-session";
import { slaText } from "@/lib/sla";
import { Workspace } from "./Workspace";

function draftRound(draft: number): DraftRound {
  return {
    id: draft,
    kind: "draft",
    draft,
    sla: { applications: [{ application_name: "a", microservices: [{ microservice_name: "web", memory: draft }] }] },
    changes: [],
    questions: [],
    attempts: [],
    frozen: null,
  };
}

function stateWith(n: number): SessionState {
  const rounds = Array.from({ length: n }, (_, i) => draftRound(i + 1));
  const text = slaText(rounds[n - 1].sla);
  return { ...initialState(), sessionId: "s1", rounds, draftCount: n, modelSla: rounds[n - 1].sla, editedSla: text, baselineText: text, nextId: n + 1 };
}

// Cast rather than spelled out in full, so a new SessionApi member elsewhere doesn't break this.
const fakeApi = (state: SessionState) => ({ state }) as unknown as SessionApi;

const workspace = (state: SessionState) => (
  <SessionContext.Provider value={fakeApi(state)}>
    <EditorValidationProvider>
      <Workspace />
    </EditorValidationProvider>
  </SessionContext.Provider>
);

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  clearViewedDraft();
  localStorage.clear();
});

// jsdom has no ResizeObserver and no widths, so the workspace is always narrow here.
describe("Workspace, narrow", () => {
  it("shows one pane at a time and keeps the other mounted", async () => {
    const user = userEvent.setup();
    renderInHost(workspace(stateWith(1)));
    const sla = screen.getByRole("region", { name: "SLA", hidden: true });
    expect(screen.getByRole("tab", { name: "Conversation" })).toHaveAttribute("aria-selected", "true");
    expect(sla).not.toBeVisible();

    await user.click(screen.getByRole("tab", { name: "SLA" }));
    expect(sla).toBeVisible();
    expect(screen.getByRole("tabpanel", { name: "SLA" })).toContainElement(sla);
    expect(screen.getByRole("region", { name: "Conversation", hidden: true })).not.toBeVisible();
  });

  it("marks a draft that lands while the conversation shows, until the SLA is opened", async () => {
    const user = userEvent.setup();
    const { rerender } = renderInHost(workspace(stateWith(1)));
    expect(screen.getByRole("tab", { name: "SLA" })).toBeInTheDocument();

    rerender(workspace(stateWith(2)));
    await user.click(screen.getByRole("tab", { name: /^SLA\s*\(new draft\)$/ }));
    expect(screen.getByRole("tab", { name: "SLA" })).toHaveAttribute("aria-selected", "true");
  });

  it("switches to the SLA when a draft is picked in the conversation", async () => {
    const user = userEvent.setup();
    renderInHost(workspace(stateWith(2)));
    await user.click(screen.getByRole("button", { name: "View draft 1 in the SLA pane" }));
    expect(screen.getByRole("tab", { name: "SLA" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Viewing draft 1")).toBeVisible();
  });
});
