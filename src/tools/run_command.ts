import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import { ToolDefinition, ToolContext } from './types.js';

const execAsync = promisify(exec);

const FORBIDDEN_COMMAND_PATTERNS = [
  /rm\s+(-[rRfi]*\s+)?(\/|~|\$HOME|\.\.\/\.\.)/i,
  /Format-Volume|Remove-Item\s+-Recurse\s+[C-Z]:\\/i,
  /mkfs/i,
  /dd\s+if=/i,
  /chmod\s+(-R\s+)?777\s+(\/|~)/i,
  />\s*\/dev\/sd[a-z]/i,
  /shutdown|reboot|init\s+0/i,
];

function isCommandDangerous(command: string, cwd: string): { dangerous: boolean; reason?: string } {
  const trimmed = command.trim();

  for (const pattern of FORBIDDEN_COMMAND_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        dangerous: true,
        reason: `Command pattern "${pattern.source}" matches destructive system command protection.`,
      };
    }
  }

  // Check for attempting to escape root home or system root
  const normCwd = path.normalize(cwd);
  if (trimmed.includes('cd /') || trimmed.includes('cd ~') || trimmed.includes('cd C:\\')) {
    const targetDir = trimmed.split(/\s+/)[1];
    if (targetDir && !path.normalize(targetDir).startsWith(normCwd)) {
      return {
        dangerous: true,
        reason: `Command attempts to escape workspace boundary (${cwd}).`,
      };
    }
  }

  return { dangerous: false };
}

export const runCommandTool: ToolDefinition = {
  name: 'run_command',
  description: 'Execute a terminal command safely within current workspace directory boundary across Linux, macOS, and Windows.',
  parameters: {
    type: 'object',
    properties: {
      command: { type: 'string', description: 'Terminal shell command line string' },
    },
    required: ['command'],
  },
  execute: async (args: { command: string }, context: ToolContext) => {
    try {
      if (context.config.permissionMode === 'plan') {
        return {
          success: false,
          output: "Execution blocked: Atlas-Code is in 'Plan' (Read-Only) mode. Press Shift+Tab to switch permission mode.",
        };
      }

      // Check Workspace Boundary & Dangerous Command Guard
      const guardResult = isCommandDangerous(args.command, context.config.cwd);
      if (guardResult.dangerous) {
        return {
          success: false,
          output: `[Security Guard Blocked] ${guardResult.reason}`,
        };
      }

      if (context.config.permissionMode === 'ask' && !context.config.autoApprove && context.confirmAction) {
        const approved = await context.confirmAction(`Run shell command: "${args.command}"?`);
        if (!approved) {
          return { success: false, output: 'Execution rejected by user.' };
        }
      }

      const isWin = process.platform === 'win32';
      const execOptions: any = { cwd: context.config.cwd };
      if (isWin) {
        execOptions.shell = 'powershell.exe';
      }

      const { stdout, stderr } = await execAsync(args.command, execOptions);
      const output = [stdout, stderr].filter(Boolean).join('\n');

      return {
        success: true,
        output: output || 'Command completed with no output.',
      };
    } catch (err: any) {
      const output = [err.stdout, err.stderr, err.message].filter(Boolean).join('\n');
      return { success: false, output: `Command failed:\n${output}` };
    }
  },
};
