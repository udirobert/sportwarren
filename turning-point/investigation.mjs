import { randomBytes } from 'node:crypto';

const hex = bytes => randomBytes(bytes).toString('hex');
const duration = (start, end) => Math.round((end - start) * 10) / 10;
const nanos = time => (BigInt(Math.round(time * 1000)) * 1000n).toString();
const attr = (key, value) => ({ key, value: { stringValue: String(value) } });
const obs = (key, value) => attr(`langfuse.observation.${key}`, value);

// Allowlist the public record. Neither provider payloads nor exceptions belong
// in the fan's download or the remote trace.
function publicStep({ id, name, title, detail, state, ms, model, usage }) {
  return { id, name, title, detail, state, ms, model, usage };
}

function span(traceId, root, item, metadata) {
  const { name, spanId, start, end, type, state, detail, model, usage, output } = item;
  const failed = state === 'failed';
  return {
    traceId, spanId, name, kind: 1,
    ...(item !== root && { parentSpanId: root.spanId }),
    startTimeUnixNano: nanos(start), endTimeUnixNano: nanos(end),
    status: failed ? { code: 2, message: detail } : { code: 1 },
    attributes: [
      attr('langfuse.trace.name', 'ask-the-cottage'),
      ...Object.entries(metadata).map(([key, value]) => attr(`langfuse.trace.metadata.${key}`, value)),
      obs('type', type),
      obs('input', JSON.stringify(item.input)),
      obs('output', JSON.stringify({ detail, ...output })),
      ...(model ? [obs('model.name', model)] : []),
      ...(usage ? [obs('usage_details', JSON.stringify(usage))] : []),
      ...(failed ? [obs('level', 'ERROR')] : []),
    ],
  };
}

async function exportTrace(env, packet, send) {
  const { LANGFUSE_PUBLIC_KEY: pk, LANGFUSE_SECRET_KEY: sk } = env;
  if (!pk || !sk) return 'off';
  try {
    const url = new URL('/api/public/otel/v1/traces', env.LANGFUSE_BASE_URL || 'https://cloud.langfuse.com');
    if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) return 'failed';
    const response = await send(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(1800),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${pk}:${sk}`).toString('base64')}`,
      },
      body: JSON.stringify(packet),
    });
    if (!response.ok) return 'failed';
    const body = await response.text();
    return body && Number(JSON.parse(body).partialSuccess?.rejectedSpans) > 0 ? 'failed' : 'sent';
  } catch {
    return 'failed';
  }
}

// Anchor a monotonic timeline to wall time once, so that a clock adjustment
// during a model call cannot make child spans run outside their parent.
export function investigation(at, questionLength, mode, emit = () => {}) {
  const id = hex(16);
  const origin = Date.now();
  const baseline = performance.now();
  const now = () => origin + (performance.now() - baseline);
  const root = {
    spanId: hex(8), name: 'ask-the-cottage', type: 'agent', start: origin,
    input: { at, questionLength, mode },
  };
  const steps = [];
  function start(name, title, type, model) {
    const step = {
      id: steps.length + 1, name, title, type, model, detail: '', state: 'running',
      spanId: hex(8), start: now(), ms: 0, input: { cutoffSeconds: at },
    };
    steps.push(step);
    const notify = () => emit({ type: 'step', step: publicStep(step) });
    notify();
    function finish(state, detail, output = {}) {
      if (step.state !== 'running') return;
      step.end = now();
      Object.assign(step, { state, detail, output, ms: duration(step.start, step.end) });
      notify();
    }
    return {
      usage(raw) {
        const input = raw?.input_tokens ?? raw?.prompt_tokens;
        const output = raw?.output_tokens ?? raw?.completion_tokens;
        if (Number.isInteger(input) && Number.isInteger(output)) step.usage = { input, output };
      },
      done: (detail, output) => finish('done', detail, output),
      fail: detail => finish('failed', detail),
    };
  }
  async function finish(result, env, send = fetch) {
    root.end = now();
    const recovered = steps.some(step => step.state === 'failed');
    root.detail = result.source;
    root.output = { citations: result.refs, recovered };
    const metadata = { mode, cutoff: at, recovered };
    const packet = { resourceSpans: [{
      resource: { attributes: [attr('service.name', 'sportwarren-turning-point')] },
      scopeSpans: [{
        scope: { name: 'sportwarren.match-analyst' },
        spans: [root, ...steps].map(item => span(id, root, item, metadata)),
      }],
    }] };
    const langfuse = mode === 'local' ? 'off' : await exportTrace(env, packet, send);
    return { id, at, ms: duration(origin, root.end), steps: steps.map(publicStep), langfuse, source: result.source };
  }
  return { start, finish };
}
