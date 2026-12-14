import { Button, DisabledReason } from "@oakestra/ui";
import type { ComponentType, ReactNode } from "react";

interface ActionButtonProps {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  children: ReactNode;
  /** Set when the action can't run right now; disables the button and explains why. */
  disabledReason?: string | null;
  onClick: () => void;
}

/** The page's primary action in the playground toolbar, next to New session. */
export function ActionButton({ icon: Icon, children, disabledReason, onClick }: ActionButtonProps) {
  return (
    <DisabledReason reason={disabledReason} className="slagen:ml-1">
      <Button size="sm" className={disabledReason ? undefined : "slagen:ml-1"} disabled={!!disabledReason} onClick={onClick}>
        <Icon aria-hidden />
        <span className="slagen:max-w-56 slagen:truncate">{children}</span>
      </Button>
    </DisabledReason>
  );
}
