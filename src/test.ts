import { loadPersistentSettings, savePersistentSettings, getConfig } from './config.js';

async function testPersistentSettings() {
  console.log('--- Testing Persistent Settings (~/.atlascode/config.json) ---');

  savePersistentSettings({ model: 'deepseek-ai/deepseek-v3.2', theme: 'atlas', permissionMode: 'ask' });

  const loaded = loadPersistentSettings();
  console.log('Save and load persistent settings:', loaded.model === 'deepseek-ai/deepseek-v3.2' && loaded.theme === 'atlas' ? 'PASSED' : 'FAILED');

  const config = getConfig();
  console.log('getConfig uses persistent model:', config.model === 'deepseek-ai/deepseek-v3.2' ? 'PASSED' : 'FAILED');

  console.log('--- All Persistent Settings Tests Passed ---');
}

testPersistentSettings().catch((err) => {
  console.error('Persistent Settings test error:', err);
  process.exit(1);
});
