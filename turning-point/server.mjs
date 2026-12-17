import http from 'node:http';
import { createReadStream } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshot } from './match.mjs';
import { ask, status } from './analyst.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const pubDir = join(root, 'public');

const AT_MIN = 2700;
const AT_MAX = 5641;
const MAX_BODY = 4096;
const MAX_QUESTION = 300;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};

// Explicit static allowlist — no source files, no traversal.
const STATIC = {
  '/': join(pubDir, 'index.html'),
  '/index.html': join(pubDir, 'index.html'),
  '/app.js': join(pubDir, 'app.js'),
  '/matchday.js': join(pubDir, 'matchday.js'),
  '/board.js': join(pubDir, 'board.js'),
  '/pitch-data.js': join(pubDir, 'pitch-data.js'),
  '/play.png': join(pubDir, 'play.png'),
  '/programme.png': join(pubDir, 'programme.png'),
  '/style.css': join(pubDir, 'style.css'),
  '/theme.css': join(pubDir, 'theme.css'),
  '/statsbomb.png': join(root, 'data', 'statsbomb.png'),
  '/antonio.woff2': join(root, 'node_modules', '@fontsource-variable', 'antonio', 'files', 'antonio-latin-wght-normal.woff2'),
  '/mono.woff2': join(root, 'node_modules', '@fontsource-variable', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-wght-normal.woff2'),
};

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function sendStatic(res, file) {
  const type = MIME[extname(file)] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': 'no-cache',
  });
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('payload too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseAt(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < AT_MIN || n > AT_MAX) return null;
  return n;
}

let askInFlight = false;

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');

    if (url.pathname === '/api/match') {
      if (req.method !== 'GET') return sendJson(res, 405, { error: 'method not allowed' });
      const at = parseAt(url.searchParams.get('at'));
      if (at === null) return sendJson(res, 400, { error: 'invalid at' });
      return sendJson(res, 200, { ...snapshot(at), ...status() });
    }

    if (url.pathname === '/api/ask') {
      if (req.method !== 'POST') return sendJson(res, 405, { error: 'method not allowed' });
      if (req.headers['content-type'] !== 'application/json') {
        return sendJson(res, 415, { error: 'unsupported media type' });
      }
      const raw = await readBody(req);
      let body;
      try {
        body = JSON.parse(raw.toString('utf8'));
      } catch {
        return sendJson(res, 400, { error: 'invalid json' });
      }
      const at = parseAt(body?.at);
      const question = body?.question;
      if (at === null) return sendJson(res, 400, { error: 'invalid at' });
      if (typeof question !== 'string' || !question.trim() || question.length > MAX_QUESTION) {
        return sendJson(res, 400, { error: 'invalid question' });
      }
      if (askInFlight) return sendJson(res, 429, { error: 'analysis already in progress' });
      askInFlight = true;
      try {
        const streaming = req.headers.accept === 'application/x-ndjson';
        if (streaming) res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' });
        const emit = (event) => { if (streaming && !res.destroyed && !res.writableEnded) res.write(JSON.stringify(event) + '\n'); };
        const result = await ask(at, question.trim(), emit);
        if (!streaming) return sendJson(res, 200, result);
        emit({ type: 'answer', result });
        return res.end();
      } finally {
        askInFlight = false;
      }
    }

    if (req.method === 'GET' && STATIC[url.pathname]) {
      return sendStatic(res, normalize(STATIC[url.pathname]));
    }

    if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'not found' });
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('not found');
  } catch {
    if (!res.headersSent) sendJson(res, 500, { error: 'internal error' });
    else res.destroy();
  }
});

server.listen(Number(process.env.PORT || 4317), '127.0.0.1', () => {
  console.log('turning-point listening on 127.0.0.1:' + (process.env.PORT || 4317));
});
