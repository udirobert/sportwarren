import { mountMatchday } from './matchday.js';

export function mountReplay(root, { api = '/api', askUrl = api + '/ask', logo = '/statsbomb.png', onShare } = {}) {
const AT_MIN = 2700;
const AT_MAX = 5641;
const ANSWER_AT = 5100;
const REVEAL_AT = 5160;
const PITCH_W = 120;
const PITCH_H = 80;
const SCALE = 10;
const STARTER_Q = 'Did England take control?';

let at = ANSWER_AT, selected = null, playing = false, revision = 0;
let lastState = null;
let playTimer = null;
let askPending = false;
let inFlight = false;
let askTimer = null;
let stampTimer = null;
let lastScoreSum = null;
let lastAt = null;
let frozen = null;          // session memory only — the fan's 85:00 read
let inputPrimed = false;    // starter text selects once for easy editing

const $ = (id) => root.querySelector('#' + id);
const lifetime = new AbortController();
const listen = (node, type, fn) => node.addEventListener(type, fn, { signal: lifetime.signal });
const SVGNS = 'http://www.w3.org/2000/svg';
const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];

function mmss(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return m + ':' + String(s).padStart(2, '0');
}

// StatsBomb 120x80, Spain (team 0) attacks right; team 1 rotated 180.
function pt(x, y, team) {
  return team === 1 ? [(PITCH_W - x) * SCALE, (PITCH_H - y) * SCALE] : [x * SCALE, y * SCALE];
}

function el(tag, attrs) {
  const n = document.createElementNS(SVGNS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}

function setModeBadge(mode) {
  const map = {
    claude: ['Claude · Ready', 'claude'],
    tokenrouter: ['Test · TokenRouter', 'tokenrouter'],
    local: ['Offline · Local', 'local'],
    recorded: ['Claude · Recorded', 'local'],
  };
  const [label, cls] = map[mode] || map.local;
  $('modeText').textContent = label;
  $('modeBadge').className = 'mode-badge ' + cls;
  $('askBtn').textContent = lastState && lastState.mode === 'claude' ? 'Ask Claude →' : 'Ask →';
}

function modeFromSource(source) {
  if (typeof source !== 'string') return null;
  if (source.startsWith('TokenRouter')) return 'tokenrouter';
  if (source.startsWith('Claude / recorded')) return 'recorded';
  if (source.startsWith('Claude /')) return 'claude';
  return null;
}

function syncControls() {
  const blocked = inFlight || !lastState || lastState.at !== at;
  $('askBtn').disabled = blocked;
  $('dlBtn').disabled = blocked;
  const shareBtn = $('shareMoment');
  if (shareBtn) shareBtn.disabled = blocked;
  root.querySelectorAll('.sugg-btn').forEach((b) => { b.disabled = blocked; });
}

function setAskUI(pending, question) {
  askPending = pending;
  $('askLoading').hidden = !pending;
  if (pending) {
    $('askLoading').textContent = 'Reading the match — “' + question + '”';
  }
  syncControls();
}

// The fan should meet a question, not an answer: at 85:00 before any ask,
// show the lead and hide the local verdict/trace/export entirely.
function displayStory(state) {
  const starter = state.at === ANSWER_AT && !state.insight?.investigation;
  $('lead').hidden = !starter;
  $('verdictBox').hidden = starter;
  $('traceBox').hidden = starter;
  $('dlBtn').hidden = starter;
  const shareEl = $('shareMoment');
  if (shareEl) shareEl.hidden = starter || !onShare;
  $('revealBtn').hidden = starter || state.at !== ANSWER_AT;
  root.querySelector('.sugg [data-lead]').hidden = starter;
  $('askWindow').textContent = 'Evidence through ' + mmss(state.at);
  // remembered read only after a real revealed goal
  const decisive = state.at >= REVEAL_AT && frozen &&
    (state.shots || []).find((s) => s.t > ANSWER_AT && s.outcome === 'Goal');
  if (decisive && !inFlight) {
    $('frEyebrow').textContent = 'Your read at 85:00 · ' + frozen.source;
    $('frQ').textContent = '“' + frozen.question + '”';
    $('frTitle').textContent = frozen.title;
    $('frBody').textContent = frozen.body;
    $('frGoal').textContent = 'Then: ' + mmss(decisive.t) + ' · ' + decisive.player + ' — Goal';
    $('frozenBox').hidden = false;
  } else {
    $('frozenBox').hidden = true;
  }
}

async function seek(next, { celebrate = false, reset = false } = {}) {
  const id = ++revision;
  const prevAt = at;
  at = Math.max(AT_MIN, Math.min(AT_MAX, Math.round(next)));
  if (at < prevAt) clearStamp();
  if (reset) { frozen = null; clearStamp(); selected = null; }
  else if (at <= ANSWER_AT) frozen = null;
  // Unrelated seeks (and reset) refresh the starter text; play ticks never type.
  if (reset || (!playing && at !== prevAt)) {
    $('askInput').value = at === ANSWER_AT ? STARTER_Q : '';
    inputPrimed = at === ANSWER_AT;
  }
  // Any in-flight ask response is now stale — release its UI so nothing lingers.
  if (askPending) stopAskUI();
  $('ledger').hidden = true;
  $('verdictBox').hidden = false;
  $('frozenBox').hidden = true;
  if ($('shareMoment')) $('shareMoment').hidden = true;
  $('traceBox').open = false;
  renderInvestigationMeta(null);
  $('askError').hidden = true;
  $('scrubber').style.setProperty('--progress', ((at - AT_MIN) / (AT_MAX - AT_MIN) * 100) + '%');
  syncControls();
  try {
    const res = await fetch(api + '/match?at=' + at);
    if (!res.ok) throw new Error('Snapshot unavailable');
    const state = await res.json();
    if (id === revision) render(state, celebrate);
  } catch {
    if (id === revision) showLoadError();
  }
}

async function readInvestigation(response, onProgress) {
  if (!response.ok) throw new Error('Could not start investigation');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '', answer;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line);
      if (event.type === 'answer') answer = event.result;
      else onProgress(event);
    }
  }
  if (!answer) throw new Error('Investigation interrupted');
  return answer;
}

