export interface ParsedArgv {
  positional: string[];
  flags: Map<string, string[]>;
}

export function parseArgv(argv: string[]): ParsedArgv {
  const positional: string[] = [];
  const flags = new Map<string, string[]>();

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }

    const eq = arg.indexOf("=");
    let key: string;
    let value: string;
    if (eq >= 0) {
      key = arg.slice(2, eq);
      value = arg.slice(eq + 1);
    } else {
      key = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        value = next;
        i++;
      } else {
        value = "true";
      }
    }
    const list = flags.get(key) ?? [];
    list.push(value);
    flags.set(key, list);
  }

  return { positional, flags };
}

export function flag(parsed: ParsedArgv, key: string): string | undefined {
  return parsed.flags.get(key)?.[0];
}

export function flagAll(parsed: ParsedArgv, key: string): string[] {
  return parsed.flags.get(key) ?? [];
}

export function boolFlag(parsed: ParsedArgv, key: string): boolean {
  return parsed.flags.has(key);
}
