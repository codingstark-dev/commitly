import type { ToolName } from "../sessions/types";
import { normalizeClaudeEvent } from "./normalize.claude";
import { normalizeCodexEvent } from "./normalize.codex";
import { normalizeOpenCodeEvent } from "./normalize.opencode";
import { NormalizeError, type CommitlyEvent } from "./types";

export function normalizeEvent(
  tool: ToolName,
  eventName: string,
  rawJson: string,
  ingestTsMs: number = Date.now(),
): CommitlyEvent {
  switch (tool) {
    case "claude-code":
      return normalizeClaudeEvent(eventName, rawJson, ingestTsMs);
    case "codex":
      return normalizeCodexEvent(eventName, rawJson, ingestTsMs);
    case "opencode":
      return normalizeOpenCodeEvent(eventName, rawJson, ingestTsMs);
    default:
      throw new NormalizeError(`unknown tool: ${tool satisfies never}`);
  }
}