function stopAskUI() {
  if (askTimer) { clearInterval(askTimer); askTimer = null; }
  setAskUI(false);
}

async function investigate(question) {
  if (inFlight || !lastState || lastState.at !== at) return; // guard duplicate + stale submits
  inFlight = true;
  setPlaying(false);
  const id = ++revision;
  setAskUI(true, question);
  $('askError').hidden = true;

  // Ledger takes over the verdict slot; lead + old trace go away.
  $('lead').hidden = true;
  $('verdictBox').hidden = true;
  $('traceBox').hidden = true;
  $('traceDl')._investigation = null;
  $('revealBtn').hidden = true;
  $('dlBtn').hidden = true;
  if ($('shareMoment')) $('shareMoment').hidden = true;
  $('frozenBox').hidden = true;
  frozen = null;
  const ledger = $('ledger');
  const list = $('ledgerList');
  list.textContent = '';
  $('ledgerLock').textContent = 'Replay locked · ' + mmss(at);
  ledger.hidden = false;
  const t0 = performance.now();
  $('ledgerTime').textContent = '0.0s';
  askTimer = setInterval(() => {
    $('ledgerTime').textContent = ((performance.now() - t0) / 1000).toFixed(1) + 's';
  }, 100);

  const onProgress = (event) => {
    if (id !== revision || event.type !== 'step' || !event.step) return;
    renderLedgerStep(event.step);
  };

  try {
    const response = await fetch(askUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
      body: JSON.stringify({ at, question }),
    });
    const result = await readInvestigation(response, onProgress);
    if (id !== revision) return;
    if (result && typeof result.title === 'string') {
      lastState.insight = result; // export + refs use the answer, not the original
      setModeBadge(modeFromSource(result.source) || 'local');
      if (at === ANSWER_AT) frozen = { title: result.title, body: result.body, source: result.source, question };
      ledger.hidden = true;
      renderInsight(result);
      displayStory(lastState);
      $('verdictBox').hidden = false;
      $('verdictBox').classList.remove('rise');
      void $('verdictBox').offsetWidth; // restart animation
      $('verdictBox').classList.add('rise');
      $('traceBox').open = false;
      // auto-select the most recent cited shot, not merely the last id
      if (result.refs && result.refs.length) {
        const byId = new Map((lastState.shots || []).map((s) => [s.id, s]));
        const cited = result.refs.map((r) => byId.get(r)).filter(Boolean);
        if (cited.length) selectShot(cited.reduce((a, b) => (b.t > a.t ? b : a)).id);
      }
    } else {
      showCalmError('Analysis unavailable' + ((result && result.error) ? ': ' + result.error : '.'));
    }
  } catch (e) {
    if (id === revision) showCalmError(e && e.message === 'Investigation interrupted'
      ? 'The investigation was interrupted.'
      : 'The investigation could not be completed.');
  } finally {
    inFlight = false;
    if (id === revision) {
      ledger.hidden = true;
      displayStory(lastState);
    }
    if (!lifetime.signal.aborted) stopAskUI(); // release only while still mounted
  }
}

function showCalmError(msg) {
  // restore the previous story; the error speaks for itself elsewhere
  const err = $('askError');
  err.textContent = msg;
  err.hidden = false;
  displayStory(lastState);
  renderInvestigationMeta(lastState?.insight?.investigation || null);
}

const formatTime = (ms) => ms < 1000 ? (ms < 1 ? '<1 ms' : Math.round(ms) + ' ms') : (ms / 1000).toFixed(1) + 's';

function renderLedgerStep(step, list = $('ledgerList')) {
  let li = list.querySelector('[data-step-id="' + step.id + '"]');
  if (!li) {
    li = document.createElement('li');
    li.dataset.stepId = step.id;
    li.className = 'lstep';
    const ord = document.createElement('span');
    ord.className = 'lstep-ord';
    const icon = document.createElement('span');
    icon.className = 'lstep-icon';
    const main = document.createElement('span');
    main.className = 'lstep-main';
    const title = document.createElement('span');
    title.className = 'lstep-title';
    const detail = document.createElement('span');
    detail.className = 'lstep-detail';
    const ms = document.createElement('span');
    ms.className = 'lstep-ms';
    main.appendChild(title);
    main.appendChild(detail);
    li.appendChild(ord);
    li.appendChild(icon);
    li.appendChild(main);
    li.appendChild(ms);
    list.appendChild(li);
  }
  li.querySelector('.lstep-ord').textContent = ORDINALS[step.id - 1] || '#' + step.id;
  li.querySelector('.lstep-title').textContent = step.title || step.name;
  li.querySelector('.lstep-detail').textContent = step.detail || '';
  li.querySelector('.lstep-ms').textContent = typeof step.ms === 'number' && step.state !== 'running' ? formatTime(step.ms) : '';
  const icon = li.querySelector('.lstep-icon');
  icon.className = 'lstep-icon is-' + step.state;
  icon.textContent = step.state === 'done' ? '✓' : step.state === 'failed' ? '×' : '';
  li.classList.toggle('is-failed', step.state === 'failed');
}

