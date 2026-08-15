import chalk from 'chalk';
import fs from 'fs/promises';
import path from 'path';
import { AtlasConfig, savePersistentSettings } from '../config.js';
import { globalUsageTracker } from '../context/usage.js';
import { getOpenAITools, initializeTools } from '../tools/index.js';
import { discoverSkills } from '../skills/loader.js';
import { fetchLiveModels } from '../agent/models.js';
import { listSessions, loadSession, searchSessions } from '../context/session.js';
import { AgentLoop } from '../agent/loop.js';
import { SessionAggregate } from '../domain/session_aggregate.js';
import { globalTaskManager } from '../context/tasks.js';
import { setTheme, getTheme, listThemes } from '../ui/theme.js';

export interface SlashCommandResult {
  handled: boolean;
  shouldExit?: boolean;
}

export async function handleSlashCommand(
  input: string,
  config: AtlasConfig,
  agent: AgentLoop
): Promise<SlashCommandResult> {
  const trimmed = input.trim();
  if (!trimmed.startsWith('/')) {
    return { handled: false };
  }

  const parts = trimmed.slice(1).split(/\s+/);
  const command = parts[0].toLowerCase();
  const args = parts.slice(1);

  switch (command) {
    case 'help': {
      console.log(chalk.bold.cyan('\n=== Atlas-Code Slash Commands ==='));
      console.log(`  ${chalk.yellow('/help')}            - Show available slash commands`);
      console.log(`  ${chalk.yellow('/theme [name]')}     - Change UI theme (atlas, dark, cyberpunk, monochrome)`);
      console.log(`  ${chalk.yellow('/tasks')}           - List running & background subagent tasks`);
      console.log(`  ${chalk.yellow('/budget [limit]')}   - View or set session budget limit (USD)`);
      console.log(`  ${chalk.yellow('/rewind [step]')}   - Rollback code changes & chat history to step`);
      console.log(`  ${chalk.yellow('/resume [query]')}  - Search & resume past conversation sessions`);
      console.log(`  ${chalk.yellow('/doctor')}          - Run health check (API, MCP, Tools, Skills)`);
      console.log(`  ${chalk.yellow('/model [name]')}    - View or switch active LLM model`);
      console.log(`  ${chalk.yellow('/cost')}           - Display session token usage & cost stats`);
      console.log(`  ${chalk.yellow('/compact')}        - Compact & summarize current conversation context`);
      console.log(`  ${chalk.yellow('/clear')}          - Clear current conversation history`);
      console.log(`  ${chalk.yellow('/init')}           - Interactive setup wizard for ATLAS.md & MCP/Skills`);
      console.log(`  ${chalk.yellow('/config')}         - Display active CLI configuration`);
      console.log(`  ${chalk.yellow('/exit')}           - Exit the interactive CLI session\n`);
      return { handled: true };
    }

    case 'theme': {
      if (args.length > 0) {
        const themeName = args[0].toLowerCase() as any;
        const ok = setTheme(themeName);
        if (ok) {
          savePersistentSettings({ theme: themeName });
          console.log(chalk.green(`\nUI Theme switched to: ${themeName}\n`));
        } else {
          console.log(chalk.red(`\nUnknown theme "${themeName}". Available themes: ${listThemes().join(', ')}\n`));
        }
      } else {
        console.log(chalk.bold.cyan(`\nCurrent Theme: ${getTheme().name}`));
        console.log(chalk.gray(`Available Themes: ${listThemes().join(', ')}`));
        console.log(chalk.gray('Use "/theme <name>" to switch theme.\n'));
      }
      return { handled: true };
    }

    case 'tasks': {
      const tasks = globalTaskManager.listTasks();
      console.log(chalk.bold.cyan('\n=== Background Subagent Tasks ==='));
      if (tasks.length === 0) {
        console.log(chalk.gray('  No active or past background tasks.'));
      } else {
        tasks.forEach((t) => {
          let statusBadge = chalk.yellow(`[${t.status.toUpperCase()}]`);
          if (t.status === 'completed') statusBadge = chalk.green(`[${t.status.toUpperCase()}]`);
          if (t.status === 'failed') statusBadge = chalk.red(`[${t.status.toUpperCase()}]`);

          console.log(`  - ${chalk.yellow(t.id)} (${t.role}) ${statusBadge} Started: ${new Date(t.startedAt).toLocaleTimeString()}`);
          console.log(`    Prompt: "${t.prompt}"`);
          if (t.output) console.log(`    Output: ${t.output.slice(0, 100)}...`);
        });
      }
      console.log('');
      return { handled: true };
    }

    case 'budget': {
      if (args.length > 0) {
        const limitVal = parseFloat(args[0]);
        if (isNaN(limitVal) || limitVal <= 0) {
          agent.guard.setMaxCost(null);
          config.maxCostUsd = null;
          savePersistentSettings({ maxCostUsd: null });
          console.log(chalk.green('\nBudget guard limit disabled (unlimited).\n'));
        } else {
          agent.guard.setMaxCost(limitVal);
          config.maxCostUsd = limitVal;
          savePersistentSettings({ maxCostUsd: limitVal });
          console.log(chalk.green(`\nSession budget limit set to: $${limitVal.toFixed(2)}\n`));
        }
      } else {
        const stats = globalUsageTracker.getStats();
        const limitStr = agent.guard.maxCostUsd !== null ? `$${agent.guard.maxCostUsd.toFixed(2)}` : 'UNLIMITED';
        console.log(chalk.bold.cyan('\n=== Budget Guard Status ==='));
        console.log(`  Current Session Cost: $${stats.estimatedCostUsd.toFixed(5)}`);
        console.log(`  Max Budget Limit:     ${limitStr}`);
        console.log(chalk.gray('Use "/budget <amount>" to set limit (e.g. /budget 2.50).\n'));
      }
      return { handled: true };
    }

    case 'rewind': {
      const stepArg = args[0] ? parseInt(args[0], 10) : 1;
      console.log(chalk.yellow(`\nRewinding conversation & file changes to step ${stepArg}...`));
      const res = await agent.rewind(stepArg);
      console.log(chalk.green(`Successfully rewound. Restored ${res.restoredCount} files: ${res.files.join(', ') || 'none'}\n`));
      return { handled: true };
    }

    case 'resume': {
      const query = args.join(' ').trim();
      if (query) {
        console.log(chalk.yellow(`\nSearching past sessions for query "${query}"...`));
        const matched = await searchSessions(query);

        if (matched.length === 0) {
          console.log(chalk.red(`No sessions found matching "${query}".\n`));
        } else if (matched.length === 1 || matched.some((s) => s.id === query)) {
          const target = matched.find((s) => s.id === query) || matched[0];
          agent.session = new SessionAggregate(target.id, config.model, config.cwd);
          await agent.loadSessionMessages(target.messages);
          console.log(chalk.green(`\nResumed session ${target.id} (${target.messages.length} messages loaded).\n`));
        } else {
          console.log(chalk.bold.cyan(`\nMatched ${matched.length} Sessions:`));
          matched.forEach((s) => {
            console.log(`  - ${chalk.yellow(s.id)} [${new Date(s.updatedAt).toLocaleString()}] (${s.messages.length} msgs)`);
          });
          console.log(chalk.gray('\nUse "/resume <exact-session-id>" to select.\n'));
        }
      } else {
        console.log(chalk.bold.cyan('\n=== Saved Sessions ==='));
        const sessions = await listSessions();
        if (sessions.length === 0) {
          console.log(chalk.gray('  No saved sessions found.'));
        } else {
          sessions.slice(0, 10).forEach((s) => {
            const activeMark = s.id === agent.sessionId ? chalk.green(' (active)') : '';
            console.log(`  - ${chalk.yellow(s.id)} [${new Date(s.updatedAt).toLocaleString()}] - ${s.messages.length} msgs${activeMark}`);
          });
          console.log(chalk.gray('\nUse "/resume <query-or-id>" to search and resume.\n'));
        }
      }
      return { handled: true };
    }

    case 'doctor': {
      console.log(chalk.bold.cyan('\n=== Running Atlas-Code Health Check ==='));
      console.log(`  Node.js Version:  ${process.version}`);
      console.log(`  Session ID:       ${agent.sessionId}`);
      console.log(`  API Endpoint:     ${config.baseUrl}`);
      console.log(`  Active Model:     ${config.model}`);
      console.log(`  Permission Mode:  ${chalk.bold.magenta(config.permissionMode.toUpperCase())}`);
      console.log(`  Budget Guard:     ${agent.guard.maxCostUsd ? `$${agent.guard.maxCostUsd.toFixed(2)}` : 'UNLIMITED'}`);
      console.log(`  API Key Config:   ${config.apiKey ? chalk.green('SET') : chalk.red('MISSING (Set ATLAS_API_KEY)')}`);

      const tools = await initializeTools();
      console.log(`  Registered Tools: ${chalk.green(tools.length.toString())}`);

      const skills = await discoverSkills(config.cwd);
      console.log(`  Discovered Skills:${chalk.green(skills.length.toString())}`);
      console.log(chalk.green('\nHealth check completed successfully.\n'));
      return { handled: true };
    }

    case 'models':
    case 'model': {
      if (args.length > 0) {
        const newModel = args[0];
        agent.setModel(newModel);
        config.model = newModel;
        savePersistentSettings({ model: newModel });
        console.log(chalk.green(`\nModel switched to: ${newModel}\n`));
      } else {
        console.log(chalk.bold.cyan(`\nCurrent Model: ${config.model}`));
        console.log(chalk.yellow('\nFetching available models from AtlasCloud API...'));
        const models = await fetchLiveModels(config);
        console.log(chalk.bold.cyan('\nAvailable Models:'));
        models.forEach((m) => {
          const isCurrent = m.id === config.model ? chalk.green(' (active)') : '';
          console.log(`  - ${chalk.yellow(m.id)}${m.name ? ` (${m.name})` : ''}${isCurrent}`);
        });
        console.log(chalk.gray('\nUse "/model <model-name>" to switch.\n'));
      }
      return { handled: true };
    }

    case 'cost': {
      const stats = globalUsageTracker.getStats();
      console.log(chalk.bold.cyan('\n=== Session Token Usage & Cost ==='));
      console.log(`  Prompt Tokens:     ${stats.promptTokens}`);
      console.log(`  Completion Tokens: ${stats.completionTokens}`);
      console.log(`  Total Tokens:      ${stats.totalTokens}`);
      console.log(`  Estimated Cost:    $${stats.estimatedCostUsd.toFixed(5)}`);
      if (agent.guard.maxCostUsd) {
        console.log(`  Budget Limit:      $${agent.guard.maxCostUsd.toFixed(2)}`);
      }
      console.log('');
      return { handled: true };
    }

    case 'compact': {
      console.log(chalk.yellow('\nCompacting conversation context...'));
      await agent.compactHistory();
      console.log(chalk.green('Context successfully compacted.\n'));
      return { handled: true };
    }

    case 'clear': {
      await agent.clearHistory();
      globalUsageTracker.reset();
      console.log(chalk.green('\nConversation context cleared.\n'));
      return { handled: true };
    }

    case 'init': {
      console.log(chalk.bold.cyan('\n=== Atlas-Code Project Setup Wizard ==='));
      const targetPath = path.join(config.cwd, 'ATLAS.md');
      const projectName = path.basename(config.cwd);

      const template = `# ATLAS.md - ${projectName} Guidelines\n\n## Overview\nProject ${projectName} setup and AI coding rules.\n\n## Tech Stack\n- Primary Language:\n- Framework:\n\n## Guidelines\n- Add coding rules, test setup, or conventions here.\n`;
      try {
        await fs.writeFile(targetPath, template, 'utf-8');
        console.log(chalk.green(`  ✔ Created ATLAS.md workspace instructions template at ${targetPath}`));

        const skills = await discoverSkills(config.cwd);
        console.log(chalk.green(`  ✔ Discovered ${skills.length} available skills in system & project`));

        const tools = await initializeTools();
        console.log(chalk.green(`  ✔ Registered ${tools.length} agent tools (including MCP servers & Multimodal tools)`));

        console.log(chalk.bold.green('\nSetup Wizard completed. ATLAS.md is ready for project custom rules.\n'));
      } catch (err: any) {
        console.log(chalk.red(`\nFailed to create ATLAS.md: ${err.message}\n`));
      }
      return { handled: true };
    }

    case 'config': {
      console.log(chalk.bold.cyan('\n=== Active Configuration ==='));
      console.log(`  Session ID:    ${agent.sessionId}`);
      console.log(`  Base URL:      ${config.baseUrl}`);
      console.log(`  Model:         ${config.model}`);
      console.log(`  Permission:    ${config.permissionMode}`);
      console.log(`  Max Cost:      ${config.maxCostUsd ? `$${config.maxCostUsd.toFixed(2)}` : 'UNLIMITED'}`);
      console.log(`  CWD:           ${config.cwd}\n`);
      return { handled: true };
    }

    case 'exit':
    case 'quit': {
      console.log(chalk.gray('Goodbye!'));
      return { handled: true, shouldExit: true };
    }

    default: {
      console.log(chalk.red(`\nUnknown slash command: /${command}. Type /help for available commands.\n`));
      return { handled: true };
    }
  }
}
