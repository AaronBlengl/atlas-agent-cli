import OpenAI from 'openai';
import chalk from 'chalk';
import path from 'path';
import { AtlasConfig } from '../config.js';
import { createAtlasClient } from './client.js';
import { buildSystemPrompt } from './prompt.js';
import { getOpenAITools, findTool, initializeTools } from '../tools/index.js';
import { ToolContext } from '../tools/types.js';
import { globalUsageTracker } from '../context/usage.js';
import { saveSession, SavedSession } from '../context/session.js';
import { SnapshotManager } from '../context/snapshot.js';
import { setTerminalTitle, TerminalSpinner } from '../ui/formatters.js';
import { AgentGuard } from '../context/guard.js';
import { sanitizeSecrets } from '../utils/masking.js';
import { sanitizeToolOutputForInjection } from '../utils/injection_guard.js';
import { SessionAggregate } from '../domain/session_aggregate.js';
import { globalEventBus } from '../domain/events.js';
import { defaultToolRegistry } from '../domain/services/tool_registry.js';

export class AgentLoop {
  private client: OpenAI;
  public config: AtlasConfig;
  public session: SessionAggregate;
  private confirmAction?: (msg: string) => Promise<boolean>;
  private initialized = false;
  public snapshotManager: SnapshotManager;
  public guard: AgentGuard;
  private abortController: AbortController | null = null;
  public isRunning = false;

  constructor(config: AtlasConfig, confirmAction?: (msg: string) => Promise<boolean>, sessionId?: string) {
    this.config = config;
    this.client = createAtlasClient(config);
    this.confirmAction = confirmAction;
    const sid = sessionId || `session_${Date.now()}`;
    this.session = new SessionAggregate(sid, config.model, config.cwd);
    this.snapshotManager = new SnapshotManager(sid);
    this.guard = new AgentGuard(config.maxCostUsd || undefined);
  }

  public get sessionId(): string {
    return this.session.id;
  }

  private async init() {
    if (this.initialized) return;
    await initializeTools();
    const systemPrompt = await buildSystemPrompt(this.config.cwd);

    if (this.session.getMessages().length === 0) {
      this.session.appendMessage({
        role: 'system',
        content: systemPrompt,
      });
    }
    this.initialized = true;
  }

