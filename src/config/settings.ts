import { settingsConfigPath } from "./paths";

export interface CommitlySettings {
  idleGapMinutes: number;
  defaultCurrency: string;
}

const DEFAULT_SETTINGS: CommitlySettings = {
  idleGapMinutes: 15,
  defaultCurrency: "USD",
};

export async function loadSettings(path: string = settingsConfigPath()): Promise<CommitlySettings> {
  const file = Bun.file(path);
  if (!(await file.exists())) return { ...DEFAULT_SETTINGS };
  const data = await file.json();
  return { ...DEFAULT_SETTINGS, ...data };
}

export async function saveSettings(
  settings: CommitlySettings,
  path: string = settingsConfigPath(),
): Promise<void> {
  await Bun.write(path, JSON.stringify(settings, null, 2) + "\n");
}
