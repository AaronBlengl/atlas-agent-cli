import { glob } from 'glob';
import fs from 'fs/promises';
import path from 'path';
import { ToolDefinition, ToolContext } from './types.js';

export const grepSearchTool: ToolDefinition = {
  name: 'grep_search',
  description: 'Search for text query or regex inside files in the workspace.',
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'String or regex pattern to search for' },
      pattern: { type: 'string', description: 'Glob pattern for files (e.g. "**/*.ts", default "**/*")' },
    },
    required: ['query'],
  },
  execute: async (args: { query: string; pattern?: string }, context: ToolContext) => {
    try {
      const globPattern = args.pattern || '**/*';
      const files = await glob(globPattern, {
        cwd: context.config.cwd,
        nodir: true,
        ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**'],
      });

      const regex = new RegExp(args.query, 'i');
      const matches: string[] = [];

      for (const file of files) {
        const fullPath = path.resolve(context.config.cwd, file);
        try {
          const content = await fs.readFile(fullPath, 'utf-8');
          const lines = content.split('\n');
          lines.forEach((line, idx) => {
            if (regex.test(line)) {
              matches.push(`${file}:${idx + 1}: ${line.trim()}`);
            }
          });
        } catch {
          // ignore binary files or unreadable
        }
      }

      if (matches.length === 0) {
        return { success: true, output: `No matches found for query "${args.query}"` };
      }

      const truncated = matches.slice(0, 100).join('\n');
      const suffix = matches.length > 100 ? `\n... and ${matches.length - 100} more matches` : '';

      return {
        success: true,
        output: `Search results for "${args.query}" (${matches.length} matches):\n${truncated}${suffix}`,
      };
    } catch (err: any) {
      return { success: false, output: `Error executing search: ${err.message}` };
    }
  },
};
