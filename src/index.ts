import { Command } from 'commander';
import { getConfig } from './config.js';
import { startRepl } from './ui/repl.js';

const program = new Command();

program
  .name('atlas-code')
  .description('AtlasCloud.ai Terminal Coding Agent Harness')
  .version('1.0.0')
  .option('-k, --api-key <key>', 'AtlasCloud API Key')
  .option('-m, --model <model>', 'AtlasCloud Model Name', 'atlas-code-pro-v1')
  .option('-u, --url <url>', 'Base API URL', 'https://api.atlascloud.ai/v1')
  .option('-y, --yolo', 'Auto-approve shell commands without prompt', false)
  .option('-r, --resume [session-id]', 'Resume a previous session by ID or search query')
  .option('-c, --max-cost <usd>', 'Set maximum cost limit in USD for this session (e.g. 2.50)')
  .argument('[prompt...]', 'Initial user prompt to run')
  .action(async (promptParts: string[], options: any) => {
    const initialPrompt = promptParts.join(' ').trim();
    const maxCost = options.maxCost ? parseFloat(options.maxCost) : undefined;
    const config = getConfig({
      apiKey: options.apiKey,
      model: options.model,
      baseUrl: options.url,
      autoApprove: options.yolo,
      maxCostUsd: maxCost,
    });

    const resumeId = typeof options.resume === 'string' ? options.resume : undefined;
    await startRepl(config, initialPrompt || undefined, resumeId);
  });

program.parse(process.argv);
