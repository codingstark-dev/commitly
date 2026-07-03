import type { Database } from "bun:sqlite";
import type { CommitlyEvent } from "./types";

export function writeEvent(db: Database, event: CommitlyEvent, projectPath: string | null): void {
  db.run(
    `INSERT INTO raw_events (tool, event_type, session_id, project_path, cwd, ts_ms, source_ts_ms, is_closing, raw_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      event.tool,
      event.eventType,
      event.sessionId,
      projectPath,
      event.cwd,
      event.tsMs,
      event.sourceTsMs,
      event.isClosing ? 1 : 0,
      event.rawJson,
    ],
  );
}
