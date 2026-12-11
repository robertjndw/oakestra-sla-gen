import { Button, ConfirmDialog, Inline, Tooltip, TooltipContent, TooltipTrigger, cn, focusRingClassName } from "@oakestra/ui";
import { PlusIcon } from "lucide-react";
import { useState } from "react";
import { useEditorValidation } from "@/hooks/editor-validation";
import { useSessionContext } from "@/hooks/session-context";
import { useModelName } from "@/hooks/use-info";
import { usePlayground, type PlaygroundActionsProps } from "@/playground/playground-context";
import { HistoryPopover } from "./history-popover";
import { SettingsPopover } from "./settings-popover";

function PageAction() {
  const { Actions } = usePlayground();
  const { state } = useSessionContext();
  const { status, errors } = useEditorValidation();
  if (!Actions) return null;
  const props: PlaygroundActionsProps = {
    sla: state.editedSla,
    validation: { status, errors },
    turnRunning: state.turnRunning,
  };
  return <Actions {...props} />;
}

/** The model the server generates with, as page meta. Nothing while it is unknown. */
export function ModelName() {
  const model = useModelName();
  if (!model) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Focusable so the explanation also opens from the keyboard. */}
        <span
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className={cn("slagen:inline-flex slagen:max-w-64 slagen:items-baseline slagen:gap-1.5 slagen:rounded-sm", focusRingClassName)}
        >
          <span>Model</span>
          <span className="slagen:truncate slagen:font-mono slagen:text-foreground">{model}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>Model the server generates with</TooltipContent>
    </Tooltip>
  );
}

/** History, settings, New session and the page's own action (Deploy, Add services). */
export function PlaygroundToolbar() {
  const { hasUnacceptedWork, newSession } = useSessionContext();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const onNewSession = () => {
    if (hasUnacceptedWork) setConfirmOpen(true);
    else newSession();
  };

  return (
    <Inline gap="xs" nowrap>
      <HistoryPopover />
      <SettingsPopover />
      <Button variant="outline" size="sm" aria-label="New session" onClick={onNewSession}>
        <PlusIcon aria-hidden />
        <span className="slagen:hidden slagen:sm:inline">New session</span>
      </Button>
      <PageAction />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Start a new session?"
        description="This clears the conversation and the current draft."
        confirmLabel="Start new session"
        destructive
        onConfirm={() => {
          setConfirmOpen(false);
          newSession();
        }}
      />
    </Inline>
  );
}
