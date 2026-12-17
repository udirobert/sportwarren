import assert from 'node:assert/strict';
import test from 'node:test';
import { analyse, provider, testAnalysis } from './analyst.mjs';
import { investigation } from './investigation.mjs';
import { evidence, localInsight, snapshot } from './match.mjs';

test('the second half starts goalless; first-half added time cannot leak into it', () => {
  assert.deepEqual(snapshot(2700).score, [0, 0]);
  assert.deepEqual(snapshot(2700).shots, []);
  assert.throws(() => evidence(2699), RangeError);
  assert.throws(() => evidence(5642), RangeError);
});

test('both sides of the equaliser use the same duration, without counting Palmer twice', () => {
  const m = evidence(5100);
  assert.equal(m.start, 4328);
  assert.equal(m.previous.start, 3556);
  assert.deepEqual(m.previous.stats.map(t => t.middleThirdPasses), [12, 20]);
  assert.deepEqual(m.stats.map(t => t.middleThirdPasses), [45, 8]);
  assert.deepEqual(m.stats.map(t => t.entries), [4, 1]);
  assert.deepEqual(m.stats.map(t => t.shots), [1, 0]);
  assert.deepEqual(m.stats.map(t => t.xg), [0.164, 0]);
  assert.deepEqual(m.shots.at(-1).sequence.at(-1).player, 'Dani Olmo');
  if (m.curve.length) assert.deepEqual(m.curve.at(-1), { t: 5100, spain: 22, england: 2 });
  assert.equal(localInsight(m, 'Who had the best chance?').refs[0], 1812);
});

test('only the audience sees the partial shot frame, and only from the shot second', () => {
  assert.equal(snapshot(4872).shots.some(s => s.id === 3003), false);
  const shot = snapshot(4873).shots.at(-1);
  assert.equal(shot.frame.length, 10);
  assert.deepEqual(shot.frame.find(p => p.keeper), {
    player: 'Jordan Pickford', x: 117.2, y: 42.8, teammate: false, keeper: true,
  });
  assert.equal('frame' in evidence(4873).shots.at(-1), false);
  assert.equal(snapshot(5156).shots.at(-1).frame.length, 11);
});

test('Claude is opt-in; a missing or unknown mode cannot spend demo credits', () => {
  const keys = { ANTHROPIC_API_KEY: 'demo-only', TOKENROUTER_API_KEY: 'free-only' };
  assert.deepEqual(provider(keys), { mode: 'tokenrouter', key: 'free-only' });
  assert.equal(provider({ ANTHROPIC_API_KEY: 'demo-only' }).mode, 'local');
  assert.equal(provider({ ...keys, ANALYST_MODE: 'local' }).mode, 'local');
  assert.equal(provider({ ...keys, ANALYST_MODE: 'typo' }).mode, 'local');
  assert.equal(provider({ ...keys, ANALYST_MODE: 'demo' }).key, 'demo-only');
});

test('free provider failure stays on free routes and preserves valid string citations', async () => {
  const models = [];
  const result = await testAnalysis(evidence(5100), 'Who had the best chance?', 'test', async (_, payload) => {
    models.push(payload.model);
    if (models.length === 1) throw new Error('Busy');
    if (payload.tools) return { tool_calls: [{ function: { name: 'inspect_chances' } }] };
    return { content: '{"title":"Team A","body":"Best chance","refs":["1812"]}' };
  });
  assert.deepEqual(models, ['deepseek/deepseek-v4.1-flash-1214-free', 'z-ai/glm-5.3-flash-free', 'z-ai/glm-5.3-flash-free']);
  assert.deepEqual(result.refs, [1812]);
  const offline = await testAnalysis(evidence(5100), 'Midfield?', 'test', async () => { throw new Error('Offline'); });
  assert.match(offline.source, /Local analysis/);
});

test('pass before the winning shot is not annotated with a future goal', () => {
  const before = snapshot(5155);
  assert.deepEqual(before.score, [1, 1]);
  assert.equal(before.shots.at(-1).id, 3003);
  assert.doesNotMatch(JSON.stringify(before), /3212|goal_assist|assisted_shot_id|85:56/);
  const after = snapshot(5156);
  assert.deepEqual(after.score, [2, 1]);
  assert.equal(after.shots.at(-1).sequence.at(-1).player, 'Marc Cucurella');
  assert.equal(after.shots.at(-1).outcome, 'Goal');
  assert.deepEqual(snapshot(5641).stats.map(t => t.shots), [2, 3]);
});

