import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const USAGE = 'Usage: npm run benchmark -- ENGINE_DIRECTORY run|compare [benchmark arguments]';

export async function benchmark([engineDirectory, command, ...args], env = process.env) {
  if (!engineDirectory || !['run', 'compare'].includes(command)) {
    throw new Error(USAGE);
  }
  const engine = resolve(engineDirectory);
  const cli = join(engine, 'dist', 'node', 'cli.js');
  try {
    await access(cli);
  } catch {
    throw new Error('Benchmark engine build missing. Run npm ci and npm run build:node in your authorized engine checkout.');
  }
  const engineEnvironment = { ...env };
  delete engineEnvironment.ADLER_SITES_SERVICE_BEARER;
  delete engineEnvironment.ADLER_SITES_PUBLISH_KEY;
  return new Promise((resolveExit, reject) => {
    const child = spawn(process.execPath, [cli, command, ...args], { stdio: 'inherit', env: engineEnvironment });
    child.once('error', reject);
    child.once('close', code => resolveExit(code ?? 1));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await benchmark(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
