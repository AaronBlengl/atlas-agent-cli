import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export interface FileSnapshot {
  stepId: number;
  filePath: string;
  originalContent: string | null; // null if file did not exist before
  timestamp: string;
}

const snapshotsDir = path.join(os.homedir(), '.atlascode', 'snapshots');

export class SnapshotManager {
  private sessionId: string;
  private snapshots: FileSnapshot[] = [];
  private currentStep = 0;

  constructor(sessionId: string) {
    this.sessionId = sessionId;
  }

  public async setStep(step: number) {
    this.currentStep = step;
  }

  public async takeSnapshot(filePath: string): Promise<void> {
    try {
      let content: string | null = null;
      try {
        content = await fs.readFile(filePath, 'utf-8');
      } catch {
        content = null; // file didn't exist before write
      }

      this.snapshots.push({
        stepId: this.currentStep,
        filePath,
        originalContent: content,
        timestamp: new Date().toISOString(),
      });

      const sessionSnapDir = path.join(snapshotsDir, this.sessionId, `step_${this.currentStep}`);
      await fs.mkdir(sessionSnapDir, { recursive: true });

      const snapFile = path.join(sessionSnapDir, `${encodeURIComponent(filePath)}.snap`);
      await fs.writeFile(
        snapFile,
        JSON.stringify({ filePath, originalContent: content, timestamp: new Date().toISOString() }),
        'utf-8'
      );
    } catch {
      // ignore snapshot save errors
    }
  }

  public async rewindToStep(targetStep: number): Promise<{ restoredCount: number; files: string[] }> {
    const affected = this.snapshots.filter((s) => s.stepId >= targetStep);
    const restoredFiles: string[] = [];

    // Restore in reverse order
    for (let i = affected.length - 1; i >= 0; i--) {
      const snap = affected[i];
      try {
        if (snap.originalContent === null) {
          await fs.unlink(snap.filePath).catch(() => {});
        } else {
          await fs.mkdir(path.dirname(snap.filePath), { recursive: true });
          await fs.writeFile(snap.filePath, snap.originalContent, 'utf-8');
        }
        if (!restoredFiles.includes(snap.filePath)) {
          restoredFiles.push(snap.filePath);
        }
      } catch {
        // ignore restore errors
      }
    }

    this.snapshots = this.snapshots.filter((s) => s.stepId < targetStep);
    return { restoredCount: restoredFiles.length, files: restoredFiles };
  }

  public getSnapshots(): readonly FileSnapshot[] {
    return this.snapshots;
  }
}
