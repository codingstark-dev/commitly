import type { ToolName } from "../sessions/types";

export interface CommitlyEvent {
  tool: ToolName;
  eventType: string;
  sessionId: string;
  cwd: string;
  tsMs: number;
  sourceTsMs: number | null;
  isClosing: boolean;
  rawJson: string;
}

export class NormalizeError extends Error {}

export function isToolName(value: string): value is ToolName {
  return value === "claude-code" || value === "codex" || value === "opencode";
}
