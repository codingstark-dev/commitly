#!/usr/bin/env bun
import { printInitSummary, parseInitOptions, runInitCommand } from "./commands/init";
import { runHookCommand } from "./commands/hook";
import { parseReportOptions, runReportCommand } from "./commands/report";
import { runDoctorCommand } from "./commands/doctor";
import { runProjectsCommand } from "./commands/projects";
import { parseArgv } from "./lib/argv";

/** True only for commands that intentionally keep the process alive after
 * main() resolves (currently just `dashboard`, whose Bun.serve() call
 * returns as soon as it starts listening, not when it stops) — used to
 * skip the process.exit() call below that every other command wants. */
let keepAlive = false;

async function main(): Promise<number> {
  const [command, ...rest] = process.argv.slice(2);

  switch (command) {
    case "init": {
      const parsed = parseArgv(rest);
      const options = parseInitOptions(parsed);
      const outcomes = await runInitCommand(process.cwd(), options);
      printInitSummary(outcomes);
      return 0;
    }
    case "hook": {
      const [tool, event, base64Payload] = rest;
      return runHookCommand(tool ?? "", event, base64Payload);
    }
    case "report": {
      const parsed = parseArgv(rest);
      const options = await parseReportOptions(parsed, Date.now());
      await runReportCommand(options);
      return 0;
    }
    case "dashboard": {
      const { runDashboardCommand } = await import("./commands/dashboard");
      await runDashboardCommand();
      keepAlive = true;
      return 0;
    }
    case "doctor": {
      await runDoctorCommand(process.cwd());
      return Number(process.exitCode ?? 0);
    }
    case "projects": {
      const [subcommand, ...projectRest] = rest;
      const parsed = parseArgv(projectRest);
      await runProjectsCommand(subcommand, parsed);
      return Number(process.exitCode ?? 0);
    }
    default: {
      console.log(`commitly — track billable hours across Claude Code, Codex CLI, and OpenCode.

Usage:
  commitly init [--scope user|project] [--tools claude-code,codex,opencode] [--force]
  commitly report [--from DATE] [--to DATE] [--project NAME] [--client NAME] [--tool NAME] [--format csv|html] [--out PATH] [--with-git=false]
  commitly dashboard
  commitly doctor
  commitly projects list|add|set-rate [...flags]
  commitly hook <tool> <event>   (internal — invoked by registered hooks)
`);
      return command ? 1 : 0;
    }
  }
}

if (import.meta.main) {
  const code = await main();
  if (!keepAlive) process.exit(code);
}
