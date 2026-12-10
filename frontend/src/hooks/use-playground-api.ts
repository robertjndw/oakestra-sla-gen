import { useAddonClient } from "@oakestra/dashboard-sdk";
import { useMemo } from "react";
import { createPlaygroundApi, type PlaygroundApi } from "@/lib/api";

export function usePlaygroundApi(): PlaygroundApi {
  const client = useAddonClient();
  return useMemo(() => createPlaygroundApi(client), [client]);
}
