import { NormalizeError, type CommitlyEvent } from "./types";

// The Commitly OpenCode plugin (see src/hooks/opencode.ts) normalizes
// OpenCode's own event.properties shape into this flat payload before
// piping it to `commitly hook opencode <event>`, so this normalizer stays
// stable even if OpenCode's internal event schema changes.
interface OpenCodeHookPayload {
  sessionId?: string;
  cwd?: string;
  timestamp?: string | number;
}

const CLOSING_EVENTS = new Set(["session.deleted"]);

export function normalizeOpenCodeEvent(eventName: string, rawJson: string, ingestTsMs: number): CommitlyEvent {
  let payload: OpenCodeHookPayload;
  try {
    payload = JSON.parse(rawJson || "{}");
  } catch (err) {
    throw new NormalizeError(`opencode: invalid JSON payload: ${(err as Error).message}`);
  }

  if (!payload.sessionId || !payload.cwd) {
    throw new NormalizeError("opencode: payload missing sessionId or cwd");
  }

  const sourceTsMs =
    typeof payload.timestamp === "number"
      ? payload.timestamp
      : typeof payload.timestamp === "string" && !Number.isNaN(Date.parse(payload.timestamp))
        ? Date.parse(payload.timestamp)
        : null;

  return {
    tool: "opencode",
    eventType: eventName,
    sessionId: payload.sessionId,
    cwd: payload.cwd,
    tsMs: ingestTsMs,
    sourceTsMs,
    // session.deleted is the closest thing OpenCode has to an authoritative
    // close (not guaranteed to fire on abrupt exit, but treated as
    // authoritative when it does — same tier as Claude Code's SessionEnd).
    isClosing: CLOSING_EVENTS.has(eventName),
    rawJson,
  };
}
