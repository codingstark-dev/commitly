import { loadProjectsConfig, upsertProject, type ProjectConfig } from "../config/projects";
import { flag, type ParsedArgv } from "../lib/argv";

export async function runProjectsCommand(subcommand: string | undefined, parsed: ParsedArgv): Promise<void> {
  switch (subcommand) {
    case "list": {
      const config = await loadProjectsConfig();
      if (config.projects.length === 0) {
        console.log("No projects configured yet. Run `commitly projects add --key <key> --name <name> --rate <rate>`.");
        return;
      }
      for (const p of config.projects) {
        console.log(
          `${p.key}\t${p.name}\t${p.client ?? ""}\t${p.hourlyRate ?? ""}${p.currency ? " " + p.currency : ""}\t${p.pathPrefix ?? ""}`,
        );
      }
      return;
    }
    case "add":
    case "set-rate": {
      const key = flag(parsed, "key");
      if (!key) {
        console.error("`commitly projects add|set-rate` requires --key <key>");
        process.exitCode = 1;
        return;
      }

      const existing = (await loadProjectsConfig()).projects.find((p) => p.key === key);
      const name = flag(parsed, "name") ?? existing?.name;
      if (!name) {
        console.error("`commitly projects add` requires --name <name> for a new project");
        process.exitCode = 1;
        return;
      }

      const project: ProjectConfig = {
        key,
        name,
        client: flag(parsed, "client") ?? existing?.client,
        hourlyRate: flag(parsed, "rate") ? Number(flag(parsed, "rate")) : existing?.hourlyRate,
        currency: flag(parsed, "currency") ?? existing?.currency ?? "USD",
        pathPrefix: flag(parsed, "path-prefix") ?? existing?.pathPrefix,
        gitRemote: flag(parsed, "git-remote") ?? existing?.gitRemote,
      };
      await upsertProject(project);
      console.log(`Saved project "${key}".`);
      return;
    }
    default: {
      console.log(`Usage:
  commitly projects list
  commitly projects add --key <key> --name <name> [--client <client>] [--rate <hourlyRate>] [--currency <code>] [--path-prefix <path>] [--git-remote <url>]
  commitly projects set-rate --key <key> --rate <hourlyRate> [--currency <code>]`);
      process.exitCode = subcommand ? 1 : 0;
    }
  }
}
