import index from "./index.html";
import {
  getCommitsHandler,
  getProjectsHandler,
  getSessionsHandler,
  getSummaryHandler,
  parseRangeParams,
  postProjectHandler,
} from "./api";
import { computeTotals } from "../reports/aggregate";
import { renderCsv } from "../reports/csv";
import { renderHtml } from "../reports/html";
import { formatIso } from "../lib/time";

export interface DashboardServer {
  port: number;
  stop: () => void;
}

export function startDashboardServer(port: number = Number(Bun.env.PORT ?? 4317)): DashboardServer {
  const server = Bun.serve({
    port,
    routes: {
      "/": index,
      "/api/summary": {
        GET: async (req) => {
          const range = parseRangeParams(new URL(req.url), Date.now());
          return Response.json(await getSummaryHandler(range));
        },
      },
      "/api/sessions": {
        GET: async (req) => {
          const range = parseRangeParams(new URL(req.url), Date.now());
          return Response.json(await getSessionsHandler(range));
        },
      },
      "/api/commits": {
        GET: async (req) => {
          const range = parseRangeParams(new URL(req.url), Date.now());
          return Response.json(await getCommitsHandler(range));
        },
      },
      "/api/projects": {
        GET: async () => Response.json(await getProjectsHandler()),
        POST: async (req) => {
          try {
            const body = await req.json();
            return Response.json(await postProjectHandler(body));
          } catch (err) {
            return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
          }
        },
      },
      "/api/report.csv": {
        GET: async (req) => {
          const range = parseRangeParams(new URL(req.url), Date.now());
          const rows = await getSessionsHandler(range);
          return new Response(renderCsv(rows), {
            headers: {
              "content-type": "text/csv",
              "content-disposition": `attachment; filename="commitly-report.csv"`,
            },
          });
        },
      },
      "/api/report.html": {
        GET: async (req) => {
          const range = parseRangeParams(new URL(req.url), Date.now());
          const rows = await getSessionsHandler(range);
          const totals = computeTotals(rows);
          const html = renderHtml(rows, totals, {
            rangeLabel: `${formatIso(range.fromMs)} — ${formatIso(range.toMs)}`,
          });
          return new Response(html, { headers: { "content-type": "text/html" } });
        },
      },
    },
    development: { hmr: true, console: true },
  });

  return { port: server.port ?? port, stop: () => server.stop() };
}
