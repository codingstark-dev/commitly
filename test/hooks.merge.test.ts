import { describe, expect, test } from "bun:test";
import { mergeHookRegistrations, type HookConfigDoc } from "../src/hooks/jsonHookMerge";

// Mirrors the real ~/.claude/settings.json shape found on this machine,
// already populated by an unrelated tool (.holdmylid) — this is the exact
// idempotency/non-clobber scenario `commitly init` must handle correctly.
function foreignFixture(): HookConfigDoc {
  return {
    agentPushNotifEnabled: true,
    hooks: {
      SessionStart: [
        { hooks: [{ type: "command", command: "/Users/x/.holdmylid/hooks/cc-event-hook.sh SessionStart" }] },
      ],
      SessionEnd: [
        { hooks: [{ type: "command", command: "/Users/x/.holdmylid/hooks/cc-event-hook.sh SessionEnd" }] },
      ],
      PostToolUse: [
        { hooks: [{ type: "command", command: "/Users/x/.holdmylid/hooks/cc-event-hook.sh PostToolUse" }] },
      ],
    },
  };
}

describe("mergeHookRegistrations", () => {
  test("appends a new entry into an existing array without touching foreign entries", () => {
    const { doc, outcomes } = mergeHookRegistrations(foreignFixture(), [
      { event: "SessionStart", command: "commitly hook claude-code SessionStart" },
      { event: "SessionEnd", command: "commitly hook claude-code SessionEnd" },
    ]);

    // foreign entries survive untouched
    expect(doc.hooks!.PostToolUse).toEqual(foreignFixture().hooks!.PostToolUse);
    expect(doc.hooks!.SessionStart).toHaveLength(2);
    expect(doc.hooks!.SessionStart![0]).toEqual(foreignFixture().hooks!.SessionStart![0]);
    expect(doc.hooks!.SessionStart![1]!.hooks[0]!.command).toContain("commitly hook");
    expect(doc.agentPushNotifEnabled).toBe(true);
    expect(outcomes).toEqual([
      { event: "SessionStart", status: "installed" },
      { event: "SessionEnd", status: "installed" },
    ]);
  });

  test("running the merge twice does not duplicate the commitly entry", () => {
    const first = mergeHookRegistrations(foreignFixture(), [
      { event: "SessionStart", command: "commitly hook claude-code SessionStart" },
    ]);
    const second = mergeHookRegistrations(first.doc, [
      { event: "SessionStart", command: "commitly hook claude-code SessionStart" },
    ]);

    expect(second.doc.hooks!.SessionStart).toHaveLength(2); // foreign + commitly, still just one commitly
    expect(second.outcomes).toEqual([{ event: "SessionStart", status: "already-present" }]);
  });

  test("creates the hooks object from scratch when the config file is empty", () => {
    const { doc, outcomes } = mergeHookRegistrations(
      {},
      [{ event: "SessionStart", command: "commitly hook claude-code SessionStart" }],
    );
    expect(doc.hooks!.SessionStart).toHaveLength(1);
    expect(outcomes).toEqual([{ event: "SessionStart", status: "installed" }]);
  });

  test("--force replaces the existing commitly entry in place", () => {
    const first = mergeHookRegistrations(foreignFixture(), [
      { event: "SessionStart", command: "commitly hook claude-code SessionStart" },
    ]);
    const second = mergeHookRegistrations(
      first.doc,
      [{ event: "SessionStart", command: "commitly hook claude-code SessionStart --updated" }],
      { force: true },
    );
    expect(second.doc.hooks!.SessionStart).toHaveLength(2);
    const commitlyEntry = second.doc.hooks!.SessionStart!.find((e) => e.hooks[0]!.command.includes("commitly"));
    expect(commitlyEntry!.hooks[0]!.command).toContain("--updated");
    expect(second.outcomes).toEqual([{ event: "SessionStart", status: "replaced" }]);
  });
});
