import path from 'path';

const PROTECTED_FILE_PATTERNS = [
  /\.env(\..+)?$/i,
  /id_rsa/i,
  /id_ed25519/i,
  /\.pem$/i,
  /\.key$/i,
  /\.aws\/credentials/i,
  /\.kube\/config/i,
  /shadow$/i,
  /htpasswd$/i,
];

export function isFileProtected(filePath: string): { protected: boolean; reason?: string } {
  const normalized = path.normalize(filePath);
  const baseName = path.basename(normalized);

  for (const pattern of PROTECTED_FILE_PATTERNS) {
    if (pattern.test(normalized) || pattern.test(baseName)) {
      return {
        protected: true,
        reason: `Access blocked by Security Guard: File "${baseName}" contains sensitive credentials or private keys.`,
      };
    }
  }

  return { protected: false };
}
