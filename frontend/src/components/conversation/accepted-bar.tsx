import { useNotify } from "@oakestra/dashboard-sdk";
import { Alert, AlertDescription, AlertTitle, Button } from "@oakestra/ui";
import { CheckCircle2Icon } from "lucide-react";
import { copySla, downloadSla } from "@/lib/file-actions";

export function AcceptedBar({
  draft,
  sla,
  onKeepRefining,
}: {
  draft: number;
  sla: string;
  onKeepRefining: () => void;
}) {
  const notify = useNotify();
  return (
    <Alert variant="success">
      <CheckCircle2Icon aria-hidden />
      <AlertTitle>{`Draft ${draft} is accepted.`}</AlertTitle>
      <AlertDescription className="slagen:flex slagen:flex-col slagen:gap-3">
        <p>Download it or copy the JSON.</p>
        <div className="slagen:flex slagen:flex-wrap slagen:gap-2">
          {/* eslint-disable-next-line jsx-a11y/no-autofocus -- it replaces the composer, which had focus */}
          <Button type="button" size="sm" autoFocus onClick={() => downloadSla(sla)}>
            Download sla.json
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => void copySla(sla, notify)}>
            Copy JSON
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onKeepRefining}>
            Keep refining
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
