import { describe, expect, it } from "vitest";
import { findLinks, services } from "@/lib/sla";
import type { Sla } from "@/lib/types";
import { mapStructure } from "./map-layout";

const sla: Sla = {
  applications: [
    {
      application_name: "app",
      microservices: [
        {
          microservice_name: "web",
          port: "80",
          environment: ["API=10.30.0.2"],
          addresses: { rr_ip: "10.30.0.1" },
        },
        {
          microservice_name: "api",
          environment: ["DB=10.30.0.3"],
          addresses: { rr_ip: "10.30.0.2" },
        },
        { microservice_name: "db", addresses: { rr_ip: "10.30.0.3" } },
      ],
    },
  ],
};

describe("mapStructure", () => {
  it("places callers left of their dependencies", () => {
    const list = services(sla);
    const map = mapStructure(list, findLinks(list));
    const column = (i: number) => map.columns[`svc-0-${i}`];
    expect(column(0)).toBeLessThan(column(1));
    expect(column(1)).toBeLessThan(column(2));
  });

  it("adds an outside node left of everything when a port is open", () => {
    const list = services(sla);
    const map = mapStructure(list, findLinks(list));
    expect(map.exposed).toEqual(["svc-0-0"]);
    expect(map.outside).not.toBeNull();
    expect(map.outside!).toBeLessThan(map.columns["svc-0-0"]);
  });

  it("puts unconnected services in one column", () => {
    const flat: Sla = {
      applications: [{ microservices: [{ microservice_name: "a" }, { microservice_name: "b" }] }],
    };
    const list = services(flat);
    const map = mapStructure(list, []);
    expect(map.outside).toBeNull();
    expect(map.columns["svc-0-0"]).toBe(0);
    expect(map.columns["svc-0-1"]).toBe(0);
  });

  it("survives a cycle", () => {
    const cyc: Sla = {
      applications: [
        {
          microservices: [
            { microservice_name: "a", environment: ["X=10.0.0.2"], addresses: { rr_ip: "10.0.0.1" } },
            { microservice_name: "b", environment: ["Y=10.0.0.1"], addresses: { rr_ip: "10.0.0.2" } },
          ],
        },
      ],
    };
    const list = services(cyc);
    expect(Object.keys(mapStructure(list, findLinks(list)).columns)).toHaveLength(2);
  });

  it("handles an empty list", () => {
    expect(mapStructure([], [])).toEqual({ columns: {}, outside: null, exposed: [] });
  });
});
