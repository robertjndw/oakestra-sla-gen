import { usePreference } from "@oakestra/dashboard-sdk";
import { cn, focusRingClassName } from "@oakestra/ui";
import { useRef, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const MIN = 30;
const MAX = 70;
const DEFAULT = 42;
const STEP = 2;

const isPercent = (v: unknown): v is number => typeof v === "number" && v >= MIN && v <= MAX;
const clamp = (v: number) => Math.round(Math.min(MAX, Math.max(MIN, v)));

/** A pane's place in the split: the start (left) or the end (right) one. */
export type PaneSide = "start" | "end";

interface Props {
  /** Side by side with a handle; false shows only the `shown` pane and hides the handle. */
  wide: boolean;
  /** The one pane on screen while not wide. */
  shown: PaneSide;
  start: ReactNode;
  end: ReactNode;
  label: string;
  /** Wrapper attributes, so a tab switch outside can point its aria-controls at a pane. */
  startProps?: HTMLAttributes<HTMLDivElement>;
  endProps?: HTMLAttributes<HTMLDivElement>;
}

/**
 * Two panes with a draggable divider whose position is a preference of the user. @oakestra/ui has
 * no resizable split, so this is a small one: pointer drag plus the WAI-ARIA window splitter keys.
 *
 * The same tree renders at every width, and when narrow the other pane is only hidden. Swapping
 * layouts or unmounting a pane would drop typed answers, an attached file and the editor's undo
 * history whenever a window is resized or zoomed across the breakpoint, or the user switches panes.
 */
export function SplitPanes({ wide, shown, start, end, label, startProps, endProps }: Props) {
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
    <div ref={rootRef} className="slagen:flex slagen:min-h-0 slagen:flex-1">
      <div
        {...startProps}
        hidden={!wide && shown !== "start"}
        className={cn(
          "slagen:flex slagen:min-h-0 slagen:min-w-0 slagen:flex-col",
          // The min widths beat the saved split, so on a narrow window the divider moves toward
          // the middle instead of squashing one pane.
          wide ? "slagen:min-w-96" : "slagen:flex-1",
          !wide && shown !== "start" && "slagen:hidden",
        )}
        style={wide ? { flex: `0 1 ${size}%` } : undefined}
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
      <div
        {...endProps}
        hidden={!wide && shown !== "end"}
        className={cn(
          "slagen:flex slagen:min-h-0 slagen:min-w-0 slagen:flex-1 slagen:basis-0 slagen:flex-col",
          wide && "slagen:min-w-88",
          !wide && shown !== "end" && "slagen:hidden",
        )}
      >
        {end}
      </div>
    </div>
  );
}
