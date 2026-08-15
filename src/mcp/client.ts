import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { ToolDefinition, ToolContext } from '../tools/types.js';

export interface McpServerConfig {
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

export async function loadMcpTools(): Promise<ToolDefinition[]> {
  const tools: ToolDefinition[] = [];
  const mcpConfigPath = path.join(os.homedir(), '.gemini', 'antigravity', 'mcp_config.json');

  let servers: Record<string, McpServerConfig> = {};
  try {
    const raw = await fs.readFile(mcpConfigPath, 'utf-8');
    const parsed = JSON.parse(raw);
    servers = parsed.mcpServers || {};
  } catch {
    // Config not found or invalid
    return tools;
  }

  for (const [serverName, config] of Object.entries(servers)) {
    try {
      const cleanEnv = Object.fromEntries(
        Object.entries({ ...process.env, ...config.env }).filter(([_, v]) => typeof v === 'string')
      ) as Record<string, string>;

      const transport = new StdioClientTransport({
        command: config.command,
        args: config.args || [],
        env: cleanEnv,
      });

      const client = new Client(
        { name: `atlas-code-${serverName}`, version: '1.0.0' },
        { capabilities: {} }
      );

      await client.connect(transport);
      const listRes = await client.listTools();

      for (const mcpTool of listRes.tools) {
        const fullToolName = `mcp_${serverName}_${mcpTool.name}`;
        tools.push({
          name: fullToolName,
          description: `[MCP: ${serverName}] ${mcpTool.description || ''}`,
          parameters: (mcpTool.inputSchema as any) || { type: 'object', properties: {} },
          execute: async (args: any, _context: ToolContext) => {
            try {
              const res = await client.callTool({
                name: mcpTool.name,
                arguments: args,
              });
              const textContent = (res.content as any[])
                ?.map((c) => (c.type === 'text' ? c.text : JSON.stringify(c)))
                .join('\n');

              return {
                success: !res.isError,
                output: textContent || 'MCP tool executed with no output.',
              };
            } catch (err: any) {
              return { success: false, output: `MCP execution error: ${err.message}` };
            }
          },
        });
      }
    } catch {
      // Failed to connect to serverName, continue with next
    }
  }

  return tools;
}
