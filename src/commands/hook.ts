import { realpathSync } from "node:fs";
import { hookErrorLogPath } from "../config/paths";
import { loadProjectsConfig, resolveProject } from "../config/projects";
import { openDb } from "../db/client";
import { writeEvent } from "../ingest/ingest";
import { normalizeEvent } from "../ingest/normalize";
import { isToolName } from "../ingest/types";

/** `git rev-parse --show-toplevel` always resolves symlinks (e.g. macOS's
 * /tmp -> /private/tmp), but a hook payload's cwd is whatever literal path
 * the calling tool happened to report. Canonicalizing cwd once, here at
 * ingest time, keeps every downstream comparison — project pathPrefix
 * matching, git evidence repoPath matching — consistent without needing
 * every consumer to re-resolve it. Falls back to the raw cwd if realpath
 * fails (e.g. the directory was since removed); never throws. */
function canonicalizeCwd(cwd: string): string {
  try {
    return realpathSync(cwd);
  } catch {
    return cwd;
  }
}

async function appendHookErrorLog(context: Record<string, unknown>): Promise<void> {
  try {
    const line = JSON.stringify({ ts: new Date().toISOString(), ...context }) + "\n";
    const path = hookErrorLogPath();
    const existing = (await Bun.file(path).exists()) ? await Bun.file(path).text() : "";
    await Bun.write(path, existing + line);
  } catch {
    // Logging the error must never itself throw/block the calling tool.
  }
}

/**
 * Handles `commitly hook <tool> <event> [base64Payload]`, invoked directly
 * by the hook scripts registered in each tool's config. Must never throw or
 * exit non-zero — a broken normalizer must not be able to block or slow
 * down the user's actual coding session in Claude Code/Codex/OpenCode.
 *
 * Claude Code and Codex invoke command hooks as real subprocesses and pipe
 * the event JSON over stdin natively, so those two read stdin. The OpenCode
 * plugin (src/hooks/opencode.ts) instead runs in-process inside OpenCode
 * and shells out itself, so it passes the payload as a base64 CLI arg —
 * Bun's Shell API in this version has no ergonomic way to pipe a string
 * into a spawned command's stdin, and an argument is simpler and just as
 * reliable for the small JSON payloads involved here.
 */
export async function runHookCommand(
  toolArg: string,
  eventName: string | undefined,
  base64Payload?: string,
): Promise<number> {
  if (!isToolName(toolArg) || !eventName) {
    await appendHookErrorLog({ error: "invalid arguments", toolArg, eventName });
    return 0;
  }

  const rawJson = base64Payload
    ? Buffer.from(base64Payload, "base64").toString("utf8")
    : await Bun.stdin.text().catch(() => "{}");

  try {
    const normalized = normalizeEvent(toolArg, eventName, rawJson);
    const event = { ...normalized, cwd: canonicalizeCwd(normalized.cwd) };
    const db = await openDb();
    const projectsConfig = await loadProjectsConfig();
    const project = resolveProject(event.cwd, projectsConfig);
    writeEvent(db, event, project.configured ? project.key : null);
  } catch (err) {
    await appendHookErrorLog({
      error: err instanceof Error ? err.message : String(err),
      tool: toolArg,
      eventName,
      rawJson,
    });
  }

  return 0;
}
