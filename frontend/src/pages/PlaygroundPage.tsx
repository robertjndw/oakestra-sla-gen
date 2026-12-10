import { Page } from "@oakestra/ui";
import { ModelName, PlaygroundToolbar } from "@/components/toolbar/playground-toolbar";
import { PlaygroundProvider } from "@/playground/PlaygroundProvider";
import { Workspace } from "@/playground/Workspace";
import { DeployButton } from "../deploy/DeployButton";

export default function PlaygroundPage() {
  return (
    <PlaygroundProvider scope="page" Actions={DeployButton}>
      <Page
        title="SLA generator"
        description="Describe a deployment and get a validated Oakestra SLA."
        meta={<ModelName />}
        actions={<PlaygroundToolbar />}
        // A two-pane editor needs the width more than a readable line length.
        width="full"
        fill
      >
        <Workspace />
      </Page>
    </PlaygroundProvider>
  );
}
