import { ToolDefinition } from './types.js';
import { viewFileTool } from './view_file.js';
import { writeFileTool } from './write_file.js';
import { editFileTool } from './edit_file.js';
import { runCommandTool } from './run_command.js';
import { listDirTool } from './list_dir.js';
import { grepSearchTool } from './grep_search.js';
import { useSkillTool } from '../skills/loader.js';
import { invokeSubagentTool } from './subagent.js';
import { loadMcpTools } from '../mcp/client.js';
import { generateImageTool } from './generate_image.js';
import { uploadMediaTool } from './upload_media.js';
import { generateVideoTool } from './generate_video.js';
import { gitStatusTool, gitDiffTool, gitCommitTool } from './git.js';
import { defaultToolRegistry } from '../domain/services/tool_registry.js';

let baseTools: ToolDefinition[] = [
  viewFileTool,
  writeFileTool,
  editFileTool,
  runCommandTool,
  listDirTool,
  grepSearchTool,
  useSkillTool,
  invokeSubagentTool,
  generateImageTool,
  uploadMediaTool,
  generateVideoTool,
  gitStatusTool,
  gitDiffTool,
  gitCommitTool,
];

baseTools.forEach((t) => defaultToolRegistry.registerTool(t));

let mcpLoaded = false;

export async function initializeTools(): Promise<ToolDefinition[]> {
  if (!mcpLoaded) {
    try {
      const mcpTools = await loadMcpTools();
      mcpTools.forEach((t) => defaultToolRegistry.registerTool(t));
      mcpLoaded = true;
    } catch {
      // ignore mcp load errors
    }
  }
  return defaultToolRegistry.getAllTools();
}

function sanitizeSchema(rawSchema: any): any {
  if (!rawSchema || typeof rawSchema !== 'object') {
    return { type: 'object', properties: {} };
  }

  const { $schema, $id, title, ...cleanSchema } = rawSchema;
  cleanSchema.type = cleanSchema.type || 'object';
  cleanSchema.properties = cleanSchema.properties || {};

  if (Array.isArray(cleanSchema.required) && cleanSchema.required.length === 0) {
    delete cleanSchema.required;
  }

  return cleanSchema;
}

export function getOpenAITools() {
  return defaultToolRegistry.getAllTools().map((t) => ({
    type: 'function' as const,
    function: {
      name: t.name,
      description: t.description,
      parameters: sanitizeSchema(t.parameters),
    },
  }));
}

export function findTool(name: string): ToolDefinition | undefined {
  return defaultToolRegistry.getTool(name);
}
