import type { ApplicationContext } from "@oakestra/dashboard-sdk";
import { PageSkeleton } from "@oakestra/ui";
import { lazy, Suspense } from "react";

// The playground (CodeMirror and the service map) loads only when someone opens the tab.
const ApplicationGeneratorTab = lazy(() => import("../generate/ApplicationGenerator"));

export function GenerateServiceTab({ applicationId }: ApplicationContext) {
  return (
    // Tabs, unlike addon pages, get no Suspense boundary from the shell.
    <Suspense fallback={<PageSkeleton preset="detail" />}>
      <ApplicationGeneratorTab applicationId={applicationId} />
    </Suspense>
  );
}
