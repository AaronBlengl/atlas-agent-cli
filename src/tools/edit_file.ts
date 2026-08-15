import fs from 'fs/promises';
import path from 'path';
import { createPatch } from 'diff';
import { formatDiff } from '../ui/formatters.js';
import { ToolDefinition, ToolContext } from './types.js';

function normalizeText(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm, '');
}

export const editFileTool: ToolDefinition = {
  name: 'edit_file',
  description: 'Replace target snippet in a file with replacement content. Supports exact, normalized whitespace, and line-range replacement.',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'Relative or absolute path to the file' },
      target_content: { type: 'string', description: 'Exact or normalized string snippet to find and replace' },
      replacement_content: { type: 'string', description: 'Replacement string snippet' },
      start_line: { type: 'number', description: 'Optional 1-indexed start line for range targeting' },
      end_line: { type: 'number', description: 'Optional 1-indexed end line for range targeting' },
    },
    required: ['path', 'target_content', 'replacement_content'],
  },
  execute: async (args: { path: string; target_content: string; replacement_content: string; start_line?: number; end_line?: number }, context: ToolContext) => {
    try {
      if (context.config.permissionMode === 'plan') {
        return {
          success: false,
          output: "Edit blocked: Atlas-Code is in 'Plan' (Read-Only) mode. Press Shift+Tab to switch permission mode.",
        };
      }
      const fullPath = path.isAbsolute(args.path) ? args.path : path.resolve(context.config.cwd, args.path);
      const original = await fs.readFile(fullPath, 'utf-8');

      let updated = original;

      // 1. Line range targeting if provided
      if (args.start_line && args.end_line) {
        const lines = original.split('\n');
        const start = Math.max(1, args.start_line) - 1;
        const end = Math.min(lines.length, args.end_line);

        const before = lines.slice(0, start).join('\n');
        const after = lines.slice(end).join('\n');

        updated = [before, args.replacement_content, after].filter((s) => s.length > 0).join('\n');
      } else if (original.includes(args.target_content)) {
        // 2. Exact match
        updated = original.replace(args.target_content, args.replacement_content);
      } else {
        // 3. Normalized whitespace match
        const normOriginal = normalizeText(original);
        const normTarget = normalizeText(args.target_content);

        if (normOriginal.includes(normTarget)) {
          updated = normOriginal.replace(normTarget, normalizeText(args.replacement_content));
        } else {
          return {
            success: false,
            output: `Target content not found in ${fullPath}. Tip: Specify start_line and end_line parameters for explicit range replacement.`,
          };
        }
      }

      await fs.writeFile(fullPath, updated, 'utf-8');
      const patch = createPatch(path.basename(fullPath), original, updated);

      return {
        success: true,
        output: `File edited successfully. Diff:\n${formatDiff(patch)}`,
      };
    } catch (err: any) {
      return { success: false, output: `Error editing file: ${err.message}` };
    }
  },
};
