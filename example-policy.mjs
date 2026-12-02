import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { PROTOCOL } from './probe.mjs';

export function samplePolicy() {
  return createServer(async (req, res) => {
    const respond = (code, body) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    const chat = req.url === '/v1/chat/completions';
    if (req.method !== 'POST' || (!chat && req.url !== '/decide')) {
      respond(404, { error: 'Route not found.' });
      return;
    }
    try {
      let size = 0;
      const chunks = [];
      for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > 262_144) {
          respond(413, { error: 'Request too large.' });
          req.resume();
          return;
        }
        chunks.push(chunk);
      }
      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const request = chat ? JSON.parse(payload.messages.findLast(message => message.role === 'user').content) : payload;
      const action = request.observation?.legal?.[0];
      if (request.protocol !== PROTOCOL || !Array.isArray(request.observation?.legal) || typeof action?.type !== 'string') {
        respond(400, { error: 'Expected a benchmark observation with at least one legal action.' });
        return;
      }
      const output = { action };
      respond(200, chat ? { choices: [{ message: { role: 'assistant', content: JSON.stringify(output) } }] } : output);
    } catch {
      if (!res.headersSent) respond(400, { error: 'Invalid benchmark request.' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  samplePolicy().listen(Number(process.env.BENCHMARK_POLICY_PORT ?? 31337), '127.0.0.1', function () {
    console.log(`Sample policy listening on http://127.0.0.1:${this.address().port}/decide`);
  });
}
