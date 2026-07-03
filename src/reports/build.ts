import type { Database } from "bun:sqlite";
import { loadProjectsConfig } from "../config/projects";
import { loadSettings } from "../config/settings";
import { openDb } from "../db/client";
import { getCommitsForCwds } from "../git/evidence";
import { minutesToMs } from "../lib/time";
import { deriveWorkSessions } from "../sessions/derive";
import type { RawEventRow } from "../sessions/types";
import { aggregateSessions, type ReportRow } from "./aggregate";

const GIT_LOOKUP_PAD_MS = 10 * 60_000;

export interface BuildReportRowsOptions {
  fromMs: number;
  toMs: number;
  idleGapMinutes?: number | null;
  withGit: boolean;
  projects?: string[];
  clients?: string[];
  tools?: string[];
}

function queryEventsInRange(db: Database, fromMs: number, toMs: number): RawEventRow[] {
  return db
    .query<RawEventRow, [number, number]>(
      `SELECT id, tool, event_type, session_id, project_path, cwd, ts_ms, is_closing
       FROM raw_events
       WHERE ts_ms BETWEEN ? AND ?
       ORDER BY tool, session_id, ts_ms ASC`,
    )
    .all(fromMs, toMs);
}

/** Shared "options -> filtered ReportRow[]" pipeline used by both `commitly
 * report` and the dashboard's HTTP API, so the DB -> derive -> git evidence
 * -> aggregate -> filter sequence lives in exactly one place. */
export async function buildReportRows(options: BuildReportRowsOptions, nowMs: number = Date.now()): Promise<ReportRow[]> {
  const db = await openDb();
  const settings = await loadSettings();
  const idleGapMs = minutesToMs(options.idleGapMinutes ?? settings.idleGapMinutes);

  const events = queryEventsInRange(db, options.fromMs, options.toMs);
  const sessions = deriveWorkSessions(events, { idleGapMs, nowMs });
  const projectsConfig = await loadProjectsConfig();

  const commits = options.withGit
    ? await getCommitsForCwds(
        sessions.map((s) => s.cwd),
        options.fromMs - GIT_LOOKUP_PAD_MS,
        options.toMs + GIT_LOOKUP_PAD_MS,
      )
    : [];

  let rows = aggregateSessions(sessions, projectsConfig, commits);

  if (options.projects && options.projects.length > 0) rows = rows.filter((r) => options.projects!.includes(r.project));
  if (options.clients && options.clients.length > 0)
    rows = rows.filter((r) => r.client && options.clients!.includes(r.client));
  if (options.tools && options.tools.length > 0) rows = rows.filter((r) => options.tools!.includes(r.tool));

  return rows;
}
