// Bygger testudgaven af sitet i dist-test/ med testkroge slået til (NOCLOUDKIT_TEST_HOOKS=1, se astro.config.ts).
// Bruges kun af e2e-tests, der skal slå Pro-salget til. Produktionsbyggeriet (npm run build) har ingen kroge.
import { spawnSync } from 'node:child_process';

const result = spawnSync('npx', ['astro', 'build'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, NOCLOUDKIT_TEST_HOOKS: '1' },
});
process.exit(result.status ?? 1);
