import { NormalizeError, type CommitlyEvent } from "./types";

interface ClaudeHookPayload {
  session_id?: string;
  cwd?: string;
  hook_event_name?: string;
  timestamp?: string | number;
}

export function normalizeClaudeEvent(eventName: string, rawJson: string, ingestTsMs: number): CommitlyEvent {
  let payload: ClaudeHookPayload;
  try {
    payload = JSON.parse(rawJson || "{}");
  } catch (err) {
    throw new NormalizeError(`claude-code: invalid JSON payload: ${(err as Error).message}`);
  }

  if (!payload.session_id || !payload.cwd) {
    throw new NormalizeError("claude-code: payload missing session_id or cwd");
  }

  const sourceTsMs =
    typeof payload.timestamp === "number"
      ? payload.timestamp
      : typeof payload.timestamp === "string" && !Number.isNaN(Date.parse(payload.timestamp))
        ? Date.parse(payload.timestamp)
        : null;

  return {
    tool: "claude-code",
    eventType: eventName,
    sessionId: payload.session_id,
    cwd: payload.cwd,
    tsMs: ingestTsMs,
    sourceTsMs,
    isClosing: eventName === "SessionEnd",
    rawJson,
  };
}
