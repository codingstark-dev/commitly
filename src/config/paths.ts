import { homedir } from "node:os";
import { join } from "node:path";

export function commitlyHome(): string {
  return Bun.env.COMMITLY_HOME ?? join(homedir(), ".commitly");
}

export function dbPath(): string {
  return join(commitlyHome(), "commitly.db");
}

export function projectsConfigPath(): string {
  return join(commitlyHome(), "projects.json");
}

export function settingsConfigPath(): string {
  return join(commitlyHome(), "config.json");
}

export function hookErrorLogPath(): string {
  return join(commitlyHome(), "hook-errors.log");
}

export function reportsDir(): string {
  return join(commitlyHome(), "reports");
}

export async function ensureCommitlyHome(): Promise<void> {
  await Bun.$`mkdir -p ${commitlyHome()} ${reportsDir()}`.quiet();
}
