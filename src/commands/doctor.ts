import { dbPath, hookErrorLogPath, projectsConfigPath } from "../config/paths";
import { loadProjectsConfig } from "../config/projects";
import { openDb } from "../db/client";
import { detectTools } from "../hooks/detect";
import type { HookConfigDoc } from "../hooks/jsonHookMerge";

const EXPECTED_EVENTS: Record<string, string[]> = {
  "claude-code": ["SessionStart", "Stop", "SessionEnd"],
  codex: ["SessionStart", "Stop"],
};

async function checkJsonHookFile(configPath: string, expectedEvents: string[]): Promise<string[]> {
  const file = Bun.file(configPath);
  if (!(await file.exists())) return [`${configPath}: not found`];

  let doc: HookConfigDoc;
  try {
    doc = await file.json();
  } catch {
    return [`${configPath}: not valid JSON`];
  }

  const problems: string[] = [];
  for (const event of expectedEvents) {
    const entries = doc.hooks?.[event] ?? [];
    const hasCommitly = entries.some((e) => e.hooks?.some((h) => typeof h.command === "string" && h.command.includes("commitly")));
    if (!hasCommitly) problems.push(`${configPath}: missing commitly hook for ${event}`);
  }
  return problems;
}

export async function runDoctorCommand(cwd: string): Promise<void> {
  const lines: string[] = [];
  let ok = true;

  try {
    const db = await openDb();
    const eventCount = db.query("SELECT COUNT(*) as n FROM raw_events").get() as { n: number };
    const sessionish = db.query("SELECT COUNT(DISTINCT session_id) as n FROM raw_events").get() as { n: number };
    lines.push(`DB (${dbPath()}): OK — ${eventCount.n} event(s) across ${sessionish.n} session(s)`);
  } catch (err) {
    ok = false;
    lines.push(`DB (${dbPath()}): FAILED — ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    const config = await loadProjectsConfig();
    lines.push(`Projects config (${projectsConfigPath()}): OK — ${config.projects.length} project(s) configured`);
  } catch (err) {
    ok = false;
    lines.push(`Projects config (${projectsConfigPath()}): FAILED — ${err instanceof Error ? err.message : String(err)}`);
  }

  const detected = await detectTools(cwd);
  for (const detection of detected) {
    if (!detection.installed) {
      lines.push(`${detection.tool}: not detected on this machine — skipping hook check`);
      continue;
    }
    if (detection.tool === "opencode") {
      const exists = await Bun.file(detection.userConfigPath).exists();
      lines.push(exists ? `opencode: commitly plugin present (${detection.userConfigPath})` : `opencode: commitly plugin NOT installed — run \`commitly init\``);
      if (!exists) ok = false;
      continue;
    }
    const expected = EXPECTED_EVENTS[detection.tool] ?? [];
    const problems = await checkJsonHookFile(detection.userConfigPath, expected);
    if (problems.length === 0) {
      lines.push(`${detection.tool}: hooks OK (${detection.userConfigPath})`);
    } else {
      ok = false;
      for (const p of problems) lines.push(`${detection.tool}: ${p} — run \`commitly init\``);
    }
  }

  const errorLog = Bun.file(hookErrorLogPath());
  if (await errorLog.exists()) {
    const text = await errorLog.text();
    const errorLines = text.trim().split("\n").filter(Boolean);
    if (errorLines.length > 0) {
      lines.push(`\n${errorLines.length} hook error(s) logged at ${hookErrorLogPath()} — most recent:`);
      lines.push(...errorLines.slice(-3));
    }
  }

  console.log(lines.join("\n"));
  if (!ok) process.exitCode = 1;
}
