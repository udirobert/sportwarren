import { getReplayEngine } from '@/server/services/match/replay';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AT_MIN = 2700;
const AT_MAX = 5641;

export async function GET(request: Request) {
  const atParam = new URL(request.url).searchParams.get('at');
  const at = atParam === null ? NaN : Number(atParam);
  if (!Number.isInteger(at) || at < AT_MIN || at > AT_MAX) {
    return Response.json({ error: 'Invalid time' }, { status: 400 });
  }
  try {
    const engine = await getReplayEngine();
    return Response.json(
      { ...engine.snapshot(at), ...engine.status() },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return Response.json(
      { error: 'Replay unavailable. Run pnpm turning-point:prepare.' },
      { status: 503 },
    );
  }
}
