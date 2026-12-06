// Runs the Playwright tests inside the official Playwright image, so local
// screenshots render exactly like CI's (Linux fonts and anti-aliasing).
// Arguments are passed to `playwright test`, e.g.
//   npm run e2e -- --update-snapshots
//   npm run e2e -- -g "golfer home"
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const version = pkg.devDependencies['@playwright/test'];
const image = `mcr.microsoft.com/playwright:v${version}-noble`;

const result = spawnSync(
  'docker',
  [
    'run',
    '--rm',
    '--ipc=host',
    '-v',
    `${process.cwd()}:/work`,
    '-w',
    '/work',
    image,
    'npx',
    'playwright',
    'test',
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' },
);

if (result.error) {
  console.error(`Couldn't run Docker (${result.error.message}). Is Docker Desktop running?`);
  process.exit(1);
}
process.exit(result.status ?? 1);
