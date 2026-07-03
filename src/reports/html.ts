import type { ReportRow, ReportTotals } from "./aggregate";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface RenderHtmlOptions {
  title?: string;
  rangeLabel?: string;
}

/** Renders a single self-contained HTML file — no external assets, no PDF
 * library. "Export to PDF" is just the browser's native print dialog
 * (@media print below), which keeps this dependency-free. */
export function renderHtml(rows: ReportRow[], totals: ReportTotals, options: RenderHtmlOptions = {}): string {
  const title = options.title ?? "Commitly hours report";
  const rangeLabel = options.rangeLabel ?? "";

  const totalsRows = totals.byProject
    .map((p) => `<tr><td>${escapeHtml(p.project)}</td><td>${p.hours.toFixed(2)}</td><td>${p.billable.toFixed(2)}</td></tr>`)
    .join("\n");

  const sessionRows = rows
    .map(
      (r) => `<tr class="${r.flagged ? "flagged" : ""}">
        <td>${escapeHtml(r.date)}</td>
        <td>${escapeHtml(r.project)}</td>
        <td>${escapeHtml(r.client ?? "")}</td>
        <td>${escapeHtml(r.tool)}</td>
        <td>${escapeHtml(r.startIso)}</td>
        <td>${escapeHtml(r.endIso)}</td>
        <td class="num">${r.durationHours.toFixed(2)}</td>
        <td>${r.commitShas.map(escapeHtml).join(", ")}</td>
        <td class="num">${r.billableAmount === null ? "" : `${r.billableAmount.toFixed(2)} ${escapeHtml(r.currency)}`}</td>
      </tr>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light; }
  body { font-family: -apple-system, Segoe UI, Helvetica, Arial, sans-serif; margin: 2rem; color: #1a1a1a; }
  h1 { font-size: 1.4rem; margin-bottom: 0.25rem; }
  .range { color: #666; margin-bottom: 1.5rem; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 2rem; }
  th, td { border: 1px solid #ddd; padding: 6px 10px; font-size: 0.85rem; text-align: left; }
  th { background: #f5f5f5; }
  td.num { text-align: right; font-variant-numeric: tabular-nums; }
  tr.flagged { background: #fff8e1; }
  tfoot td { font-weight: 600; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  @media print {
    body { margin: 0.5in; }
    button { display: none; }
  }
</style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <div class="range">${escapeHtml(rangeLabel)}</div>
  <button onclick="window.print()">Print / Save as PDF</button>

  <h2>Totals by project</h2>
  <table>
    <thead><tr><th>Project</th><th>Hours</th><th>Billable</th></tr></thead>
    <tbody>${totalsRows}</tbody>
    <tfoot><tr><td>Total</td><td>${totals.totalHours.toFixed(2)}</td><td>${totals.totalBillable.toFixed(2)}</td></tr></tfoot>
  </table>

  <h2>Sessions</h2>
  <table>
    <thead>
      <tr><th>Date</th><th>Project</th><th>Client</th><th>Tool</th><th>Start</th><th>End</th><th>Hours</th><th>Commits</th><th>Billable</th></tr>
    </thead>
    <tbody>${sessionRows}</tbody>
  </table>
</body>
</html>
`;
}
