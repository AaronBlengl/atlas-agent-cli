import { exec } from 'child_process';
import { promisify } from 'util';
import { ToolDefinition, ToolContext } from './types.js';

const execAsync = promisify(exec);

export const gitStatusTool: ToolDefinition = {
  name: 'git_status',
  description: 'Get current git repository status including branch, modified, and untracked files.',
  parameters: {
    type: 'object',
    properties: {},
  },
  execute: async (_args: any, context: ToolContext) => {
    try {
      const { stdout } = await execAsync('git status --short --branch', { cwd: context.config.cwd });
      return {
        success: true,
        output: stdout.trim() || 'Git working tree is clean.',
      };
    } catch (err: any) {
      return { success: false, output: `Git status failed: ${err.message}` };
    }
  },
};

export const gitDiffTool: ToolDefinition = {
  name: 'git_diff',
  description: 'View unstaged or staged git changes/diffs.',
  parameters: {
    type: 'object',
    properties: {
      staged: { type: 'boolean', description: 'Whether to show staged diffs (--staged)', default: false },
    },
  },
  execute: async (args: { staged?: boolean }, context: ToolContext) => {
    try {
      const flag = args.staged ? '--staged' : '';
      const { stdout } = await execAsync(`git diff ${flag}`, { cwd: context.config.cwd });
      return {
        success: true,
        output: stdout.trim() || 'No git diff changes found.',
      };
    } catch (err: any) {
      return { success: false, output: `Git diff failed: ${err.message}` };
    }
  },
};

export const gitCommitTool: ToolDefinition = {
  name: 'git_commit',
  description: 'Stage files and create a git commit with a structured commit message.',
  parameters: {
    type: 'object',
    properties: {
      message: { type: 'string', description: 'Commit message' },
      files: { type: 'array', items: { type: 'string' }, description: 'Optional specific file paths to stage. If empty, stages all changed files (-A)' },
    },
    required: ['message'],
  },
  execute: async (args: { message: string; files?: string[] }, context: ToolContext) => {
    try {
      if (context.config.permissionMode === 'plan') {
        return {
          success: false,
          output: "Commit blocked: Atlas-Code is in 'Plan' (Read-Only) mode. Press Shift+Tab to switch permission mode.",
        };
      }

      if (context.config.permissionMode === 'ask' && !context.config.autoApprove && context.confirmAction) {
        const approved = await context.confirmAction(`Create git commit with message: "${args.message}"?`);
        if (!approved) return { success: false, output: 'Git commit rejected by user.' };
      }

      const stageTarget = args.files && args.files.length > 0 ? args.files.join(' ') : '-A';
      await execAsync(`git add ${stageTarget}`, { cwd: context.config.cwd });

      const { stdout } = await execAsync(`git commit -m ${JSON.stringify(args.message)}`, { cwd: context.config.cwd });
      return {
        success: true,
        output: `Git commit created successfully:\n${stdout.trim()}`,
      };
    } catch (err: any) {
      return { success: false, output: `Git commit failed: ${err.message}` };
    }
  },
};
