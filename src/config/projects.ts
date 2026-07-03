import { basename } from "node:path";
import { projectsConfigPath } from "./paths";

export interface ProjectConfig {
  key: string;
  name: string;
  client?: string;
  hourlyRate?: number;
  currency?: string;
  pathPrefix?: string;
  gitRemote?: string;
}

export interface ProjectsFile {
  projects: ProjectConfig[];
}

export interface ProjectMatch {
  key: string;
  name: string;
  client: string | null;
  hourlyRate: number | null;
  currency: string;
  configured: boolean;
}

export async function loadProjectsConfig(path: string = projectsConfigPath()): Promise<ProjectsFile> {
  const file = Bun.file(path);
  if (!(await file.exists())) return { projects: [] };
  const data = await file.json();
  return { projects: Array.isArray(data?.projects) ? data.projects : [] };
}

export async function saveProjectsConfig(
  config: ProjectsFile,
  path: string = projectsConfigPath(),
): Promise<void> {
  await Bun.write(path, JSON.stringify(config, null, 2) + "\n");
}

export async function upsertProject(
  project: ProjectConfig,
  path: string = projectsConfigPath(),
): Promise<ProjectsFile> {
  const config = await loadProjectsConfig(path);
  const idx = config.projects.findIndex((p) => p.key === project.key);
  if (idx >= 0) config.projects[idx] = project;
  else config.projects.push(project);
  await saveProjectsConfig(config, path);
  return config;
}

/** Resolves a working directory to a configured project, falling back to the
 * repo folder name as a zero-config default so Commitly is usable before
 * any project registry entries exist. */
export function resolveProject(cwd: string, config: ProjectsFile, gitRemote?: string | null): ProjectMatch {
  let best: ProjectConfig | null = null;
  for (const project of config.projects) {
    if (project.gitRemote && gitRemote && project.gitRemote === gitRemote) {
      best = project;
      break;
    }
    if (project.pathPrefix && cwd.startsWith(project.pathPrefix)) {
      if (!best || (best.pathPrefix?.length ?? 0) < project.pathPrefix.length) {
        best = project;
      }
    }
  }

  if (best) {
    return {
      key: best.key,
      name: best.name,
      client: best.client ?? null,
      hourlyRate: best.hourlyRate ?? null,
      currency: best.currency ?? "USD",
      configured: true,
    };
  }

  const fallbackName = basename(cwd) || cwd;
  return {
    key: fallbackName,
    name: fallbackName,
    client: null,
    hourlyRate: null,
    currency: "USD",
    configured: false,
  };
}
