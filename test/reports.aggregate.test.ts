import { describe, expect, test } from "bun:test";
import { aggregateSessions, computeTotals, type CommitEvidence } from "../src/reports/aggregate";
import { renderCsv } from "../src/reports/csv";
import type { WorkSession } from "../src/sessions/types";

const HOUR = 3_600_000;

function session(overrides: Partial<WorkSession> & Pick<WorkSession, "startMs" | "endMs">): WorkSession {
  return {
    tool: "claude-code",
    sessionId: "s1",
    subIndex: 0,
    cwd: "/Users/dev/acme",
    projectPath: null,
    closedReason: "session_end",
    eventCount: 2,
    ...overrides,
  };
}

const projectsConfig = {
  projects: [{ key: "acme", name: "Acme Website", client: "Acme Corp", hourlyRate: 100, pathPrefix: "/Users/dev/acme" }],
};

describe("aggregateSessions", () => {
  test("computes duration hours and billable amount from the matched project's rate", () => {
    const rows = aggregateSessions([session({ startMs: 0, endMs: 2 * HOUR })], projectsConfig);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.durationHours).toBe(2);
    expect(rows[0]!.billableAmount).toBe(200);
    expect(rows[0]!.client).toBe("Acme Corp");
    expect(rows[0]!.flagged).toBe(false);
  });

  test("flags zero-duration sessions instead of dropping them", () => {
    const rows = aggregateSessions([session({ startMs: 1000, endMs: 1000 })], projectsConfig);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.flagged).toBe(true);
    expect(rows[0]!.billableAmount).toBe(0);
  });

  test("leaves billableAmount null for unconfigured projects (no rate)", () => {
    const rows = aggregateSessions([session({ startMs: 0, endMs: HOUR, cwd: "/Users/dev/unknown-repo" })], projectsConfig);
    expect(rows[0]!.hourlyRate).toBeNull();
    expect(rows[0]!.billableAmount).toBeNull();
  });

  test("attaches commits that fall within the padded session window", () => {
    const commits: CommitEvidence[] = [
      { repoPath: "/Users/dev/acme", hash: "abcdef1234567", committedMs: HOUR + 60_000, subject: "fix bug" },
      { repoPath: "/Users/dev/acme", hash: "0000000000000", committedMs: 10 * HOUR, subject: "unrelated" },
    ];
    const rows = aggregateSessions([session({ startMs: 0, endMs: HOUR })], projectsConfig, commits);
    expect(rows[0]!.commitShas).toEqual(["abcdef1"]);
  });
});

describe("computeTotals", () => {
  test("sums hours and billable amount per project", () => {
    const rows = aggregateSessions(
      [session({ startMs: 0, endMs: HOUR }), session({ startMs: 2 * HOUR, endMs: 4 * HOUR, sessionId: "s2" })],
      projectsConfig,
    );
    const totals = computeTotals(rows);
    expect(totals.totalHours).toBe(3);
    expect(totals.totalBillable).toBe(300);
    expect(totals.byProject).toEqual([{ project: "Acme Website", hours: 3, billable: 300 }]);
  });
});

describe("renderCsv", () => {
  test("produces a header row plus one row per session", () => {
    const rows = aggregateSessions([session({ startMs: 0, endMs: HOUR })], projectsConfig);
    const csv = renderCsv(rows);
    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("duration_hours");
    expect(lines[1]).toContain("Acme Website");
  });
});
