import { globalUsageTracker } from './usage.js';
import { CostUsd } from '../domain/values.js';

export interface LoopWarning {
  isLooping: boolean;
  toolName?: string;
  count?: number;
  message?: string;
}

export class AgentGuard {
  public maxCostUsd: number | null = null; // null = unlimited
  private toolCallHistory: string[] = [];

  constructor(maxCostUsd?: number) {
    if (maxCostUsd && maxCostUsd > 0) {
      this.maxCostUsd = maxCostUsd;
    }
  }

  public setMaxCost(limit: number | null) {
    this.maxCostUsd = limit;
  }

  public isBudgetExceeded(): { exceeded: boolean; currentCost: number; limit: number | null } {
    const currentCostNum = globalUsageTracker.getStats().estimatedCostUsd;
    const currentCost = new CostUsd(currentCostNum);

    if (this.maxCostUsd !== null) {
      const limit = new CostUsd(this.maxCostUsd);
      if (currentCost.isGreaterThanOrEqual(limit)) {
        return { exceeded: true, currentCost: currentCost.value, limit: limit.value };
      }
    }
    return { exceeded: false, currentCost: currentCost.value, limit: this.maxCostUsd };
  }

  public recordToolCall(name: string, argsString: string): LoopWarning {
    const signature = `${name}:${argsString.trim()}`;
    this.toolCallHistory.push(signature);

    if (this.toolCallHistory.length >= 3) {
      const last3 = this.toolCallHistory.slice(-3);
      if (last3[0] === last3[1] && last3[1] === last3[2]) {
        return {
          isLooping: true,
          toolName: name,
          count: 3,
          message: `Detected repeating tool loop: ${name} executed 3 times with identical parameters. Consider using /rewind to step back.`,
        };
      }
    }

    return { isLooping: false };
  }

  public resetHistory() {
    this.toolCallHistory = [];
  }
}
