import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { ThemeName, setTheme } from './ui/theme.js';

dotenv.config();

export type PermissionMode = 'ask' | 'auto' | 'plan';

export interface PersistentUserSettings {
  apiKey?: string;
  model?: string;
  permissionMode?: PermissionMode;
  maxCostUsd?: number | null;
  theme?: ThemeName;
}

export interface AtlasConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  autoApprove: boolean;
  permissionMode: PermissionMode;
  maxCostUsd: number | null;
  theme: ThemeName;
  cwd: string;
}

const configFilePath = path.join(os.homedir(), '.atlascode', 'config.json');

export function loadPersistentSettings(): PersistentUserSettings {
  try {
    if (fs.existsSync(configFilePath)) {
      const raw = fs.readFileSync(configFilePath, 'utf-8');
      return JSON.parse(raw);
    }
  } catch {
    // Return empty on error
  }
  return {};
}

export function savePersistentSettings(settings: Partial<PersistentUserSettings>): void {
  try {
    const existing = loadPersistentSettings();
    const updated = { ...existing, ...settings };
    const dir = path.dirname(configFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(configFilePath, JSON.stringify(updated, null, 2), 'utf-8');
  } catch (err: any) {
    console.error(`Failed to save persistent settings: ${err.message}`);
  }
}

export function getConfig(overrides: Partial<AtlasConfig> = {}): AtlasConfig {
  const persistent = loadPersistentSettings();

  const apiKey = overrides.apiKey || process.env.ATLAS_API_KEY || process.env.ATLAS_CLOUD_API_KEY || persistent.apiKey || '';
  if (overrides.apiKey) {
    savePersistentSettings({ apiKey: overrides.apiKey });
  }
  const baseUrl = overrides.baseUrl || process.env.ATLAS_API_BASE_URL || 'https://api.atlascloud.ai/v1';
  let model = overrides.model || persistent.model || process.env.ATLAS_MODEL || 'deepseek-ai/deepseek-v3.2';
  if (model === 'atlas-code-pro-v1' || model === 'atlas-code-flash-v1' || model === 'google/gemini-2.5-flash' || model === 'deepseek-ai/DeepSeek-V3.1') {
    model = 'deepseek-ai/deepseek-v3.2';
    savePersistentSettings({ model });
  }
  const autoApprove = overrides.autoApprove ?? (process.env.ATLAS_AUTO_APPROVE === 'true');
  const permissionMode: PermissionMode = overrides.permissionMode || persistent.permissionMode || (autoApprove ? 'auto' : 'ask');
  const maxCostUsd = overrides.maxCostUsd !== undefined ? overrides.maxCostUsd : (persistent.maxCostUsd !== undefined ? persistent.maxCostUsd : (process.env.ATLAS_MAX_COST ? parseFloat(process.env.ATLAS_MAX_COST) : null));
  const theme: ThemeName = overrides.theme || persistent.theme || 'atlas';
  const cwd = overrides.cwd || process.cwd();

  // Apply persistent theme
  setTheme(theme);

  return {
    apiKey,
    baseUrl,
    model,
    autoApprove,
    permissionMode,
    maxCostUsd,
    theme,
    cwd,
  };
}
