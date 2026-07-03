import type { ReportRow } from "./aggregate";

const COLUMNS: Array<{ key: keyof ReportRow; header: string; format?: (row: ReportRow) => string }> = [
  { key: "date", header: "date" },
  { key: "project", header: "project" },
  { key: "client", header: "client", format: (r) => r.client ?? "" },
  { key: "tool", header: "tool" },
  { key: "sessionId", header: "session_id" },
  { key: "startIso", header: "start" },
  { key: "endIso", header: "end" },
  { key: "durationHours", header: "duration_hours", format: (r) => r.durationHours.toFixed(2) },
  { key: "commitShas", header: "commit_shas", format: (r) => r.commitShas.join(" ") },
  { key: "hourlyRate", header: "hourly_rate", format: (r) => (r.hourlyRate === null ? "" : String(r.hourlyRate)) },
  { key: "currency", header: "currency" },
  {
    key: "billableAmount",
    header: "billable_amount",
    format: (r) => (r.billableAmount === null ? "" : r.billableAmount.toFixed(2)),
  },
  { key: "flagged", header: "flagged", format: (r) => (r.flagged ? "true" : "false") },
];

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function renderCsv(rows: ReportRow[]): string {
  const header = COLUMNS.map((c) => c.header).join(",");
  const lines = rows.map((row) =>
    COLUMNS.map((c) => csvEscape(c.format ? c.format(row) : String(row[c.key]))).join(","),
  );
  return [header, ...lines].join("\n") + "\n";
}
