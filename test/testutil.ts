import { Database } from "bun:sqlite";
import { migrate } from "../src/db/migrate";

export async function createTestDb(): Promise<Database> {
  const db = new Database(":memory:");
  await migrate(db);
  return db;
}
