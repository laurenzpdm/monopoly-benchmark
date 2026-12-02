import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

export const PROTOCOL = 'monopoly-policy-v1';
export const fixture = {
  protocol: PROTOCOL,
  observation: { you: 0, phase: 'ROLL', legal: [{ type: 'ROLL' }, { type: 'END' }] }
};

export async function probe(endpoint, { model, apiKey, signal = AbortSignal.timeout(6000) } = {}) {
  const url = new URL(endpoint);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Use an HTTP(S) endpoint without embedded credentials.');
  }
  const headers = { 'content-type': 'application/json' };
  if (apiKey) headers.authorization = `Bearer ${apiKey}`;
  const init = { method: 'POST', headers, signal, redirect: 'error' };
  const chat = model !== undefined;
  const request = chat ? {
    model,
    messages: [
      { role: 'system', content: 'Return one JSON object with an action chosen verbatim from observation.legal.' },
      { role: 'user', content: JSON.stringify(fixture) }
    ],
    temperature: 0,
    max_tokens: 120
  } : fixture;
  const response = await fetch(url, { ...init, body: JSON.stringify(request) });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`Policy returned HTTP ${response.status}.`);
  }
  if (!response.body) throw new Error('Policy returned an empty body.');
  let count = 0;
  let content = '';
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    count += chunk.byteLength;
    if (count > 65_536) throw new Error('Policy response exceeds 65,536 bytes.');
    content += decoder.decode(chunk, { stream: true });
  }
  const envelope = JSON.parse(content + decoder.decode());
  const output = chat ? JSON.parse(envelope.choices?.[0]?.message?.content) : envelope;
  if (!fixture.observation.legal.some(action => isDeepStrictEqual(action, output?.action))) {
    throw new Error('Policy did not return an action from the fixture’s legal list.');
  }
  return output.action;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [endpoint, model] = process.argv.slice(2);
  if (!endpoint || process.argv.length > 4) {
    console.error('Usage: npm run probe -- ENDPOINT [CHAT_MODEL]');
    process.exitCode = 1;
  } else {
    try {
      const action = await probe(endpoint, { model, apiKey: process.env.MONOPOLY_BENCHMARK_API_KEY });
      console.log(JSON.stringify({ protocol: PROTOCOL, action }));
    } catch (error) {
      console.error(error instanceof SyntaxError ? 'Policy returned invalid JSON.' : error.message);
      process.exitCode = 1;
    }
  }
}
