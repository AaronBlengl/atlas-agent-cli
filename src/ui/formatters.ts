import chalk from 'chalk';

export function setTerminalTitle(title: string) {
  if (process.stdout.isTTY) {
    process.stdout.write(`\x1b]0;${title}\x07`);
  }
}

export function printBanner(version: string, model: string) {
  console.log(chalk.bold.cyan('\n  ============================================='));
  console.log(chalk.bold.cyan('  ===       AtlasCloud.ai Agent Harness     ==='));
  console.log(chalk.bold.cyan(`  ===           Version ${version}             ===`));
  console.log(chalk.bold.cyan('  =============================================\n'));
  console.log(chalk.gray(`  Model: ${chalk.yellow(model)} | Permission: Shift+Tab | Slash: /help\n`));
}

export function formatDiff(diffText: string): string {
  const lines = diffText.split('\n');
  return lines
    .map((line) => {
      if (line.startsWith('+') && !line.startsWith('+++')) {
        return chalk.green(line);
      }
      if (line.startsWith('-') && !line.startsWith('---')) {
        return chalk.red(line);
      }
      if (line.startsWith('@@')) {
        return chalk.cyan(line);
      }
      return line;
    })
    .join('\n');
}

export function formatTerminalMarkdown(text: string): string {
  if (!text) return text;

  // Highlight markdown code blocks ```lang ... ```
  const codeBlockRegex = /```([a-zA-Z0-9]*)\n([\s\S]*?)```/g;

  return text.replace(codeBlockRegex, (_match, lang, code) => {
    const langBadge = lang ? chalk.bold.bgCyan.black(` ${lang.toUpperCase()} `) : chalk.bold.bgGray.white(' CODE ');
    const borderTop = chalk.gray(`┌── ${langBadge} ──────────────────────────────────`);
    const borderBottom = chalk.gray('└──────────────────────────────────────────────');

    const formattedCode = code
      .trimEnd()
      .split('\n')
      .map((l: string) => `│ ${chalk.yellow(l)}`)
      .join('\n');

    return `\n${borderTop}\n${formattedCode}\n${borderBottom}\n`;
  });
}

export class TerminalSpinner {
  private timer: NodeJS.Timeout | null = null;
  private frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
  private current = 0;
  private message: string;

  constructor(message: string) {
    this.message = message;
  }

  public start() {
    if (this.timer) return;
    process.stdout.write('\x1b[?25l'); // Hide cursor
    this.timer = setInterval(() => {
      process.stdout.write(`\r${chalk.cyan(this.frames[this.current])} ${chalk.gray(this.message)}`);
      this.current = (this.current + 1) % this.frames.length;
    }, 80);
  }

  public stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      process.stdout.write('\r\x1b[K'); // Clear line
      process.stdout.write('\x1b[?25h'); // Show cursor
    }
  }
}
