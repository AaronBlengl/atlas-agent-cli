import { ToolDefinition, ToolContext } from './types.js';
import { AgentLoop } from '../agent/loop.js';
import { globalTaskManager } from '../context/tasks.js';

export const invokeSubagentTool: ToolDefinition = {
  name: 'invoke_subagent',
  description: 'Invoke an autonomous subagent in background to perform a task without blocking current execution.',
  parameters: {
    type: 'object',
    properties: {
      role: { type: 'string', description: 'Brief description of subagent role (e.g. Code Reviewer, Researcher)' },
      prompt: { type: 'string', description: 'Detailed prompt/instruction for the subagent' },
      background: { type: 'boolean', description: 'Whether to run subagent asynchronously in background (default: true)', default: true },
    },
    required: ['role', 'prompt'],
  },
  execute: async (args: { role: string; prompt: string; background?: boolean }, context: ToolContext) => {
    const isAsync = args.background !== false;

    if (isAsync) {
      const taskId = globalTaskManager.runTask(args.role, args.prompt, async () => {
        const subagentLoop = new AgentLoop(context.config, context.confirmAction);
        await subagentLoop.processUserMessage(`[Subagent Role: ${args.role}]\nTask: ${args.prompt}`);
        return `Subagent ${args.role} finished successfully.`;
      });

      return {
        success: true,
        output: `Subagent (${args.role}) launched in background with Task ID: ${taskId}. Use /tasks to check status.`,
      };
    } else {
      try {
        const subagentLoop = new AgentLoop(context.config, context.confirmAction);
        await subagentLoop.processUserMessage(`[Subagent Role: ${args.role}]\nTask: ${args.prompt}`);
        return {
          success: true,
          output: `Subagent (${args.role}) completed execution.`,
        };
      } catch (err: any) {
        return {
          success: false,
          output: `Subagent failed: ${err.message}`,
        };
      }
    }
  },
};
