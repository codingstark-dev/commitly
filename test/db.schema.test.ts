import { describe, expect, test } from "bun:test";
import { createTestDb } from "./testutil";

describe("db schema", () => {
  test("inserts and reads a raw_events row", async () => {
    const db = await createTestDb();
    db.run(
      `INSERT INTO raw_events (tool, event_type, session_id, cwd, ts_ms, is_closing, raw_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ["claude-code", "SessionStart", "sess-1", "/tmp/proj", 1000, 0, "{}"],
    );
    const row = db.query("SELECT * FROM raw_events WHERE session_id = ?").get("sess-1") as any;
    expect(row.tool).toBe("claude-code");
    expect(row.event_type).toBe("SessionStart");
    expect(row.ts_ms).toBe(1000);
  });

  test("rejects an unknown tool via CHECK constraint", async () => {
    const db = await createTestDb();
    expect(() => {
      db.run(
        `INSERT INTO raw_events (tool, event_type, session_id, cwd, ts_ms, raw_json)
         VALUES (?, ?, ?, ?, ?, ?)`,
        ["not-a-tool", "SessionStart", "sess-1", "/tmp/proj", 1000, "{}"],
      );
    }).toThrow();
  });

  test("inserts and reads a projects row", async () => {
    const db = await createTestDb();
    db.run(
      `INSERT INTO projects (key, name, client, hourly_rate, currency)
       VALUES (?, ?, ?, ?, ?)`,
      ["acme", "Acme Website", "Acme Corp", 120, "USD"],
    );
    const row = db.query("SELECT * FROM projects WHERE key = ?").get("acme") as any;
    expect(row.name).toBe("Acme Website");
    expect(row.hourly_rate).toBe(120);
  });

  test("enforces unique (tool, session_id, sub_index) on work_sessions", async () => {
    const db = await createTestDb();
    const insert = () =>
      db.run(
        `INSERT INTO work_sessions (tool, session_id, sub_index, cwd, start_ms, end_ms, closed_reason, event_count)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ["claude-code", "sess-1", 0, "/tmp/proj", 1000, 2000, "session_end", 3],
      );
    insert();
    expect(insert).toThrow();
  });
});
