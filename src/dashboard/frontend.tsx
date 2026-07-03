import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";

interface ReportRow {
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
  flagged: boolean;
}

interface ReportTotals {
  totalHours: number;
  totalBillable: number;
  byProject: Array<{ project: string; hours: number; billable: number }>;
}

interface ProjectConfig {
  key: string;
  name: string;
  client?: string;
  hourlyRate?: number;
  currency?: string;
  pathPrefix?: string;
  gitRemote?: string;
}

function startOfMonthIso(): string {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString().slice(0, 10);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function App() {
  const [from, setFrom] = useState(startOfMonthIso());
  const [to, setTo] = useState(todayIso());
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [totals, setTotals] = useState<ReportTotals | null>(null);
  const [projects, setProjects] = useState<ProjectConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => {
    const fromMs = new Date(from + "T00:00:00Z").getTime();
    const toMs = new Date(to + "T23:59:59Z").getTime();
    return `from=${fromMs}&to=${toMs}`;
  }, [from, to]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      fetch(`/api/summary?${query}`).then((r) => r.json() as Promise<ReportTotals>),
      fetch(`/api/sessions?${query}`).then((r) => r.json() as Promise<ReportRow[]>),
      fetch(`/api/projects`).then((r) => r.json() as Promise<ProjectConfig[]>),
    ])
      .then(([summary, sessions, projectList]) => {
        setTotals(summary);
        setRows(sessions);
        setProjects(projectList);
      })
      .catch((err) => setError(String(err)))
      .finally(() => setLoading(false));
  }, [query]);

  return (
    <div style={{ fontFamily: "sans-serif", margin: "2rem", maxWidth: 1000 }}>
      <h1>Commitly</h1>
      <p style={{ color: "#666" }}>Billable hours across Claude Code, Codex CLI, and OpenCode.</p>

      <div style={{ display: "flex", gap: "1rem", alignItems: "center", marginBottom: "1.5rem" }}>
        <label>
          From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <a href={`/api/report.csv?${query}`} download>
          Download CSV
        </a>
        <a href={`/api/report.html?${query}`} target="_blank" rel="noreferrer">
          Open printable report
        </a>
      </div>

      {loading && <p>Loading…</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {totals && (
        <>
          <h2>Totals</h2>
          <table border={1} cellPadding={6} style={{ borderCollapse: "collapse", marginBottom: "2rem" }}>
            <thead>
              <tr>
                <th>Project</th>
                <th>Hours</th>
                <th>Billable</th>
              </tr>
            </thead>
            <tbody>
              {totals.byProject.map((p) => (
                <tr key={p.project}>
                  <td>{p.project}</td>
                  <td>{p.hours.toFixed(2)}</td>
                  <td>{p.billable.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>
                  <strong>Total</strong>
                </td>
                <td>
                  <strong>{totals.totalHours.toFixed(2)}</strong>
                </td>
                <td>
                  <strong>{totals.totalBillable.toFixed(2)}</strong>
                </td>
              </tr>
            </tfoot>
          </table>
        </>
      )}

      <h2>Sessions</h2>
      <table border={1} cellPadding={6} style={{ borderCollapse: "collapse", fontSize: "0.85rem" }}>
        <thead>
          <tr>
            <th>Date</th>
            <th>Project</th>
            <th>Tool</th>
            <th>Start</th>
            <th>End</th>
            <th>Hours</th>
            <th>Commits</th>
            <th>Billable</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ background: r.flagged ? "#fff8e1" : undefined }}>
              <td>{r.date}</td>
              <td>{r.project}</td>
              <td>{r.tool}</td>
              <td>{r.startIso}</td>
              <td>{r.endIso}</td>
              <td>{r.durationHours.toFixed(2)}</td>
              <td>{r.commitShas.join(", ")}</td>
              <td>{r.billableAmount === null ? "" : `${r.billableAmount.toFixed(2)} ${r.currency}`}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Projects</h2>
      <table border={1} cellPadding={6} style={{ borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th>Key</th>
            <th>Name</th>
            <th>Client</th>
            <th>Rate</th>
            <th>Path prefix</th>
          </tr>
        </thead>
        <tbody>
          {projects.map((p) => (
            <tr key={p.key}>
              <td>{p.key}</td>
              <td>{p.name}</td>
              <td>{p.client ?? ""}</td>
              <td>
                {p.hourlyRate ?? ""} {p.currency ?? ""}
              </td>
              <td>{p.pathPrefix ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const container = document.getElementById("root")!;
createRoot(container).render(<App />);
