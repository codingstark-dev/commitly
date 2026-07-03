import { describe, expect, test } from "bun:test";
import { normalizeClaudeEvent } from "../src/ingest/normalize.claude";
import { normalizeCodexEvent } from "../src/ingest/normalize.codex";
import { normalizeOpenCodeEvent } from "../src/ingest/normalize.opencode";
import { NormalizeError } from "../src/ingest/types";

describe("normalizeClaudeEvent", () => {
  test("marks SessionEnd as closing, SessionStart as non-closing", () => {
    const payload = JSON.stringify({ session_id: "s1", cwd: "/tmp/proj" });
    const start = normalizeClaudeEvent("SessionStart", payload, 1000);
    const end = normalizeClaudeEvent("SessionEnd", payload, 2000);
    expect(start.isClosing).toBe(false);
    expect(end.isClosing).toBe(true);
    expect(start.tool).toBe("claude-code");
    expect(start.sessionId).toBe("s1");
    expect(start.cwd).toBe("/tmp/proj");
  });

  test("throws NormalizeError when session_id is missing", () => {
    expect(() => normalizeClaudeEvent("SessionStart", JSON.stringify({ cwd: "/tmp" }), 1000)).toThrow(
      NormalizeError,
    );
  });

  test("throws NormalizeError on invalid JSON", () => {
    expect(() => normalizeClaudeEvent("SessionStart", "{not json", 1000)).toThrow(NormalizeError);
  });
});

describe("normalizeCodexEvent", () => {
  test("Stop is never closing (Codex has no session-close signal)", () => {
    const payload = JSON.stringify({ session_id: "x1", cwd: "/tmp/proj" });
    const stop = normalizeCodexEvent("Stop", payload, 1000);
    expect(stop.isClosing).toBe(false);
    expect(stop.tool).toBe("codex");
  });

  test("falls back to thread_id when session_id is absent", () => {
    const payload = JSON.stringify({ thread_id: "thread-1", cwd: "/tmp/proj" });
    const event = normalizeCodexEvent("SessionStart", payload, 1000);
    expect(event.sessionId).toBe("thread-1");
  });
});

describe("normalizeOpenCodeEvent", () => {
  test("session.deleted is treated as closing, session.idle is not", () => {
    const payload = JSON.stringify({ sessionId: "o1", cwd: "/tmp/proj" });
    const idle = normalizeOpenCodeEvent("session.idle", payload, 1000);
    const deleted = normalizeOpenCodeEvent("session.deleted", payload, 2000);
    expect(idle.isClosing).toBe(false);
    expect(deleted.isClosing).toBe(true);
    expect(deleted.tool).toBe("opencode");
  });
});
