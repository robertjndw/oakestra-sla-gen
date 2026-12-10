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
      title="Replace your edits with the new draft?"
      description="The model sent a new draft while you were editing the Code view. If you keep your edits, Reset to model draft still goes back to it later."
      cancelLabel="Keep my edits"
      confirmLabel="Replace my edits"
      destructive
      // Resetting clears the pending draft, which closes the dialog.
      onConfirm={resetToModel}
    />
  );
}