function renderInvestigationMeta(inv) {
  const meta = $('traceMeta');
  meta.textContent = '';
  if (!inv) {
    $('traceSummary').textContent = 'Match record';
    $('traceDl').hidden = true;
    $('traceDl')._investigation = null;
    return;
  }
  const secs = typeof inv.ms === 'number' ? formatTime(inv.ms) : null;
  const n = Array.isArray(inv.steps) ? inv.steps.length : 0;
  $('traceSummary').textContent = n + (n === 1 ? ' step' : ' steps') + (secs ? ' · ' + secs : '') + ' · Show work';
  $('traceDl').hidden = false;
  $('traceDl')._investigation = inv;

  const rows = [];
  rows.push(['Trace', String(inv.id)]);
  rows.push(['Source', String(inv.source || 'analysis')]);
  const lf = inv.langfuse === 'sent' ? 'Langfuse · sent' : inv.langfuse === 'failed' ? 'Langfuse · failed' : 'Langfuse · off';
  rows.push(['Telemetry', lf]);
  const usage = (Array.isArray(inv.steps) ? inv.steps : []).reduce((a, s) => {
    if (s.usage) { a.input += s.usage.input || 0; a.output += s.usage.output || 0; a.any = true; }
    return a;
  }, { input: 0, output: 0, any: false });
  if (usage.any) rows.push(['Tokens', usage.input + ' in · ' + usage.output + ' out']);
  for (const [k, v] of rows) {
    const d = document.createElement('div');
    d.className = 'tm-row';
    const kk = document.createElement('span');
    kk.className = 'tm-k';
    kk.textContent = k;
    const vv = document.createElement('span');
    vv.className = 'tm-v';
    vv.textContent = v;
    d.appendChild(kk);
    d.appendChild(vv);
    if (k === 'Trace') {
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'tm-copy';
      copy.textContent = 'Copy ID';
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(String(inv.id));
          copy.textContent = 'Copied';
        } catch {
          const sel = window.getSelection();
          sel.removeAllRanges();
          const r = document.createRange();
          r.selectNodeContents(vv);
          sel.addRange(r);
          copy.textContent = 'Select ID';
        }
      });
      d.appendChild(copy);
    }
    meta.appendChild(d);
  }
}

function showLoadError() {
  $('lead').hidden = true;
  $('verdictBox').hidden = false;
  $('verdictTitle').textContent = 'Match data unavailable';
  $('verdictBody').textContent = 'Could not load the match snapshot.';
  $('refs').textContent = '';
  $('traceBox').hidden = true;
  $('traceDl')._investigation = null;
  $('revealBtn').hidden = true;
  $('dlBtn').hidden = true;
  $('frozenBox').hidden = true;
}

function setPlaying(v) {
  playing = v;
  $('playBtn').textContent = playing ? '❚❚' : '▶';
  $('playBtn').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  if (playing) {
    if (playTimer) clearInterval(playTimer);
    playTimer = setInterval(() => {
      if (at >= AT_MAX) { setPlaying(false); return; }
      seek(at + 3, { celebrate: true }); // ~6x real time
    }, 500);
  } else if (playTimer) {
    clearInterval(playTimer);
    playTimer = null;
  }
}

function render(state, celebrate) {
  const prevLatest = lastState?.shots?.at(-1)?.id;
  const prevScoreSum = lastScoreSum;
  const prevAt = lastAt;
  lastState = state;
  lastAt = at;
  setModeBadge(state.mode);

  const scoreSum = state.score[0] + state.score[1];
  if (celebrate && prevScoreSum !== null && scoreSum > prevScoreSum && at > prevAt) {
    const goal = (state.shots || []).filter((s) => s.outcome === 'Goal' && s.t <= at).at(-1);
    if (goal) showGoalStamp(goal);
  }
  lastScoreSum = scoreSum;

  $('scoreline').textContent = state.score[0] + ' – ' + state.score[1];
  $('clock').textContent = mmss(at);
  $('scrubber').value = at;
  $('scrubber').setAttribute('aria-valuetext', mmss(at));
  $('scrubber').style.setProperty('--progress', ((at - AT_MIN) / (AT_MAX - AT_MIN) * 100) + '%');

  renderGoalMarkers(state);
  renderPrevWindow(state);
  renderCompare(state);
  renderSwing(state);
  if (state.insight) renderInsight(state.insight);

  const shots = state.shots || [];
  // Reset selection when a new latest shot arrives, even if the old one still exists.
  if (shots.at(-1)?.id !== prevLatest) {
    selected = shots.at(-1)?.id ?? null;
  } else if (!shots.some((s) => s.id === selected)) {
    selected = shots.length ? shots[shots.length - 1].id : null;
  }
  renderPitch(state, false);
  renderCaption(state);
  renderNavButtons(state);
  markActiveRef();
  displayStory(state);
  syncControls();
}

