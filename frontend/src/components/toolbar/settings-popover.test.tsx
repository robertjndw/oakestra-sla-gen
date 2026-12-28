import { renderInHost } from "@oakestra/dashboard-sdk/testing";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SessionContext } from "@/hooks/session-context";
import { initialState, type SessionApi } from "@/hooks/use-session";
import { PlaygroundContext, playgroundStorageKey } from "@/playground/playground-context";
import { SettingsPopover } from "./settings-popover";

function fakeApi(overrides: Partial<SessionApi> = {}): SessionApi {
  const noop = vi.fn();
  return {
    state: initialState(),
    settingsLocked: false,
    hasUnacceptedWork: false,
    send: vi.fn().mockResolvedValue(undefined),
    answer: vi.fn().mockResolvedValue(undefined),
    accept: noop,
    keepRefining: noop,
    newSession: noop,
    openFromHistory: noop,
    loadCandidate: noop,
    setEditorText: noop,
    resetToModel: noop,
    setSettings: noop,
    dismissPendingDraft: noop,
    ...overrides,
  };
}

const playground = (fixedCustomerId: string | null) => ({
  storageKey: playgroundStorageKey("test-addon", fixedCustomerId, "alice", "page"),
  fixedCustomerId,
});

describe("SettingsPopover", () => {
  it("does not open a help tooltip just because the popover opened", async () => {
    const user = userEvent.setup();
    renderInHost(
      <SessionContext.Provider value={fakeApi()}>
        <SettingsPopover />
      </SessionContext.Provider>,
    );
    await user.click(screen.getByRole("button", { name: /settings/i }));

    expect(screen.getByLabelText("Attempts per round")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "About Attempts per round" })).not.toHaveFocus();
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("hides the customer ID when the playground fixes it", async () => {
    const user = userEvent.setup();
    renderInHost(
      <PlaygroundContext value={playground("acme")}>
        <SessionContext.Provider value={fakeApi()}>
          <SettingsPopover />
        </SessionContext.Provider>
      </PlaygroundContext>,
    );
    await user.click(screen.getByRole("button", { name: /settings/i }));
    expect(screen.getByLabelText("Attempts per round")).toBeInTheDocument();
    expect(screen.queryByLabelText("Customer ID")).toBeNull();
  });

  it("clamps the attempts when the field loses focus", async () => {
    const user = userEvent.setup();
    const setSettings = vi.fn();
    renderInHost(
      <SessionContext.Provider value={fakeApi({ setSettings })}>
        <SettingsPopover />
      </SessionContext.Provider>,
    );
    await user.click(screen.getByRole("button", { name: /settings/i }));
    const field = screen.getByLabelText("Attempts per round");
    await user.clear(field);
    await user.type(field, "999");
    await user.tab();
    expect(field).not.toHaveValue(999);
    expect(setSettings).toHaveBeenLastCalledWith(expect.objectContaining({ maxRetries: Number((field as HTMLInputElement).value) }));
  });
});
