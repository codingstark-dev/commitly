import { homedir } from "node:os";
import { join } from "node:path";
import type { ToolName } from "../sessions/types";

export interface ToolDetection {
  tool: ToolName;
  installed: boolean;
  userConfigPath: string;
  projectConfigPath: string;
}

async function pathExists(path: string): Promise<boolean> {
  return Bun.file(path).exists();
}

async function onPath(bin: string): Promise<boolean> {
  const result = await Bun.$`which ${bin}`.quiet().nothrow();
  return result.exitCode === 0;
}

async function dirExists(path: string): Promise<boolean> {
  const result = await Bun.$`test -d ${path}`.quiet().nothrow();
  return result.exitCode === 0;
}

export async function detectClaudeCode(cwd: string): Promise<ToolDetection> {
  const userConfigPath = join(homedir(), ".claude", "settings.json");
  const projectConfigPath = join(cwd, ".claude", "settings.json");
  const installed =
    (await pathExists(userConfigPath)) ||
    (await dirExists(join(cwd, ".claude"))) ||
    (await onPath("claude"));
  return { tool: "claude-code", installed, userConfigPath, projectConfigPath };
}

export async function detectCodex(cwd: string): Promise<ToolDetection> {
  const userConfigPath = join(homedir(), ".codex", "hooks.json");
  const projectConfigPath = join(cwd, ".codex", "hooks.json");
  const installed =
    (await pathExists(join(homedir(), ".codex", "config.toml"))) ||
    (await pathExists(userConfigPath)) ||
    (await dirExists(join(cwd, ".codex"))) ||
    (await onPath("codex"));
  return { tool: "codex", installed, userConfigPath, projectConfigPath };
}

export async function detectOpenCode(cwd: string): Promise<ToolDetection> {
  const userConfigPath = join(homedir(), ".config", "opencode", "plugins", "commitly.js");
  const projectConfigPath = join(cwd, ".opencode", "plugins", "commitly.js");
  const installed =
    (await dirExists(join(homedir(), ".config", "opencode"))) ||
    (await dirExists(join(homedir(), ".opencode"))) ||
    (await onPath("opencode"));
  return { tool: "opencode", installed, userConfigPath, projectConfigPath };
}

export async function detectTools(cwd: string): Promise<ToolDetection[]> {
  return Promise.all([detectClaudeCode(cwd), detectCodex(cwd), detectOpenCode(cwd)]);
}
