import { ensureCommitlyHome, projectsConfigPath } from "../config/paths";
import { loadProjectsConfig, saveProjectsConfig } from "../config/projects";
import { openDb } from "../db/client";
import { detectTools } from "../hooks/detect";
import { installClaudeHooks } from "../hooks/claude";
import { installCodexHooks } from "../hooks/codex";
import { installOpenCodeHooks } from "../hooks/opencode";
import type { InstallOutcome, InstallScope } from "../hooks/install";
import { flag, flagAll, boolFlag, type ParsedArgv } from "../lib/argv";

export interface InitOptions {
  scope: InstallScope;
  tools: string[] | null; // null = all detected
  force: boolean;
}

export function parseInitOptions(parsed: ParsedArgv): InitOptions {
  const scopeFlag = flag(parsed, "scope");
  const scope: InstallScope = scopeFlag === "project" ? "project" : "user";
  const toolsFlag = flagAll(parsed, "tools");
  const tools = toolsFlag.length > 0 ? toolsFlag.flatMap((t) => t.split(",")).map((t) => t.trim()) : null;
  return { scope, tools, force: boolFlag(parsed, "force") };
}

export async function runInitCommand(cwd: string, options: InitOptions): Promise<InstallOutcome[]> {
  await ensureCommitlyHome();
  await openDb(); // bootstraps DB + runs migrations as a side effect

  const projectsConfig = await loadProjectsConfig();
  if (!(await Bun.file(projectsConfigPath()).exists())) {
    await saveProjectsConfig(projectsConfig);
  }

  const detected = await detectTools(cwd);
  const wanted = options.tools
    ? detected.filter((d) => options.tools!.includes(d.tool))
    : detected.filter((d) => d.installed);

  const outcomes: InstallOutcome[] = [];
  for (const detection of wanted) {
    if (detection.tool === "claude-code") {
      outcomes.push(await installClaudeHooks(options.scope, cwd, { force: options.force }));
    } else if (detection.tool === "codex") {
      outcomes.push(await installCodexHooks(options.scope, cwd, { force: options.force }));
    } else if (detection.tool === "opencode") {
      outcomes.push(await installOpenCodeHooks(options.scope, cwd, { force: options.force }));
    }
  }

  return outcomes;
}

export function printInitSummary(outcomes: InstallOutcome[]): void {
  if (outcomes.length === 0) {
    console.log("No supported tools detected. Nothing to install.");
    return;
  }
  console.log("Commitly hook installation summary:\n");
  for (const outcome of outcomes) {
    console.log(`${outcome.tool} (${outcome.scope} scope) -> ${outcome.configPath}`);
    for (const e of outcome.events) {
      console.log(`  ${e.event}: ${e.status}`);
    }
  }
}
