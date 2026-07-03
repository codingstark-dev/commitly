import { loadProjectsConfig, upsertProject, type ProjectConfig } from "../config/projects";
import { loadSettings } from "../config/settings";
import { openDb } from "../db/client";
import { getCommitsForCwds } from "../git/evidence";
import { minutesToMs, startOfMonth } from "../lib/time";
import { computeTotals } from "../reports/aggregate";
import { buildReportRows } from "../reports/build";
import { deriveWorkSessions } from "../sessions/derive";
import type { RawEventRow } from "../sessions/types";

export interface RangeParams {
  fromMs: number;
  toMs: number;
  withGit: boolean;
}

export function parseRangeParams(url: URL, nowMs: number): RangeParams {
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");
  const withGitParam = url.searchParams.get("withGit");
  return {
    fromMs: fromParam ? Number(fromParam) : startOfMonth(nowMs),
    toMs: toParam ? Number(toParam) : nowMs,
    withGit: withGitParam !== "false",
  };
}

export async function getSessionsHandler(range: RangeParams, nowMs = Date.now()) {
  return buildReportRows({ fromMs: range.fromMs, toMs: range.toMs, withGit: range.withGit }, nowMs);
}

export async function getSummaryHandler(range: RangeParams, nowMs = Date.now()) {
  const rows = await getSessionsHandler(range, nowMs);
  return computeTotals(rows);
}

export async function getProjectsHandler() {
  return (await loadProjectsConfig()).projects;
}

export async function postProjectHandler(body: unknown) {
  const project = body as Partial<ProjectConfig>;
  if (!project.key || !project.name) {
    throw new Error("project requires at least 'key' and 'name'");
  }
  const config = await upsertProject(project as ProjectConfig);
  return config.projects;
}

export async function getCommitsHandler(range: RangeParams, nowMs = Date.now()) {
  const db = await openDb();
  const settings = await loadSettings();
  const idleGapMs = minutesToMs(settings.idleGapMinutes);
  const events = db
    .query<RawEventRow, [number, number]>(
      `SELECT id, tool, event_type, session_id, project_path, cwd, ts_ms, is_closing
       FROM raw_events WHERE ts_ms BETWEEN ? AND ? ORDER BY tool, session_id, ts_ms ASC`,
    )
    .all(range.fromMs, range.toMs);
  const sessions = deriveWorkSessions(events, { idleGapMs, nowMs });
  if (!range.withGit) return [];
  return getCommitsForCwds(
    sessions.map((s) => s.cwd),
    range.fromMs - 10 * 60_000,
    range.toMs + 10 * 60_000,
  );
}
