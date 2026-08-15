import fs from 'fs/promises';
import path from 'path';
import { ToolDefinition, ToolContext } from './types.js';

export const listDirTool: ToolDefinition = {
  name: 'list_dir',
  description: 'List files and directories in a given path.',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Directory path relative to workspace or absolute' },
    },
  },
  execute: async (args: { path?: string }, context: ToolContext) => {
    try {
      const targetDir = args.path ? (path.isAbsolute(args.path) ? args.path : path.resolve(context.config.cwd, args.path)) : context.config.cwd;
      const entries = await fs.readdir(targetDir, { withFileTypes: true });

      const formatted = entries
        .map((entry) => {
          const type = entry.isDirectory() ? '[DIR] ' : '      ';
          return `${type}${entry.name}`;
        })
        .join('\n');

      return {
        success: true,
        output: `Contents of ${targetDir}:\n${formatted || '(empty directory)'}`,
      };
    } catch (err: any) {
      return { success: false, output: `Error listing directory: ${err.message}` };
    }
  },
};
