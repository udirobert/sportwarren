// The public edition never instantiates a provider. This is the evidence and
// output of the original demo run; other clocks/questions use local analysis.
import { evidence, localInsight, snapshot } from './match.mjs';
import { investigation } from './investigation.mjs';
import recording from './recording.json' with { type: 'json' };
import midfield from './data/midfield.json' with { type: 'json' };

export const config = { path: ['/api/match', '/api/ask'] };
const frozenAt = recording.investigation.at;
const source = 'Claude / recorded at 85:00';
const headers = { 'Cache-Control': 'no-store' };
const invalid = () => Response.json({ error: 'Invalid replay request' }, { status: 400, headers });
const inHalf = at => Number.isInteger(at) && at >= 2700 && at <= 5641;

export default async function replay(request) {
  const url = new URL(request.url);
  if (url.pathname === '/api/match' && request.method === 'GET') {
    const at = Number(url.searchParams.get('at'));
    if (!inHalf(at)) return invalid();
    return Response.json({ ...snapshot(at, midfield), mode: at === frozenAt ? 'recorded' : 'local' }, { headers });
  }
  if (url.pathname !== '/api/ask' || request.method !== 'POST'
      || !request.headers.get('content-type')?.startsWith('application/json')
      || Number(request.headers.get('content-length')) > 4096) return invalid();
  const { at, question } = await request.json().catch(() => null) ?? {};
  if (!inHalf(at) || typeof question !== 'string' || !question.trim() || question.length > 300) return invalid();
  const match = evidence(at, midfield);
  const events = [];
  let result;
  if (at === frozenAt && question.trim() === 'Did England take control?'
      && recording.refs.every(id => match.shots.some(shot => shot.id === id))) {
    result = { ...recording, source, investigation: { ...recording.investigation, source, recorded: true } };
    for (const step of result.investigation.steps) events.push({ type: 'step', step });
  } else {
    const run = investigation(at, question.length, 'local', event => events.push(event));
    const step = run.start('local_summary', 'Read the match record', 'tool');
    result = localInsight(match, question);
    step.done(result.trace.join(' '));
    result.investigation = await run.finish(result, {});
  }
  events.push({ type: 'answer', result });
  return new Response(events.map(event => JSON.stringify(event) + '\n').join(''), {
    headers: { ...headers, 'Content-Type': 'application/x-ndjson; charset=utf-8' },
  });
}
