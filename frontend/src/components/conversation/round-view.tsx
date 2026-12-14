import { Alert, AlertDescription, AlertTitle, Badge, Button } from "@oakestra/ui";
import { CheckCircle2Icon, FileTextIcon, InfoIcon, OctagonAlertIcon } from "lucide-react";
import { useDraftNav } from "@/components/output/draft-view";
import type { QuestionRound, Round } from "@/hooks/use-session";
import type { QuestionAnswer } from "@/lib/answers";
import { plural } from "@/lib/format";
import type { Sla } from "@/lib/types";
import { Attempts } from "./attempts";
import { PendingRound } from "./pending-round";
import { QuestionForm } from "./question-form";
import { StatusHead } from "./status-head";

export interface RoundViewProps {
  round: Round;
  /** Id of the round whose question form takes input, if any. */
  activeFormId: number | null;
  answers: QuestionAnswer[];
  onAnswersChange: (answers: QuestionAnswer[]) => void;
  loadCandidate: (sla: Sla) => void;
  newSession: () => void;
}

export function RoundView({
  round,
  activeFormId,
  answers,
  onAnswersChange,
  loadCandidate,
  newSession,
}: RoundViewProps) {
  switch (round.kind) {
    case "user":
      return (
        <div className="slagen:flex slagen:flex-col slagen:gap-1.5 slagen:text-sm">
          <span className="slagen:text-xs slagen:font-medium slagen:text-muted-foreground">You</span>
          <div className="slagen:flex slagen:flex-col slagen:gap-2 slagen:rounded-lg slagen:border slagen:bg-muted slagen:px-3 slagen:py-2">
            {round.fileName && (
              <Badge variant="secondary" className="slagen:max-w-full">
                <FileTextIcon aria-hidden />
                <span className="slagen:truncate">{round.fileName}</span>
              </Badge>
            )}
            <p className="slagen:break-words slagen:whitespace-pre-wrap">{round.text}</p>
          </div>
        </div>
      );
    case "pending":
      return <PendingRound round={round} />;
    case "draft":
    case "ask":
      return (
        <QuestionRoundView
          round={round}
          interactive={round.id === activeFormId}
          answers={answers}
          onAnswersChange={onAnswersChange}
        />
      );
    case "failed": {
      const shown = round.errors.slice(0, 5);
      return (
        <Alert variant="destructive">
          <OctagonAlertIcon aria-hidden />
          <AlertTitle>{`Could not draft a valid SLA in ${plural(round.attempts.length || 1, "attempt")}`}</AlertTitle>
          <AlertDescription className="slagen:flex slagen:flex-col slagen:gap-2">
            {shown.length > 0 && (
              <ul className="slagen:list-disc slagen:space-y-0.5 slagen:pl-4">
                {shown.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
                {round.errors.length > 5 && <li>{`and ${round.errors.length - 5} more`}</li>}
              </ul>
            )}
            <p>
              {round.unchangedDraft !== null
                ? `Draft ${round.unchangedDraft} is unchanged. Add detail or rephrase, then send again.`
                : "Add detail or rephrase, then send again. More attempts per round can also help, but Settings only change for a new session."}
            </p>
            {round.lastCandidate && (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => round.lastCandidate && loadCandidate(round.lastCandidate)}
                >
                  Fix the last attempt by hand
                </Button>
              </div>
            )}
            <div className="slagen:text-foreground">
              <Attempts attempts={round.attempts} />
            </div>
          </AlertDescription>
        </Alert>
      );
    }
    case "notice":
      return (
        <Alert variant="warning">
          <InfoIcon aria-hidden />
          <AlertTitle>{round.title}</AlertTitle>
          <AlertDescription className="slagen:flex slagen:flex-col slagen:gap-2">
            {round.detail && <p>{round.detail}</p>}
            {round.help && <p>{round.help}</p>}
            {round.action === "new-session" && (
              <div>
                <Button type="button" size="sm" onClick={newSession}>
                  Start a new session
                </Button>
              </div>
            )}
          </AlertDescription>
        </Alert>
      );
    case "accepted":
      return (
        <p className="slagen:flex slagen:items-center slagen:gap-2 slagen:text-sm" role="status">
          <CheckCircle2Icon className="slagen:size-4 slagen:text-success" aria-hidden />
          {`You accepted draft ${round.draft}`}
        </p>
      );
  }
}

function QuestionRoundView({
  round,
  interactive,
  answers,
  onAnswersChange,
}: {
  round: QuestionRound;
  interactive: boolean;
  answers: QuestionAnswer[];
  onAnswersChange: (answers: QuestionAnswer[]) => void;
}) {
  const draftNav = useDraftNav();
  const n = round.questions.length;
  const isDraft = round.kind === "draft";
  let note: string | null = null;
  if (n > 0 && interactive) {
    note = isDraft
      ? `The model had to guess ${n === 1 ? "one thing" : `${n} things`}. Keep each assumption or answer it.`
      : "Answer what you can so the model can draft an SLA.";
  } else if (n === 0 && isDraft) {
    note = "No open questions. Accept the draft or describe another change.";
  }
  const title = isDraft ? `Draft ${round.draft}` : "Needs more detail";
  const meta = isDraft
    ? round.attempts.length > 1
      ? `Passed validation on attempt ${round.attempts.length}`
      : "Passed validation"
    : round.unchangedDraft !== null
      ? `Draft ${round.unchangedDraft} is unchanged`
      : "No draft yet";
  // With a single draft there is nothing else the pane could show.
  const draftNo = round.kind === "draft" && draftNav.latest > 1 ? round.draft : null;
  const shown = draftNo !== null && (draftNav.viewed ?? draftNav.latest) === draftNo;
  return (
    <div className="slagen:flex slagen:flex-col slagen:gap-3 slagen:text-sm">
      <StatusHead
        status={isDraft ? "ok" : "ask"}
        title={title}
        meta={meta}
        onTitleClick={draftNo !== null ? () => draftNav.onView(draftNo) : undefined}
        titleLabel={draftNo !== null ? `View draft ${draftNo} in the SLA pane` : undefined}
        current={shown}
        viewing={draftNo !== null && draftNav.viewed === draftNo}
      />
      {isDraft && (
        <ul className="slagen:list-disc slagen:space-y-0.5 slagen:pl-5">
          {round.changes.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      )}
      {note && <p className="slagen:text-muted-foreground">{note}</p>}
      {n > 0 && (
        <QuestionForm
          questions={round.questions}
          answers={answers}
          onChange={onAnswersChange}
          frozen={round.frozen}
          interactive={interactive}
        />
      )}
      <Attempts attempts={round.attempts} />
    </div>
  );
}