function showGoalStamp(goal) {
  const stamp = $('goalStamp');
  stamp.textContent = '';
  const l1 = document.createElement('span');
  l1.className = 'gs-main';
  l1.textContent = 'GOAL';
  const l2 = document.createElement('span');
  l2.className = 'gs-sub';
  l2.textContent = mmss(goal.t) + ' · ' + goal.player;
  stamp.appendChild(l1);
  stamp.appendChild(l2);
  stamp.hidden = false;
  stamp.classList.remove('gs-in');
  void stamp.offsetWidth;
  stamp.classList.add('gs-in');
  if (stampTimer) clearTimeout(stampTimer);
  stampTimer = setTimeout(clearStamp, 2500);
}

function clearStamp() {
  if (stampTimer) { clearTimeout(stampTimer); stampTimer = null; }
  $('goalStamp').hidden = true;
}

function renderGoalMarkers(state) {
  const wrap = $('goalMarkers');
  wrap.textContent = '';
  const seen = new Set();
  for (const s of state.shots || []) {
    if (s.outcome === 'Goal' && s.t <= at && !seen.has(s.id)) {
      seen.add(s.id);
      const m = document.createElement('span');
      m.className = 'goal-marker ' + (s.team === 0 ? 'gm-spain' : 'gm-england');
      m.style.left = ((s.t - AT_MIN) / (AT_MAX - AT_MIN) * 100) + '%';
      m.title = mmss(s.t);
      wrap.appendChild(m);
    }
  }
}

function midfieldCount(statsRow) {
  return statsRow.middleThirdPasses || 0;
}

function renderPrevWindow(state) {
  const box = $('prevCmp');
  const prev = state.previous;
  if (!prev || !(prev.end > prev.start) || !(at > state.start)) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const [pS, pE] = prev.stats.map(midfieldCount);
  const [cS, cE] = state.stats.map(midfieldCount);
  const maxV = Math.max(pS, pE, cS, cE, 1);
  $('pcPrevLabel').textContent = mmss(prev.start) + '–' + mmss(prev.end);
  $('pcCurLabel').textContent = mmss(state.start) + '–' + mmss(at);
  $('pcPrevS').style.width = (pS / maxV * 50) + '%';
  $('pcPrevE').style.width = (pE / maxV * 50) + '%';
  $('pcCurS').style.width = (cS / maxV * 50) + '%';
  $('pcCurE').style.width = (cE / maxV * 50) + '%';
  $('pcPrevCount').textContent = 'ESP ' + pS + ' · ENG ' + pE;
  $('pcCurCount').textContent = 'ESP ' + cS + ' · ENG ' + cE;
}

function renderCompare(state) {
  $('cmpStart').textContent = mmss(state.start);
  const [s, e] = state.stats;
  $('cmpS0').textContent = s.shots;
  $('cmpS1').textContent = Number(s.xg).toFixed(2);
  $('cmpS2').textContent = s.entries;
  $('cmpS3').textContent = s.passes;
  $('cmpE0').textContent = e.shots;
  $('cmpE1').textContent = Number(e.xg).toFixed(2);
  $('cmpE2').textContent = e.entries;
  $('cmpE3').textContent = e.passes;
}

const SWING_X = (t) => (t - AT_MIN) / (AT_MAX - AT_MIN) * 496;

function renderSwing(state) {
  const fig = $('swing');
  const svg = $('swingSvg');
  svg.textContent = '';
  const curve = state.curve;
  if (!Array.isArray(curve) || !curve.length) {
    fig.hidden = true;
    return;
  }
  fig.hidden = false;

  const MID = 43;
  let maxAbs = 0;
  for (const p of curve) maxAbs = Math.max(maxAbs, Math.abs(p.spain - p.england));
  const scale = maxAbs > 0 ? (MID - 6) / maxAbs : 0;
  const bw = 3.5; // fixed 30s sampling on the full second-half axis

  svg.appendChild(el('line', { x1: 0, y1: MID, x2: 500, y2: MID, stroke: 'var(--ink)', 'stroke-width': 1.5 }));

  const last = curve[curve.length - 1];
  curve.forEach((p, i) => {
    const diff = p.spain - p.england;
    const x = SWING_X(p.t);
    const h = Math.abs(diff) * scale;
    const bar = el('rect', {
      class: 'swing-bar',
      x: Math.max(0, x - bw / 2), width: bw,
      y: diff >= 0 ? MID - h : MID, height: h,
      fill: diff >= 0 ? 'var(--red)' : 'var(--navy)',
    });
    svg.appendChild(bar);
    // hit zones bounded by neighbouring bar midpoints — a click seeks the exact sample
    const left = i === 0 ? 0 : (SWING_X(curve[i - 1].t) + x) / 2;
    const right = i === curve.length - 1 ? Math.min(x + 2.5, 500) : (x + SWING_X(curve[i + 1].t)) / 2;
    const hit = el('rect', { class: 'swing-hit', x: left, width: right - left, y: 0, height: 86, fill: 'transparent' });
    const ht = el('title', {});
    ht.textContent = mmss(p.t) + ' · Spain ' + p.spain + ' / England ' + p.england;
    hit.appendChild(ht);
    hit.addEventListener('click', () => { setPlaying(false); seek(p.t); });
    svg.appendChild(hit);
  });

  // x-axis anchors + current-time tick
  for (const [t, label] of [[AT_MIN, '45′'], [3600, '60′'], [4500, '75′']]) {
    const a = el('text', { class: 'swing-axis', x: SWING_X(t) + 3, y: 98, 'pointer-events': 'none' });
    a.textContent = label;
    svg.appendChild(a);
  }
  const tick = el('line', { class: 'swing-now', x1: SWING_X(at), y1: 4, x2: SWING_X(at), y2: 82, stroke: 'var(--ink)', 'stroke-width': 1, 'stroke-dasharray': '2 3', 'pointer-events': 'none' });
  svg.appendChild(tick);

  const sSpan = document.createElement('span');
  sSpan.style.color = 'var(--red)';
  sSpan.textContent = 'Spain ' + last.spain;
  const eSpan = document.createElement('span');
  eSpan.style.color = 'var(--navy)';
  eSpan.textContent = 'England ' + last.england;
  $('swingCaption').replaceChildren('Last 5 min · ', sSpan, ' / ', eSpan, ' · completed passes from the middle third');
}

