import { AtlasConfig } from '../config.js';

export interface ToolContext {
  config: AtlasConfig;
  confirmAction?: (promptMessage: string) => Promise<boolean>;
}

export interface ToolResult {
  success: boolean;
  output: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
  execute: (args: any, context: ToolContext) => Promise<ToolResult>;
}
