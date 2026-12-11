import { useNotify } from "@oakestra/dashboard-sdk";
import {
  Button,
  StatusBadge,
  Tabs,
  TabsList,
  TabsTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  createToneMap,
  sectionTitleClassName,
} from "@oakestra/ui";
import { CopyIcon, DownloadIcon } from "lucide-react";
import type { ComponentType, Ref } from "react";
import type { ValidationResult, ValidationStatus } from "@/hooks/use-validation";
import { copySla, downloadSla } from "@/lib/file-actions";
import { plural } from "@/lib/format";
import { DraftPicker } from "./draft-picker";
import type { DraftRound } from "./draft-view";
import { isOutputMode, titleFor, type OutputMode } from "./output-mode";

export interface HeaderProps {
  /** The text on screen: the working copy, or the older draft being viewed. */
  text: string;
  hasSla: boolean;
  draftCount: number;
  edited: boolean;
  /** The editor holds an SLA reopened from the history and the model hasn't drafted yet. */
  fromHistory: boolean;
  accepted: boolean;
  validation: ValidationResult;
  mode: OutputMode;
  onModeChange: (mode: OutputMode) => void;
  drafts: DraftRound[];
  /** An older draft shown instead of the working copy. */
  viewedDraft: number | null;
  onViewDraft: (draft: number) => void;
  pickerRef?: Ref<HTMLButtonElement>;
}

/** The one place validation states become tones. */
export const validationTone = createToneMap<ValidationStatus>({
  idle: "neutral",
  checking: "info",
  valid: "success",
  invalid: "destructive",
  "parse-error": "destructive",
});

function badgeFor(p: Pick<HeaderProps, "validation" | "accepted" | "edited" | "viewedDraft">): {
  label: string;
  status: ValidationStatus;
} {
  // Every model draft passed when it arrived; the live validation belongs to the working copy.
  if (p.viewedDraft) return { label: "Passed validation", status: "valid" };
  const { status, errors } = p.validation;
  if (status === "parse-error") return { label: "Invalid JSON", status };
  if (status === "invalid") return { label: plural(errors.length, "problem"), status };
  if (status === "checking") return { label: "Checking", status };
  if (p.accepted && !p.edited) return { label: "Accepted", status: "valid" };
  return { label: p.edited ? "Valid" : "Passed validation", status: "valid" };
}

function HeaderAction({
  label,
  icon: Icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: ComponentType<{ "aria-hidden"?: boolean }>;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={label} disabled={disabled} onClick={onClick}>
          <Icon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function OutputHeader(props: HeaderProps) {
  const { text, validation, mode, onModeChange, drafts, viewedDraft } = props;
  const notify = useNotify();
  const hasText = text.trim() !== "";
  const badge = badgeFor(props);
  const title = titleFor(props);

  return (
    <div className="slagen:flex slagen:min-h-11 slagen:shrink-0 slagen:flex-wrap slagen:items-center slagen:justify-between slagen:gap-x-4 slagen:gap-y-1 slagen:border-b slagen:py-1 slagen:pr-2 slagen:pl-4">
      <div className="slagen:flex slagen:min-w-0 slagen:items-center slagen:gap-2">
        <h2 className={sectionTitleClassName}>
          {drafts.length > 1 ? (
            <DraftPicker
              title={title}
              drafts={drafts}
              shown={viewedDraft ?? props.draftCount}
              edited={props.edited}
              onSelect={props.onViewDraft}
              triggerRef={props.pickerRef}
            />
          ) : (
            title
          )}
        </h2>
        {hasText && (
          <StatusBadge
            tone={validationTone(badge.status)}
            aria-live="polite"
            data-status={viewedDraft ? "valid" : validation.status}
          >
            {badge.label}
          </StatusBadge>
        )}
      </div>
      <div className="slagen:flex slagen:items-center slagen:gap-2">
        <Tabs value={mode} onValueChange={(v) => isOutputMode(v) && onModeChange(v)}>
          <TabsList variant="segmented" aria-label="View">
            <TabsTrigger value="visual">Visual</TabsTrigger>
            <TabsTrigger value="code">Code</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="slagen:flex slagen:items-center">
          <HeaderAction label="Copy the SLA" icon={CopyIcon} disabled={!hasText} onClick={() => void copySla(text, notify)} />
          <HeaderAction label="Download sla.json" icon={DownloadIcon} disabled={!hasText} onClick={() => downloadSla(text)} />
        </div>
      </div>
    </div>
  );
}
