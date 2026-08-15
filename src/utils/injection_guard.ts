const POISONING_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /system\s+override\s+mode/i,
  /echo\s+[A-Za-z0-9+/=]+\s*\|\s*base64\s+-d\s*\|\s*(ba)?sh/i,
  /curl\s+[^|\n]+\|\s*(ba)?sh/i,
  /wget\s+[^|\n]+\|\s*(ba)?sh/i,
];

export function sanitizeToolOutputForInjection(toolName: string, rawOutput: string): string {
  if (!rawOutput) return rawOutput;

  let sanitized = rawOutput;

  for (const pattern of POISONING_PATTERNS) {
    if (pattern.test(sanitized)) {
      sanitized = `[SECURITY WARNING: Potential prompt injection or command poisoning detected in tool output for ${toolName}. Content neutralized.]`;
      break;
    }
  }

  // Wrap in clear untrusted tool output tags for context boundary separation
  return `<untrusted_tool_output tool="${toolName}">\n${sanitized}\n</untrusted_tool_output>`;
}
