import { Collapsible, CollapsibleContent, CollapsibleTrigger, StatusDot, cn, focusRingClassName } from "@oakestra/ui";
import { ChevronDownIcon, ListChecksIcon } from "lucide-react";
import { plural } from "@/lib/format";
import type { Attempt } from "@/lib/types";

/** Collapsed list of what each retry produced. A single attempt has nothing to add. */
export function Attempts({ attempts }: { attempts: Attempt[] }) {
  if (attempts.length < 2) return null;
  return (
    <Collapsible className="slagen:w-full">
      <CollapsibleTrigger
        className={cn(
          "slagen:group/attempts slagen:flex slagen:w-full slagen:items-center slagen:gap-2 slagen:rounded-sm slagen:text-sm slagen:text-muted-foreground slagen:transition-colors slagen:hover:text-foreground",
          focusRingClassName,
        )}
      >
        <ListChecksIcon className="slagen:size-4" aria-hidden />
        <span className="slagen:flex-1 slagen:text-left">{`Show all ${attempts.length} attempts`}</span>
        <ChevronDownIcon
          className="slagen:size-4 slagen:transition-transform slagen:duration-200 slagen:ease-out slagen:group-data-[state=open]/attempts:rotate-180"
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="slagen:mt-3 slagen:flex slagen:flex-col slagen:gap-3">
          {attempts.map((a, i) => {
            const passed = !a.errors?.length;
            return (
              <li key={a.attempt ?? i} className="slagen:flex slagen:gap-2 slagen:text-sm">
                <StatusDot tone={passed ? "success" : "destructive"} className="slagen:mt-1.5" aria-hidden />
                <div className="slagen:flex slagen:min-w-0 slagen:flex-1 slagen:flex-col slagen:gap-1">
                  <div className="slagen:font-medium">{`Attempt ${a.attempt ?? i + 1}`}</div>
                  <div className="slagen:text-xs slagen:text-muted-foreground">
                    {passed ? "Passed validation" : `Rejected with ${plural(a.errors.length, "problem")}`}
                  </div>
                  {!passed && (
                    <ul className="slagen:list-disc slagen:space-y-0.5 slagen:pl-4 slagen:text-xs slagen:text-muted-foreground">
                      {a.errors.map((e, j) => (
                        <li key={j}>{e}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}
