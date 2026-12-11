import { renderInHost } from "@oakestra/dashboard-sdk/testing";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { readPreference, savedPreferences } from "@/test/utils";
import { SplitPanes } from "./SplitPanes";

const panes = (wide = true, shown: "start" | "end" = "start") => (
  <SplitPanes wide={wide} shown={shown} label="Resize panes" start={<p>start</p>} end={<p>end</p>} />
);

describe("SplitPanes", () => {
  it("starts where the user left the divider", () => {
    renderInHost(panes(), { preferences: savedPreferences({ split: 60 }) });
    expect(screen.getByRole("separator", { name: "Resize panes" })).toHaveAttribute("aria-valuenow", "60");
    expect(screen.getByText("start").parentElement).toHaveStyle({ flex: "0 1 60%" });
  });

  it("ignores a saved position outside the allowed range", () => {
    renderInHost(panes(), { preferences: savedPreferences({ split: 95 }) });
    expect(screen.getByRole("separator")).toHaveAttribute("aria-valuenow", "42");
  });

  it("moves with the keyboard, within bounds, and remembers the position", async () => {
    const user = userEvent.setup();
    const preferences = savedPreferences({});
    renderInHost(panes(), { preferences });
    const separator = screen.getByRole("separator");
    separator.focus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(separator).toHaveAttribute("aria-valuenow", "46");
    expect(readPreference(preferences, "split")).toBe(46);
    await user.keyboard("{End}{ArrowRight}");
    expect(separator).toHaveAttribute("aria-valuenow", "70");
    await user.keyboard("{Home}{ArrowLeft}");
    expect(separator).toHaveAttribute("aria-valuenow", "30");
    // fireEvent: jsdom has no pointer capture, which a full user.dblClick would start.
    fireEvent.doubleClick(separator);
    expect(separator).toHaveAttribute("aria-valuenow", "42");
  });

  it("shows one pane without a divider when narrow, keeping the other mounted", () => {
    const { rerender } = renderInHost(panes(false, "end"));
    expect(screen.queryByRole("separator")).toBeNull();
    expect(screen.getByText("start").parentElement).not.toBeVisible();
    expect(screen.getByText("end")).toBeVisible();
    rerender(panes(false, "start"));
    expect(screen.getByText("start")).toBeVisible();
    expect(screen.getByText("end").parentElement).not.toBeVisible();
  });
});
