import fs from 'fs/promises';
import path from 'path';
import { ToolDefinition, ToolContext } from './types.js';
import { isFileProtected } from '../utils/security_guard.js';

export const viewFileTool: ToolDefinition = {
  name: 'view_file',
  description: 'View file contents with line numbers within line range constraints.',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Relative or absolute file path' },
      start_line: { type: 'number', description: 'Optional 1-indexed start line' },
      end_line: { type: 'number', description: 'Optional 1-indexed end line' },
    },
    required: ['path'],
  },
  execute: async (args: { path: string; start_line?: number; end_line?: number }, context: ToolContext) => {
    try {
      const fullPath = path.isAbsolute(args.path) ? args.path : path.resolve(context.config.cwd, args.path);

      // Check Privacy & Security File Boundary Guard
      const guard = isFileProtected(fullPath);
      if (guard.protected) {
        if (context.confirmAction) {
          const override = await context.confirmAction(`SECURITY WARNING: ${guard.reason}\nOverride and allow reading?`);
          if (!override) return { success: false, output: `[Security Guard] ${guard.reason}` };
        } else {
          return { success: false, output: `[Security Guard] ${guard.reason}` };
        }
      }

      const content = await fs.readFile(fullPath, 'utf-8');
      const lines = content.split('\n');

      const start = args.start_line ? Math.max(1, args.start_line) : 1;
      const end = args.end_line ? Math.min(lines.length, args.end_line) : Math.min(lines.length, start + 800);

      const selected = lines.slice(start - 1, end);
      const numbered = selected.map((line, idx) => `${start + idx} | ${line}`).join('\n');

      return {
        success: true,
        output: `File: ${fullPath} (lines ${start}-${end} of ${lines.length})\n\n${numbered}`,
      };
    } catch (err: any) {
      return { success: false, output: `Error reading file: ${err.message}` };
    }
  },
};
