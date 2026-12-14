import type { Notify } from "@oakestra/dashboard-sdk";
import { downloadText } from "@oakestra/ui";

// The dashboard is often served over plain http, where navigator.clipboard does not exist (it
// needs a secure context). @oakestra/ui's CopyButton has no fallback for that, hence this one.
function copyWithFallback(text: string): boolean {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.append(ta);
  ta.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    ta.remove();
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithFallback(text);
  }
}

/** Copies `text` and says how it went, e.g. what = "the SLA JSON". */
export async function copyWithNotice(text: string, what: string, notify: Notify): Promise<boolean> {
  const ok = await copyText(text);
  if (ok) notify.success(`Copied ${what}`);
  else notify.error(`Could not copy ${what}`);
  return ok;
}

export async function copySla(text: string, notify: Notify) {
  await copyWithNotice(text, "the SLA JSON", notify);
}

export function downloadSla(text: string) {
  downloadText("sla.json", text.endsWith("\n") ? text : text + "\n", "application/json");
}
