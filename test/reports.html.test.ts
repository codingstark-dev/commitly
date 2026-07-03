import { describe, expect, test } from "bun:test";
import { aggregateSessions, computeTotals } from "../src/reports/aggregate";
import { renderHtml } from "../src/reports/html";
import type { WorkSession } from "../src/sessions/types";

const HOUR = 3_600_000;

describe("renderHtml", () => {
  test("produces a self-contained HTML document with totals and session rows", () => {
    const projectsConfig = {
      projects: [{ key: "acme", name: "Acme <Website>", client: "Acme Corp", hourlyRate: 100, pathPrefix: "/dev/acme" }],
    };
    const sessions: WorkSession[] = [
      {
        tool: "claude-code",
        sessionId: "s1",
        subIndex: 0,
        cwd: "/dev/acme",
        projectPath: null,
        startMs: 0,
        endMs: 2 * HOUR,
        closedReason: "session_end",
        eventCount: 3,
      },
    ];
    const rows = aggregateSessions(sessions, projectsConfig);
    const totals = computeTotals(rows);
    const html = renderHtml(rows, totals, { rangeLabel: "test range" });

    expect(html).toContain("<!doctype html>");
    expect(html).toContain("test range");
    expect(html).toContain("200.00"); // billable total
    // project name containing "<" must be escaped, not injected raw
    expect(html).toContain("Acme &lt;Website&gt;");
    expect(html).not.toContain("Acme <Website>");
  });
});
