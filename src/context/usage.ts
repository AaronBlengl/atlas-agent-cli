export interface UsageStats {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export class UsageTracker {
  private stats: UsageStats = {
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
  };

  // Pricing per 1k tokens (default estimated rate: $0.0005 input / $0.0015 output)
  public recordUsage(prompt: number, completion: number) {
    this.stats.promptTokens += prompt;
    this.stats.completionTokens += completion;
    this.stats.totalTokens += prompt + completion;

    const inputCost = (prompt / 1000) * 0.0005;
    const outputCost = (completion / 1000) * 0.0015;
    this.stats.estimatedCostUsd += inputCost + outputCost;
  }

  public getStats(): UsageStats {
    return { ...this.stats };
  }

  public reset() {
    this.stats = {
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
    };
  }
}

export const globalUsageTracker = new UsageTracker();
