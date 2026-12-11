import { cn, sectionTitleClassName } from "@oakestra/ui";
import { useCallback, useRef, useState } from "react";
import { useSessionContext } from "@/hooks/session-context";
import { selectActiveForm, type RestoredInput } from "@/hooks/use-session";
import { initialAnswers, type QuestionAnswer } from "@/lib/answers";
import { readStored, writeStored } from "@/lib/storage";
import type { InputFile } from "@/lib/types";
import { usePlayground } from "@/playground/playground-context";
import { AcceptedBar } from "./accepted-bar";
import { Composer } from "./composer";
import { Thread } from "./thread";

const isString = (v: unknown): v is string => typeof v === "string";

/** The composer text survives a reload of this tab, like the conversation it belongs to. */
function useComposerText(key: string): [string, (text: string) => void] {
  const [text, setText] = useState(() => readStored("session", key, "", isString));
  const update = useCallback(
    (next: string) => {
      setText(next);
      writeStored("session", key, next);
    },
    [key],
  );
  return [text, update];
}

/** In compact mode the workspace's pane switch already says "Conversation", so the header is visually hidden. */
export function ConversationPane({ compact }: { compact: boolean }) {
  const { state, loadCandidate, newSession, keepRefining } = useSessionContext();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { storageKey } = usePlayground();
  const [text, setText] = useComposerText(storageKey("composer"));
  const [inputFile, setInputFile] = useState<InputFile | null>(null);
  // Kept here, not in the form, so the composer can build the reply from the same state.
  const [answersById, setAnswersById] = useState<Record<number, QuestionAnswer[]>>({});

  // Adjusting state while rendering (not in an effect) avoids a frame with stale composer text.
  // The reset comes first so a restore in the same render isn't wiped by it.
  const [prevSessionId, setPrevSessionId] = useState(state.sessionId);
  if (prevSessionId !== state.sessionId) {
    setPrevSessionId(state.sessionId);
    if (state.sessionId === null) {
      setText("");
      setInputFile(null);
      setAnswersById({});
    }
  }
  // Opening a history entry before any session exists leaves the session id alone, but an upload
  // still attached would win over the reopened SLA at send time.
  const [prevSeed, setPrevSeed] = useState(state.historySeed);
  if (prevSeed !== state.historySeed) {
    setPrevSeed(state.historySeed);
    if (state.historySeed !== null) setInputFile(null);
  }
  const [seenRestore, setSeenRestore] = useState<RestoredInput | null>(null);
  const restored = state.restoredInput;
  if (restored && restored !== seenRestore) {
    setSeenRestore(restored);
    setText(restored.text);
    // A history SLA isn't a real file. The composer attaches it straight from the editor.
    setInputFile(restored.file?.origin === "history" ? null : restored.file);
  }

  const activeRound = selectActiveForm(state);
  const activeFormId = activeRound?.id ?? null;
  const activeAnswers = activeRound
    ? (answersById[activeRound.id] ?? initialAnswers(activeRound.questions))
    : [];
  const form = activeRound ? { questions: activeRound.questions, answers: activeAnswers } : null;

  const pickExample = (example: string) => {
    setText(example);
    inputRef.current?.focus();
  };

  return (
    <section
      aria-labelledby="slagen-conversation-title"
      className="slagen:flex slagen:min-h-0 slagen:min-w-0 slagen:flex-1 slagen:flex-col"
    >
      <div
        className={cn(
          "slagen:flex slagen:min-h-11 slagen:shrink-0 slagen:items-center slagen:border-b slagen:px-4",
          compact && "slagen:sr-only",
        )}
      >
        <h2 id="slagen-conversation-title" className={sectionTitleClassName}>
          Conversation
        </h2>
      </div>
      <Thread
        rounds={state.rounds}
        activeFormId={activeFormId}
        answers={activeAnswers}
        onAnswersChange={(a) => activeRound && setAnswersById((m) => ({ ...m, [activeRound.id]: a }))}
        loadCandidate={loadCandidate}
        newSession={newSession}
        historySeed={state.sessionId ? null : state.historySeed}
        onPickExample={pickExample}
      />
      <div className="slagen:shrink-0 slagen:border-t slagen:p-3">
        {state.accepted ? (
          <AcceptedBar draft={state.draftCount} sla={state.editedSla} onKeepRefining={keepRefining} />
        ) : (
          <Composer
            text={text}
            onTextChange={setText}
            inputFile={inputFile}
            onInputFileChange={setInputFile}
            form={form}
            inputRef={inputRef}
          />
        )}
      </div>
    </section>
  );
}
