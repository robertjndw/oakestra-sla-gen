import { Badge, StatusDot, cn, focusRingClassName } from "@oakestra/ui";

export type Status = "ok" | "ask";

const TONES = { ok: "success", ask: "info" } as const;
const LABELS = { ok: "Passed", ask: "Needs input" } as const;

interface Props {
  status: Status;
  title: string;
  meta?: string;
  /** Makes the title a button. */
  onTitleClick?: () => void;
  /** Accessible name of the title button; should contain the title. */
  titleLabel?: string;
  /** The SLA pane shows this round. */
  current?: boolean;
  /** Shown as an older draft rather than the working copy. */
  viewing?: boolean;
}

export function StatusHead({ status, title, meta, onTitleClick, titleLabel, current, viewing }: Props) {
  return (
    <div className="slagen:flex slagen:flex-wrap slagen:items-center slagen:gap-x-2 slagen:gap-y-0.5">
      <StatusDot tone={TONES[status]} role="img" aria-label={LABELS[status]} />
      {onTitleClick ? (
        <button
          type="button"
          aria-label={titleLabel}
          aria-current={current || undefined}
          onClick={onTitleClick}
          className={cn(
            "slagen:rounded-sm slagen:font-medium slagen:underline slagen:decoration-border slagen:underline-offset-4 slagen:transition-colors slagen:hover:decoration-foreground",
            focusRingClassName,
          )}
        >
          {title}
        </button>
      ) : (
        <span className="slagen:font-medium">{title}</span>
      )}
      {viewing && <Badge variant="secondary">Viewing</Badge>}
      {meta && <span className="slagen:text-xs slagen:text-muted-foreground">{meta}</span>}
    </div>
  );
}
