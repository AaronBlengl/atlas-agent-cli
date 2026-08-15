import readline from 'readline';
import chalk from 'chalk';
import { confirm } from '@inquirer/prompts';
import { AtlasConfig, PermissionMode, savePersistentSettings } from '../config.js';
import { AgentLoop } from '../agent/loop.js';
import { printBanner, setTerminalTitle } from './formatters.js';
import { handleSlashCommand } from '../commands/slash.js';
import { loadSession } from '../context/session.js';
import { SessionAggregate } from '../domain/session_aggregate.js';

const SLASH_COMMANDS = [
  '/help',
  '/tasks',
  '/budget',
  '/rewind',
  '/resume',
  '/doctor',
  '/model',
  '/models',
  '/cost',
  '/compact',
  '/clear',
  '/init',
  '/config',
  '/exit',
];

function slashCompleter(line: string) {
  if (line.startsWith('/')) {
    const hits = SLASH_COMMANDS.filter((c) => c.startsWith(line));
    return [hits.length ? hits : SLASH_COMMANDS, line];
  }
  return [[], line];
}

export async function startRepl(config: AtlasConfig, initialPrompt?: string, resumeSessionId?: string): Promise<void> {
  printBanner('1.0.0', config.model);

  const confirmAction = async (msg: string): Promise<boolean> => {
    try {
      return await confirm({ message: msg, default: true });
    } catch {
      return false;
    }
  };

  const agent = new AgentLoop(config, confirmAction, resumeSessionId);

  if (resumeSessionId) {
    const loaded = await loadSession(resumeSessionId);
    if (loaded) {
      await agent.loadSessionMessages(loaded.messages);
      console.log(chalk.green(`Resumed session ${loaded.id} (${loaded.messages.length} messages loaded).\n`));
    } else {
      console.log(chalk.yellow(`Session ${resumeSessionId} not found, starting new session.\n`));
    }
  }

  if (initialPrompt) {
    if (initialPrompt.startsWith('/')) {
      const res = await handleSlashCommand(initialPrompt, config, agent);
      if (res.shouldExit) process.exit(0);
    } else {
      console.log(chalk.bold.green(`User > ${initialPrompt}`));
      await agent.processUserMessage(initialPrompt);
    }
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    completer: slashCompleter,
  });

  // Enable keypress listening for Shift+Tab and Ctrl+C
  readline.emitKeypressEvents(process.stdin);
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
    // Enable bracketed paste mode in terminal
    process.stdout.write('\x1b[?2004h');
  }

  const cyclePermissionMode = () => {
    const modes: PermissionMode[] = ['ask', 'auto', 'plan'];
    const currentIdx = modes.indexOf(config.permissionMode);
    const nextMode = modes[(currentIdx + 1) % modes.length];
    config.permissionMode = nextMode;
    config.autoApprove = nextMode === 'auto';
    savePersistentSettings({ permissionMode: nextMode });

    let desc = '';
    if (nextMode === 'ask') desc = 'ASK (Prompt before executing commands)';
    else if (nextMode === 'auto') desc = 'AUTO (Auto-approve execution)';
    else if (nextMode === 'plan') desc = 'PLAN (Read-Only, no file/command modifications)';

    console.log(chalk.bold.magenta(`\n\n[Permission Mode Switched: ${desc}]`));
    setTerminalTitle(`Atlas-Code [${config.permissionMode.toUpperCase()}]`);
  };

  let multilineBuffer: string[] = [];
  let isPasting = false;

  process.stdin.on('keypress', (str, key) => {
    if (key && (key.sequence === '\x1b[Z' || (key.name === 'tab' && key.shift))) {
      cyclePermissionMode();
    } else if (key && key.ctrl && key.name === 'c') {
      if (agent.isRunning) {
        agent.cancelCurrentTurn();
      } else {
        console.log(chalk.gray('\nGoodbye!'));
        if (process.stdin.isTTY) process.stdout.write('\x1b[?2004l');
        rl.close();
        process.exit(0);
      }
    }
  });

  const promptUser = (isContinuation = false) => {
    const modeBadge = chalk.gray(`[${config.permissionMode.toUpperCase()}]`);
    const promptText = isContinuation
      ? chalk.yellow('  ... > ')
      : chalk.bold.green(`\nUser ${modeBadge} > `);

    rl.question(promptText, async (input) => {
      const line = input;

      // Handle multiline continuation ending with \ or inside block
      if (line.endsWith('\\')) {
        multilineBuffer.push(line.slice(0, -1));
        promptUser(true);
        return;
      }

      if (multilineBuffer.length > 0) {
        multilineBuffer.push(line);
        const fullPrompt = multilineBuffer.join('\n').trim();
        multilineBuffer = [];

        if (fullPrompt) {
          await agent.processUserMessage(fullPrompt);
        }
        promptUser(false);
        return;
      }

      const trimmed = line.trim();
      if (!trimmed) {
        promptUser(false);
        return;
      }

      if (trimmed.startsWith('/')) {
        const slashRes = await handleSlashCommand(trimmed, config, agent);

        if (slashRes.shouldExit) {
          if (process.stdin.isTTY) process.stdout.write('\x1b[?2004l');
          rl.close();
          process.exit(0);
        }
        promptUser(false);
        return;
      }

      await agent.processUserMessage(trimmed);
      promptUser(false);
    });
  };

  promptUser(false);
}
