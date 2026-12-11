import { Tabs, TabsList, TabsTrigger, cn } from "@oakestra/ui";
import { useEffect, useId, useState } from "react";
import { flushSync } from "react-dom";
import { ConversationPane } from "@/components/conversation/conversation-pane";
import { OutputPane } from "@/components/output/output-pane";
import { REVEAL_OUTPUT_EVENT } from "@/components/output/draft-view";
import { useSessionContext } from "@/hooks/session-context";
import { useContainerMinWidth } from "@/hooks/use-container-min-width";
import { SplitPanes, type PaneSide } from "./SplitPanes";

/**
 * 46rem is a bit more than the two pane minimums (20rem + 22rem). The dashboard's sidebar and
 * padding eat about 19rem, so a 1280px window at 100% zoom still gets the split. Narrower than
 * that we show one pane at a time instead of stacking them into a long scrolling page.
 */
const SPLIT_REM = 46;

const isPaneSide = (v: string): v is PaneSide => v === "start" || v === "end";

/**
 * In compact mode, whether a draft arrived while the conversation was showing. When split, both
 * panes are visible, so this is always false.
 */
function useUnseenDraft(visible: boolean): boolean {
  const { state } = useSessionContext();
  const [seen, setSeen] = useState(state.draftCount);
  // A new session resets draftCount to 0; without this the dot would never show again.
  if (visible ? seen !== state.draftCount : state.draftCount < seen) setSeen(state.draftCount);
  return !visible && state.draftCount > seen;
}

/**
 * The conversation and the SLA in one frame that fills the page. It checks its own width, not
 * the viewport's, since it runs both as a full page and inside an application tab. Wide enough,
 * the panes sit side by side; otherwise a switch picks which one is shown.
 */
export function Workspace({ className }: { className?: string }) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [widthRef, wide] = useContainerMinWidth<HTMLDivElement>(SPLIT_REM);
  const [shown, setShown] = useState<PaneSide>("start");
  const unseenDraft = useUnseenDraft(wide || shown === "end");
  const id = useId();
  const ids = {
    startTab: `${id}-tab-start`,
    endTab: `${id}-tab-end`,
    start: `${id}-pane-start`,
    end: `${id}-pane-end`,
  };

  // Picking a draft or a question's field in the conversation needs to show the SLA pane.
  // flushSync so a caller that scrolls to a card right afterwards finds the pane visible.
  useEffect(() => {
    if (!root) return;
    const onReveal = () => flushSync(() => setShown("end"));
    root.addEventListener(REVEAL_OUTPUT_EVENT, onReveal);
    return () => root.removeEventListener(REVEAL_OUTPUT_EVENT, onReveal);
  }, [root]);

  const tabPanel = (side: PaneSide) =>
    wide ? {} : { role: "tabpanel", id: ids[side], "aria-labelledby": side === "start" ? ids.startTab : ids.endTab };

  return (
    <div
      ref={(el) => {
        widthRef(el);
        setRoot(el);
      }}
      className={cn(
        // contain-size: the shell's page wrapper sizes itself to its content, so without it a long
        // conversation or SLA makes the whole page taller instead of scrolling inside the pane.
        // The min height is for very short windows, where the page scrolls instead.
        "slagen:flex slagen:min-h-104 slagen:flex-1 slagen:flex-col slagen:overflow-hidden slagen:rounded-lg slagen:border slagen:bg-card slagen:shadow-xs slagen:contain-size",
        className,
      )}
    >
      {!wide && (
        <div className="slagen:flex slagen:min-h-11 slagen:shrink-0 slagen:items-center slagen:border-b slagen:px-3">
          <Tabs value={shown} onValueChange={(v) => isPaneSide(v) && setShown(v)}>
            <TabsList variant="segmented" aria-label="Pane">
              {/* The panes aren't Radix TabsContent (they stay mounted and only get the tabpanel
                  role in compact mode), so aria-controls is set by hand. */}
              <TabsTrigger value="start" id={ids.startTab} aria-controls={ids.start}>
                Conversation
              </TabsTrigger>
              <TabsTrigger value="end" id={ids.endTab} aria-controls={ids.end}>
                SLA
                {unseenDraft && (
                  <>
                    <span aria-hidden className="slagen:size-1.5 slagen:rounded-full slagen:bg-primary" />
                    <span className="slagen:sr-only">(new draft)</span>
                  </>
                )}
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      )}
      <SplitPanes
        wide={wide}
        shown={shown}
        label="Resize conversation and SLA"
        start={<ConversationPane compact={!wide} />}
        end={<OutputPane />}
        startProps={tabPanel("start")}
        endProps={tabPanel("end")}
      />
    </div>
  );
}
