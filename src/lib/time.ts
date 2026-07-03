export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

export function minutesToMs(minutes: number): number {
  return minutes * MINUTE_MS;
}

export function msToHours(ms: number): number {
  return ms / HOUR_MS;
}

export function startOfMonth(nowMs: number): number {
  const d = new Date(nowMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}

export function parseDateFlag(value: string, fallbackMs: number): number {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? fallbackMs : parsed;
}

export function formatIso(ms: number): string {
  return new Date(ms).toISOString();
}

export function formatDateOnly(ms: number): string {
  return formatIso(ms).slice(0, 10);
}
