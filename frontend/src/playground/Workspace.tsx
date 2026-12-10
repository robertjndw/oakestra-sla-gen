import { cn } from "@oakestra/ui";
import { ConversationPane } from "@/components/conversation/conversation-pane";
import { OutputPane } from "@/components/output/output-pane";
import { useContainerMinWidth } from "@/hooks/use-container-min-width";
import { SplitPanes } from "./SplitPanes";

/** 64rem: below that the conversation and the SLA are too narrow side by side. */
const WIDE_REM = 64;

/**
 * The conversation and the SLA in one frame. It lays out by its own width rather than the
 * viewport's, because it is a full page in one place and an application tab in another. Side by
 * side, both panes scroll inside the frame; stacked, the frame scrolls.
 */
export function Workspace({ className }: { className?: string }) {
  const [ref, wide] = useContainerMinWidth<HTMLDivElement>(WIDE_REM);
  return (
    <div
      ref={ref}
      className={cn(
        "slagen:flex slagen:min-h-0 slagen:flex-col slagen:rounded-lg slagen:border slagen:bg-card slagen:shadow-xs",
        wide ? "slagen:overflow-hidden" : "slagen:overflow-y-auto",
        className,
      )}
    >
      <SplitPanes
        wide={wide}
        label="Resize conversation and SLA"
        start={<ConversationPane stacked={!wide} />}
        end={<OutputPane stacked={!wide} />}
      />
    </div>
  );
}
