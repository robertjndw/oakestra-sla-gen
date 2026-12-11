import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderInShell } from "@/test/utils";
import { FullPageLink } from "./FullPageLink";

describe("FullPageLink", () => {
  it("links to the full page", () => {
    renderInShell(<FullPageLink to="/addons/sla-generator/applications/app-1" turnRunning={false} />);
    expect(screen.getByRole("link", { name: "Open full page" }).getAttribute("href")).toBe(
      "/addons/sla-generator/applications/app-1",
    );
  });

  it("waits while a turn runs, which leaving the tab would lose", () => {
    renderInShell(<FullPageLink to="/addons/sla-generator/applications/app-1" turnRunning />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "Open full page" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Wait until the model has finished its turn.")).toBeTruthy();
  });
});
