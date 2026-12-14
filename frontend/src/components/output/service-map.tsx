import { FlowGraph, type FlowEdge, type FlowNode } from "@oakestra/ui/flow";
import { useMemo } from "react";
import { plural } from "@/lib/format";
import { parsePorts, serviceName, shortImage, type ServiceLink } from "@/lib/sla";
import type { ServiceEntry } from "@/lib/types";
import { focusService } from "./focus-service";
import { mapStructure, OUTSIDE_ID, serviceId } from "./map-layout";
import type { ServiceMark } from "./marks";
import { OutsidePreview, ServicePreview } from "./service-preview";

interface Props {
  list: ServiceEntry[];
  links: ServiceLink[];
  marks: Record<string, ServiceMark>;
}

function flagFor(mark: ServiceMark | undefined): { text: string; tone: "destructive" | "info" } | null {
  if (!mark) return null;
  if (mark.errors.length) return { text: plural(mark.errors.length, "problem"), tone: "destructive" };
  if (mark.added) return { text: "new", tone: "info" };
  if (mark.changed.length) return { text: "changed", tone: "info" };
  return null;
}

/**
 * Who reaches whom by service IP, and which ports are open to the outside. A node's hover card
 * summarizes the service; a click scrolls to its card below the map.
 */
export function ServiceMap({ list, links, marks }: Props) {
  const structure = useMemo(() => mapStructure(list, links), [list, links]);
  const byId = useMemo(() => new Map(list.map((s) => [serviceId(s), s])), [list]);
  const exposed = useMemo(
    () => list.filter((s) => structure.exposed.includes(serviceId(s))),
    [list, structure.exposed],
  );

  const nodes = useMemo(() => {
    const out: FlowNode[] = list.map((s) => {
      const flag = flagFor(marks[s.key]);
      const image = shortImage(s.ms.code);
      return {
        id: serviceId(s),
        label: serviceName(s),
        description: flag ? `${flag.text} · ${image}` : image,
        tone: flag?.tone,
        column: structure.columns[serviceId(s)],
      };
    });
    if (structure.outside !== null) {
      out.push({ id: OUTSIDE_ID, label: "Outside", kind: "compact", column: structure.outside });
    }
    return out;
  }, [list, marks, structure]);

  const edges = useMemo(() => {
    const out: FlowEdge[] = links.map((l, i) => ({
      id: `link-${i}`,
      source: serviceId(l.from),
      target: serviceId(l.to),
      label: l.label,
      arrow: true,
    }));
    for (const s of exposed) {
      out.push({
        id: `port-${serviceId(s)}`,
        source: OUTSIDE_ID,
        target: serviceId(s),
        label: parsePorts(s.ms.port)
          .map((p) => p.host)
          .join(", "),
        variant: "dashed",
        arrow: true,
      });
    }
    return out;
  }, [links, exposed]);

  return (
    <FlowGraph
      ariaLabel={`Service map: ${plural(list.length, "service")}, ${plural(links.length, "connection")}`}
      nodes={nodes}
      edges={edges}
      maxHeight={340}
      onNodeClick={(node) => {
        const entry = byId.get(node.id);
        if (entry) focusService(entry);
      }}
      renderHoverCard={(node) => {
        if (node.id === OUTSIDE_ID) return <OutsidePreview exposed={exposed} />;
        const entry = byId.get(node.id);
        const mark = entry && marks[entry.key];
        return entry && mark ? <ServicePreview service={entry} mark={mark} links={links} /> : null;
      }}
    />
  );
}
