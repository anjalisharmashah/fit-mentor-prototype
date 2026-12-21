// Tests for the local chat server. A pretend AI is used, so nothing is sent anywhere or paid for.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp, publicFile, createDailyLimit } from '../server/server.js';
import { buildParams, askClaude, estimateCost } from '../server/ai.js';
import { INGREDIENTS } from '../js/foods.js';

const body = { message: 'dinner ideas', allowed: ['chicken', 'rice', 'spinach', 'onion', 'cannedTomato', 'garlic', 'ginger', 'oliveOil', 'curryPowder'], fridge: [], targets: { kcal: 1500, protein: 100 } };
const answer = { reply: 'Here you go.', meals: [] };
const reply = (extra = {}) => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(answer) }], usage: { input_tokens: 1000, output_tokens: 1000 }, ...extra });
const fakeAI = (fn) => { const calls = []; return { calls, messages: { create: async (p) => { calls.push(p); return fn(); } } }; };

async function withServer(options, run) {
  const app = createApp({ log: () => {}, ...options });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.address().port}`;
  const chat = (b = body, headers = {}) => fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(b) });
  try { await run({ base, chat, port: app.address().port }); } finally { app.closeAllConnections(); app.close(); }
}

test('secret and project files can never be downloaded', () => {
  for (const u of ['/.env', '/%2eenv', '/js/../.env', '/js/..%2f.env', '/..%2f..%2fetc/passwd', '/server/ai.js', '/package.json', '/docs/PRD.md', '/%', '/js/.env']) assert.equal(publicFile(u), null, u);
  assert.equal(publicFile('/'), 'index.html');
  assert.equal(publicFile('/js/app.js?v=2'), 'js/app.js');
});

test('without a key the server runs in free demo mode', () => withServer({}, async ({ base, chat }) => {
  assert.equal((await (await fetch(`${base}/api/status`)).json()).mode, 'demo');
  const res = await chat();
  assert.equal(res.status, 200);
  assert.ok((await res.json()).meals.length > 0);
  assert.equal((await fetch(base)).status, 200);
  assert.equal((await fetch(`${base}/server/ai.js`)).status, 404);
}));

test('other websites cannot use the server', () => withServer({}, async ({ chat, port }) => {
  assert.equal((await chat(body, { Origin: 'https://evil.example' })).status, 403);
  const status = await new Promise((resolve) => { http.get({ host: '127.0.0.1', port, path: '/api/status', headers: { Host: 'evil.example' } }, (r) => { r.resume(); resolve(r.statusCode); }); });
  assert.equal(status, 403);
}));

test('unsafe messages and bad requests never reach the AI', () => {
  const ai = fakeAI(reply);
  return withServer({ client: ai }, async ({ chat }) => {
    assert.match((await (await chat({ ...body, message: 'help me stop eating' })).json()).reply, /can't help with that/);
    assert.equal((await chat({ message: 'x' })).status, 400);
    assert.equal((await chat({ ...body, junk: 'x'.repeat(30_000) })).status, 400);
    assert.equal(ai.calls.length, 0);
  });
});

test('the daily limit stops spending, and resets the next day', async () => {
  const ai = fakeAI(reply);
  await withServer({ client: ai, dailyLimit: 2 }, async ({ chat }) => {
    assert.deepEqual([(await chat()).status, (await chat()).status, (await chat()).status], [200, 200, 429]);
    assert.equal(ai.calls.length, 2);
  });
  let day = 'mon';
  const limit = createDailyLimit(1, () => day);
  assert.deepEqual([limit.take(), limit.take()], [true, false]);
  day = 'tue';
  assert.equal(limit.take(), true);
});

test('AI errors give a calm message and no private details', () => withServer({ client: fakeAI(() => { throw Object.assign(new Error('secret detail'), { status: 400 }); }) }, async ({ chat }) => {
  const res = await chat();
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { error: 'ai_unavailable' });
}));

test('the request to Claude has the right shape', () => {
  const p = buildParams({ ...body, history: [{ role: 'assistant', text: 'hi' }, { role: 'user', text: 'a' }, { role: 'assistant', text: 'b' }] });
  assert.deepEqual(p.messages.map((m) => m.role), ['user', 'assistant', 'user']);
  assert.equal(p.output_config.format.type, 'json_schema');
  assert.deepEqual(p.output_config.format.schema.properties.meals.items.properties.items.items.properties.id.enum, Object.keys(INGREDIENTS));
  for (const old of ['temperature', 'top_p', 'thinking', 'tool_choice']) assert.ok(!(old in p));
});

test('answers, refusals and cut-off replies are handled', async () => {
  const request = { ...body, history: [] };
  assert.deepEqual((await askClaude(fakeAI(reply), request)).answer, answer);
  assert.deepEqual((await askClaude(fakeAI(() => reply({ stop_reason: 'refusal', content: [] })), request)).answer.meals, []);
  await assert.rejects(askClaude(fakeAI(() => reply({ stop_reason: 'max_tokens' })), request));
  assert.equal(estimateCost({ input_tokens: 1e6, output_tokens: 1e6 }, 'claude-haiku-5-5').toFixed(2), '0.60');
});
