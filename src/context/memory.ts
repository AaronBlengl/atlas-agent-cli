import fs from 'fs/promises';
import path from 'path';

export async function loadWorkspaceMemory(cwd: string): Promise<string | null> {
  const fileNames = ['ATLAS.md', 'CLAUDE.md', '.atlascode/instructions.md'];

  for (const fileName of fileNames) {
    const fullPath = path.join(cwd, fileName);
    try {
      const content = await fs.readFile(fullPath, 'utf-8');
      if (content.trim()) {
        return `[Project Instructions from ${fileName}]\n${content.trim()}`;
      }
    } catch {
      // file not found or unreadable, check next
    }
  }

  return null;
}
