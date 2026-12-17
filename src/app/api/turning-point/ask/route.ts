import { getReplayEngine } from '@/server/services/match/replay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AT_MIN = 2700;
const AT_MAX = 5641;
const MAX_BODY = 4096;
const MAX_QUESTION = 300;

let busy = false;

// The replay shell is served by the Vercel frontend while the analyst engine
// runs on the API host, so this endpoint is called cross-origin.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

async function readBoundedJson(request: Request): Promise<{ at?: unknown; question?: unknown } | null> {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY) return null;
      chunks.push(value);
    }
  } catch {
    return null;
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { merged.set(c, offset); offset += c.byteLength; }
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(merged));
    if (typeof parsed !== 'object' || parsed === null) return null;
    return parsed as { at?: unknown; question?: unknown };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') {
    return Response.json({ error: 'JSON only' }, { status: 415, headers: CORS });
  }
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) {
    return Response.json({ error: 'Request too large' }, { status: 413, headers: CORS });
  }
  const body = await readBoundedJson(request);
  if (!body) {
    return Response.json({ error: 'Malformed JSON' }, { status: 400, headers: CORS });
  }
  const { at, question } = body;
  if (!Number.isInteger(at) || (at as number) < AT_MIN || (at as number) > AT_MAX) {
    return Response.json({ error: 'Invalid time' }, { status: 400, headers: CORS });
  }
  if (typeof question !== 'string' || question.trim().length === 0 || question.length > MAX_QUESTION) {
    return Response.json({ error: 'Invalid question' }, { status: 400, headers: CORS });
  }
  if (busy) {
    return Response.json({ error: 'Analysis in progress' }, { status: 429, headers: CORS });
  }
  busy = true;
  const encoder = new TextEncoder();
  let cancelled = false;
  const q = question.trim();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: unknown) => {
        if (!cancelled) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
      };
      try {
        const engine = await getReplayEngine();
        const result = await engine.ask(at as number, q, send);
        send({ type: 'answer', result });
      } catch {
        send({ type: 'error', error: 'Analysis unavailable' });
      } finally {
        busy = false;
        if (!cancelled) controller.close();
      }
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      ...CORS,
    },
  });
}
