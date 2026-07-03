import { describe, expect, test } from "bun:test";
import { resolveProject } from "../src/config/projects";

describe("resolveProject", () => {
  const config = {
    projects: [
      { key: "acme", name: "Acme Website", client: "Acme Corp", hourlyRate: 120, pathPrefix: "/Users/dev/acme" },
      {
        key: "acme-api",
        name: "Acme API",
        client: "Acme Corp",
        hourlyRate: 150,
        pathPrefix: "/Users/dev/acme/api",
      },
    ],
  };

  test("matches the longest path prefix", () => {
    const match = resolveProject("/Users/dev/acme/api/src", config);
    expect(match.key).toBe("acme-api");
    expect(match.hourlyRate).toBe(150);
  });

  test("falls back to the repo folder name when unconfigured", () => {
    const match = resolveProject("/Users/dev/some-other-project", config);
    expect(match.key).toBe("some-other-project");
    expect(match.configured).toBe(false);
    expect(match.hourlyRate).toBeNull();
  });

  test("prefers an exact git remote match over path prefix", () => {
    const withRemote = {
      projects: [
        ...config.projects,
        { key: "remote-match", name: "Remote Match", pathPrefix: "/nope", gitRemote: "git@github.com:x/y.git" },
      ],
    };
    const match = resolveProject("/Users/dev/acme", withRemote, "git@github.com:x/y.git");
    expect(match.key).toBe("remote-match");
  });
});
