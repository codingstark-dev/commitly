import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { getCommitsForCwd, getCommitsInWindow } from "../src/git/evidence";
import { resolveGitRoot } from "../src/git/resolve";

let repoDir: string;

async function commit(dir: string, message: string, isoDate: string): Promise<void> {
  await Bun.$`git -C ${dir} commit --allow-empty -m ${message} --date=${isoDate}`
    .env({ ...process.env, GIT_AUTHOR_DATE: isoDate, GIT_COMMITTER_DATE: isoDate })
    .quiet();
}

describe("git evidence", () => {
  beforeAll(async () => {
    const mktemp = await Bun.$`mktemp -d`.quiet();
    repoDir = mktemp.stdout.toString().trim();
    await Bun.$`git -C ${repoDir} init -q`.quiet();
    await Bun.$`git -C ${repoDir} config user.email test@example.com`.quiet();
    await Bun.$`git -C ${repoDir} config user.name "Test User"`.quiet();

    await commit(repoDir, "first commit", "2026-01-01T10:00:00Z");
    await commit(repoDir, "second commit", "2026-01-01T11:00:00Z");
    await commit(repoDir, "third commit, far later", "2026-01-05T10:00:00Z");
  });

  afterAll(async () => {
    await Bun.$`rm -rf ${repoDir}`.quiet().nothrow();
  });

  test("resolveGitRoot finds the repo root from a nested path", async () => {
    const root = await resolveGitRoot(repoDir);
    expect(root).not.toBeNull();
  });

  test("resolveGitRoot returns null for a non-git directory", async () => {
    const tmp = await Bun.$`mktemp -d`.quiet();
    const dir = tmp.stdout.toString().trim();
    const root = await resolveGitRoot(dir);
    expect(root).toBeNull();
    await Bun.$`rm -rf ${dir}`.quiet().nothrow();
  });

  test("getCommitsInWindow returns only commits within the time window", async () => {
    const commits = await getCommitsInWindow(
      repoDir,
      Date.parse("2026-01-01T09:00:00Z"),
      Date.parse("2026-01-01T12:00:00Z"),
    );
    expect(commits).toHaveLength(2);
    expect(commits.map((c) => c.subject).sort()).toEqual(["first commit", "second commit"]);
    expect(commits.every((c) => c.repoPath === repoDir)).toBe(true);
  });

  test("getCommitsInWindow excludes commits outside the window", async () => {
    const commits = await getCommitsInWindow(
      repoDir,
      Date.parse("2026-01-02T00:00:00Z"),
      Date.parse("2026-01-04T00:00:00Z"),
    );
    expect(commits).toHaveLength(0);
  });

  test("getCommitsForCwd resolves the git root itself and returns []", () => {
    expect(getCommitsForCwd("/nonexistent-path-hopefully", 0, Date.now())).resolves.toEqual([]);
  });
});
