import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { benchmark } from './benchmark.mjs';
import { samplePolicy } from './example-policy.mjs';
import { probe } from './probe.mjs';

async function endpoint(t, server) {
  t.after(() => new Promise(resolve => server.close(resolve)));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

test('probe exercises a real sample HTTP and Chat Completions endpoint', async t => {
  const base = await endpoint(t, samplePolicy());
  assert.deepEqual(await probe(base + '/decide'), { type: 'ROLL' });
  assert.deepEqual(await probe(base + '/v1/chat/completions', { model: 'example' }), { type: 'ROLL' });
});

test('sample endpoint rejects malformed requests cleanly', async t => {
  const base = await endpoint(t, samplePolicy());
  const result = await fetch(base + '/decide', { method: 'POST', body: 'invalid' });
  assert.equal(result.status, 400);
});

test('probe rejects illegal actions and credentials in URLs', async t => {
  const base = await endpoint(t, createServer((_, res) => res.end('{"action":{"type":"ILLEGAL"}}')));
  await assert.rejects(probe(base), /did not return an action/);
  await assert.rejects(probe('https://user:password@example.invalid/'), /without embedded credentials/);
});

test('probe checks bearer forwarding and rejects oversized output', async t => {
  const base = await endpoint(t, createServer((req, res) => {
    assert.equal(req.headers.authorization, 'Bearer fixture-secret');
    res.end('a'.repeat(65_537));
  }));
  await assert.rejects(probe(base, { apiKey: 'fixture-secret' }), /exceeds/);
});

test('benchmark uses local engine, forwards arguments, and removes publisher credentials', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'benchmark-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await assert.rejects(benchmark([dir, 'run']), /engine build missing/);
  const cli = join(dir, 'dist', 'node');
  await mkdir(cli, { recursive: true });
  await writeFile(join(cli, 'cli.js'), `
    if (process.argv.slice(2).join('|') !== 'run|--candidate|test' ||
        process.env.ADLER_SITES_SERVICE_BEARER || process.env.ADLER_SITES_PUBLISH_KEY ||
        process.env.MONOPOLY_BENCHMARK_API_KEY !== 'model-token') process.exit(44);
  `);
  assert.equal(await benchmark([dir, 'run', '--candidate', 'test'], {
    ADLER_SITES_SERVICE_BEARER: 'fixture',
    ADLER_SITES_PUBLISH_KEY: 'fixture',
    MONOPOLY_BENCHMARK_API_KEY: 'model-token'
  }), 0);
});
