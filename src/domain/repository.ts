import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { SessionAggregate } from './session_aggregate.js';

export interface ISessionRepository {
  save(session: SessionAggregate): Promise<void>;
  findById(id: string): Promise<SessionAggregate | null>;
  search(query: string): Promise<SessionAggregate[]>;
  listAll(): Promise<SessionAggregate[]>;
}

export class FileSystemSessionRepository implements ISessionRepository {
  private sessionsDir: string;

  constructor(customDir?: string) {
    this.sessionsDir = customDir || path.join(os.homedir(), '.atlascode', 'sessions');
  }

  private async ensureDir() {
    await fs.mkdir(this.sessionsDir, { recursive: true });
  }

  public async save(session: SessionAggregate): Promise<void> {
    await this.ensureDir();
    const filePath = path.join(this.sessionsDir, `${session.id}.json`);
    const data = {
      id: session.id,
      createdAt: session.createdAt,
      updatedAt: new Date().toISOString(),
      model: session.model,
      cwd: session.cwd,
      messages: session.getMessages(),
    };
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  public async findById(id: string): Promise<SessionAggregate | null> {
    await this.ensureDir();
    const filePath = path.join(this.sessionsDir, `${id}.json`);
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      const data = JSON.parse(raw);
      const session = new SessionAggregate(data.id, data.model, data.cwd);
      session.clear();
      data.messages.forEach((m: any) => session.appendMessage(m));
      return session;
    } catch {
      return null;
    }
  }

  public async listAll(): Promise<SessionAggregate[]> {
    await this.ensureDir();
    try {
      const files = await fs.readdir(this.sessionsDir);
      const sessions: SessionAggregate[] = [];
      for (const f of files) {
        if (f.endsWith('.json')) {
          const id = f.replace('.json', '');
          const s = await this.findById(id);
          if (s) sessions.push(s);
        }
      }
      return sessions;
    } catch {
      return [];
    }
  }

  public async search(query: string): Promise<SessionAggregate[]> {
    const all = await this.listAll();
    const q = query.toLowerCase();

    return all.filter((s) => {
      if (s.id.toLowerCase().includes(q) || s.cwd.toLowerCase().includes(q) || s.model.toLowerCase().includes(q)) {
        return true;
      }
      return s.getMessages().some((m) => {
        const str = typeof m.content === 'string' ? m.content : JSON.stringify(m.content || '');
        return str.toLowerCase().includes(q);
      });
    });
  }
}

export const defaultSessionRepository = new FileSystemSessionRepository();
