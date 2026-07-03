/**
 * Shared merge logic for the JSON hook-config shape used by both Claude
 * Code's settings.json and Codex CLI's hooks.json:
 *
 *   { "hooks": { "EventName": [ { "hooks": [ { "type": "command", "command": "..." } ] } ] } }
 *
 * Confirmed against this machine's real ~/.claude/settings.json and
 * ~/.codex/hooks.json, both already populated by an unrelated tool
 * (.holdmylid) in exactly this shape — merging must append into the event's
 * array without ever replacing it, so foreign entries survive untouched.
 */

export interface HookEntry {
  hooks: Array<{ type: string; command: string; [key: string]: unknown }>;
  matcher?: string;
  [key: string]: unknown;
}

export interface HookConfigDoc {
  hooks?: Record<string, HookEntry[]>;
  [key: string]: unknown;
}

export interface HookRegistration {
  event: string;
  command: string;
  matcher?: string;
}

export interface MergeResult {
  doc: HookConfigDoc;
  /** Per-event outcome, for printing an init summary. */
  outcomes: Array<{ event: string; status: "installed" | "already-present" | "replaced" }>;
}

// Registered commands take two shapes depending on how commitly was
// resolved at install time (see hooks/install.ts#resolveCommitlyBinPrefix):
//   "commitly hook <tool> <event>"                          (real install, on $PATH)
//   "bun /abs/path/to/commitly/src/cli.ts hook <tool> <event>"  (dev checkout fallback)
// The literal substring "commitly hook" only matches the first shape, so we
// instead require "commitly" to appear anywhere in the command (true for
// both, since the dev fallback path is always inside a directory named
// commitly) together with a " hook <tool> " invocation.
const HOOK_INVOCATION = /\bhook\s+(claude-code|codex|opencode)\s+\S+/;

function isCommitlyCommand(command: string): boolean {
  return command.includes("commitly") && HOOK_INVOCATION.test(command);
}

export function mergeHookRegistrations(
  doc: HookConfigDoc,
  registrations: HookRegistration[],
  opts: { force?: boolean } = {},
): MergeResult {
  const merged: HookConfigDoc = { ...doc, hooks: { ...(doc.hooks ?? {}) } };
  const outcomes: MergeResult["outcomes"] = [];

  for (const reg of registrations) {
    const existing = merged.hooks![reg.event] ?? [];
    const existingIdx = existing.findIndex((entry) =>
      entry.hooks?.some((h) => typeof h.command === "string" && isCommitlyCommand(h.command)),
    );

    if (existingIdx >= 0) {
      if (!opts.force) {
        outcomes.push({ event: reg.event, status: "already-present" });
        merged.hooks![reg.event] = existing;
        continue;
      }
      const next = existing.slice();
      next[existingIdx] = { hooks: [{ type: "command", command: reg.command }], ...(reg.matcher ? { matcher: reg.matcher } : {}) };
      merged.hooks![reg.event] = next;
      outcomes.push({ event: reg.event, status: "replaced" });
      continue;
    }

    const entry: HookEntry = {
      hooks: [{ type: "command", command: reg.command }],
      ...(reg.matcher ? { matcher: reg.matcher } : {}),
    };
    merged.hooks![reg.event] = [...existing, entry];
    outcomes.push({ event: reg.event, status: "installed" });
  }

  return { doc: merged, outcomes };
}