function renderInsight(ins) {
  $('verdictTitle').textContent = ins.title;
  $('verdictBody').textContent = ins.body;
  $('srcLabel').textContent = ins.investigation ? (ins.source || 'Analysis') : 'Match record';

  const refs = $('refs');
  refs.textContent = '';
  const byId = new Map((lastState?.shots || []).map((s) => [s.id, s]));
  const cited = (ins.refs || []).map((r) => byId.get(r)).filter(Boolean)
    .sort((a, b) => a.t - b.t); // chronological citations
  for (const shot of cited) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ref-btn';
    b.dataset.shotId = shot.id;
    const play = document.createElement('span');
    play.className = 'ref-play';
    play.textContent = '▸ ';
    b.appendChild(play);
    b.appendChild(document.createTextNode(mmss(shot.t) + ' · ' + shot.player));
    b.addEventListener('click', () => selectShot(shot.id));
    refs.appendChild(b);
  }
  markActiveRef();

  $('traceBox').hidden = false;
  renderInvestigationMeta(ins.investigation || null);
  const tl = $('traceList');
  tl.textContent = '';
  if (ins.investigation && Array.isArray(ins.investigation.steps)) {
    for (const step of ins.investigation.steps) renderLedgerStep(step, tl);
  } else {
    for (const line of ins.trace || []) {
      const li = document.createElement('li');
      li.textContent = line;
      tl.appendChild(li);
    }
  }
}

function markActiveRef() {
  root.querySelectorAll('.ref-btn').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.shotId) === selected);
  });
}

function selectShot(id, animate) {
  selected = id; // change plotted sequence + caption only — no time travel
  renderPitch(lastState, animate !== false);
  renderCaption(lastState);
  renderNavButtons(lastState);
  markActiveRef();
}

function renderNavButtons(state) {
  const shots = (state?.shots) || [];
  const idx = shots.findIndex((s) => s.id === selected);
  $('prevShot').disabled = idx <= 0;
  $('nextShot').disabled = idx === -1 || idx >= shots.length - 1;
}

function stepShot(dir) {
  const shots = (lastState?.shots) || [];
  const idx = shots.findIndex((s) => s.id === selected);
  const next = shots[idx + dir];
  if (next) selectShot(next.id);
}

