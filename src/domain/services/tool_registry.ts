import { ToolDefinition, ToolContext, ToolResult } from '../../tools/types.js';
import { PermissionMode } from '../../config.js';
import { globalEventBus } from '../events.js';

export class ToolRegistryService {
  private tools: Map<string, ToolDefinition> = new Map();

  public registerTool(tool: ToolDefinition) {
    this.tools.set(tool.name, tool);
  }

  public getTool(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  public getAllTools(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  public canExecute(toolName: string, mode: PermissionMode): { allowed: boolean; reason?: string } {
    const readOnlyTools = ['view_file', 'list_dir', 'grep_search', 'git_status', 'git_diff'];
    const isReadOnly = readOnlyTools.includes(toolName);

    if (mode === 'plan' && !isReadOnly) {
      return {
        allowed: false,
        reason: `Tool '${toolName}' is blocked in Plan (Read-Only) mode. Press Shift+Tab to change mode.`,
      };
    }
    return { allowed: true };
  }

  public async executeTool(
    name: string,
    args: any,
    context: ToolContext
  ): Promise<ToolResult> {
    const tool = this.getTool(name);
    if (!tool) {
      return { success: false, output: `Tool '${name}' not found in registry.` };
    }

    const check = this.canExecute(name, context.config.permissionMode);
    if (!check.allowed) {
      return { success: false, output: check.reason || 'Execution forbidden by Domain Policy.' };
    }

    return await tool.execute(args, context);
  }
}

export const defaultToolRegistry = new ToolRegistryService();
