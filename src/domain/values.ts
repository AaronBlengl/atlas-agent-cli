import path from 'path';

export class CostUsd {
  public readonly value: number;

  constructor(amount: number) {
    if (isNaN(amount) || amount < 0) {
      throw new Error(`Invalid CostUsd value: ${amount}. Must be non-negative.`);
    }
    this.value = Math.round(amount * 100000) / 100000; // 5 decimal precision
  }

  public format(): string {
    return `$${this.value.toFixed(2)}`;
  }

  public add(other: CostUsd): CostUsd {
    return new CostUsd(this.value + other.value);
  }

  public isGreaterThanOrEqual(other: CostUsd): boolean {
    return this.value >= other.value;
  }
}

export class StepIndex {
  public readonly value: number;

  constructor(step: number) {
    if (!Number.isInteger(step) || step < 1) {
      throw new Error(`Invalid StepIndex: ${step}. Must be positive integer >= 1.`);
    }
    this.value = step;
  }

  public next(): StepIndex {
    return new StepIndex(this.value + 1);
  }
}

export class WorkspacePath {
  public readonly absolutePath: string;

  constructor(inputPath: string, workspaceRoot: string) {
    const resolved = path.isAbsolute(inputPath)
      ? path.normalize(inputPath)
      : path.resolve(workspaceRoot, inputPath);

    const relative = path.relative(workspaceRoot, resolved);

    if (relative.startsWith('..') && !relative.startsWith('.')) {
      throw new Error(`WorkspacePath Error: Path "${inputPath}" escapes workspace boundary (${workspaceRoot}).`);
    }

    this.absolutePath = resolved;
  }

  public getRelativePath(workspaceRoot: string): string {
    return path.relative(workspaceRoot, this.absolutePath);
  }
}
