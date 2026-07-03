/** Resolves the argv tokens to invoke Commitly with. Prefers a `commitly`
 * binary resolvable on $PATH (a real install via `bun link`/global install,
 * executable through its #!/usr/bin/env bun shebang); falls back to
 * invoking this dev checkout's cli.ts directly with `bun` so `commitly
 * init` also works from an uninstalled clone.
 *
 * Returned as an argv array (not a joined string) so callers that need
 * shell-safe tokenization (hooks/opencode.ts, via Bun.spawn) never have to
 * re-split a "bun /abs/path/cli.ts" string themselves — a naive split on
 * whitespace would also break if the checkout path itself ever contained a
 * space. Callers that need a single command string for a JSON hook config
 * (hooks/claude.ts, hooks/codex.ts) just join it. */
export async function resolveCommitlyArgv(): Promise<string[]> {
  const which = await Bun.$`which commitly`.quiet().nothrow();
  const resolved = which.exitCode === 0 ? which.stdout.toString().trim() : "";
  if (resolved) return [resolved];

  const cliPath = new URL("../cli.ts", import.meta.url).pathname;
  return ["bun", cliPath];
}

export async function buildHookCommand(tool: string, event: string): Promise<string> {
  const argv = await resolveCommitlyArgv();
  return [...argv, "hook", tool, event].join(" ");
}

export type InstallScope = "user" | "project";

export interface InstallOutcome {
  tool: string;
  scope: InstallScope;
  configPath: string;
  events: Array<{ event: string; status: "installed" | "already-present" | "replaced" }>;
}