  public cancelCurrentTurn() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    this.isRunning = false;
  }

  public async loadSessionMessages(savedMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[]) {
    this.session.clear();
    savedMessages.forEach((m) => this.session.appendMessage(m));
    this.initialized = true;
  }

  public async clearHistory() {
    this.session.clear();
    this.guard.resetHistory();
    await this.init();
    await this.persistSession();
  }

  public async compactHistory() {
    this.session.compactHistory();
    await this.persistSession();
  }

  private checkAutoCompactionNeeded(): boolean {
    const msgs = this.session.getMessages();
    if (msgs.length >= 30) return true;

    const estimatedChars = msgs.reduce((acc, m) => {
      const str = typeof m.content === 'string' ? m.content : JSON.stringify(m.content || '');
      return acc + str.length;
    }, 0);

    return estimatedChars > 160000;
  }

  public setModel(modelName: string) {
    this.config.model = modelName;
    this.session.model = modelName;
  }

  public async rewind(targetStepIndex: number) {
    const rewindRes = await this.snapshotManager.rewindToStep(targetStepIndex);
    this.session.rewindToStep(targetStepIndex);
    this.guard.resetHistory();
    await this.persistSession();
    return rewindRes;
  }

  private async persistSession() {
    const saved: SavedSession = {
      id: this.session.id,
      createdAt: this.session.createdAt,
      updatedAt: new Date().toISOString(),
      model: this.session.model,
      cwd: this.session.cwd,
      messages: this.session.getMessages(),
    };
    await saveSession(saved);
  }

  public async processUserMessage(userText: string): Promise<void> {
    await this.init();
    this.isRunning = true;

    // Check budget guard
    const budgetCheck = this.guard.isBudgetExceeded();
    if (budgetCheck.exceeded) {
      globalEventBus.publish({
        type: 'BudgetExceeded',
        timestamp: new Date().toISOString(),
        sessionId: this.sessionId,
        currentCost: budgetCheck.currentCost,
        limitUsd: budgetCheck.limit || 0,
      });

      console.log(chalk.bold.red(`\n[Budget Guard] Session cost limit ($${budgetCheck.limit?.toFixed(2)}) reached ($${budgetCheck.currentCost.toFixed(4)}). Task paused.`));
      if (this.confirmAction) {
        const approveMore = await this.confirmAction('Increase session cost limit and continue?');
        if (!approveMore) {
          this.isRunning = false;
          return;
        }
        this.guard.setMaxCost(budgetCheck.currentCost + 2.0);
        console.log(chalk.green(`[Budget Guard] Limit increased to $${(budgetCheck.currentCost + 2.0).toFixed(2)}`));
      } else {
        this.isRunning = false;
        return;
      }
    }

    if (this.checkAutoCompactionNeeded()) {
      console.log(chalk.yellow('\n[Auto-Compaction] Context threshold reached. Automatically compacting message history...'));
      await this.compactHistory();
    }

    const stepCount = this.session.startTurn(userText);
    await this.snapshotManager.setStep(stepCount);

    let continueLoop = true;
    while (continueLoop && this.isRunning) {
      continueLoop = await this.step();
    }

    this.session.completeTurn();
    await this.persistSession();
    this.isRunning = false;
    setTerminalTitle(`Atlas-Code [${this.config.permissionMode.toUpperCase()}]`);
  }

  private async createCompletionStream(activeModel: string) {
    this.abortController = new AbortController();
    return await this.client.chat.completions.create(
      {
        model: activeModel,
        messages: this.session.getMessages(),
        tools: getOpenAITools(),
        stream: true,
        stream_options: { include_usage: true },
      },
      { signal: this.abortController.signal }
    );
  }

  private async step(): Promise<boolean> {
    let activeModel = this.config.model;
    let attempts = 0;
    let responseStream: any = null;

    setTerminalTitle(`Atlas-Code [${this.config.permissionMode.toUpperCase()}] (Thinking...)`);
    const spinner = new TerminalSpinner('Atlas-Code is thinking...');
    spinner.start();

    while (attempts < 3) {
      try {
        attempts++;
        responseStream = await this.createCompletionStream(activeModel);
        break;
      } catch (err: any) {
        if (err.name === 'AbortError' || err.message?.includes('aborted')) {
          spinner.stop();
          console.log(chalk.yellow('\n[Turn Interrupted by User]'));
          return false;
        }

        const isRateLimit = err.status === 429;
        const isServerErr = err.status >= 500;
        const isForbiddenOrNotFound = err.status === 403 || err.status === 404;

        if ((isRateLimit || isServerErr || isForbiddenOrNotFound) && attempts < 3) {
          const fallbackModel = activeModel === 'deepseek-ai/deepseek-v3.2' ? 'deepseek-ai/deepseek-v4-flash' : 'deepseek-ai/deepseek-v3.2';
          const errMsg = err.error?.msg || err.message || 'Model not supported on Coding Plan';
          console.log(chalk.bold.yellow(`\n[API Warning ${err.status || ''}] Model "${activeModel}" unavailable: ${errMsg}. Falling back to "${fallbackModel}" (Attempt ${attempts}/3)...`));
          activeModel = fallbackModel;
          this.config.model = fallbackModel;
          this.session.model = fallbackModel;
          await new Promise((r) => setTimeout(r, 1000 * attempts));
        } else {
          spinner.stop();
          console.error(chalk.red(`\n[API Error ${err.status || ''}] ${err.error?.msg || err.message}`));
          if (err.error) console.error(chalk.red(`Details: ${JSON.stringify(err.error, null, 2)}`));
          return false;
        }
      }
    }

    try {
      let contentBuffer = '';
      const toolCallsMap: Record<number, { id: string; name: string; argsString: string }> = {};
      let firstTokenArrived = false;

      for await (const chunk of responseStream) {
        if (!this.isRunning) break;

        if (!firstTokenArrived) {
          spinner.stop();
          process.stdout.write(chalk.cyan('\nAtlas-Code > '));
          firstTokenArrived = true;
        }

        if (chunk.usage) {
          globalUsageTracker.recordUsage(
            chunk.usage.prompt_tokens || 0,
            chunk.usage.completion_tokens || 0
          );
        }

        const delta = chunk.choices[0]?.delta;

        if (delta?.content) {
          contentBuffer += delta.content;
          process.stdout.write(delta.content);
        }

        if (delta?.tool_calls) {
          for (const tc of delta.tool_calls) {
            const index = tc.index;
            if (!toolCallsMap[index]) {
              toolCallsMap[index] = {
                id: tc.id || '',
                name: tc.function?.name || '',
                argsString: tc.function?.arguments || '',
              };
            } else {
              if (tc.id) toolCallsMap[index].id = tc.id;
              if (tc.function?.name) toolCallsMap[index].name += tc.function.name;
              if (tc.function?.arguments) toolCallsMap[index].argsString += tc.function.arguments;
            }
          }
        }
      }

      if (!firstTokenArrived) {
        spinner.stop();
      }
      process.stdout.write('\n');

      if (!this.isRunning) {
        return false;
      }

      const toolCallsList = Object.values(toolCallsMap);

      if (toolCallsList.length > 0) {
        this.session.appendMessage({
          role: 'assistant',
          content: contentBuffer || undefined,
          tool_calls: toolCallsList.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: {
              name: tc.name,
              arguments: tc.argsString,
            },
          })),
        });

        for (const tc of toolCallsList) {
          if (!this.isRunning) break;

          const loopWarn = this.guard.recordToolCall(tc.name, tc.argsString);
          if (loopWarn.isLooping) {
            console.log(chalk.bold.red(`\n[Loop Warning] ${loopWarn.message}`));
            if (this.confirmAction) {
              const continueLoopAnyway = await this.confirmAction('Repeated tool loop detected. Continue execution anyway?');
              if (!continueLoopAnyway) return false;
            }
          }

          setTerminalTitle(`Atlas-Code [${this.config.permissionMode.toUpperCase()}] (Running: ${tc.name})`);
          const toolSpinner = new TerminalSpinner(`Executing tool: ${tc.name}...`);
          toolSpinner.start();

          let parsedArgs: any = {};
          try {
            parsedArgs = JSON.parse(tc.argsString || '{}');
          } catch {
            // failed json
          }

          if ((tc.name === 'write_file' || tc.name === 'edit_file') && parsedArgs.path) {
            const fullPath = path.isAbsolute(parsedArgs.path)
              ? parsedArgs.path
              : path.resolve(this.config.cwd, parsedArgs.path);
            await this.snapshotManager.takeSnapshot(fullPath);

            globalEventBus.publish({
              type: 'FileMutation',
              timestamp: new Date().toISOString(),
              sessionId: this.sessionId,
              filePath: fullPath,
              operation: tc.name === 'write_file' ? 'write' : 'edit',
            });
          }

          const toolContext: ToolContext = {
            config: this.config,
            confirmAction: this.confirmAction,
          };
          const res = await defaultToolRegistry.executeTool(tc.name, parsedArgs, toolContext);
          toolSpinner.stop();
          const success = res.success;
          const maskedOutput = sanitizeSecrets(res.output);
          const toolResultText = sanitizeToolOutputForInjection(tc.name, maskedOutput);

          console.log(chalk.yellow(`\n[Tool Call: ${tc.name}]`));
          if (res.success) {
            console.log(chalk.green(`[Tool Output]\n${maskedOutput}`));
          } else {
            console.log(chalk.red(`[Tool Error]\n${maskedOutput}`));
          }

          globalEventBus.publish({
            type: 'ToolExecuted',
            timestamp: new Date().toISOString(),
            sessionId: this.sessionId,
            toolName: tc.name,
            args: parsedArgs,
            success,
            output: toolResultText,
          });

          this.session.appendMessage({
            role: 'tool',
            tool_call_id: tc.id,
            content: toolResultText,
          });
        }

        return true;
      } else {
        if (contentBuffer) {
          this.session.appendMessage({
            role: 'assistant',
            content: contentBuffer,
          });
        }
        return false;
      }
    } catch (err: any) {
      if (err.name === 'AbortError' || err.message?.includes('aborted')) {
        console.log(chalk.yellow('\n[Turn Interrupted by User]'));
        return false;
      }
      console.error(chalk.red(`\n[API Error ${err.status || ''}] ${err.message}`));
      if (err.error) {
        console.error(chalk.red(`Details: ${JSON.stringify(err.error, null, 2)}`));
      }
      return false;
    }
  }
}
