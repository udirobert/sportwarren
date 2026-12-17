import { getReplayEngine } from '@/server/services/match/replay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AT_MIN = 2700;
const AT_MAX = 5641;

// The replay shell is served by the Vercel frontend while the data engine
// runs on the API host, so these endpoints are called cross-origin.
// Read-only public match data — no credentials involved.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function GET(request: Request) {
  const atParam = new URL(request.url).searchParams.get('at');
  const at = atParam === null ? NaN : Number(atParam);
  if (!Number.isInteger(at) || at < AT_MIN || at > AT_MAX) {
    return Response.json({ error: 'Invalid time' }, { status: 400, headers: CORS });
  }
  try {
    const engine = await getReplayEngine();
    return Response.json(
      { ...engine.snapshot(at), ...engine.status() },
      { headers: { ...CORS, 'Cache-Control': 'no-store' } },
    );
  } catch {
    return Response.json(
      { error: 'Replay unavailable. Run pnpm turning-point:prepare.' },
      { status: 503, headers: CORS },
    );
  }
}
