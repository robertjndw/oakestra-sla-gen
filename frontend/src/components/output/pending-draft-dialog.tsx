import { ConfirmDialog } from "@oakestra/ui";
import { useSessionContext } from "@/hooks/session-context";

export function PendingDraftDialog() {
  const { state, resetToModel, dismissPendingDraft } = useSessionContext();
  return (
    <ConfirmDialog
      open={state.pendingDraft !== null}
      // Escape or Keep my edits keeps the edits, since that throws nothing away.
      onOpenChange={(open) => {
        if (!open) dismissPendingDraft();
      }}
      title="The model sent a new draft"
      description="Replace your edits in the Code view with it? You can still go back to it later with Reset to model draft."
      cancelLabel="Keep my edits"
      confirmLabel="Replace my edits"
      destructive
      // Resetting clears the pending draft, which closes the dialog.
      onConfirm={resetToModel}
    />
  );
}
