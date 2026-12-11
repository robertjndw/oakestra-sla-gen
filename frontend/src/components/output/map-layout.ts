import { parsePorts } from "@/lib/sla";
import type { ServiceLink } from "@/lib/sla";
import type { ServiceEntry } from "@/lib/types";

export const serviceId = (s: Pick<ServiceEntry, "ai" | "mi">) => `svc-${s.ai}-${s.mi}`;

export const OUTSIDE_ID = "outside";

export interface MapStructure {
  /** Column of every service, by serviceId. */
  columns: Record<string, number>;
  /** Column of the "Outside" node, present when at least one service opens a port. */
  outside: number | null;
  /** Ids of services that open ports, in list order. */
  exposed: string[];
}

/**
 * Column = longest chain of callers above a service, so entry points sit on the left and
 * whatever they depend on fans out to the right. The graph's own layout would rank by edges too,
 * but fixed columns keep the map from jumping around while the user types, and keep the outside
 * world left of everything.
 */
export function mapStructure(list: ServiceEntry[], links: ServiceLink[]): MapStructure {
  const exposed = list.filter((s) => parsePorts(s.ms.port).length).map(serviceId);
  const preds = new Map<ServiceEntry, ServiceEntry[]>();
  for (const s of list) preds.set(s, []);
  for (const l of links) preds.get(l.to)?.push(l.from);

  const depth = new Map<ServiceEntry, number>();
  const depthOf = (s: ServiceEntry, seen: ServiceEntry[]): number => {
    const known = depth.get(s);
    if (known !== undefined) return known;
    // A cycle would recurse forever; cut it where it closes.
    if (seen.includes(s)) return 0;
    let d = 0;
    for (const p of preds.get(s) ?? []) d = Math.max(d, depthOf(p, [...seen, s]) + 1);
    depth.set(s, d);
    return d;
  };

  const hasOutside = exposed.length > 0;
  const used = [...new Set(list.map((s) => depthOf(s, [])))].sort((a, b) => a - b);
  // Columns are dense: a depth nobody has would be an empty gap in the map.
  const dense = new Map(used.map((d, i) => [d, i + (hasOutside ? 1 : 0)]));
  const columns: Record<string, number> = {};
  for (const s of list) columns[serviceId(s)] = dense.get(depthOf(s, [])) ?? 0;
  return { columns, outside: hasOutside ? 0 : null, exposed };
}
