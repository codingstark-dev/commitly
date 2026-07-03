import { resolveProject, type ProjectsFile } from "../config/projects";
import { formatDateOnly, formatIso, msToHours } from "../lib/time";
import type { WorkSession } from "../sessions/types";

export interface CommitEvidence {
  repoPath: string;
  hash: string;
  committedMs: number;
  subject: string;
}

export interface ReportRow {
  date: string;
  project: string;
  client: string | null;
  tool: string;
  sessionId: string;
  startIso: string;
  endIso: string;
  durationHours: number;
  commitShas: string[];
  hourlyRate: number | null;
  currency: string;
  billableAmount: number | null;
  /** True for zero/near-zero duration sessions (e.g. a single dropped/partial
   * event) — kept in the report rather than silently dropped, so the user
   * can see and judge them, but never auto-billed. */
  flagged: boolean;
}

const COMMIT_WINDOW_PAD_MS = 5 * 60_000;

export function aggregateSessions(
  sessions: WorkSession[],
  projectsConfig: ProjectsFile,
  commits: CommitEvidence[] = [],
): ReportRow[] {
  return sessions
    .map((session): ReportRow => {
      const project = resolveProject(session.cwd, projectsConfig);
      const windowStart = session.startMs - COMMIT_WINDOW_PAD_MS;
      const windowEnd = session.endMs + COMMIT_WINDOW_PAD_MS;
      // Require the commit's repo to actually be (a parent of) this
      // session's cwd, not just an overlapping timestamp — otherwise two
      // unrelated projects worked on around the same time would leak each
      // other's commits into their reports.
      const matchingCommits = commits.filter(
        (c) => session.cwd.startsWith(c.repoPath) && c.committedMs >= windowStart && c.committedMs <= windowEnd,
      );
      const durationHours = msToHours(session.endMs - session.startMs);
      const billableAmount = project.hourlyRate !== null ? Number((durationHours * project.hourlyRate).toFixed(2)) : null;

      return {
        date: formatDateOnly(session.startMs),
        project: project.name,
        client: project.client,
        tool: session.tool,
        sessionId: session.sessionId,
        startIso: formatIso(session.startMs),
        endIso: formatIso(session.endMs),
        durationHours,
        commitShas: matchingCommits.map((c) => c.hash.slice(0, 7)),
        hourlyRate: project.hourlyRate,
        currency: project.currency,
        billableAmount,
        flagged: durationHours <= 0,
      };
    })
    .sort((a, b) => a.startIso.localeCompare(b.startIso));
}

export interface ReportTotals {
  totalHours: number;
  totalBillable: number;
  byProject: Array<{ project: string; hours: number; billable: number }>;
}

export function computeTotals(rows: ReportRow[]): ReportTotals {
  const totalHours = round2(rows.reduce((sum, r) => sum + r.durationHours, 0));
  const totalBillable = round2(rows.reduce((sum, r) => sum + (r.billableAmount ?? 0), 0));

  const byProjectMap = new Map<string, { hours: number; billable: number }>();
  for (const row of rows) {
    const entry = byProjectMap.get(row.project) ?? { hours: 0, billable: 0 };
    entry.hours += row.durationHours;
    entry.billable += row.billableAmount ?? 0;
    byProjectMap.set(row.project, entry);
  }

  const byProject = [...byProjectMap.entries()].map(([project, v]) => ({
    project,
    hours: round2(v.hours),
    billable: round2(v.billable),
  }));

  return { totalHours, totalBillable, byProject };
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}
