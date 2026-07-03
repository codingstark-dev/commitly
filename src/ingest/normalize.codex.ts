import { NormalizeError, type CommitlyEvent } from "./types";

interface CodexHookPayload {
  session_id?: string;
  thread_id?: string;
  cwd?: string;
  timestamp?: string | number;
}

export function normalizeCodexEvent(eventName: string, rawJson: string, ingestTsMs: number): CommitlyEvent {
  let payload: CodexHookPayload;
  try {
    payload = JSON.parse(rawJson || "{}");
  } catch (err) {
    throw new NormalizeError(`codex: invalid JSON payload: ${(err as Error).message}`);
  }

  const sessionId = payload.session_id ?? payload.thread_id;
  if (!sessionId || !payload.cwd) {
    throw new NormalizeError("codex: payload missing session_id/thread_id or cwd");
  }

  const sourceTsMs =
    typeof payload.timestamp === "number"
      ? payload.timestamp
      : typeof payload.timestamp === "string" && !Number.isNaN(Date.parse(payload.timestamp))
        ? Date.parse(payload.timestamp)
        : null;

  return {
    tool: "codex",
    eventType: eventName,
    sessionId,
    cwd: payload.cwd,
    tsMs: ingestTsMs,
    sourceTsMs,
    // Codex has no dedicated session-close event (Stop fires per-turn, not
    // per-session) — every Codex session boundary is decided by the
    // idle-gap heuristic in sessions/derive.ts, never an authoritative flag.
    isClosing: false,
    rawJson,
  };
}
