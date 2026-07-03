import { detectClaudeCode } from "./detect";
import { buildHookCommand, type InstallOutcome, type InstallScope } from "./install";
import { mergeHookRegistrations, type HookConfigDoc } from "./jsonHookMerge";

// Stop fires after every agent turn/response (not just at session end) —
// registering it gives the idle-gap derivation algorithm a heartbeat pulse
// throughout an active session, exactly like Codex's Stop and OpenCode's
// session.idle. Without it, a long but continuous session with only
// SessionStart+SessionEnd recorded would look identical to two isolated
// zero-duration events separated by a large gap, and get incorrectly split
// by sessions/derive.ts's idle-gap heuristic. SessionEnd remains the
// authoritative close (is_closing=1 in normalize.claude.ts); Stop never is.
const CLAUDE_EVENTS = ["SessionStart", "Stop", "SessionEnd"] as const;

export async function installClaudeHooks(
  scope: InstallScope,
  cwd: string,
  opts: { force?: boolean } = {},
): Promise<InstallOutcome> {
  const detection = await detectClaudeCode(cwd);
  const configPath = scope === "user" ? detection.userConfigPath : detection.projectConfigPath;

  const file = Bun.file(configPath);
  const existing: HookConfigDoc = (await file.exists()) ? await file.json() : {};

  const registrations = await Promise.all(
    CLAUDE_EVENTS.map(async (event) => ({
      event,
      command: await buildHookCommand("claude-code", event),
    })),
  );

  const { doc, outcomes } = mergeHookRegistrations(existing, registrations, opts);
  await Bun.write(configPath, JSON.stringify(doc, null, 2) + "\n");

  return { tool: "claude-code", scope, configPath, events: outcomes };
}
