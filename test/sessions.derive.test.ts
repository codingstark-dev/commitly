import { describe, expect, test } from "bun:test";
import { deriveWorkSessions } from "../src/sessions/derive";
import { derivationCases, ev } from "./fixtures/session-derivation.cases";

describe("deriveWorkSessions", () => {
  for (const testCase of derivationCases) {
    test(testCase.name, () => {
      const sessions = deriveWorkSessions(testCase.events, testCase.options);
      expect(sessions).toHaveLength(testCase.expected.length);
      sessions.forEach((session, i) => {
        const expected = testCase.expected[i]!;
        expect(session.sessionId).toBe(expected.sessionId);
        expect(session.subIndex).toBe(expected.subIndex);
        expect(session.closedReason).toBe(expected.closedReason);
        expect(session.startMs).toBe(expected.startMs);
        expect(session.endMs).toBe(expected.endMs);
        expect(session.eventCount).toBe(expected.eventCount);
      });
    });
  }

  test("trusts caller ordering and does not re-sort input internally", () => {
    // Deliberately out of ts_ms order within the same (tool, session_id) group.
    // A correct caller always pre-sorts via SQL; this test documents that
    // deriveWorkSessions does NOT protect against unsorted input, so a change
    // that silently starts relying on internal sorting would be caught here.
    const events = [
      ev({ tool: "claude-code", session_id: "unsorted", event_type: "PostToolUse", ts_ms: 5 * 60_000 }),
      ev({ tool: "claude-code", session_id: "unsorted", event_type: "SessionStart", ts_ms: 0 }),
      ev({ tool: "claude-code", session_id: "unsorted", event_type: "SessionEnd", ts_ms: 10 * 60_000, is_closing: 1 }),
    ];
    const sessions = deriveWorkSessions(events, { idleGapMs: 15 * 60_000 });
    // Because input wasn't sorted, the first event in array order (ts_ms=5min)
    // becomes the segment's start, not the true earliest event (ts_ms=0).
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.startMs).toBe(5 * 60_000);
    expect(sessions[0]!.endMs).toBe(10 * 60_000);
  });

  test("returns an empty array for no events", () => {
    expect(deriveWorkSessions([], { idleGapMs: 900_000 })).toEqual([]);
  });

  test("keeps distinct tools with the same session_id separate", () => {
    const events = [
      ev({ tool: "claude-code", session_id: "shared-id", event_type: "SessionStart", ts_ms: 0 }),
      ev({ tool: "codex", session_id: "shared-id", event_type: "SessionStart", ts_ms: 0 }),
    ];
    const sessions = deriveWorkSessions(events, { idleGapMs: 900_000, nowMs: 0 });
    expect(sessions).toHaveLength(2);
    expect(new Set(sessions.map((s) => s.tool))).toEqual(new Set(["claude-code", "codex"]));
  });
});
