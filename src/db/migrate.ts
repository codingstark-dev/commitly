import type { Database } from "bun:sqlite";

const SCHEMA_PATH = new URL("./schema.sql", import.meta.url);

export async function migrate(db: Database): Promise<void> {
  const schema = await Bun.file(SCHEMA_PATH).text();
  db.run(schema);
}
