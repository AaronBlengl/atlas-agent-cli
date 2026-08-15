import { AtlasConfig } from '../config.js';
import { createAtlasClient } from './client.js';

export interface ModelInfo {
  id: string;
  name?: string;
  owned_by?: string;
  context_window?: number;
}

export const FALLBACK_MODELS: ModelInfo[] = [
  { id: 'deepseek-ai/deepseek-v3.2', name: 'DeepSeek V3.2 (Coding Plan Primary)' },
  { id: 'deepseek-ai/deepseek-v4-flash', name: 'DeepSeek V4 Flash (Coding Plan Fast)' },
  { id: 'deepseek-ai/deepseek-v4-pro', name: 'DeepSeek V4 Pro' },
  { id: 'qwen/qwen3.6-plus', name: 'Qwen 3.6 Plus' },
  { id: 'moonshotai/kimi-k2.6', name: 'Kimi K2.6' },
  { id: 'zai-org/glm-5.1', name: 'GLM 5.1' },
];

export async function fetchLiveModels(config: AtlasConfig): Promise<ModelInfo[]> {
  try {
    const client = createAtlasClient(config);
    const list = await client.models.list();
    const liveModels: ModelInfo[] = [];

    for (const item of list.data) {
      liveModels.push({
        id: item.id,
        owned_by: item.owned_by,
      });
    }

    return liveModels.length > 0 ? liveModels : FALLBACK_MODELS;
  } catch {
    return FALLBACK_MODELS;
  }
}
