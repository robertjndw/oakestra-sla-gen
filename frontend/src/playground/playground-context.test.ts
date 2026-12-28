import { describe, expect, it } from "vitest";
import { playgroundStorageKey } from "./playground-context";

describe("playgroundStorageKey", () => {
  it("keeps conversations per scope and the history per user", () => {
    const key = playgroundStorageKey("sla-generator", "org-1", "alice", "app-123");
    expect(key("session")).toBe("oakestra.addon.sla-generator.org-1.alice.session.app-123");
    expect(key("composer")).toBe("oakestra.addon.sla-generator.org-1.alice.composer.app-123");
    expect(key("history")).toBe("oakestra.addon.sla-generator.org-1.alice.history");
  });

  it("keeps users of the same name in different organizations apart", () => {
    expect(playgroundStorageKey("sla-generator", "org-1", "alice", "page")("history")).not.toBe(
      playgroundStorageKey("sla-generator", "org-2", "alice", "page")("history"),
    );
  });
});
