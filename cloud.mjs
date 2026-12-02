import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const repository = 'laurenzpdm/monopoly-ki';
const workflow = 'benchmark-cloud.yml';
const policyId = /^[a-z0-9][a-z0-9-]{0,31}$/;
const versionId = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,48}$/;
const USAGE = 'Usage: npm run cloud -- POLICY VERSION [smoke|pilot] [--dry-run]';

export function dispatchArguments([policy, version, ...options]) {
  const dryRun = options.at(-1) === '--dry-run';
  if (dryRun) options.pop();
  const profile = options[0] ?? 'smoke';
  if (!policyId.test(policy ?? '') || !versionId.test(version ?? '') ||
      !['smoke', 'pilot'].includes(profile) || options.length > 1) throw new Error(USAGE);
  return ['workflow', 'run', workflow, '--repo', repository, '--ref', 'main',
    '--raw-field', `policy=${policy}`, '--raw-field', `version=${version}`,
    '--raw-field', `profile=${profile}`, '--raw-field', `publish=${!dryRun}`];
}

export async function dispatch(args) {
  const command = dispatchArguments(args);
  const env = { ...process.env };
  delete env.ADLER_SITES_SERVICE_BEARER;
  delete env.ADLER_SITES_PUBLISH_KEY;
  return new Promise((resolveExit, reject) => {
    const child = spawn('gh', command, { stdio: 'inherit', env });
    child.once('error', error => reject(error.code === 'ENOENT' ? new Error('Install and authenticate GitHub CLI (gh).') : error));
    child.once('close', code => resolveExit(code ?? 1));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = await dispatch(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
