import assert from 'node:assert/strict';
import test from 'node:test';
import { dispatchArguments } from './cloud.mjs';

test('cloud dispatcher targets the fixed owner repository and publishes by default', () => {
  assert.deepEqual(dispatchArguments(['adler-v3', 'registered']), [
    'workflow', 'run', 'benchmark-cloud.yml', '--repo', 'laurenzpdm/monopoly-ki', '--ref', 'main',
    '--raw-field', 'policy=adler-v3', '--raw-field', 'version=registered',
    '--raw-field', 'profile=smoke', '--raw-field', 'publish=true'
  ]);
  assert.equal(dispatchArguments(['custom', 'v1', 'pilot', '--dry-run']).at(-1), 'publish=false');
});

test('cloud dispatcher rejects URLs and custom refs, flags, and profiles', () => {
  for (const args of [
    ['https://localhost/policy', 'v1'], ['custom', 'v1', '--ref', 'mine'],
    ['custom', 'v1', 'confirm'], ['custom', 'v1; gh api user'],
  ]) assert.throws(() => dispatchArguments(args), /Usage/);
});
