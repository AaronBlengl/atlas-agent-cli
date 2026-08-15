import chalk from 'chalk';

export interface BackgroundTaskInfo {
  id: string;
  role: string;
  prompt: string;
  status: 'running' | 'completed' | 'failed';
  startedAt: string;
  output?: string;
}

export class TaskManager {
  private tasks: Map<string, BackgroundTaskInfo> = new Map();
  private nextId = 1;

  public runTask(
    role: string,
    prompt: string,
    executeFn: () => Promise<string>
  ): string {
    const id = `task-${this.nextId++}`;
    const info: BackgroundTaskInfo = {
      id,
      role,
      prompt,
      status: 'running',
      startedAt: new Date().toISOString(),
    };
    this.tasks.set(id, info);

    // Run asynchronously in background without blocking caller
    Promise.resolve().then(async () => {
      try {
        const result = await executeFn();
        info.status = 'completed';
        info.output = result;
        console.log(chalk.bold.green(`\n\n[Background Subagent ${id} (${role}) Completed]`));
      } catch (err: any) {
        info.status = 'failed';
        info.output = err.message;
        console.log(chalk.bold.red(`\n\n[Background Subagent ${id} (${role}) Failed: ${err.message}]`));
      }
    });

    return id;
  }

  public listTasks(): BackgroundTaskInfo[] {
    return Array.from(this.tasks.values());
  }

  public getTask(id: string): BackgroundTaskInfo | undefined {
    return this.tasks.get(id);
  }
}

export const globalTaskManager = new TaskManager();
