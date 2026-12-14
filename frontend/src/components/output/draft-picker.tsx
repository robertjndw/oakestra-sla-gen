import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@oakestra/ui";
import { ChevronDownIcon } from "lucide-react";
import type { Ref } from "react";
import type { DraftRound } from "./draft-view";

interface Props {
  title: string;
  drafts: DraftRound[];
  /** Draft on screen; the latest one stands for the working copy. */
  shown: number;
  /** The working copy has hand edits. */
  edited: boolean;
  onSelect: (draft: number) => void;
  triggerRef?: Ref<HTMLButtonElement>;
}

function metaFor(d: DraftRound, latest: boolean, edited: boolean): string {
  if (latest) return edited ? "Latest, with your edits" : "Latest";
  return d.changes[0] ?? "";
}

export function DraftPicker({ title, drafts, shown, edited, onSelect, triggerRef }: Props) {
  const latest = drafts[drafts.length - 1]?.draft;
  const newestFirst = [...drafts].reverse();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={triggerRef} type="button" variant="ghost" size="sm" className="slagen:-ml-2 slagen:text-base slagen:font-semibold">
          {title}
          <span className="slagen:sr-only">, choose a draft to view</span>
          <ChevronDownIcon className="slagen:text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="slagen:max-h-80 slagen:w-72 slagen:overflow-y-auto">
        <DropdownMenuRadioGroup value={String(shown)} onValueChange={(v) => onSelect(Number(v))}>
          {newestFirst.map((d) => {
            const meta = metaFor(d, d.draft === latest, edited);
            return (
              <DropdownMenuRadioItem key={d.id} value={String(d.draft)} className="slagen:flex-col slagen:items-start slagen:gap-0.5">
                <span className="slagen:font-medium">{`Draft ${d.draft}`}</span>
                {meta && <span className="slagen:max-w-full slagen:truncate slagen:text-xs slagen:text-muted-foreground">{meta}</span>}
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
