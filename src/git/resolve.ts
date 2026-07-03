export async function resolveGitRoot(cwd: string): Promise<string | null> {
  const result = await Bun.$`git -C ${cwd} rev-parse --show-toplevel`.quiet().nothrow();
  if (result.exitCode !== 0) return null;
  const root = result.stdout.toString().trim();
  return root || null;
}

export async function resolveGitRemote(cwd: string): Promise<string | null> {
  const result = await Bun.$`git -C ${cwd} config --get remote.origin.url`.quiet().nothrow();
  if (result.exitCode !== 0) return null;
  const remote = result.stdout.toString().trim();
  return remote || null;
}