function renderPitch(state, animate) {
  const svg = $('pitch');
  const keepFocus = document.activeElement && svg.contains(document.activeElement);
  const focusedId = keepFocus ? Number(document.activeElement.dataset.shotId) : null;
  svg.textContent = '';

  // stripes
  for (let i = 0; i < 10; i += 2) {
    svg.appendChild(el('rect', { class: 'stripe', x: i * PITCH_W * SCALE / 10, y: 0, width: PITCH_W * SCALE / 10, height: PITCH_H * SCALE }));
  }

  // chalk lines
  const line = (x1, y1, x2, y2, cls) => svg.appendChild(el('line', { class: cls || 'pitch-line', x1, y1, x2, y2 }));
  const rect = (x, y, w, h, cls) => svg.appendChild(el('rect', { class: cls || 'pitch-line', x, y, width: w, height: h }));
  const S = SCALE;
  rect(10, 10, PITCH_W * S - 20, PITCH_H * S - 20);
  line(PITCH_W * S / 2, 10, PITCH_W * S / 2, PITCH_H * S - 10);
  svg.appendChild(el('circle', { class: 'pitch-line', cx: PITCH_W * S / 2, cy: PITCH_H * S / 2, r: 9.15 * S }));
  svg.appendChild(el('circle', { class: 'pitch-line', cx: PITCH_W * S / 2, cy: PITCH_H * S / 2, r: 4 }));
  // penalty areas + six-yard + spots + arcs
  rect(10, 18 * S, 18 * S, 44 * S);
  rect(PITCH_W * S - 18 * S - 10, 18 * S, 18 * S, 44 * S);
  rect(10, 30 * S, 6 * S, 20 * S);
  rect(PITCH_W * S - 6 * S - 10, 30 * S, 6 * S, 20 * S);
  svg.appendChild(el('circle', { class: 'pitch-line-faint', cx: 12 * S, cy: 40 * S, r: 4 }));
  svg.appendChild(el('circle', { class: 'pitch-line-faint', cx: PITCH_W * S - 12 * S, cy: 40 * S, r: 4 }));
  svg.appendChild(el('path', { class: 'pitch-line-faint', d: 'M ' + (10 + 18 * S) + ' ' + 33 * S + ' A ' + 9.15 * S + ' ' + 9.15 * S + ' 0 0 1 ' + (10 + 18 * S) + ' ' + 47 * S }));
  svg.appendChild(el('path', { class: 'pitch-line-faint', d: 'M ' + (PITCH_W * S - 18 * S - 10) + ' ' + 33 * S + ' A ' + 9.15 * S + ' ' + 9.15 * S + ' 0 0 0 ' + (PITCH_W * S - 18 * S - 10) + ' ' + 47 * S }));

  const shots = state.shots || [];
  const selShot = shots.find((s) => s.id === selected);

  // sequence + shot vector for selected shot (staggered draw on user selection)
  if (selShot) {
    let segIndex = 0;
    for (const seg of selShot.sequence || []) {
      const [x1, y1] = pt(seg.x, seg.y, selShot.team);
      const [x2, y2] = pt(seg.end[0], seg.end[1], selShot.team);
      const cls = (seg.kind === 'Pass' ? 'seq-pass' : 'seq-carry') + (animate ? ' seg-in' : '');
      const l = el('line', { class: cls, x1, y1, x2, y2, 'marker-end': 'url(#arrowCream)' });
      if (animate) l.style.animationDelay = (segIndex * 90) + 'ms';
      svg.appendChild(l);
      const c = el('circle', { class: cls, cx: x1, cy: y1, r: 4 });
      if (animate) c.style.animationDelay = (segIndex * 90) + 'ms';
      svg.appendChild(c);
      segIndex++;
    }
    if (selShot.end) {
      const [x1, y1] = pt(selShot.x, selShot.y, selShot.team);
      const [x2, y2] = pt(selShot.end[0], selShot.end[1], selShot.team);
      const l = el('line', {
        class: 'shot-vec ' + (selShot.team === 0 ? 'v-spain' : 'v-england') + (animate ? ' seg-in' : ''),
        x1, y1, x2, y2, 'marker-end': 'url(#arrowShot)',
      });
      if (animate) l.style.animationDelay = (segIndex * 90) + 'ms';
      svg.appendChild(l);
    }
  }

  // markers (large invisible touch ring + visible dot)
  let focusTarget = null;
  for (const s of shots) {
    const [cx, cy] = pt(s.x, s.y, s.team);
    const isSel = s.id === selected;
    const g = el('g', { class: 'marker ' + (s.team === 0 ? 'm-spain' : 'm-england') + (isSel ? ' m-active' : ''), tabindex: '0', role: 'button', 'aria-label': s.player + ' ' + mmss(s.t) + ' ' + s.outcome });
    g.dataset.shotId = s.id;
    g.appendChild(el('circle', { class: 'hit', cx, cy, r: 20, fill: 'transparent' }));
    if (isSel) {
      const halo = el('circle', { class: 'halo', cx, cy, r: 16 });
      if (animate) halo.classList.add('halo-pop');
      g.appendChild(halo);
    }
    g.appendChild(el('circle', { cx, cy, r: isSel ? 11 : 8 }));
    if (s.outcome === 'Goal') g.appendChild(el('circle', { class: 'goal-ring', cx, cy, r: 14, stroke: s.team === 0 ? 'var(--red)' : 'var(--mustard)' }));
    const title = el('title', {});
    title.textContent = s.player + ' · ' + mmss(s.t) + ' · ' + s.outcome + ' · xG ' + Number(s.xg).toFixed(2);
    g.appendChild(title);
    g.addEventListener('click', () => selectShot(s.id));
    g.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectShot(s.id); } });
    svg.appendChild(g);
    if (keepFocus && (s.id === focusedId || isSel)) focusTarget = g;
  }

  // selected-shot ink tag anchored in midfield whitespace, dotted leader to marker
  if (selShot) {
    const [cx, cy] = pt(selShot.x, selShot.y, selShot.team);
    const TAG_X = PITCH_W * S / 2;
    const TAG_Y = 545;
    const label = selShot.player + '  ' + mmss(selShot.t);
    const tag = el('g', { class: 'shot-tag-g', 'pointer-events': 'none' });
    tag.appendChild(el('line', { class: 'tag-leader', x1: TAG_X, y1: TAG_Y - 14, x2: cx, y2: cy }));
    const approx = label.length * 12 + 24;
    tag.appendChild(el('rect', { class: 'tag-box', x: TAG_X - approx / 2, y: TAG_Y - 30, width: approx, height: 34, rx: 0 }));
    const txt = el('text', { class: 'shot-tag', x: TAG_X, y: TAG_Y - 8, 'text-anchor': 'middle' });
    txt.textContent = label;
    tag.appendChild(txt);
    svg.appendChild(tag);
  }

  // defs for arrowheads
  const defs = el('defs', {});
  const mk = (id, color) => {
    const m = el('marker', { id, viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' });
    m.appendChild(el('path', { d: 'M 0 0 L 10 5 L 0 10 z', fill: color }));
    defs.appendChild(m);
  };
  mk('arrowCream', 'var(--cream)');
  mk('arrowShot', 'var(--ink)');
  svg.appendChild(defs);

  if (focusTarget) focusTarget.focus();
}

function renderCaption(state) {
  const cap = $('shotCaption');
  cap.textContent = '';
  const s = (state.shots || []).find((x) => x.id === selected);
  if (!s) { cap.textContent = 'No shot selected.'; return; }
  const p = document.createElement('span');
  p.className = 'cap-player';
  p.textContent = s.player;
  cap.appendChild(p);
  cap.appendChild(document.createTextNode(
    ' · ' + (s.team === 0 ? 'Spain' : 'England') +
    ' · ' + mmss(s.t) +
    ' · ' + s.outcome +
    ' · xG ' + Number(s.xg).toFixed(2)));
}

/* ---- PNG keepsake export ---- */
function fitLines(ctx, text, x, y, maxW, lineH, maxLines) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  let i = 0;
  while (i < words.length && lines.length < maxLines) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width <= maxW || !line) {
      line = test;
      // an ultra-long single word still must fit
      while (ctx.measureText(line).width > maxW) line = line.slice(0, -1);
      i++;
    } else {
      lines.push(line);
      line = '';
    }
  }
  if (i < words.length) {
    // truncated — ellipsis on the final allowed line
    let last = line || lines.pop() || '';
    while (last && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
    line = last + '…';
  }
  lines.push(line);
  for (const l of lines.slice(0, maxLines)) { ctx.fillText(l, x, y); y += lineH; }
  return y;
}

