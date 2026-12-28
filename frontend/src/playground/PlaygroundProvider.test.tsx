import { renderInHost } from "@oakestra/dashboard-sdk/testing";
import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { usePlayground } from "./playground-context";
import { PlaygroundProvider } from "./PlaygroundProvider";

function HistoryKey() {
  return <output>{usePlayground().storageKey("history")}</output>;
}

it("uses the installed addon name in storage keys", () => {
  renderInHost(
    <PlaygroundProvider scope="page">
      <HistoryKey />
    </PlaygroundProvider>,
    { addon: { addonId: "sla-generator" }, user: { username: "alice", organization: "org-1" } },
  );
  expect(screen.getByText("oakestra.addon.sla-generator.org-1.alice.history")).toBeInTheDocument();
});
