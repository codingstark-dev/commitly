import type { DeriveOptions } from "../../src/sessions/derive";
import type { RawEventRow, WorkSession } from "../../src/sessions/types";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

let nextId = 1;

export function ev(overrides: Partial<RawEventRow> & Pick<RawEventRow, "tool" | "session_id" | "ts_ms">): RawEventRow {
  return {
    id: nextId++,
    event_type: "Stop",
    project_path: null,
    cwd: "/tmp/proj",
    is_closing: 0,
    ...overrides,
  };
}

export interface DerivationCase {
  name: string;
  events: RawEventRow[];
  options: DeriveOptions;
  expected: Array<Pick<WorkSession, "sessionId" | "subIndex" | "closedReason" | "startMs" | "endMs" | "eventCount">>;
}

const IDLE_15 = 15 * MIN;

export const derivationCases: DerivationCase[] = [
  {
    name: "claude code: SessionStart..SessionEnd closes cleanly as one session",
    events: [
      ev({ tool: "claude-code", session_id: "c1", event_type: "SessionStart", ts_ms: 0 }),
      ev({ tool: "claude-code", session_id: "c1", event_type: "PostToolUse", ts_ms: 2 * MIN }),
      ev({ tool: "claude-code", session_id: "c1", event_type: "PostToolUse", ts_ms: 5 * MIN }),
      ev({ tool: "claude-code", session_id: "c1", event_type: "SessionEnd", ts_ms: 10 * MIN, is_closing: 1 }),
    ],
    options: { idleGapMs: IDLE_15 },
    expected: [{ sessionId: "c1", subIndex: 0, closedReason: "session_end", startMs: 0, endMs: 10 * MIN, eventCount: 4 }],
  },
  {
    name: "claude code: killed mid-session then resumed 2 days later under the same session_id splits into two sessions",
    events: [
      ev({ tool: "claude-code", session_id: "c2", event_type: "SessionStart", ts_ms: 0 }),
      ev({ tool: "claude-code", session_id: "c2", event_type: "PostToolUse", ts_ms: 3 * MIN }),
      // process killed here, no SessionEnd
      ev({ tool: "claude-code", session_id: "c2", event_type: "SessionStart", ts_ms: 2 * DAY }),
      ev({ tool: "claude-code", session_id: "c2", event_type: "PostToolUse", ts_ms: 2 * DAY + 4 * MIN }),
      ev({ tool: "claude-code", session_id: "c2", event_type: "SessionEnd", ts_ms: 2 * DAY + 6 * MIN, is_closing: 1 }),
    ],
    options: { idleGapMs: IDLE_15 },
    expected: [
      { sessionId: "c2", subIndex: 0, closedReason: "idle_gap", startMs: 0, endMs: 3 * MIN, eventCount: 2 },
      {
        sessionId: "c2",
        subIndex: 1,
        closedReason: "session_end",
        startMs: 2 * DAY,
        endMs: 2 * DAY + 6 * MIN,
        eventCount: 3,
      },
    ],
  },
  {
    name: "codex: Stop pulses every 2min for 40min then nothing — still_open when report runs shortly after",
    events: [
      ev({ tool: "codex", session_id: "x1", event_type: "SessionStart", ts_ms: 0 }),
      ...Array.from({ length: 20 }, (_, i) => ev({ tool: "codex", session_id: "x1", event_type: "Stop", ts_ms: (i + 1) * 2 * MIN })),
    ],
    options: { idleGapMs: IDLE_15, nowMs: 40 * MIN + 5 * MIN },
    expected: [{ sessionId: "x1", subIndex: 0, closedReason: "still_open", startMs: 0, endMs: 40 * MIN, eventCount: 21 }],
  },
  {
    name: "codex: same burst but report runs long after — idle_gap instead of still_open",
    events: [
      ev({ tool: "codex", session_id: "x1b", event_type: "SessionStart", ts_ms: 0 }),
      ...Array.from({ length: 20 }, (_, i) => ev({ tool: "codex", session_id: "x1b", event_type: "Stop", ts_ms: (i + 1) * 2 * MIN })),
    ],
    options: { idleGapMs: IDLE_15, nowMs: 40 * MIN + 3 * HOUR },
    expected: [{ sessionId: "x1b", subIndex: 0, closedReason: "idle_gap", startMs: 0, endMs: 40 * MIN, eventCount: 21 }],
  },
  {
    name: "codex: two Stop bursts 3 hours apart under the same session_id split into two sessions",
    events: [
      ev({ tool: "codex", session_id: "x2", event_type: "SessionStart", ts_ms: 0 }),
      ev({ tool: "codex", session_id: "x2", event_type: "Stop", ts_ms: 5 * MIN }),
      ev({ tool: "codex", session_id: "x2", event_type: "Stop", ts_ms: 10 * MIN }),
      ev({ tool: "codex", session_id: "x2", event_type: "Stop", ts_ms: 10 * MIN + 3 * HOUR }),
      ev({ tool: "codex", session_id: "x2", event_type: "Stop", ts_ms: 15 * MIN + 3 * HOUR }),
    ],
    options: { idleGapMs: IDLE_15, nowMs: 15 * MIN + 3 * HOUR + MIN },
    expected: [
      { sessionId: "x2", subIndex: 0, closedReason: "idle_gap", startMs: 0, endMs: 10 * MIN, eventCount: 3 },
      {
        sessionId: "x2",
        subIndex: 1,
        closedReason: "still_open",
        startMs: 10 * MIN + 3 * HOUR,
        endMs: 15 * MIN + 3 * HOUR,
        eventCount: 2,
      },
    ],
  },
  {
    name: "opencode: session.created + session.idle pulses every 30s do not falsely split",
    events: [
      ev({ tool: "opencode", session_id: "o1", event_type: "session.created", ts_ms: 0 }),
      ...Array.from({ length: 10 }, (_, i) =>
        ev({ tool: "opencode", session_id: "o1", event_type: "session.idle", ts_ms: (i + 1) * 30_000 }),
      ),
    ],
    options: { idleGapMs: IDLE_15, nowMs: 10 * 30_000 + MIN },
    expected: [{ sessionId: "o1", subIndex: 0, closedReason: "still_open", startMs: 0, endMs: 10 * 30_000, eventCount: 11 }],
  },
  {
    name: "opencode: session.deleted is treated as an authoritative close like Claude Code's SessionEnd",
    events: [
      ev({ tool: "opencode", session_id: "o2", event_type: "session.created", ts_ms: 0 }),
      ev({ tool: "opencode", session_id: "o2", event_type: "session.idle", ts_ms: 30_000 }),
      ev({ tool: "opencode", session_id: "o2", event_type: "session.deleted", ts_ms: 60_000, is_closing: 1 }),
    ],
    options: { idleGapMs: IDLE_15, nowMs: 60_000 + 5 * HOUR },
    expected: [{ sessionId: "o2", subIndex: 0, closedReason: "session_end", startMs: 0, endMs: 60_000, eventCount: 3 }],
  },
  {
    name: "a single lone event with no pair produces one zero-duration session without crashing",
    events: [ev({ tool: "claude-code", session_id: "lonely", event_type: "SessionStart", ts_ms: 1000 })],
    options: { idleGapMs: IDLE_15, nowMs: 1000 + MIN },
    expected: [{ sessionId: "lonely", subIndex: 0, closedReason: "still_open", startMs: 1000, endMs: 1000, eventCount: 1 }],
  },
];
