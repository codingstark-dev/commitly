import { openDb } from "../db/client";
import { startDashboardServer } from "../dashboard/server";

export async function runDashboardCommand(): Promise<void> {
  await openDb(); // bootstrap DB + migrations before serving
  const server = startDashboardServer();
  console.log(`Commitly dashboard running at http://localhost:${server.port}`);
}
