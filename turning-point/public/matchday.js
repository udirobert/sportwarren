// Cinematic Matchday Mode — fullscreen audience-participation show for the
// Turning Point replay. Shared by the standalone demo and the integrated app.
// All dynamic values go through textContent; layout is static markup only.
export function mountMatchday(root, {
  askUrl, readInvestigation, mmss, seek, setPlaying,
  downloadSnapshot, getState, adopt,
}) {
  const host = root === document.documentElement ? document.body : root;
  const lifetime = new AbortController();
  let v = 0; // version token — every timer/async path checks it
  let sound = false;
  let call = null; // 'GO FOR IT' | 'HOLD THE LINE' | 'ASKED FIRST'
  let busy = false;
  let original = null; // the fan's actual 85:00 answer — never the post-reveal read
  let finished = false;
  let skipNow = null;
  let fsRequested = false;

  const stage = document.createElement('dialog');
  stage.className = 'md-stage';
  stage.setAttribute('aria-label', 'The 56-second test');
  stage.innerHTML = `
<div class="md-ribbon" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
<div class="md-top">
  <span class="md-brand"><svg viewBox="0 0 18 14" aria-hidden="true" width="18" height="14"><rect width="18" height="3" fill="var(--red)"/><rect y="5.5" width="18" height="3" fill="var(--ink)"/><rect y="11" width="18" height="3" fill="var(--red)"/></svg> SportWarren · The 56-second test</span>
  <span class="md-top-actions">
    <button type="button" class="md-t-btn" data-md="sound" aria-pressed="false">Sound off</button>
    <button type="button" class="md-t-btn" data-md="full" hidden>Fullscreen</button>
    <button type="button" class="md-t-btn" data-md="close">Analysis view</button>
  </span>
</div>
<section class="md-act" data-act="1">
  <div class="md-copy">
    <p class="md-dateline">BERLIN · EURO 2024 FINAL · 85:00</p>
    <h2 class="md-h">YOU&rsquo;RE IN THE<br><em>ENGLAND</em> DUGOUT.</h2>
    <p class="md-sub">I need you to make a decision. It&rsquo;s the 85th minute. Palmer&rsquo;s made it 1&ndash;1. What do you do?</p>
    <div class="md-pick">Make your call <span aria-hidden="true">&#10549;</span></div>
    <div class="md-choices">
      <button type="button" class="md-choice md-choice-go" data-md="go">Go for it</button>
      <button type="button" class="md-choice md-choice-hold" data-md="hold">Hold the line</button>
    </div>
    <button type="button" class="md-ask-first" data-md="ask">Ask the analyst first</button>
    <p class="md-note">Your call won&rsquo;t change the replay. <span data-md="modelabel"></span> <button type="button" class="md-ask-first" data-md="retry" hidden>Try again</button></p>
    <p class="md-err" data-md="err" role="alert" hidden></p>
  </div>
  <div class="md-art">
    <div class="md-score"><span class="md-flag md-flag-es" aria-hidden="true"></span><strong data-md="score">SPAIN – ENGLAND</strong><span class="md-flag md-flag-en" aria-hidden="true"></span></div>
    <div class="md-paperpitch"><svg data-md="poster" viewBox="0 0 120 80" role="img" aria-label="Second-half shots through 85 minutes"><g stroke="currentColor" stroke-width=".36" fill="none"><path d="M1 1H119V79H1ZM60 1V79M1 18H18V62H1M119 18H102V62H119M1 30H7V50H1M119 30H113V50H119"/><circle cx="60" cy="40" r="9.15"/><circle cx="60" cy="40" r=".6"/></g><g data-md="dots"></g></svg><div class="md-clockbadge">85:00</div></div>
    <p class="md-key"><b>&#9679; SPAIN</b>&emsp;&#9679; ENGLAND&emsp;/&emsp;SECOND-HALF SHOTS</p>
  </div>
  <ol class="md-steps" data-md="steps" aria-live="polite"></ol>
</section>
<section class="md-act" data-act="2" hidden>
  <p class="md-dateline"><span data-md="call"></span> · Evidence locked at 85:00</p>
  <p class="md-sub">Everyone remembers Palmer&rsquo;s equaliser.<br>England were level. Were they in control?</p>
  <p class="md-source" data-md="source"></p>
  <div class="md-counter"><strong><span data-md="nowS">–</span> : <span data-md="nowE">–</span></strong><span class="md-counter-l">Midfield passes since Palmer · 12 min 52 sec</span></div>
  <div class="md-bars"><i data-md="barS"></i><i data-md="barE"></i></div>
  <p class="md-before">Same window before: <span data-md="prev"></span><br>Since the equaliser · Shots <span data-md="shots"></span> · Box entries <span data-md="entries"></span></p>
  <h2 class="md-h md-h-cream" data-md="title"></h2>
  <p class="md-body" data-md="body"></p>
  <div class="md-choices">
    <button type="button" class="md-t-btn" data-md="work">Show work</button>
    <button type="button" class="md-choice md-choice-go" data-md="play">Let&rsquo;s see what happened next &rarr;</button>
  </div>
  <aside data-md="workPanel" class="md-work" hidden>
    <p>INVESTIGATION · THROUGH 85:00</p>
    <div class="md-explain" data-md="explain"></div>
    <dl class="md-partners">
      <div><dt>Anthropic</dt><dd data-md="claudeRole"></dd></div>
      <div><dt>ClickHouse</dt><dd data-md="chRole"></dd></div>
      <div><dt>Langfuse</dt><dd data-md="lfRole"></dd></div>
    </dl>
    <button type="button" class="md-t-btn" data-md="back">Back to the verdict</button>
    <ol data-md="findings"></ol>
  </aside>
</section>
<section class="md-act" data-act="3" hidden>
  <div class="md-clockbadge"><span data-md="clock">85:00</span></div>
  <svg class="md-pitch" data-md="svg" viewBox="-3 -3 126 86" role="img" aria-label="Final attacking sequence"></svg>
  <p class="md-seg" data-md="seg" aria-live="polite"></p>
  <button type="button" class="md-t-btn" data-md="skip">Skip</button>
  <div class="md-stamp" data-md="stamp" hidden>
    <p class="md-stamp-big">56 SECONDS LATER.</p>
    <p class="md-stamp-score" data-md="stampScore"></p>
    <p class="md-stamp-sub" data-md="scorer"></p>
    <div class="md-tear"><p class="md-tear-l">Evidence, not a prediction · your 85:00 read</p><p class="md-tear-t" data-md="frozenT"></p><p class="md-tear-s" data-md="frozenS"></p></div>
    <div class="md-choices">
      <button type="button" class="md-choice md-choice-go" data-md="keep">Keep this moment &darr;</button>
      <button type="button" class="md-choice md-choice-hold" data-md="next">From Berlin to Tuesday night &rarr;</button>
    </div>
  </div>
</section>
<section class="md-act" data-act="4" hidden>
  <p class="md-dateline">BACK PAGE</p>
  <h2 class="md-h">12 MATES.<br>ONE PITCH.</h2>
  <p class="md-sub">Professional football has entire analytics departments. We have a WhatsApp group and one mate who remembers everything.</p>
  <div class="md-mini">
    <p class="md-mini-l">EXAMPLE · TUESDAY SIX-A-SIDE</p>
    <div class="md-row"><span>Sam</span><i style="width:60%"></i><b>3</b></div>
    <div class="md-row"><span>Alex</span><i style="width:40%"></i><b>2</b></div>
    <div class="md-row"><span>Mo</span><i style="width:20%"></i><b>1</b></div>
  </div>
  <p class="md-sub md-close-line">I built SportWarren to preserve that history. Today at Craven Cottage, I built the analyst to help us understand it.</p>
  <p class="md-mark">Every match leaves a mark.</p>
  <p class="md-note" data-md="whatNote" hidden>We know who scored. Without goal times, we can&rsquo;t say when the game changed.</p>
  <div class="md-choices">
    <button type="button" class="md-choice md-choice-go" data-md="scoresheet">Ask the scoresheet</button>
    <button type="button" class="md-choice md-choice-go" data-md="what" hidden>What changed?</button>
    <button type="button" class="md-choice md-choice-hold" data-md="replay">Start again</button>
    <button type="button" class="md-t-btn" data-md="explore">Explore the evidence</button>
  </div>
</section>
<footer class="md-foot"><img class="md-logo" alt="StatsBomb"><span>StatsBomb Open Data</span><span class="md-credits"><b>Anthropic</b> · Analysis &nbsp; <b>ClickHouse</b> · 5 min windows &nbsp; <b>Langfuse</b> · Tracing</span></footer>`;
  host.append(stage);

  const q = (sel) => stage.querySelector(sel);
  const setText = (sel, t) => { q(sel).textContent = t; };
  const on = (sel, fn) => q(sel).addEventListener('click', fn, { signal: lifetime.signal });
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const logoImg = host.querySelector('img.sb-logo');
  if (logoImg && logoImg.getAttribute('src')) q('.md-logo').src = logoImg.getAttribute('src');

  if (document.documentElement.requestFullscreen) q('[data-md="full"]').hidden = false;

  const kickabout = host.querySelector('#kickabout');
  q('[data-md="scoresheet"]').hidden = !kickabout;
  q('[data-md="what"]').hidden = !!kickabout;

  function act(n) {
    stage.querySelectorAll('.md-act').forEach((el) => { el.hidden = el.dataset.act !== String(n); });
    stage.dataset.act = n;
    stage.scrollTop = 0;
    const h = stage.querySelector('[data-act="' + n + '"] .md-h');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  const panel = q('[data-md="workPanel"]');
  function pointTo(key) {
    stage.querySelector('.md-cued')?.classList.remove('md-cued');
    if (key) q(`[data-md="${key}"]`).classList.add('md-cued');
  }
  function toggleWork(open) {
    panel.hidden = !open;
    for (const child of panel.parentElement.children) {
      if (child !== panel) child.inert = open;
    }
    pointTo(open ? 'back' : 'play');
    q(open ? '[data-md="back"]' : '[data-md="play"]').focus({ preventScroll: true });
    stage.scrollTop = 0;
  }

  function refresh() {
    const state = getState();
    const mode = state && state.mode;
    setText('[data-md="modelabel"]', !state ? 'Loading the replay…'
      : mode === 'claude' ? 'Claude • live'
      : mode === 'recorded' ? 'Claude • recorded'
      : 'Local analysis');
    setText('[data-md="ask"]', mode === 'claude' ? 'Ask Claude first' : 'Ask the analyst first');
    const ready = !!state && state.at === 5100;
    q('[data-md="go"]').disabled = !ready || busy;
    q('[data-md="hold"]').disabled = !ready || busy;
    q('[data-md="ask"]').disabled = !ready || busy;
    if (!ready) return; // never stamp a stale score or future dots on the poster
    setText('[data-md="score"]', 'SPAIN ' + state.score[0] + ' – ' + state.score[1] + ' ENGLAND');
    const dots = q('[data-md="dots"]');
    dots.replaceChildren();
    for (const shot of state.shots || []) {
      const [px, py] = shot.team ? [120 - shot.x, 80 - shot.y] : [shot.x, shot.y];
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', px);
      dot.setAttribute('cy', py);
      dot.setAttribute('r', shot.outcome === 'Goal' ? 1.9 : 1.15);
      dot.setAttribute('fill', shot.team ? 'var(--mustard)' : 'var(--red)');
      dot.setAttribute('stroke', 'var(--cream)');
      dot.setAttribute('stroke-width', '.3');
      dots.append(dot);
    }
  }

  async function decide(choice) {
    if (busy) return;
    busy = true;
    call = choice;
    const my = ++v;
    q('[data-md="err"]').hidden = true;
    const list = q('[data-md="steps"]');
    list.textContent = '';
    refresh();
    const question = 'Did England take control?';
    list.setAttribute('aria-label', question);
    try {
      const response = await fetch(askUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
        body: JSON.stringify({ at: 5100, question }),
      });
      const result = await readInvestigation(response, (ev) => {
        if (my !== v || ev.type !== 'step' || !ev.step) return;
        let li = list.children[ev.step.id - 1];
        if (!li) { li = document.createElement('li'); list.append(li); }
        li.textContent = (ev.step.title || ev.step.name) + (ev.step.state === 'done' ? ' ✓' : '…');
      });
      if (my !== v || !stage.open) return;
      if (!result || typeof result.title !== 'string') throw new Error('interrupted');
      adopt(result, question, call);
      original = result;
      const st = getState();
      setText('[data-md="call"]', 'Your call · ' + call);
      setText('[data-md="source"]', result.source || 'Analysis');
      const trace = result.investigation;
      const recorded = trace?.recorded === true;
      const window = st.curve?.find(row => row.t === st.at);
      setText('[data-md="claudeRole"]', result.source?.startsWith('Claude')
        ? `Claude API chose the tools. Agent SDK wrote the verdict${recorded ? ' (recorded)' : ''}.`
        : 'Claude did not generate this answer. See the source on the verdict.');
      setText('[data-md="chRole"]', window
        ? `chDB counted midfield passes in rolling windows. Last 5 min: Spain ${window.spain}, England ${window.england}.`
        : 'Rolling five-minute chart unavailable in this replay.');
      setText('[data-md="lfRole"]', recorded || trace?.langfuse === 'sent'
        ? `${recorded ? 'Original trace' : 'Trace sent'}: ${trace.steps.length} steps in ${(trace.ms / 1000).toFixed(1)}s, including citation checks.`
        : trace?.langfuse === 'failed' ? 'Trace export unavailable. Steps shown locally.' : 'Cloud tracing off. Steps shown locally.');
      setText('[data-md="explain"]', result.source?.startsWith('Claude')
        ? 'Claude chose what to investigate. We masked the team and player names and gave it nothing beyond 85:00.'
        : 'This read uses the local scoresheet. Only events through 85:00 count.');
      setText('[data-md="title"]', result.title);
      setText('[data-md="body"]', result.body);
      const mid = (r) => (r && r.middleThirdPasses) || 0;
      const num = (r, k) => (r && r[k]) || 0;
      const cur = st && st.stats ? st.stats.map(mid) : [0, 0];
      const prev = st && st.previous && st.previous.stats ? st.previous.stats.map(mid) : [0, 0];
      const shots = st && st.stats ? st.stats.map((r) => num(r, 'shots')) : [0, 0];
      const entries = st && st.stats ? st.stats.map((r) => num(r, 'entries')) : [0, 0];
      setText('[data-md="nowS"]', String(cur[0]));
      setText('[data-md="nowE"]', String(cur[1]));
      setText('[data-md="prev"]', 'Spain ' + prev[0] + ' · England ' + prev[1]);
      setText('[data-md="shots"]', shots[0] + ' : ' + shots[1]);
      setText('[data-md="entries"]', entries[0] + ' : ' + entries[1]);
      const maxV = Math.max(cur[0], cur[1], 1);
      q('[data-md="barS"]').style.width = (cur[0] / maxV * 100) + '%';
      q('[data-md="barE"]').style.width = (cur[1] / maxV * 100) + '%';
      const findings = q('[data-md="findings"]');
      findings.replaceChildren();
      for (const step of result.investigation?.steps || []) {
        const li = document.createElement('li');
        const strong = document.createElement('strong');
        strong.textContent = step.title;
        li.append(strong, document.createTextNode(' — ' + step.detail));
        findings.append(li);
      }
      act(2);
      pointTo('work');
    } catch {
      if (my === v && stage.open) {
        const err = q('[data-md="err"]');
        err.textContent = 'The analyst could not answer. Try again.';
        err.hidden = false;
      }
    } finally {
      if (my === v) { busy = false; refresh(); }
    }
  }

  function swell() {
    if (!sound) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = Math.floor(ctx.sampleRate * 2.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.min(1, i / (len * 0.35)) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.value = 0.35;
      src.connect(f).connect(g).connect(ctx.destination);
      src.start();
      src.onended = () => ctx.close();
    } catch { /* audio unavailable */ }
  }

  async function playMinute() {
    pointTo(null);
    const my = ++v;
    finished = false;
    q('[data-md="skip"]').hidden = false;
    act(3);
    const svg = q('[data-md="svg"]');
    svg.textContent = '';
    q('[data-md="stamp"]').hidden = true;
    setText('[data-md="clock"]', '85:00');
    await seek(5160, { celebrate: true });
    if (my !== v || !stage.open) return;
    const after = getState();
    const goal = after && (after.shots || []).find((s) => s.t > 5100 && s.outcome === 'Goal');
    if (!goal) { closeShow(); return; }
    const rotate = goal.team === 1;
    const P = (x, y) => rotate ? [120 - x, 80 - y] : [x, y];
    const NS = 'http://www.w3.org/2000/svg';
    const E = (t, a) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); svg.appendChild(n); return n; };
    // chalkboard line art
    E('rect', { class: 'md-ln', x: 0, y: 0, width: 120, height: 80 });
    E('line', { class: 'md-ln', x1: 60, y1: 0, x2: 60, y2: 80 });
    E('circle', { class: 'md-ln', cx: 60, cy: 40, r: 9 });
    E('rect', { class: 'md-ln', x: 102, y: 24, width: 14, height: 32 });
    E('rect', { class: 'md-ln', x: 114, y: 32, width: 2, height: 16 });
    const segs = (goal.sequence || []).slice();
    segs.push({ x: goal.x, y: goal.y, end: goal.end || [goal.x + 6, goal.y], kind: 'Shot', player: goal.player });
    const paths = [];
    for (const seg of segs) {
      const [x1, y1] = P(seg.x, seg.y);
      const [x2, y2] = P(seg.end[0], seg.end[1]);
      const p = E('path', { class: 'md-path ' + (seg.kind === 'Shot' ? 'md-path-shot' : ''), d: `M ${x1} ${y1} L ${x2} ${y2}` });
      const len = Math.hypot(x2 - x1, y2 - y1);
      p.style.strokeDasharray = String(len);
      p.style.strokeDashoffset = String(len);
      paths.push({ p, len });
    }
    const [sx, sy] = P(goal.x, goal.y);
    E('circle', { class: 'md-pt', cx: sx, cy: sy, r: 1.6 });
    const ball = E('circle', { class: 'md-ball', r: 1.4 });
    const dur = reduced() ? 0 : 4500;
    const t0 = performance.now();
    const totalLen = paths.reduce((a, s) => a + s.len, 0) || 1;
    skipNow = null;
    const finishShow = () => {
      if (finished || my !== v || !stage.open) return;
      finished = true;
      q('[data-md="skip"]').hidden = true;
      const now = getState();
      setText('[data-md="stampScore"]', 'SPAIN ' + now.score[0] + '–' + now.score[1] + ' ENGLAND');
      setText('[data-md="scorer"]', mmss(goal.t) + ' · ' + goal.player);
      const ins = original || {};
      setText('[data-md="frozenT"]', ins.title || '');
      setText('[data-md="frozenS"]', ins.source || '');
      setText('.md-tear-l', 'Your call: ' + (call || 'WATCHED') + ' · Read locked at 85:00');
      q('[data-md="stamp"]').hidden = false;
      pointTo('keep');
      q('[data-md="stamp"]').classList.remove('md-stamp-in');
      void q('[data-md="stamp"]').offsetWidth;
      q('[data-md="stamp"]').classList.add('md-stamp-in');
      swell();
    };
    skipNow = finishShow;
    let travelled = 0, segIdx = 0;
    const frame = (now) => {
      if (finished || my !== v || !stage.open) return;
      const k = dur ? Math.min(1, (now - t0) / dur) : 1;
      setText('[data-md="clock"]', mmss(5100 + k * (goal.t - 5100)));
      const target = k * totalLen;
      let remaining = target;
      for (const item of paths) {
        item.p.style.strokeDashoffset = String(Math.max(0, item.len - remaining));
        remaining = Math.max(0, remaining - item.len);
      }
      while (segIdx < paths.length - 1 && travelled + paths[segIdx].len < target) { travelled += paths[segIdx].len; segIdx++; }
      const seg = paths[segIdx];
      const frac = seg && seg.len ? Math.min(1, Math.max(0, (target - travelled) / seg.len)) : 0;
      if (seg) {
        const d = seg.p.getAttribute('d').split(/[ML ]+/).filter(Boolean).map(Number);
        ball.setAttribute('cx', d[0] + (d[2] - d[0]) * frac);
        ball.setAttribute('cy', d[1] + (d[3] - d[1]) * frac);
        const who = segs[segIdx].player || 'The ball';
        setText('[data-md="seg"]', segIdx < paths.length - 1 ? who + ' · ' + segs[segIdx].kind : goal.player + ' hits it…');
      }
      if (k < 1) requestAnimationFrame(frame);
      else finishShow();
    };
    requestAnimationFrame(frame);
  }

  function openShow() {
    pointTo(null);
    call = null;
    busy = true; // block decisions until fresh 85:00 state lands
    finished = false;
    const my = ++v;
    setText('[data-md="keep"]', 'Keep this moment ↓');
    act(1);
    q('[data-md="steps"]').textContent = '';
    q('[data-md="err"]').hidden = true;
    q('[data-md="retry"]').hidden = true;
    panel.hidden = true;
    for (const child of panel.parentElement.children) { if (child !== panel) child.inert = false; }
    refresh();
    setPlaying(false);
    seek(5100, { reset: true }).then(() => {
      if (my !== v) return;
      busy = false;
      refresh();
      const st = getState();
      if (!st || st.at !== 5100) {
        const err = q('[data-md="err"]');
        err.textContent = 'Replay did not load.';
        err.hidden = false;
        q('[data-md="retry"]').hidden = false;
      } else {
        q('[data-md="retry"]').hidden = true;
      }
    });
    if (!stage.open) stage.showModal();
  }

  function closeShow(target) {
    v++;
    if (stage.open) stage.close();
    if (fsRequested) { document.exitFullscreen().catch(() => {}); fsRequested = false; }
    if (target === 'kickabout' && kickabout) {
      kickabout.open = true;
      kickabout.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' });
      return; // leave focus on the revealed section, not the opener
    }
    const opener = host.querySelector('#openShow');
    if (opener) opener.focus();
  }

  on('[data-md="sound"]', () => {
    sound = !sound;
    q('[data-md="sound"]').textContent = sound ? 'Sound on' : 'Sound off';
    q('[data-md="sound"]').setAttribute('aria-pressed', String(sound));
  });
  on('[data-md="full"]', () => {
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}); fsRequested = false; return; }
    document.documentElement.requestFullscreen().then(() => { fsRequested = true; }).catch(() => {});
  });
  on('[data-md="close"]', () => closeShow());
  on('[data-md="go"]', () => decide('GO FOR IT'));
  on('[data-md="hold"]', () => decide('HOLD THE LINE'));
  on('[data-md="ask"]', () => decide('ASKED FIRST'));
  on('[data-md="play"]', playMinute);
  on('[data-md="work"]', () => toggleWork(true));
  on('[data-md="back"]', () => toggleWork(false));
  on('[data-md="retry"]', openShow);
  on('[data-md="skip"]', () => { if (skipNow) skipNow(); });
  on('[data-md="keep"]', async () => {
    const current = v;
    await downloadSnapshot();
    if (v === current && stage.dataset.act === '3') {
      setText('[data-md="keep"]', 'Moment saved ✓');
      pointTo('next');
    }
  });
  on('[data-md="next"]', () => { act(4); pointTo(kickabout ? 'scoresheet' : 'what'); });
  on('[data-md="scoresheet"]', () => closeShow('kickabout'));
  on('[data-md="what"]', () => { q('[data-md="whatNote"]').hidden = !q('[data-md="whatNote"]').hidden; pointTo('replay'); });
  on('[data-md="replay"]', openShow);
  on('[data-md="explore"]', () => closeShow());
  stage.addEventListener('close', () => { v++; }, { signal: lifetime.signal });
  stage.addEventListener('cancel', (e) => {
    if (!panel.hidden) { e.preventDefault(); toggleWork(false); return; }
    v++;
  }, { signal: lifetime.signal });

  const opener = host.querySelector('#openShow');
  if (opener) opener.addEventListener('click', openShow, { signal: lifetime.signal });

  if (location.hash !== '#analysis') openShow();

  return () => {
    v++;
    lifetime.abort();
    if (stage.open) stage.close();
    if (fsRequested && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    stage.remove();
  };
}
