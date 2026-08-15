import OpenAI from 'openai';
import { globalEventBus, TurnStartedEvent, TurnCompletedEvent } from './events.js';

export class SessionAggregate {
  public readonly id: string;
  public readonly createdAt: string;
  private updatedAt: string;
  public model: string;
  public cwd: string;
  private messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];
  private stepCount = 0;

  constructor(id: string, model: string, cwd: string) {
    this.id = id;
    this.model = model;
    this.cwd = cwd;
    this.createdAt = new Date().toISOString();
    this.updatedAt = this.createdAt;
  }

  public getMessages(): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
    return [...this.messages];
  }

  public getStepCount(): number {
    return this.stepCount;
  }

  public startTurn(prompt: string): number {
    this.stepCount++;
    this.updatedAt = new Date().toISOString();
    this.messages.push({ role: 'user', content: prompt });

    const event: TurnStartedEvent = {
      type: 'TurnStarted',
      timestamp: this.updatedAt,
      sessionId: this.id,
      stepCount: this.stepCount,
      userPrompt: prompt,
    };
    globalEventBus.publish(event);

    return this.stepCount;
  }

  public appendMessage(msg: OpenAI.Chat.Completions.ChatCompletionMessageParam) {
    this.messages.push(msg);
    this.updatedAt = new Date().toISOString();
  }

  public completeTurn() {
    this.updatedAt = new Date().toISOString();
    const event: TurnCompletedEvent = {
      type: 'TurnCompleted',
      timestamp: this.updatedAt,
      sessionId: this.id,
      stepCount: this.stepCount,
    };
    globalEventBus.publish(event);
  }

  public compactHistory() {
    if (this.messages.length <= 4) return;
    const systemMsg = this.messages[0];
    const recentMsgs = this.messages.slice(-6);

    const summaryText = `Conversation history automatically compacted by Domain Aggregate. Summary of previous ${this.messages.length - 7} messages retained.`;
    this.messages = [
      systemMsg,
      { role: 'system', content: summaryText },
      ...recentMsgs,
    ];
    this.updatedAt = new Date().toISOString();
  }

  public rewindToStep(targetStep: number) {
    this.messages = this.messages.slice(0, targetStep + 1);
    this.updatedAt = new Date().toISOString();
  }

  public clear() {
    const systemMsg = this.messages.find((m) => m.role === 'system');
    this.messages = systemMsg ? [systemMsg] : [];
    this.stepCount = 0;
    this.updatedAt = new Date().toISOString();
  }
}
