import { addonQueryKey } from "@oakestra/dashboard-sdk";
import { useQuery } from "@tanstack/react-query";
import { ADDON_ID } from "virtual:oakestra-addon";
import { usePlaygroundApi } from "./use-playground-api";

/** Model name the server generates with, or null while loading or when the API is unreachable. */
export function useModelName(): string | null {
  const api = usePlaygroundApi();
  const info = useQuery({
    queryKey: addonQueryKey(ADDON_ID, "info"),
    queryFn: async () => {
      const { status, body } = await api.fetchInfo();
      return status === 200 && typeof body.model === "string" && body.model ? body.model : null;
    },
    // Only decoration in the toolbar: an unreachable API is reported where it matters, by the turn.
    meta: { silent: true },
    staleTime: Infinity,
  });
  return info.data ?? null;
}
