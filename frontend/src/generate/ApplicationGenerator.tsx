import {
  platformQueryKeys,
  servicesByApplicationQuery,
  useAddonPath,
  useCurrentUser,
  useFeatureEnabled,
  useOakestraApi,
} from "@oakestra/dashboard-sdk";
import { Inline, Page, QueryState, type QueryLike } from "@oakestra/ui";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ModelName, PlaygroundToolbar } from "@/components/toolbar/playground-toolbar";
import { useSessionContext } from "@/hooks/session-context";
import { PlaygroundProvider } from "@/playground/PlaygroundProvider";
import { Workspace } from "@/playground/Workspace";
import { AddServicesButton } from "./AddServicesButton";
import { FullPageLink } from "./FullPageLink";
import { GeneratorContext, useGeneratorTarget } from "./generator-context";
import { seedFromApplication } from "./seed-from-application";

const ERROR_TITLE = "Could not load the application";

/**
 * A failed background refetch keeps the old data, and the shell toasts it. Only a query that has
 * nothing to show is a failure here, so the playground never unmounts under a running session.
 */
function withoutStaleErrors<T>(query: QueryLike<T>): QueryLike<T> {
  return query.data !== undefined && query.status === "error" ? { ...query, status: "success" } : query;
}

function useGeneratorQueries(applicationId: string) {
  const api = useOakestraApi();
  const application = useQuery({
    // The shell's keys, so the generator shares the application page's cache instead of fetching again.
    queryKey: platformQueryKeys.application(applicationId),
    queryFn: ({ signal }) => api.applications.get(applicationId, { signal }),
  });
  const services = useQuery(servicesByApplicationQuery(api, applicationId));
  return [withoutStaleErrors(application), withoutStaleErrors(services)] as const;
}

/** The playground of one application: its seed, its own conversation and the Add services action. */
function GeneratorPlayground({ children }: { children: ReactNode }) {
  const { application, services } = useGeneratorTarget();
  const user = useCurrentUser();
  // Taken once: the playground only reads its seed on mount, and a refetch after adding
  // services must not reseed it (that would look like a different playground).
  const [seed] = useState(() => ({
    title: application.application_name,
    sla: seedFromApplication(application, services, user?.organization),
  }));
  return (
    <PlaygroundProvider scope={`app-${application._id}`} Actions={AddServicesButton} seed={seed}>
      {children}
    </PlaygroundProvider>
  );
}

function Intro() {
  const { application } = useGeneratorTarget();
  return (
    <>
      Describe the services to add to <strong className="slagen:text-foreground">{application.application_name}</strong>.
      The model starts from what the application already runs.
    </>
  );
}

/** The full page at /applications/:applicationId of the addon. */
export function ApplicationGeneratorPage({ applicationId }: { applicationId: string }) {
  const [application, services] = useGeneratorQueries(applicationId);
  const applicationsEnabled = useFeatureEnabled("applications");
  if (application.data && services.data) {
    return (
      <GeneratorContext value={{ application: application.data, services: services.data }}>
        <GeneratorPlayground>
          <Page
            title="Generate services"
            documentTitle={`Generate services for ${application.data.application_name}`}
            description={<Intro />}
            meta={<ModelName />}
            actions={<PlaygroundToolbar />}
            width="full"
            fill
          >
            <Workspace />
          </Page>
        </GeneratorPlayground>
      </GeneratorContext>
    );
  }
  return (
    <Page title={undefined} fallbackTitle="Generate services" pending={application.status === "pending"}>
      <QueryState
        queries={[application, services]}
        errorTitle={ERROR_TITLE}
        notFound={{
          title: "Application not found",
          description: "It may have been deleted, or it belongs to another user.",
          back: applicationsEnabled ? { href: "/applications", label: "Back to applications" } : undefined,
        }}
      >
        {() => null}
      </QueryState>
    </Page>
  );
}

function TabHeader() {
  const { application } = useGeneratorTarget();
  const addonPath = useAddonPath();
  const { state } = useSessionContext();
  return (
    <div className="slagen:flex slagen:flex-col slagen:gap-2">
      <p className="slagen:text-sm slagen:text-muted-foreground">
        <Intro />
      </p>
      <Inline justify="between" gap="sm">
        <PlaygroundToolbar />
        <FullPageLink to={addonPath("applications", application._id)} turnRunning={state.turnRunning} />
      </Inline>
    </div>
  );
}

/** The application page's Generate service tab. */
export default function ApplicationGeneratorTab({ applicationId }: { applicationId: string }) {
  const [application, services] = useGeneratorQueries(applicationId);
  return (
    <QueryState queries={[application, services]} errorTitle={ERROR_TITLE} scope="section">
      {(applicationData, servicesData) => (
        <GeneratorContext value={{ application: applicationData, services: servicesData }}>
          <GeneratorPlayground>
            <div className="slagen:flex slagen:flex-col slagen:gap-3">
              <TabHeader />
              {/* A tab sits below the application header, which should stay partly in view, so
                  the playground gets a share of the viewport rather than all of it. */}
              <Workspace className="slagen:h-[70dvh] slagen:min-h-[560px]" />
            </div>
          </GeneratorPlayground>
        </GeneratorContext>
      )}
    </QueryState>
  );
}
