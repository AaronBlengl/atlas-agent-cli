const SECRET_PATTERNS = [
  { pattern: /AIzaSy[A-Za-z0-9_-]{33}/g, replacement: '[REDACTED_GEMINI_KEY]' },
  { pattern: /sk-[A-Za-z0-9_-]{20,}/g, replacement: '[REDACTED_API_KEY]' },
  { pattern: /ghp_[A-Za-z0-9]{36}/g, replacement: '[REDACTED_GITHUB_TOKEN]' },
  { pattern: /-----BEGIN [A-Z ]+ PRIVATE KEY-----[\s\S]*?-----END [A-Z ]+ PRIVATE KEY-----/g, replacement: '[REDACTED_PRIVATE_KEY]' },
  { pattern: /(PASSWORD|SECRET|TOKEN|API_KEY|PRIVATE_KEY)\s*=\s*['"]?[^'"\s]+['"]?/gi, replacement: '$1=[REDACTED_SECRET]' },
];

export function sanitizeSecrets(text: string): string {
  if (!text) return text;
  let sanitized = text;

  for (const { pattern, replacement } of SECRET_PATTERNS) {
    sanitized = sanitized.replace(pattern, replacement);
  }

  return sanitized;
}
