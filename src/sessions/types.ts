export type ToolName = "claude-code" | "codex" | "opencode";

export interface RawEventRow {
  id: number;
  tool: ToolName;
  event_type: string;
  session_id: string;
  project_path: string | null;
  cwd: string;
  ts_ms: number;
  is_closing: 0 | 1;
}

export type ClosedReason = "session_end" | "idle_gap" | "still_open";

export interface WorkSession {
  tool: ToolName;
  sessionId: string;
  subIndex: number;
  cwd: string;
  projectPath: string | null;
  startMs: number;
  endMs: number;
  closedReason: ClosedReason;
  eventCount: number;
}
