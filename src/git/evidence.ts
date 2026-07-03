import type { CommitEvidence } from "../reports/aggregate";
import { resolveGitRoot } from "./resolve";

const FIELD_SEP = "\x1f"; // ASCII unit separator — won't collide with commit message content

// %s (subject) is by definition the commit message's first line, so
// newline-splitting commit records is safe.
const LOG_FORMAT = `%H${FIELD_SEP}%an${FIELD_SEP}%ae${FIELD_SEP}%cI${FIELD_SEP}%s`;

/** Pulls commits from a single repo's log within [sinceMs, untilMs], tagged
 * with repoPath. Returns [] (never throws) if repoPath isn't a git repo or
 * git isn't available — git evidence is corroborating, not required, so a
 * missing/broken repo must not break report generation. */
export async function getCommitsInWindow(repoPath: string, sinceMs: number, untilMs: number): Promise<CommitEvidence[]> {
  const sinceIso = new Date(sinceMs).toISOString();
  const untilIso = new Date(untilMs).toISOString();

  const result = await Bun.$`git -C ${repoPath} log --since=${sinceIso} --until=${untilIso} --pretty=format:${LOG_FORMAT}`
    .quiet()
    .nothrow();
  if (result.exitCode !== 0) return [];

  const text = result.stdout.toString();
  if (!text.trim()) return [];

  return text
    .split("\n")
    .filter(Boolean)
    .map((line): CommitEvidence | null => {
      const [hash, , , committedIso, ...subjectParts] = line.split(FIELD_SEP);
      const committedMs = committedIso ? Date.parse(committedIso) : NaN;
      if (!hash || Number.isNaN(committedMs)) return null;
      return { repoPath, hash, committedMs, subject: subjectParts.join(FIELD_SEP) };
    })
    .filter((c): c is CommitEvidence => c !== null);
}

/** Resolves cwd to its git root and pulls commits in the window; returns []
 * for a non-git directory rather than throwing. */
export async function getCommitsForCwd(cwd: string, sinceMs: number, untilMs: number): Promise<CommitEvidence[]> {
  const root = await resolveGitRoot(cwd);
  if (!root) return [];
  return getCommitsInWindow(root, sinceMs, untilMs);
}

/** Resolves git roots for a set of cwds and pulls commits for each unique
 * root once (not once per session) over the given window. */
export async function getCommitsForCwds(cwds: string[], sinceMs: number, untilMs: number): Promise<CommitEvidence[]> {
  const uniqueCwds = [...new Set(cwds)];
  const roots = await Promise.all(uniqueCwds.map((cwd) => resolveGitRoot(cwd)));
  const uniqueRoots = [...new Set(roots.filter((r): r is string => r !== null))];
  const perRepo = await Promise.all(uniqueRoots.map((root) => getCommitsInWindow(root, sinceMs, untilMs)));
  return perRepo.flat();
}
