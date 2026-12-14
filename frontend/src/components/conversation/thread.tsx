import { Stack, Subsection, captionClassName, cn, focusRingInsetClassName, rowHoverClassName } from "@oakestra/ui";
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
        <Subsection
          headingLevel={3}
          title="Continue from the history"
          description={
            <span className="slagen:block slagen:max-w-[65ch]">
              &ldquo;{historySeed}&rdquo; is open in the SLA pane. Describe a change to keep working on it with the
              model, or just download it. Any edits you make in the Code view are sent with your first message.
            </span>
          }
        />
      ) : rounds.length === 0 ? (
        <Stack gap="lg">
          <Subsection
            headingLevel={3}
            title="Describe your deployment"
            description={
              <span className="slagen:block slagen:max-w-[65ch]">
                Name the images, ports, resources and which services talk to each other. The model drafts an SLA,
                validates it against Oakestra&apos;s schema and asks about anything it had to guess. You can also
                attach a Docker Compose file or an existing SLA.
              </span>
            }
          />
          <Subsection headingLevel={4} title="Examples">
            <ul className="slagen:divide-y slagen:overflow-hidden slagen:rounded-lg slagen:border">
              {EXAMPLE_PROMPTS.map((ex) => (
                <li key={ex.text}>
                  <button
                    type="button"
                    className={cn(
                      "slagen:flex slagen:w-full slagen:flex-col slagen:gap-0.5 slagen:px-3 slagen:py-2.5 slagen:text-left slagen:text-sm",
                      rowHoverClassName,
                      focusRingInsetClassName,
                    )}
                    onClick={() => onPickExample(ex.text)}
                  >
                    <span>{ex.text}</span>
                    {ex.note && <span className={captionClassName}>{ex.note}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </Subsection>
        </Stack>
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
