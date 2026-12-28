import { createContext, useContext, type ComponentType } from "react";
import type { ValidationStatus } from "@/hooks/use-validation";

/**
 * What the toolbar action of a page (Deploy, Add services) gets to see. Everything describes the
 * editor's working copy: the text Accept accepts and Copy/Download hand out, hand edits included.
 * An older draft the user is only viewing is never passed: it is read-only and can't be accepted.
 */
export interface PlaygroundActionsProps {
  /** Working copy as JSON text. Empty until there is a draft or a reopened SLA. */
  sla: string;
  /**
   * Live validation of `sla`. "valid" means it parsed and the server found no problems; while the
   * text was just edited it is "checking". `errors` is empty unless status is "invalid".
   */
  validation: { status: ValidationStatus; errors: string[] };
  /** The model is working on a turn. Its draft may replace `sla` when it lands. */
  turnRunning: boolean;
}

/** Where a playground is shown. Each scope keeps its own conversation. */
export type PlaygroundScope = "page" | `app-${string}`;

/** Browser storage the playground keeps outside usePreference (see lib/storage.ts for why). */
export type StorageName = "session" | "composer" | "history";

export interface PlaygroundConfig {
  storageKey: (name: StorageName) => string;
  /** Sent as the customer ID of every new session; the setting is hidden while it is set. */
  fixedCustomerId: string | null;
  /** The page's own toolbar action, rendered after New session. */
  Actions?: ComponentType<PlaygroundActionsProps>;
  /**
   * An SLA to open on mount, as if picked from the history. Ignored when a reload brought back a
   * conversation or an edited SLA, so it never overwrites work.
   */
  seed?: { title: string; sla: string } | null;
}

/** Names whose state belongs to one playground rather than to the user. */
const SCOPED: ReadonlySet<StorageName> = new Set(["session", "composer"]);

/**
 * Usernames are only unique within an organization, so the organization id is part of the key:
 * alice of one organization must not see alice of another one's history on a shared browser.
 * The keys are the ones earlier versions of the addon used, so saved history survives. `addonId` is
 * the installed name, from useAddonContext().
 */
export function playgroundStorageKey(
  addonId: string,
  organization: string | null,
  username: string,
  scope: PlaygroundScope,
) {
  return (name: StorageName): string => {
    const key = `oakestra.addon.${addonId}.${organization ?? "none"}.${username}.${name}`;
    return SCOPED.has(name) ? `${key}.${scope}` : key;
  };
}

// Only used by tests that render a component without a PlaygroundProvider. Every page has one.
export const PlaygroundContext = createContext<PlaygroundConfig>({
  storageKey: playgroundStorageKey("sla-generator", null, "anonymous", "page"),
  fixedCustomerId: null,
});

export function usePlayground(): PlaygroundConfig {
  return useContext(PlaygroundContext);
}
