import { Database } from "bun:sqlite";
import { dirname } from "node:path";
import { dbPath } from "../config/paths";
import { migrate } from "./migrate";

let singleton: Database | null = null;

export async function openDb(path: string = dbPath()): Promise<Database> {
  if (singleton) return singleton;
  if (path !== ":memory:") {
    await Bun.$`mkdir -p ${dirname(path)}`.quiet();
  }
  const db = new Database(path);
  await migrate(db);
  singleton = db;
  return db;
}

export function resetDbSingleton(): void {
  singleton?.close();
  singleton = null;
}