async function downloadSnapshot() {
  if (!lastState || inFlight) return;
  // capture everything before any await — the card must match what is on screen
  const score = lastState.score.slice();
  const atNow = at;
  const ins = lastState.insight || {};
  const inv = lastState.insight?.investigation || null;
  const isRevealed = atNow >= REVEAL_AT;
  const frozenCopy = (isRevealed && $('frozenBox') && !$('frozenBox').hidden) ? frozen : null;
  const decisive = isRevealed ? (lastState.shots || []).find((s) => s.t > ANSWER_AT && s.outcome === 'Goal') : null;

  try { await document.fonts.ready; } catch { /* proceed */ }
  const W = 1280, H = 800;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const css = getComputedStyle(root);
  const C = (v) => css.getPropertyValue(v).trim();

  ctx.fillStyle = C('--cream');
  ctx.fillRect(0, 0, W, H);

  const ribbon = [C('--red'), C('--navy'), C('--sage'), C('--mustard')];
  ribbon.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(i * W / 4, 0, W / 4, 8); });

  // keepsake header
  ctx.fillStyle = C('--ink');
  ctx.font = '800 18px "JetBrains Mono", monospace';
  ctx.fillText(frozenCopy?.call ? 'SPORTWARREN / MY CALL: ' + frozenCopy.call : 'SPORTWARREN / ASK THE COTTAGE', 48, 72);
  ctx.fillStyle = C('--inkLight');
  ctx.fillText('EURO 2024 · FINAL · BERLIN', 48, 100);
  ctx.fillStyle = C('--ink');
  ctx.font = '700 88px Antonio, Impact, sans-serif';
  ctx.fillText(frozenCopy?.call ? '56 SECONDS LATER' : 'THE TURNING POINT', 48, 180);

  // navy ticket block beside the title: score + clock
  ctx.fillStyle = C('--navy');
  ctx.fillRect(W - 468, 64, 420, 120);
  ctx.fillStyle = C('--cream');
  ctx.font = '700 72px Antonio, Impact, sans-serif';
  ctx.fillText('ESP ' + score[0] + ' – ' + score[1] + ' ENG', W - 442, 144);
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillStyle = C('--mustard');
  ctx.fillText(mmss(atNow) + '  ·  2ND HALF', W - 442, 172);

  ctx.fillStyle = C('--ink');
  ctx.fillRect(48, 228, W - 96, 3);

  let y = 294;
  ctx.fillStyle = C('--ink');

  if (frozenCopy) {
    // the fan's earlier read, clearly labelled as before the reveal
    ctx.font = '800 16px "JetBrains Mono", monospace';
    ctx.fillStyle = C('--inkLight');
    fitLines(ctx, 'READ AT 85:00 · ' + frozenCopy.source + ' · “' + frozenCopy.question + '”', 48, y, W - 96, 20, 1);
    y += 20;
    ctx.fillStyle = C('--red');
    ctx.fillRect(48, y, 6, 86);
    ctx.fillStyle = C('--ink');
    ctx.font = '700 40px Antonio, Impact, sans-serif';
    y = fitLines(ctx, frozenCopy.title.toUpperCase(), 70, y + 42, W - 140, 44, 2);
    ctx.font = '20px Georgia, serif';
    y = fitLines(ctx, frozenCopy.body, 70, y + 14, W - 140, 28, 3);
    y += 34;
    ctx.fillStyle = C('--red');
    ctx.font = '700 44px Antonio, Impact, sans-serif';
    const then = 'THEN: ' + mmss(decisive.t) + ' · ' + decisive.player.toUpperCase() + ' — GOAL ' + score[0] + '–' + score[1];
    y = fitLines(ctx, then, 48, y, W - 96, 48, 2);
    ctx.fillStyle = C('--ink');
    ctx.font = '20px Georgia, serif';
    y = fitLines(ctx, ins.body || '', 48, y + 16, W - 96, 28, 3);
  } else {
    ctx.font = '700 44px Antonio, Impact, sans-serif';
    y = fitLines(ctx, (ins.title || '').toUpperCase(), 48, y, W - 96, 50, 2);
    ctx.font = '22px Georgia, serif';
    y = fitLines(ctx, ins.body || '', 48, y + 16, W - 96, 30, 4);
  }

  ctx.font = '700 16px "JetBrains Mono", monospace';
  ctx.fillStyle = C('--inkLight');
  const srcFoot = inv ? 'SOURCE: ' + String(ins.source || 'Analysis').toUpperCase() : 'MATCH RECORD · STATSBOMB';
  ctx.fillText(srcFoot, 48, 700);

  // footer credit with official StatsBomb logo
  ctx.fillRect(48, H - 78, W - 96, 2);
  const credit = 'EVERY MATCH LEAVES A MARK · DATA: STATSBOMB OPEN DATA';
  ctx.font = '700 16px "JetBrains Mono", monospace';
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = logo;
    });
    const h = 28, w = img.width * (h / img.height);
    ctx.drawImage(img, 48, H - 58, w, h);
    ctx.fillText(credit, 48 + w + 14, H - 37);
  } catch {
    ctx.fillText(credit, 48, H - 37);
  }

  const a = document.createElement('a');
  a.download = 'turning-point-' + mmss(atNow).replace(':', '') + '.png';
  a.href = cv.toDataURL('image/png');
  a.click();

  const dl = $('dlBtn');
  if (dl._fbTimer) clearTimeout(dl._fbTimer);
  dl.textContent = '✓ Saved';
  dl._fbTimer = setTimeout(() => { dl.textContent = '↓ Save moment'; dl._fbTimer = null; }, 2000);
}

