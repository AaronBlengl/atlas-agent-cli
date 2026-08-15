import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { globalEventBus, AtlasDomainEvent } from '../events.js';

export class AuditLogService {
  private auditFilePath: string;

  constructor(customPath?: string) {
    this.auditFilePath = customPath || path.join(os.homedir(), '.atlascode', 'audit.jsonl');
    this.initSubscriptions();
  }

  private async ensureDir() {
    await fs.mkdir(path.dirname(this.auditFilePath), { recursive: true });
  }

  private initSubscriptions() {
    globalEventBus.subscribe('*', (event: AtlasDomainEvent) => {
      this.writeAuditEvent(event).catch(() => {
        // ignore background write error
      });
    });
  }

  public async writeAuditEvent(event: AtlasDomainEvent): Promise<void> {
    await this.ensureDir();
    const line = JSON.stringify(event) + '\n';
    await fs.appendFile(this.auditFilePath, line, 'utf-8');
  }
}

export const defaultAuditLogService = new AuditLogService();
