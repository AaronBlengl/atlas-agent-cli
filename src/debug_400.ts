import { getOpenAITools, initializeTools } from './tools/index.js';

async function testToolsSchema() {
  await initializeTools();
  const tools = getOpenAITools();
  console.log('Total tools count:', tools.length);
  for (const t of tools) {
    const fn = t.function;
    if (!fn.name || typeof fn.name !== 'string') {
      console.error('Invalid tool name:', fn);
    }
    if (!fn.parameters || fn.parameters.type !== 'object') {
      console.error('Invalid tool parameters type:', fn.name, fn.parameters);
    }
    // Check for $schema or unsupported keywords
    const str = JSON.stringify(fn.parameters);
    if (str.includes('$schema')) {
      console.warn('Tool schema has $schema keyword (causes 400 in some APIs):', fn.name);
    }
  }
  console.log('Tool Schemas Sample:', JSON.stringify(tools[0], null, 2));
}

testToolsSchema();
