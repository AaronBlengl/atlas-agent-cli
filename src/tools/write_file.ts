import fs from 'fs/promises';
import path from 'path';
import { ToolDefinition, ToolContext } from './types.js';

export const writeFileTool: ToolDefinition = {
  name: 'write_file',
  description: 'Write complete content to a new or existing file, automatically creating parent directories.',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Relative or absolute path to the file' },
      content: { type: 'string', description: 'Complete file content to write' },
    },
    required: ['path', 'content'],
  },
  execute: async (args: { path: string; content: string }, context: ToolContext) => {
    try {
      if (context.config.permissionMode === 'plan') {
        return {
          success: false,
          output: "Write blocked: Atlas-Code is in 'Plan' (Read-Only) mode. Press Shift+Tab to switch permission mode.",
        };
      }
      const fullPath = path.isAbsolute(args.path) ? args.path : path.resolve(context.config.cwd, args.path);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, args.content, 'utf-8');

      return {
        success: true,
        output: `Successfully wrote ${args.content.length} characters to ${fullPath}`,
      };
    } catch (err: any) {
      return { success: false, output: `Error writing file: ${err.message}` };
    }
  },
};
