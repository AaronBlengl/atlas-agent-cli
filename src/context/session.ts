import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import OpenAI from 'openai';

export interface SavedSession {
  id: string;
  createdAt: string;
  updatedAt: string;
  model: string;
  cwd: string;
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[];
}

const sessionsDir = path.join(os.homedir(), '.atlascode', 'sessions');

export async function ensureSessionDir() {
  await fs.mkdir(sessionsDir, { recursive: true });
}

export async function saveSession(session: SavedSession): Promise<void> {
  await ensureSessionDir();
  const filePath = path.join(sessionsDir, `${session.id}.json`);
  session.updatedAt = new Date().toISOString();
  await fs.writeFile(filePath, JSON.stringify(session, null, 2), 'utf-8');
}

export async function loadSession(sessionId: string): Promise<SavedSession | null> {
  await ensureSessionDir();
  const filePath = path.join(sessionsDir, `${sessionId}.json`);
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function listSessions(): Promise<SavedSession[]> {
  await ensureSessionDir();
  try {
    const files = await fs.readdir(sessionsDir);
    const sessions: SavedSession[] = [];
    for (const f of files) {
      if (f.endsWith('.json')) {
        try {
          const raw = await fs.readFile(path.join(sessionsDir, f), 'utf-8');
          sessions.push(JSON.parse(raw));
        } catch {
          // ignore corrupted session file
        }
      }
    }
    return sessions.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  } catch {
    return [];
  }
}

export async function searchSessions(query: string): Promise<SavedSession[]> {
  const all = await listSessions();
  const q = query.toLowerCase();

  return all.filter((session) => {
    if (session.id.toLowerCase().includes(q) || session.cwd.toLowerCase().includes(q) || session.model.toLowerCase().includes(q)) {
      return true;
    }
    const messageMatch = session.messages.some((msg) => {
      const contentStr = typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content || '');
      return contentStr.toLowerCase().includes(q);
    });
    return messageMatch;
  });
}