test('the shared scoresheet tool sees only scorers up to the frozen clock', async () => {
  for (const [at, count] of [[5155, 2], [5156, 3]]) {
    const m = evidence(at);
    const local = localInsight(m, 'Who scored?');
    assert.equal(local.refs.includes(3212), count === 3);
    await analyse(m, 'Who scored?', async () => ['read_scorebook'], async (_, input) => {
      const book = JSON.parse(input).results.read_scorebook;
      assert.equal(book.goals, count);
      assert.equal(book.leaders.length, count);
      assert.ok(book.scorers.every(s => /^P\d+$/.test(s.name) && !('key' in s)));
      return { title: 'Scoresheet', body: 'Scorers', refs: local.refs };
    });
  }
});

test('a rejected citation and successful retry appear in one private Langfuse trace', async () => {
  const stream = [];
  const run = investigation(5100, 12, 'tokenrouter', e => stream.push(e.step));
  const result = await testAnalysis(evidence(5100), 'private text', 'provider-key', async (_, payload) => {
    if (payload.tools) return {
      usage: { prompt_tokens: 234, completion_tokens: 14 },
      tool_calls: [{ function: { name: 'compare_control' } }],
    };
    return { content: JSON.stringify({
      title: 'private text', body: 'Verdict', refs: [payload.model.startsWith('deepseek') ? 3212 : 3003],
    }) };
  }, run);
  let packet;
  const report = await run.finish(result, {
    LANGFUSE_PUBLIC_KEY: 'public', LANGFUSE_SECRET_KEY: 'secret', LANGFUSE_BASE_URL: 'https://example.invalid',
  }, async (url, options) => {
    packet = { url: String(url), ...options };
    return Response.json({});
  });
  assert.equal(report.langfuse, 'sent');
  assert.equal(packet.url, 'https://example.invalid/api/public/otel/v1/traces');
  assert.equal(packet.headers.Authorization, `Basic ${Buffer.from('public:secret').toString('base64')}`);
  assert.doesNotMatch(packet.body + JSON.stringify(stream), /private text|provider-key|secret|85:56/);
  const [root, ...spans] = JSON.parse(packet.body).resourceSpans[0].scopeSpans[0].spans;
  assert.equal(root.traceId, report.id);
  assert.deepEqual(spans.map(s => s.name), report.steps.map(s => s.name));
  assert.ok(spans.every(s => s.parentSpanId === root.spanId && s.traceId === root.traceId
    && BigInt(s.startTimeUnixNano) >= BigInt(root.startTimeUnixNano)
    && BigInt(s.endTimeUnixNano) <= BigInt(root.endTimeUnixNano)));
  assert.equal(spans.filter(s => s.status.code === 2)[0].name, 'verify_citations');
  assert.deepEqual(report.steps[0].usage, { input: 234, output: 14 });
  assert.equal(stream[0].state, 'running');
  assert.deepEqual(stream.filter(s => s.state !== 'running'), report.steps);
  assert.deepEqual(result.refs, [3003]);
});

test('Langfuse outages and partial rejections never block local answers or masquerade as success', async () => {
  const env = { LANGFUSE_PUBLIC_KEY: 'test', LANGFUSE_SECRET_KEY: 'test' };
  const answer = { source: 'Local analysis', refs: [] };
  let calls = 0;
  const fail = async () => { calls++; throw new Error('offline'); };
  assert.equal((await investigation(5100, 10, 'local').finish(answer, env, fail)).langfuse, 'off');
  assert.equal((await investigation(5100, 10, 'claude').finish(answer, {}, fail)).langfuse, 'off');
  assert.equal(calls, 0);
  assert.equal((await investigation(5100, 10, 'claude').finish(answer, env, fail)).langfuse, 'failed');
  const partial = async () => Response.json({ partialSuccess: { rejectedSpans: '1' } });
  assert.equal((await investigation(5100, 10, 'claude').finish(answer, env, partial)).langfuse, 'failed');
});

test('the agent receives anonymous time-limited evidence and can only cite elapsed shots', async () => {
  const match = evidence(5100);
  const choose = async (question, tools) => {
    assert.match(question, /Team B/);
    assert.doesNotMatch(question, /England|Palmer/);
    return tools.map(t => t.name);
  };
  const q = 'Did England take control after Palmer scored?';
  const answer = await analyse(match, q, choose, async (_, input) => {
    assert.doesNotMatch(input, /England|Spain|Palmer|Álvaro|Yamal|3212|85:56|Cucurella.*goal/i);
    const data = JSON.parse(input);
    const latest = data.shots.at(-1);
    assert.equal(latest.time, '81:13');
    assert.equal(data.results.check_changes.length, 5);
    assert.equal(data.results.trace_entries.length, 5);
    return { title: 'Team A', body: `${latest.player} shot`, refs: [latest.id] };
  });
  assert.equal(answer.title, 'Spain');
  assert.equal(answer.body, 'Lamine Yamal shot');
  assert.deepEqual(answer.refs, [3003]);
  await assert.rejects(analyse(match, q, choose, async () => ({
    title: 'Bad citation', body: 'Too early', refs: [3212],
  })), /citation/);
});