function downloadTrace() {
  const inv = $('traceDl')._investigation;
  if (!inv || inv.at !== at || inFlight) return;
  const blob = new Blob([JSON.stringify(inv, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.download = 'turning-point-trace-' + mmss(at).replace(':', '') + '.json';
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---- wiring ---- */
listen($('playBtn'), 'click', () => setPlaying(!playing));
listen($('resetBtn'), 'click', () => { setPlaying(false); seek(ANSWER_AT, { reset: true }); });
listen($('jumpBtn'), 'click', () => { setPlaying(false); seek(at + 60, { celebrate: true }); });
listen($('revealBtn'), 'click', () => { setPlaying(false); seek(REVEAL_AT, { celebrate: true }); });
listen($('scrubber'), 'input', (e) => { setPlaying(false); seek(Number(e.target.value)); });
listen($('prevShot'), 'click', () => stepShot(-1));
listen($('nextShot'), 'click', () => stepShot(1));
listen($('askInput'), 'focus', () => {
  setPlaying(false);
  if (inputPrimed) { $('askInput').select(); inputPrimed = false; }
});
listen($('askForm'), 'submit', (e) => {
  e.preventDefault();
  const q = $('askInput').value.trim();
  if (q) { setPlaying(false); investigate(q); }
});
root.querySelectorAll('.sugg-btn').forEach((b) => {
  listen(b, 'click', () => { $('askInput').value = b.dataset.q; investigate(b.dataset.q); });
});
listen($('dlBtn'), 'click', downloadSnapshot);
listen($('traceDl'), 'click', downloadTrace);
const shareBtn = $('shareMoment');
if (shareBtn) {
  shareBtn.hidden = !onShare;
  listen(shareBtn, 'click', async () => {
    if (!onShare || !lastState || inFlight || !lastState.insight) return;
    const st = $('shareStatus');
    try {
      const shared = await onShare({ at: lastState.at, title: lastState.insight.title, body: lastState.insight.body });
      if (st) st.textContent = shared === 'shared' ? 'Shared — squad can open it' : 'Link copied — send it in your group chat';
    } catch (err) {
      if (err && err.name === 'AbortError') return; // user closed the share sheet
      if (st) st.textContent = 'Could not share — copy the address bar instead';
    }
    if (st) setTimeout(() => { st.textContent = ''; }, 2500);
  });
}

const destroyShow = mountMatchday(root, {
  askUrl, readInvestigation, mmss, seek, setPlaying, downloadSnapshot,
  getState: () => lastState,
  adopt(result, question, call) {
    lastState.insight = result;
    frozen = { title: result.title, body: result.body, source: result.source, question, call };
    renderInsight(result);
    displayStory(lastState);
    if (result.refs?.length) selectShot(result.refs[0]);
  },
});

if (location.hash === '#analysis') seek(ANSWER_AT, { reset: true }); // matchday owns the 5100 fetch on the show path

return () => {
  destroyShow();
  revision++; // any in-flight response is now stale
  lifetime.abort();
  if (playTimer) { clearInterval(playTimer); playTimer = null; }
  if (askTimer) { clearInterval(askTimer); askTimer = null; }
  if (stampTimer) { clearTimeout(stampTimer); stampTimer = null; }
  const dl = $('dlBtn');
  if (dl && dl._fbTimer) { clearTimeout(dl._fbTimer); dl._fbTimer = null; }
};
}
