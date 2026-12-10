import { useLayoutEffect, useRef } from "react";
import type { Round } from "@/hooks/use-session";
import type { QuestionAnswer } from "@/lib/answers";
import { EXAMPLE_PROMPTS } from "@/lib/constants";
import type { Sla } from "@/lib/types";
import { RoundView } from "./round-view";

interface Props {
  rounds: Round[];
  activeFormId: number | null;
  answers: QuestionAnswer[];
  onAnswersChange: (answers: QuestionAnswer[]) => void;
  loadCandidate: (sla: Sla) => void;
  newSession: () => void;
  /** Title of the SLA reopened from the history, before the first message. */
  historySeed: string | null;
  onPickExample: (text: string) => void;
}

/** Within this many pixels of the end, a new round keeps the thread scrolled to the end. */
const NEAR_END_PX = 80;

/**
 * Keeps the newest round in view: a message the user sent is scrolled to the top so the reply
 * grows below it, and anything else follows only when the reader was already at the end, so
 * reading older rounds is never interrupted.
 */
function useFollowNewRounds(rounds: Round[]) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  const lastId = rounds.at(-1)?.id;
  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el || lastId === undefined) return;
    const latestUser = rounds.findLast((r) => r.kind === "user");
    const sentNow = latestUser && rounds.at(-2)?.id === latestUser.id;
    const target = sentNow ? el.querySelector<HTMLElement>(`[data-round="${latestUser.id}"]`) : null;
    if (target) el.scrollTop = target.offsetTop - el.offsetTop - 16;
    else if (atEnd.current) el.scrollTop = el.scrollHeight;
    // Only a new round moves the view; the rounds themselves change on every poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId]);
  const onScroll = () => {
    const el = viewportRef.current;
    if (el) atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END_PX;
  };
  return { viewportRef, onScroll };
}

export function Thread({
  rounds,
  activeFormId,
  answers,
  onAnswersChange,
  loadCandidate,
  newSession,
  historySeed,
  onPickExample,
}: Props) {
  const { viewportRef, onScroll } = useFollowNewRounds(rounds);
  return (
    <div
      ref={viewportRef}
      onScroll={onScroll}
      role="log"
      aria-label="Conversation"
      className="slagen:flex slagen:min-h-0 slagen:flex-1 slagen:flex-col slagen:gap-5 slagen:overflow-y-auto slagen:p-4"
    >
      {rounds.length === 0 && historySeed !== null ? (
        <div className="slagen:flex slagen:flex-col slagen:gap-2">
          <h3 className="slagen:font-semibold">Continue from the history</h3>
          <p className="slagen:max-w-[65ch] slagen:text-sm slagen:text-muted-foreground">
            &ldquo;{historySeed}&rdquo; is open in the SLA pane. Describe a change to keep working on it with the
            model, or just download it. Any edits you make in the Code view are sent with your first message.
          </p>
        </div>
      ) : rounds.length === 0 ? (
        <div className="slagen:flex slagen:flex-col slagen:gap-6">
          <div className="slagen:flex slagen:flex-col slagen:gap-2">
            <h3 className="slagen:font-semibold">Describe your deployment</h3>
            <p className="slagen:max-w-[65ch] slagen:text-sm slagen:text-muted-foreground">
              Name the images, ports, resources and which services talk to each other. The model drafts an SLA,
              validates it against Oakestra&apos;s schema and asks about anything it had to guess. You can also
              attach a Docker Compose file or an existing SLA.
            </p>
          </div>
          <div className="slagen:flex slagen:flex-col slagen:gap-2">
            <h4 className="slagen:text-xs slagen:font-medium slagen:text-muted-foreground">Examples</h4>
            <ul className="slagen:divide-y slagen:overflow-hidden slagen:rounded-lg slagen:border">
              {EXAMPLE_PROMPTS.map((ex) => (
                <li key={ex.text}>
                  <button
                    type="button"
                    className="slagen:flex slagen:w-full slagen:flex-col slagen:gap-0.5 slagen:px-3 slagen:py-2.5 slagen:text-left slagen:text-sm slagen:outline-none slagen:hover:bg-muted slagen:focus-visible:bg-muted slagen:focus-visible:ring-2 slagen:focus-visible:ring-ring slagen:focus-visible:ring-inset"
                    onClick={() => onPickExample(ex.text)}
                  >
                    <span>{ex.text}</span>
                    {ex.note && <span className="slagen:text-xs slagen:text-muted-foreground">{ex.note}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        rounds.map((round) => (
          <div key={round.id} data-round={round.id}>
            <RoundView
              round={round}
              activeFormId={activeFormId}
              answers={round.id === activeFormId ? answers : []}
              onAnswersChange={onAnswersChange}
              loadCandidate={loadCandidate}
              newSession={newSession}
            />
          </div>
        ))
      )}
    </div>
  );
}
