import { createMemoryPreferenceStore, preferenceKey, useAddonClient, type AddonClient } from "@oakestra/dashboard-sdk";
import {
  createTestHost,
  renderInHost,
  TestHostProvider,
  type FakeBackend,
  type RenderInHostOptions,
} from "@oakestra/dashboard-sdk/testing";
import { TooltipProvider } from "@oakestra/ui";
import { renderHook } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { useLocation } from "react-router";
import type { PlaygroundActionsProps } from "@/playground/playground-context";

/**
 * renderInHost with the TooltipProvider the shell puts around every page (the test host has none).
 * Rerendering with `rerender` needs the wrapper too, so it comes back wrapped as well.
 */
export function renderInShell(ui: ReactElement, options?: RenderInHostOptions) {
  const wrap = (node: ReactElement) => <TooltipProvider delayDuration={0}>{node}</TooltipProvider>;
  const result = renderInHost(wrap(ui), options);
  return { ...result, rerender: (next: ReactElement) => result.rerender(wrap(next)) };
}

/** Renders a toolbar action next to the current path, to see where it navigated. */
export function InToolbar({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Location />
    </>
  );
}

function Location() {
  return <output data-testid="location">{useLocation().pathname}</output>;
}

export const actionProps = (sla: unknown, overrides: Partial<PlaygroundActionsProps> = {}): PlaygroundActionsProps => ({
  sla: typeof sla === "string" ? sla : JSON.stringify(sla),
  validation: { status: "valid", errors: [] },
  turnRunning: false,
  ...overrides,
});

/** A renderHook wrapper: the test host, talking to a fake backend. */
export function hostWrapper(backend: FakeBackend) {
  const testHost = createTestHost({ backend });
  return function HostWrapper({ children }: { children: ReactNode }) {
    return <TestHostProvider testHost={testHost}>{children}</TestHostProvider>;
  };
}

/** The client useAddonClient() gives the addon, talking to a fake backend. */
export function addonClient(backend: FakeBackend): AddonClient {
  const { result } = renderHook(() => useAddonClient(), { wrapper: hostWrapper(backend) });
  return result.current;
}

// The test host's default user and addon id.
const testPreferenceKey = (name: string) => preferenceKey("test-user", "test-addon", name);

/** Preferences as the test host's default user would have saved them for this addon. */
export function savedPreferences(values: Record<string, unknown>) {
  return createMemoryPreferenceStore(
    Object.fromEntries(Object.entries(values).map(([name, value]) => [testPreferenceKey(name), JSON.stringify(value)])),
  );
}

export function readPreference(store: ReturnType<typeof savedPreferences>, name: string): unknown {
  const raw = store.get(testPreferenceKey(name));
  return raw === null ? undefined : JSON.parse(raw);
}
