import OpenAI from 'openai';
import { AtlasConfig } from '../config.js';

export function createAtlasClient(config: AtlasConfig): OpenAI {
  if (!config.apiKey) {
    console.warn('\x1b[33m[Warning] ATLAS_API_KEY environment variable is not set. Set it or pass --api-key.\x1b[0m');
  }

  return new OpenAI({
    apiKey: config.apiKey || 'dummy-key',
    baseURL: config.baseUrl,
    timeout: 60000, // 60s timeout per API request to prevent hanging on quiet sockets
    maxRetries: 2,
  });
}
