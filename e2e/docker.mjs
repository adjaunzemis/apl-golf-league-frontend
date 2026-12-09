// Runs the Playwright tests inside the official Playwright image, so local
// screenshots render exactly like CI's (Linux fonts and anti-aliasing).
// Arguments are passed to `playwright test`, e.g.
//   npm run e2e -- --update-snapshots
//   npm run e2e -- -g "golfer home"
//
// `--build` (first, as `npm run e2e` passes it) builds the e2e configuration
// first. The build runs from here rather than as `npm run e2e:build && …` in
// package.json: on Windows, cmd.exe then caret-escapes the arguments after
// `&&`, so `-g "golfer home"` arrived as `^golfer^ home^` (#348).
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
if (args[0] === '--build') {
  args.shift();
  // No user arguments go through this shell; it's only there to find `npx` on Windows
  const build = spawnSync('npx', ['ng', 'build', '--configuration=e2e'], {
    stdio: 'inherit',
    shell: true,
  });
  if (build.status !== 0) {
    process.exit(build.status ?? 1);
  }
}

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
    ...args,
  ],
  { stdio: 'inherit' },
);

if (result.error) {
  console.error(`Couldn't run Docker (${result.error.message}). Is Docker Desktop running?`);
  process.exit(1);
}
process.exit(result.status ?? 1);
