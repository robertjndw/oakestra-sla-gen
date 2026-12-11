import { usePreference } from "@oakestra/dashboard-sdk";
import { useEffect, useState, type ReactNode } from "react";
import { DEFAULT_SETTINGS } from "@/lib/constants";
import { usePlayground } from "@/playground/playground-context";
import { SessionContext } from "./session-context";
import { isSettings, restoreSession, usePersistSession } from "./session-persistence";
import { useRecordHistory } from "./use-history";
import { sessionReducer, useSessionController, type SessionState } from "./use-session";

/** Nothing came back from a reload: no conversation and nothing in the editor. */
const isBlank = (s: SessionState) => !s.sessionId && s.rounds.length === 0 && s.editedSla === "";

export function SessionProvider({ children }: { children: ReactNode }) {
  const { storageKey, fixedCustomerId, seed } = usePlayground();
  const [savedSettings, saveSettings] = usePreference("session-settings", DEFAULT_SETTINGS, { isValid: isSettings });
  // The controller reads its initial state once, so the settings are taken from the first render.
  const [initialSettings] = useState(savedSettings);
  const sessionKey = storageKey("session");
  const session = useSessionController(
    () => {
      const restored = restoreSession(sessionKey, initialSettings);
      if (!seed || !isBlank(restored)) return restored;
      // Applied to the initial state rather than dispatched after mount, so the empty playground
      // never flashes first. Token 0 is the controller's starting token.
      return sessionReducer(restored, { type: "open-history", token: 0, title: seed.title, sla: seed.sla });
    },
    { fixedCustomerId, seed },
  );
  const { settings } = session.state;
  // The last chosen options become the defaults of the next session, also in other tabs.
  useEffect(() => saveSettings(settings), [settings, saveSettings]);
  usePersistSession(session.state, sessionKey);
  useRecordHistory(session.state, storageKey("history"));
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
