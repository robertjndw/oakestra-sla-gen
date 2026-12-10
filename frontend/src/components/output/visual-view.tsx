import { Alert, AlertDescription } from "@oakestra/ui";
import { OctagonAlertIcon, TriangleAlertIcon } from "lucide-react";
import { useMemo } from "react";
import type { ParseError } from "@/hooks/use-validation";
import { findLinks, ipTargets, services } from "@/lib/sla";
import type { Sla } from "@/lib/types";
import { buildMarks } from "./marks";
import { problemsByService } from "./problems";
import { ServiceCard } from "./service-card";
import { ServiceMap } from "./service-map";
import { summarize } from "./summary";

interface Props {
  sla: Sla;
  previous: Sla | null;
  errors: string[];
  parseError: ParseError | null;
}

export function VisualView({ sla, previous, errors, parseError }: Props) {
  const list = useMemo(() => services(sla), [sla]);
  const links = useMemo(() => findLinks(list), [list]);
  const problems = useMemo(() => problemsByService(errors, parseError), [errors, parseError]);
  const marks = useMemo(() => buildMarks(list, sla, previous, problems), [list, sla, previous, problems]);
  const targets = useMemo(() => ipTargets(list), [list]);

  const apps = sla.applications ?? [];
  const description = apps.length === 1 ? apps[0]?.application_desc : "";
  const exposed = list.some((s) => s.ms.port);
  const multiApp = apps.length > 1;

  return (
    <div className="slagen:flex slagen:flex-col slagen:gap-4">
      {parseError && (
        <Alert variant="warning" role="status">
          <TriangleAlertIcon aria-hidden />
          <AlertDescription>
            The JSON in Code has a syntax error, so this shows the last version that parsed.
          </AlertDescription>
        </Alert>
      )}
      <div className="slagen:flex slagen:flex-col slagen:gap-1">
        <p className="slagen:font-semibold">{summarize(sla, list)}</p>
        {description && <p className="slagen:text-sm slagen:text-muted-foreground">{description}</p>}
      </div>
      {problems.global.length > 0 && (
        <Alert variant="destructive" role="status">
          <OctagonAlertIcon aria-hidden />
          <AlertDescription>
            <ul className="slagen:list-disc slagen:space-y-0.5 slagen:pl-4">
              {problems.global.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      {list.length > 0 && (
        <div className="slagen:flex slagen:flex-col slagen:gap-2">
          <ServiceMap list={list} links={links} marks={marks} />
          <MapLegend links={links.length > 0} exposed={exposed} several={list.length > 1} />
        </div>
      )}
      <div className="slagen:flex slagen:flex-col slagen:gap-4">
        {list.map((s, i) => (
          <div key={s.key + i} className="slagen:flex slagen:flex-col slagen:gap-3">
            {multiApp && (i === 0 || list[i - 1]?.app !== s.app) && (
              <p className="slagen:pt-2 slagen:text-sm">
                <strong>{s.app.application_name || "Application"}</strong>
                {s.app.application_desc && (
                  <span className="slagen:text-muted-foreground">{"  " + s.app.application_desc}</span>
                )}
              </p>
            )}
            {marks[s.key] && <ServiceCard service={s} mark={marks[s.key]} links={links} targets={targets} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function LegendLine({ dashed }: { dashed?: boolean }) {
  return (
    <span
      aria-hidden
      className={
        dashed
          ? "slagen:w-6 slagen:shrink-0 slagen:border-t slagen:border-dashed slagen:border-muted-foreground"
          : "slagen:w-6 slagen:shrink-0 slagen:border-t slagen:border-muted-foreground"
      }
    />
  );
}

function MapLegend({ links, exposed, several }: { links: boolean; exposed: boolean; several: boolean }) {
  if (!links && !exposed && !several) return null;
  return (
    <div className="slagen:flex slagen:flex-wrap slagen:gap-x-5 slagen:gap-y-1 slagen:text-xs slagen:text-muted-foreground">
      {links && (
        <span className="slagen:inline-flex slagen:items-center slagen:gap-2">
          <LegendLine />
          Uses the service&apos;s IP, labelled with the variable that holds it
        </span>
      )}
      {!links && several && <span>No service uses another service&apos;s IP</span>}
      {exposed && (
        <span className="slagen:inline-flex slagen:items-center slagen:gap-2">
          <LegendLine dashed />
          Port open to the outside
        </span>
      )}
    </div>
  );
}
