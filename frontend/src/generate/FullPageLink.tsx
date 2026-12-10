import { Button, DisabledReason } from "@oakestra/ui";
import { Maximize2Icon } from "lucide-react";
import { Link } from "react-router";

/**
 * "Open full page" from the Generate service tab. Leaving the tab unmounts the playground, and a
 * turn still running then never shows its reply (the server refuses new ones until it's done), so
 * the link waits for the turn.
 */
export function FullPageLink({ to, turnRunning }: { to: string; turnRunning: boolean }) {
  if (turnRunning) {
    return (
      <DisabledReason reason="Wait until the model has finished its turn.">
        <Button size="sm" variant="outline" disabled>
          <Maximize2Icon aria-hidden /> Open full page
        </Button>
      </DisabledReason>
    );
  }
  return (
    <Button asChild size="sm" variant="outline">
      <Link to={to}>
        <Maximize2Icon aria-hidden /> Open full page
      </Link>
    </Button>
  );
}
