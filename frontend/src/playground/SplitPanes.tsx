import { usePreference } from "@oakestra/dashboard-sdk";
import { cn, focusRingClassName } from "@oakestra/ui";
import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const MIN = 30;
const MAX = 70;
const DEFAULT = 42;
const STEP = 2;

const isPercent = (v: unknown): v is number => typeof v === "number" && v >= MIN && v <= MAX;
const clamp = (v: number) => Math.round(Math.min(MAX, Math.max(MIN, v)));

interface Props {
  /** Side by side with a handle; false stacks the panes and hides it. */
  wide: boolean;
  start: ReactNode;
  end: ReactNode;
  label: string;
}

/**
 * Two panes with a draggable divider whose position is a preference of the user. @oakestra/ui has
 * no resizable split, so this is a small one: pointer drag plus the WAI-ARIA window splitter keys.
 *
 * The same tree renders at every width. Swapping layouts at the breakpoint would remount both
 * panes and drop typed answers, an attached file and the editor's undo history whenever a window
 * is resized or zoomed across it.
 */
export function SplitPanes({ wide, start, end, label }: Props) {
  const [size, setSize] = usePreference("split", DEFAULT, { isValid: isPercent });
  const rootRef = useRef<HTMLDivElement>(null);

  const fromPointer = (clientX: number) => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setSize(clamp(((clientX - rect.left) / rect.width) * 100));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e.clientX);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next =
      e.key === "ArrowLeft"
        ? size - STEP
        : e.key === "ArrowRight"
          ? size + STEP
          : e.key === "Home"
            ? MIN
            : e.key === "End"
              ? MAX
              : null;
    if (next === null) return;
    e.preventDefault();
    setSize(clamp(next));
  };

  return (
    <div ref={rootRef} className={cn("slagen:flex slagen:min-h-0 slagen:flex-1", wide ? "slagen:flex-row" : "slagen:flex-col")}>
      <div
        className={cn("slagen:flex slagen:min-w-0 slagen:flex-col", wide ? "slagen:min-h-0" : "slagen:shrink-0")}
        style={wide ? { flexBasis: `${size}%`, flexGrow: 0, flexShrink: 0 } : undefined}
      >
        {start}
      </div>
      {wide && (
        // The separator is the focusable widget of the WAI-ARIA window splitter pattern.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={label}
          aria-valuemin={MIN}
          aria-valuemax={MAX}
          aria-valuenow={size}
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onKeyDown={onKeyDown}
          onDoubleClick={() => setSize(DEFAULT)}
          className={cn(
            "slagen:relative slagen:w-px slagen:shrink-0 slagen:cursor-col-resize slagen:bg-border slagen:transition-colors slagen:after:absolute slagen:after:inset-y-0 slagen:after:-left-1.5 slagen:after:w-3 slagen:hover:bg-ring slagen:focus-visible:bg-ring",
            focusRingClassName,
          )}
        />
      )}
      <div className={cn("slagen:flex slagen:min-w-0 slagen:flex-1 slagen:flex-col", wide && "slagen:min-h-0")}>{end}</div>
    </div>
  );
}
