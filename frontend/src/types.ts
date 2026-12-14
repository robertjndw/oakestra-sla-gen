import type { OakestraApi } from "@oakestra/dashboard-sdk";

// Derived from the SDK's client, so they are exactly what the client the addon calls takes and
// returns, and @oakestra/api stays out of package.json.
export type SlaV2 = Parameters<OakestraApi["applications"]["create"]>[0];
export type SlaApplication = SlaV2["applications"][number];
export type SlaMicroservice = SlaApplication["microservices"][number];
export type Application = Awaited<ReturnType<OakestraApi["applications"]["get"]>>;
export type Service = Awaited<ReturnType<OakestraApi["services"]["listForApplication"]>>[number];
export type ServiceCreateResult = Awaited<ReturnType<OakestraApi["services"]["create"]>>;
