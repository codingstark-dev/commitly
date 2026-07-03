import { reportsDir } from "../config/paths";
import { flag, flagAll, type ParsedArgv } from "../lib/argv";
import { formatIso, parseDateFlag, startOfMonth } from "../lib/time";
import { computeTotals } from "../reports/aggregate";
import { buildReportRows, type BuildReportRowsOptions } from "../reports/build";
import { renderCsv } from "../reports/csv";
import { renderHtml } from "../reports/html";

export interface ReportOptions extends BuildReportRowsOptions {
  format: "csv" | "html";
  out: string | null;
}

export async function parseReportOptions(parsed: ParsedArgv, nowMs: number): Promise<ReportOptions> {
  const fromFlag = flag(parsed, "from");
  const toFlag = flag(parsed, "to");
  const formatFlag = flag(parsed, "format");
  const idleGapFlag = flag(parsed, "idle-gap");
  const withGitFlag = flag(parsed, "with-git");

  return {
    fromMs: fromFlag ? parseDateFlag(fromFlag, startOfMonth(nowMs)) : startOfMonth(nowMs),
    toMs: toFlag ? parseDateFlag(toFlag, nowMs) : nowMs,
    projects: flagAll(parsed, "project"),
    clients: flagAll(parsed, "client"),
    tools: flagAll(parsed, "tool"),
    format: formatFlag === "html" ? "html" : "csv",
    out: flag(parsed, "out") ?? null,
    idleGapMinutes: idleGapFlag ? Number(idleGapFlag) : null,
    withGit: withGitFlag === undefined ? true : withGitFlag !== "false",
  };
}

export async function runReportCommand(options: ReportOptions, nowMs: number = Date.now()): Promise<void> {
  const rows = await buildReportRows(options, nowMs);
  const totals = computeTotals(rows);
  const rangeLabel = `${formatIso(options.fromMs)} — ${formatIso(options.toMs)}`;

  if (options.format === "html") {
    const html = renderHtml(rows, totals, { rangeLabel });
    const out = options.out ?? `${reportsDir()}/report-${nowMs}.html`;
    await Bun.write(out, html);
    console.log(
      `Wrote ${rows.length} row(s) to ${out}\nOpen it in a browser and use Print > Save as PDF for a client-shareable file.`,
    );
  } else {
    const csv = renderCsv(rows);
    if (options.out) {
      await Bun.write(options.out, csv);
      console.log(`Wrote ${rows.length} row(s) to ${options.out}`);
    } else {
      process.stdout.write(csv);
    }
  }

  console.error(
    `\nTotals: ${totals.totalHours.toFixed(2)}h across ${totals.byProject.length} project(s), ${totals.totalBillable.toFixed(2)} billable.`,
  );
}
