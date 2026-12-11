import { EmptyState } from "@oakestra/ui";

interface Props {
  turnRunning: boolean;
  hasSession: boolean;
}

function copyFor({ turnRunning, hasSession }: Props): { title: string; text: string } {
  if (turnRunning) {
    return {
      title: "Working on a draft",
      text: "Each attempt is validated and retried if it fails. The SLA appears here once one passes.",
    };
  }
  if (hasSession) {
    return {
      title: "No draft yet",
      text: "Answer the questions in the conversation so the model has enough to go on.",
    };
  }
  return {
    title: "No SLA yet",
    text: "Describe a deployment to start. Visual shows its services and how they connect. Code shows the JSON.",
  };
}

export function EmptyOutput(props: Props) {
  const { title, text } = copyFor(props);
  return <EmptyState className="slagen:my-auto" headingLevel={3} title={title} description={text} />;
}
