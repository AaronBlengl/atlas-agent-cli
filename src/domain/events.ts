import EventEmitter from 'events';

export type AtlasEventType =
  | 'TurnStarted'
  | 'ToolExecutionRequested'
  | 'ToolExecuted'
  | 'BudgetExceeded'
  | 'FileMutation'
  | 'TurnCompleted';

export interface BaseDomainEvent {
  type: AtlasEventType;
  timestamp: string;
  sessionId: string;
}

export interface TurnStartedEvent extends BaseDomainEvent {
  type: 'TurnStarted';
  stepCount: number;
  userPrompt: string;
}

export interface ToolExecutedEvent extends BaseDomainEvent {
  type: 'ToolExecuted';
  toolName: string;
  args: any;
  success: boolean;
  output: string;
}

export interface BudgetExceededEvent extends BaseDomainEvent {
  type: 'BudgetExceeded';
  currentCost: number;
  limitUsd: number;
}

export interface FileMutationEvent extends BaseDomainEvent {
  type: 'FileMutation';
  filePath: string;
  operation: 'write' | 'edit';
}

export interface TurnCompletedEvent extends BaseDomainEvent {
  type: 'TurnCompleted';
  stepCount: number;
}

export type AtlasDomainEvent =
  | TurnStartedEvent
  | ToolExecutedEvent
  | BudgetExceededEvent
  | FileMutationEvent
  | TurnCompletedEvent;

class DomainEventBus extends EventEmitter {
  public publish(event: AtlasDomainEvent) {
    this.emit(event.type, event);
    this.emit('*', event);
  }

  public subscribe<T extends AtlasDomainEvent>(
    eventType: AtlasEventType | '*',
    handler: (event: T) => void
  ) {
    this.on(eventType, handler as any);
  }
}

export const globalEventBus = new DomainEventBus();
