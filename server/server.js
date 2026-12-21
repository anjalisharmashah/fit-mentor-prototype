// Meal Mentor: small local server. It shows the app and answers the chat.
// It only listens on this computer, so nobody else can reach it or spend AI credit.
//   npm start            free demo mode
//   with a .env file     real AI (see README)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRequest, demoReply, screenMessage } from '../js/chat-core.js';
import { askClaude, DEFAULT_MODEL } from './ai.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const MAX_BODY = 20_000;

// Only the app's own files are served, so a secret in .env can never be downloaded.
export function publicFile(url) {
  let p;
  try { p = decodeURIComponent(new URL(url, 'http://localhost').pathname); } catch { return null; }
  if (p === '/') return 'index.html';
  return /^\/(index\.html|css\/[\w-]+\.css|js\/[\w-]+\.js)$/.test(p) ? p.slice(1) : null;
}

export function createDailyLimit(max, now = () => new Date().toISOString().slice(0, 10)) {
  let day = now();
  let used = 0;
  return {
    take() {
      if (now() !== day) { day = now(); used = 0; }
      if (used >= max) return false;
      used += 1;
      return true;
    },
    left: () => (now() !== day ? max : max - used),
  };
}

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  let size = 0;
  const parts = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) return null;
    parts.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { return null; }
}

export function createApp({ client = null, model = DEFAULT_MODEL, dailyLimit = 50, log = console.log } = {}) {
  const mode = client ? 'ai' : 'demo';
  const limit = createDailyLimit(dailyLimit);
  let spent = 0;

  return http.createServer(async (req, res) => {
    // Another website open in the same browser must not be able to use this server.
    const host = (req.headers.host ?? '').replace(/:\d+$/, '');
    const origin = req.headers.origin;
    if (!['localhost', '127.0.0.1'].includes(host) || (origin && origin !== `http://${req.headers.host}`)) return send(res, 403, { error: 'forbidden' });

    if (req.url === '/api/status' && req.method === 'GET') return send(res, 200, { mode, left: mode === 'ai' ? limit.left() : null });

    if (req.url === '/api/chat') {
      if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) return send(res, 405, { error: 'method' });
      const request = parseRequest(await readBody(req));
      if (!request) return send(res, 400, { error: 'bad_request' });
      const screened = screenMessage(request.message);
      if (screened) return send(res, 200, { reply: screened.text, meals: [] });
      if (mode === 'demo') return send(res, 200, demoReply(request));
      if (!limit.take()) return send(res, 429, { error: 'daily_limit' });
      try {
        const { answer, cost } = await askClaude(client, request, model);
        spent += cost ?? 0;
        // The cost is printed, but never what the person wrote.
        log(`AI answer: about $${(cost ?? 0).toFixed(5)} · total since start: $${spent.toFixed(4)} · ${limit.left()} messages left today`);
        return send(res, 200, answer);
      } catch (err) {
        log(`AI error: ${err.status ?? ''} ${err.name}`);
        return send(res, 502, { error: 'ai_unavailable' });
      }
    }

    const file = req.method === 'GET' ? publicFile(req.url) : null;
    if (!file) return send(res, 404, { error: 'not_found' });
    try {
      const data = await readFile(path.join(ROOT, file));
      res.writeHead(200, { 'Content-Type': `${TYPES[path.extname(file)]}; charset=utf-8`, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(data);
    } catch {
      send(res, 404, { error: 'not_found' });
    }
  });
}

async function start() {
  let client = null;
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const { default: Anthropic } = await import('@anthropic-ai/sdk');
      client = new Anthropic({ timeout: 60_000 });
    } catch {
      console.log('An API key is set, but the AI package is missing. Run "npm install" first. Starting in demo mode.');
    }
  }
  const model = process.env.CHAT_MODEL || DEFAULT_MODEL;
  const dailyLimit = Number(process.env.CHAT_DAILY_LIMIT) || 50;
  const port = Number(process.env.PORT) || 8080;
  createApp({ client, model, dailyLimit }).listen(port, '127.0.0.1', () => {
    console.log(`Meal Mentor is running at http://localhost:${port}`);
    console.log(client ? `AI chat: ON (${model}), at most ${dailyLimit} messages a day. Messages cost money.` : 'AI chat: demo mode (free, no AI).');
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) start();
