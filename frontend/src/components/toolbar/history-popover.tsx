import { useNotify } from "@oakestra/dashboard-sdk";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Popover,
  PopoverContent,
  PopoverTrigger,
  captionClassName,
  cn,
  focusRingInsetClassName,
  formatDateTime,
  rowHoverClassName,
} from "@oakestra/ui";
import { CopyIcon, DownloadIcon, HistoryIcon, Trash2Icon } from "lucide-react";
import { useMemo, useState } from "react";
import { useSessionContext } from "@/hooks/session-context";
import { clearHistory, removeFromHistory, useHistoryEntries } from "@/hooks/use-history";
import { copySla, downloadSla } from "@/lib/file-actions";
import { plural } from "@/lib/format";
import type { HistoryEntry } from "@/lib/history";
import { services } from "@/lib/sla";
import type { Sla } from "@/lib/types";
import { usePlayground } from "@/playground/playground-context";

function metaLine(entry: HistoryEntry, current: boolean): string {
  let count: number | null = null;
  try {
    count = services(JSON.parse(entry.sla) as Sla).length;
  } catch {
    // Entries are checked to parse before they're saved, but another tab or an old build may
    // have written this one. Just leave the count out.
  }
  return [
    current ? "Current session" : null,
    count === null ? null : plural(count, "service"),
    entry.accepted ? "Accepted" : null,
    formatDateTime(new Date(entry.savedAt)),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function HistoryPopover() {
  const notify = useNotify();
  const historyKey = usePlayground().storageKey("history");
  const entries = useHistoryEntries(historyKey);
  const { state, hasUnacceptedWork, openFromHistory } = useSessionContext();
  const [open, setOpen] = useState(false);
  const [confirmEntry, setConfirmEntry] = useState<HistoryEntry | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  // metaLine parses every saved SLA and the history changes on every save, so only do it
  // while the list is actually visible.
  const rows = useMemo(
    () => (open ? entries.map((e) => ({ entry: e, meta: metaLine(e, e.id === state.sessionId) })) : []),
    [open, entries, state.sessionId],
  );

  const pick = (entry: HistoryEntry) => {
    setOpen(false);
    if (entry.id === state.sessionId) return;
    if (hasUnacceptedWork) setConfirmEntry(entry);
    else openFromHistory(entry);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" aria-label="History">
            <HistoryIcon aria-hidden />
            <span className="slagen:hidden slagen:sm:inline">History</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="slagen:flex slagen:w-96 slagen:max-w-screen slagen:flex-col slagen:gap-2 slagen:p-2">
          <div className="slagen:flex slagen:items-center slagen:justify-between slagen:gap-2 slagen:px-2 slagen:pt-1">
            <h2 className="slagen:text-sm slagen:font-medium">History</h2>
            {entries.length > 0 && (
              <Button type="button" variant="ghost" size="xs" onClick={() => setConfirmClear(true)}>
                Clear all
              </Button>
            )}
          </div>
          {entries.length === 0 ? (
            <EmptyState
              size="sm"
              headingLevel={3}
              title="No saved SLAs yet"
              description="The latest draft of every session is kept here."
            />
          ) : (
            <ul aria-label="Saved SLAs" className="slagen:flex slagen:max-h-80 slagen:flex-col slagen:overflow-y-auto">
              {rows.map(({ entry, meta }) => (
                <li key={entry.id} className={cn("slagen:flex slagen:items-center slagen:gap-1 slagen:rounded-md", rowHoverClassName)}>
                  <button
                    type="button"
                    className={cn("slagen:min-w-0 slagen:flex-1 slagen:rounded-md slagen:px-2 slagen:py-1.5 slagen:text-left slagen:text-sm", focusRingInsetClassName)}
                    onClick={() => pick(entry)}
                  >
                    <span className="slagen:block slagen:truncate slagen:font-medium">{entry.title}</span>
                    <span className={cn("slagen:block slagen:truncate", captionClassName)}>{meta}</span>
                  </button>
                  <div className="slagen:flex slagen:shrink-0 slagen:items-center slagen:pr-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Copy ${entry.title}`}
                      onClick={() => void copySla(entry.sla, notify)}
                    >
                      <CopyIcon aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Download ${entry.title}`}
                      onClick={() => downloadSla(entry.sla)}
                    >
                      <DownloadIcon aria-hidden />
                    </Button>
                    {/* No point deleting the current session's entry, its next change would save it again. */}
                    {entry.id !== state.sessionId && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Delete ${entry.title}`}
                        onClick={() => removeFromHistory(entry.id, historyKey)}
                      >
                        <Trash2Icon aria-hidden />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className={cn("slagen:border-t slagen:px-2 slagen:pt-2 slagen:pb-1", captionClassName)}>
            Saved in this browser only, including any secrets in the SLAs.
          </p>
        </PopoverContent>
      </Popover>

      <ConfirmDialog
        open={confirmEntry !== null}
        onOpenChange={(o) => !o && setConfirmEntry(null)}
        title="Open this SLA?"
        description={
          state.modelSla
            ? "This ends the current conversation. Its latest draft stays in the history."
            : "This clears the current conversation."
        }
        confirmLabel="Open SLA"
        onConfirm={() => {
          if (confirmEntry) openFromHistory(confirmEntry);
          setConfirmEntry(null);
        }}
      />

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Clear the history?"
        description={`This deletes ${plural(entries.length, "saved SLA")} from this browser. It can't be undone.`}
        confirmLabel="Clear history"
        destructive
        onConfirm={() => {
          clearHistory(historyKey);
          setConfirmClear(false);
        }}
      />
    </>
  );
}
