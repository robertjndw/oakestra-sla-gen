import { useAddonContext, useCurrentUser } from "@oakestra/dashboard-sdk";
import { useMemo, type ComponentType, type ReactNode } from "react";
import { EditorValidationProvider } from "@/hooks/editor-validation-provider";
import { SessionProvider } from "@/hooks/session-provider";
import {
  PlaygroundContext,
  playgroundStorageKey,
  type PlaygroundActionsProps,
  type PlaygroundConfig,
  type PlaygroundScope,
} from "./playground-context";

interface Props {
  scope: PlaygroundScope;
  Actions?: ComponentType<PlaygroundActionsProps>;
  seed?: PlaygroundConfig["seed"];
  children: ReactNode;
}

/**
 * One playground: its session, the validation of its editor and where it keeps them. The user's
 * organization is the fixed customer of every session, so the SLA can be deployed as it is.
 */
export function PlaygroundProvider({ scope, Actions, seed, children }: Props) {
  const { addonId } = useAddonContext();
  const user = useCurrentUser();
  const username = user?.username ?? "anonymous";
  const organization = user?.organization ?? null;
  const config = useMemo<PlaygroundConfig>(
    () => ({
      storageKey: playgroundStorageKey(addonId, organization, username, scope),
      fixedCustomerId: organization,
      Actions,
      seed,
    }),
    [addonId, organization, username, scope, Actions, seed],
  );

  // Keyed by user: the session reads its storage only on mount, so if the user arrives after
  // the first render, it has to start over from their keys instead of writing the anonymous
  // state into them.
  return (
    <PlaygroundContext key={`${organization ?? ""}/${username}`} value={config}>
      <SessionProvider>
        <EditorValidationProvider>{children}</EditorValidationProvider>
      </SessionProvider>
    </PlaygroundContext>
  );
}
