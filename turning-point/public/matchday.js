// Cinematic Matchday Mode — fullscreen audience-participation show for the
// Turning Point replay. Shared by the standalone demo and the integrated app.
// All dynamic values go through textContent; layout is static markup only.
export function mountMatchday(root, {
  askUrl, readInvestigation, mmss, seek, setPlaying,
  downloadSnapshot, getState, adopt,
}) {
  const host = root === document.documentElement ? document.body : root;
  const lifetime = new AbortController();
  const laptop = ['localhost', '127.0.0.1'].includes(location.hostname);
  const project = laptop && new URLSearchParams(location.search).get('langfuse');
  let tracing = !!project;
  let v = 0; // version token — every timer/async path checks it
  let sound = false;
  let call = null; // 'GO FOR IT' | 'HOLD THE LINE' | 'ASKED FIRST'
  let busy = false;
  let original = null; // the fan's actual 85:00 answer — never the post-reveal read
  let finished = false;
  let skipNow = null;
  let board = null; // optional tactical board/film module (loaded only when shots carry frames)
  let fsRequested = false;

  const stage = document.createElement('dialog');
  stage.className = 'md-stage';
  stage.setAttribute('aria-label', 'The 56-second test');
  const crowd = Array.from({ length: 13 }, (_, row) => Array.from({ length: 82 }, (_, col) => {
    const x = col * 8 + (row % 2) * 4;
    const y = 96 + row * 7 + 48 * Math.sin(Math.PI * x / 640);
    const colour = ['cream', 'cream', 'mustard', 'red', 'ink', 'navy'][(col * 17 + row * 7 + col * row) % 6];
    return `<path d="M${x} ${y}l4 -1" stroke="var(--${colour})" stroke-width="${2 + col % 3}"/>`;
  }).join('')).join('');
  stage.innerHTML = `
<div class="md-ribbon" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
<div class="md-top">
  <span class="md-brand"><svg viewBox="0 0 18 14" aria-hidden="true" width="18" height="14"><rect width="18" height="3" fill="var(--red)"/><rect y="5.5" width="18" height="3" fill="var(--ink)"/><rect y="11" width="18" height="3" fill="var(--red)"/></svg> SportWarren · The 56-second test</span>
  <span class="md-top-actions">
    <button type="button" class="md-t-btn md-lf-switch" data-md="lfSwitch" aria-pressed="false" hidden>Langfuse</button>
    <button type="button" class="md-t-btn" data-md="sound" aria-pressed="false">Sound off</button>
    <button type="button" class="md-t-btn" data-md="full" hidden>Fullscreen</button>
    <button type="button" class="md-t-btn" data-md="close">Analysis view</button>
  </span>
</div>
<section class="md-act" data-act="1">
  <div class="md-copy">
    <p class="md-dateline" data-md="event">Anthropic challenge · kickoff()</p>
    <h2 class="md-h">ASK THE<br><em>COTTAGE</em></h2>
    <p class="md-sub">Professional football remembers every pass. Grassroots football barely remembers last Tuesday.</p>
    <p class="md-sub md-promise" data-md="promise">Today at Craven Cottage, we built a Claude-powered football analyst to change that.</p>
    <p class="md-setup">Let&rsquo;s put it to the test &middot; Euro final &middot; 85:00</p>
    <p class="md-sub">You&rsquo;re managing England. It&rsquo;s 1&ndash;1. Five minutes left. What&rsquo;s your call?</p>
    <div class="md-choices">
      <button type="button" class="md-choice md-choice-go" data-md="go">Go for the win</button>
      <button type="button" class="md-choice md-choice-hold" data-md="hold">Hold the line</button>
    </div>
    <button type="button" class="md-ask-first" data-md="ask">Ask the analyst first</button>
    <p class="md-note"><strong class="md-agent" data-md="modelabel"></strong> Your call won&rsquo;t change the replay. <button type="button" class="md-ask-first" data-md="retry" hidden>Try again</button></p>
    <p class="md-err" data-md="err" role="alert" hidden></p>
  </div>
  <div class="md-art">
    <div class="md-score"><span class="md-flag md-flag-es" aria-hidden="true"></span><strong data-md="score">SPAIN – ENGLAND</strong><span class="md-flag md-flag-en" aria-hidden="true"></span></div>
    <div class="md-paperpitch"><svg class="md-terrace" viewBox="0 0 640 430" role="img" aria-label="An England supporter raises a scarf above the floodlit pitch in Berlin">
<defs>
 <pattern id="tpFlood" width="11" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="3.8" fill="var(--cream)"/></pattern>
 <pattern id="tpPrint" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".9" fill="var(--ink)" opacity=".26"/></pattern>
 <pattern id="tpGrass" width="116" height="116" patternUnits="userSpaceOnUse" patternTransform="skewX(-24)"><rect width="58" height="116" fill="var(--cream)" opacity=".13"/></pattern>
</defs>
<rect width="640" height="430" fill="var(--navy)"/>
<path fill="var(--cream)" opacity=".14" d="M12 30L102 56L520 245H170ZM630 30L543 48L144 260H482Z"/>
<path d="M-20 72Q320 190 660 72V270H-20Z" fill="var(--ink)"/>
<g transform="translate(30 9) rotate(13)"><path d="M36 34V120M48 34V120" stroke="var(--ink)" stroke-width="6"/><rect width="88" height="40" fill="url(#tpFlood)"/></g>
<g transform="translate(526 26) rotate(-12)"><path d="M36 34V120M48 34V120" stroke="var(--ink)" stroke-width="6"/><rect width="88" height="40" fill="url(#tpFlood)"/></g>
<path d="M-20 75Q320 195 660 75" fill="none" stroke="var(--cream)" stroke-width="5"/>
${crowd}
<path d="M-10 193Q320 281 650 193" fill="none" stroke="var(--red)" stroke-width="19"/>
<path d="M80 230H560L755 430H-115Z" fill="var(--sage)"/>
<path d="M80 230H560L755 430H-115Z" fill="url(#tpGrass)"/>
<g stroke="var(--cream)" stroke-width="3" fill="none"><path d="M82 232H558L748 428H-108ZM320 232V430M42 275H145L117 357H-38M598 275H495L523 357H678M594 294V267L638 302V336"/><ellipse cx="320" cy="311" rx="71" ry="26"/></g>
<g fill="var(--ink)" stroke="var(--ink)" stroke-width="5" stroke-linejoin="round">
<path d="M-15 438V389Q0 355 36 350L61 308Q85 281 111 310L113 347L170 430ZM640 435L636 329L616 305L602 326L608 354L561 432Z"/>
<path d="M90 430L110 381L141 363L81 200L66 148L91 135L137 207L201 315L288 322L366 185L395 130L420 136L406 210L341 367L390 430Z" fill="var(--cream)"/>
<path d="M93 430L116 368L154 334L126 279L175 247L213 295H277L314 247L363 275L336 339L386 430Z" fill="var(--cream)"/>
<path d="M100 430L117 377L166 342L152 374L252 430ZM318 430L349 364L383 430Z" fill="var(--navy)" stroke="none"/>
<path d="M123 278L172 245M315 244L366 274" stroke="var(--red)" stroke-width="11"/>
<path d="M207 285Q187 264 191 228L184 211L192 187L216 171L223 179L246 165L272 180L291 207L286 254L270 277L277 305Q243 334 202 306Z"/>
<path d="M198 302Q237 341 283 300" fill="none" stroke="var(--red)" stroke-width="8"/>
<g transform="rotate(-6 238 123)">
<path d="M29 106L442 94L464 217L419 211L400 144L76 152L65 238L23 229Z" fill="var(--red)"/>
<path d="M42 119L430 107M54 140L421 130M24 204L64 214M418 190L458 190" stroke="var(--cream)" stroke-width="6"/>
<path d="M110 91L372 84L367 152L108 159Z" fill="var(--red)" stroke="none"/>
<text x="242" y="142" text-anchor="middle" fill="var(--cream)" stroke="none" font-family="Antonio,sans-serif" font-size="54" font-weight="700" letter-spacing="4">ENGLAND</text>
<path d="M60 153L54 116L62 102L92 101L102 117L96 152ZM381 140L379 101L389 89L415 88L425 104L418 146Z" fill="var(--cream)"/>
</g></g>
<path fill="var(--red)" d="M235 352H250V411H235ZM215 374H270V388H215Z"/>
<rect width="640" height="430" fill="url(#tpPrint)"/>
</svg><div class="md-clockbadge">85:00</div></div>
  </div>
</section>
<section class="md-act md-investigation" data-act="reading" hidden>
  <div class="md-run">
    <div class="md-run-head"><p class="md-agent" data-md="engine"></p><b class="md-lf-tag">Langfuse · OpenTelemetry</b></div>
    <h2 class="md-h">Did England take control?</h2>
    <p class="md-lock">85:00 &middot; Replay locked &middot; No later events available</p>
    <ol data-md="steps" aria-live="polite" class="md-ledger"></ol>
  </div>
</section>
<section class="md-act" data-act="2" hidden>
  <div class="md-verdict-copy">
    <p class="md-dateline"><span data-md="call"></span> · Evidence locked at 85:00</p>
    <p class="md-sub">England were level. Who controlled midfield?</p>
    <p class="md-source" data-md="source"></p>
    <div class="md-counter"><strong><span data-md="nowS">–</span> : <span data-md="nowE">–</span></strong><span class="md-counter-l">Midfield passes since Palmer · 12 min 52 sec</span></div>
    <div class="md-passmap" aria-hidden="true"><div data-md="barS"></div><div data-md="barE"></div></div>
    <p class="md-before">One mark per completed pass. Before Palmer: <span data-md="prev"></span><br>Since Palmer: Shots <span data-md="shots"></span> · Box entries <span data-md="entries"></span></p>
    <h2 class="md-h md-h-cream" data-md="title"></h2>
    <p class="md-body" data-md="body"></p>
  </div>
  <div class="md-film" data-md="film" hidden></div>
</section>
<section class="md-act md-method" data-act="method" hidden>
  <div class="md-method-inner">
    <p class="md-dateline" data-md="methodTag">85:00 &middot; No hindsight</p>
    <h2 class="md-h" data-md="methodH">What did the analyst see?</h2>
    <div class="md-explain" data-md="explain"></div>
    <div class="md-trace" data-md="tracePanel">
      <div class="md-trace-head"><strong>ask-the-cottage</strong><b data-md="export"></b></div>
      <p data-md="traceStats"></p>
      <ol data-md="spans"></ol>
      <div class="md-trace-id"><code data-md="traceId"></code><a data-md="traceLink" target="_blank" rel="noopener noreferrer" hidden>Open in Langfuse &nearr;</a></div>
    </div>
    <dl class="md-partners">
      <div><dt>Anthropic</dt><dd data-md="claudeRole"></dd></div>
      <div><dt>ClickHouse</dt><dd data-md="chRole"></dd></div>
      <div><dt>Langfuse</dt><dd data-md="lfRole"></dd></div>
    </dl>
    <details class="md-audit"><summary>Inspect each step</summary><ol data-md="findings"></ol></details>
  </div>
</section>
<section class="md-act" data-act="3" hidden>
  <div class="md-clockbadge"><span data-md="clock">85:00</span></div>
  <div data-md="finalFilm" hidden></div>
  <svg class="md-pitch" data-md="svg" viewBox="-3 -3 126 86" role="img" aria-label="Final attacking sequence"></svg>
  <p class="md-seg" data-md="seg" aria-live="polite"></p>
  <button type="button" class="md-t-btn" data-md="skip">Skip</button>
  <div class="md-stamp" data-md="stamp" hidden>
    <p class="md-stamp-big">56 SECONDS LATER.</p>
    <div class="md-split">
      <div><p class="md-split-label" data-md="readLabel"></p><time>85:00</time><strong data-md="frozenT"></strong><small data-md="frozenS"></small></div>
      <div><p class="md-split-label">What happened</p><time data-md="goalClock"></time><strong data-md="stampScore"></strong><small data-md="scorer"></small></div>
    </div>
    <p class="md-takeaway" data-md="takeaway"></p>
    <div class="md-choices">
      <button type="button" class="md-save" data-md="keep">Download your match card &darr;</button>
    </div>
  </div>
</section>
<section class="md-act" data-act="4" hidden>
  <div class="md-friends">
    <p class="md-dateline">Tuesday night · Six-a-side</p>
    <h2 class="md-h">12 mates.<br>One pitch.</h2>
    <p class="md-sub">England have a team of analysts. We have a group chat and one mate who remembers every goal.</p>
    <p class="md-sub md-close-line">I built SportWarren so the games we play with our mates have a history, too.</p>
    <p class="md-mark">Every match leaves a mark.</p>
    <p class="md-note">We know who scored. Without goal times, we can&rsquo;t say when the game changed.</p>
    <div class="md-choices">
      <button type="button" class="md-ask-first" data-md="scoresheet">Ask the scoresheet</button>
      <button type="button" class="md-ask-first" data-md="explore">Explore the evidence</button>
    </div>
  </div>
  <div class="md-phone" role="group" aria-label="Example group chat">
    <div class="md-chathead"><span aria-hidden="true">12</span><div>Tuesday Night FC<small>12 mates · Example chat</small></div></div>
    <div class="md-chats">
      <p><b>Mo</b>Who scored tonight? I lost count.<small>21:14</small></p>
      <p><b>Sam</b>Pretty sure I got four&hellip;<small>21:15</small></p>
      <div class="md-slip"><b>SportWarren · Scoresheet</b>
        <div class="md-row"><span>Sam</span><i style="width:60%"></i><b>3</b></div>
        <div class="md-row"><span>Alex</span><i style="width:40%"></i><b>2</b></div>
        <div class="md-row"><span>Mo</span><i style="width:20%"></i><b>1</b></div>
        <small>6 goals recorded · No timestamps</small>
      </div>
      <p><b>Alex</b>Three, mate. The post doesn&rsquo;t count.<small>21:16</small></p>
    </div>
  </div>
</section>
<footer class="md-guide">
  <div class="md-progress"><b data-md="number"></b><img class="md-logo" alt="StatsBomb Open Data"></div>
  <p data-md="cue" aria-live="polite"></p>
  <button type="button" data-md="advance" hidden><span data-md="label"></span><kbd aria-hidden="true">&rarr;</kbd></button>
</footer>`;
  host.append(stage);

  const q = (sel) => stage.querySelector(sel);
  const setText = (sel, t) => { q(sel).textContent = t; };
  const on = (sel, fn) => q(sel).addEventListener('click', fn, { signal: lifetime.signal });
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lfSwitch = q('[data-md="lfSwitch"]');
  lfSwitch.hidden = !laptop;
  function traceView() {
    stage.classList.toggle('md-tracing', tracing);
    lfSwitch.setAttribute('aria-pressed', String(tracing));
    setText('[data-md="event"]', tracing ? 'Langfuse × Claude · Craven Cottage' : 'Anthropic challenge · kickoff()');
    setText('[data-md="promise"]', tracing
      ? 'Claude reads the match. Langfuse lets us replay how it got there, from the first tool call to the final citation.'
      : 'Today at Craven Cottage, we built a Claude-powered football analyst to change that.');
    setText('[data-md="methodTag"]', tracing ? 'Langfuse · OpenTelemetry · 85:00' : '85:00 · No hindsight');
    if (original) {
      const claude = original.source?.startsWith('Claude');
      setText('[data-md="methodH"]', tracing ? 'Replay the decision' : claude ? 'Could Claude peek at the result?' : 'What did the analyst see?');
      setText('[data-md="explain"]', tracing
        ? 'Which tools ran? Where did the time go? Did the citations pass?'
        : claude ? 'No. We hid the names, stopped the clock at 85:00 and asked who had control.'
        : 'Only events through 85:00 were available.');
    }
  }
  function renderTrace(trace) {
    const sent = trace?.langfuse === 'sent' && !trace.recorded;
    const status = trace?.recorded ? 'Recorded trace' : sent ? 'Sent to Langfuse'
      : trace?.langfuse === 'failed' ? 'Export failed · Local only' : 'Tracing off · Local only';
    const steps = trace?.steps || [];
    const tokens = steps.filter(step => step.usage);
    const total = key => tokens.reduce((sum, step) => sum + (step.usage[key] || 0), 0).toLocaleString('en-GB');
    const ms = trace?.ms || 0;
    setText('[data-md="export"]', status);
    setText('[data-md="traceStats"]', `${(ms / 1000).toFixed(2)}s · ${steps.length} steps` +
      (tokens.length ? ` · ${total('input')} tokens in / ${total('output')} out` : ''));
    const spans = q('[data-md="spans"]');
    spans.replaceChildren();
    for (const step of steps) {
      const row = document.createElement('li');
      const name = document.createElement('b');
      name.textContent = step.title;
      const bar = document.createElement('i');
      bar.style.width = `${Math.min(100, step.ms / Math.max(1, ms) * 100)}%`;
      const timing = document.createElement('span');
      timing.textContent = step.ms >= 1000 ? `${(step.ms / 1000).toFixed(2)}s` : `${step.ms}ms`;
      const note = document.createElement('small');
      note.textContent = (step.state === 'failed' ? 'Failed · ' : '') + step.detail;
      row.dataset.state = step.state;
      row.append(name, bar, timing, note);
      spans.append(row);
    }
    setText('[data-md="traceId"]', trace?.id || 'No trace ID');
    const link = q('[data-md="traceLink"]');
    link.hidden = !(sent && project && /^[a-z0-9]{15,40}$/i.test(project) && /^[a-f0-9]{32}$/i.test(trace.id));
    if (!link.hidden) link.href = `https://cloud.langfuse.com/project/${project}/traces?traceId=${trace.id}`;
    else link.removeAttribute('href');
    traceView();
  }

  const logoImg = host.querySelector('img.sb-logo');
  if (logoImg && logoImg.getAttribute('src')) q('.md-logo').src = logoImg.getAttribute('src');

  if (document.documentElement.requestFullscreen) q('[data-md="full"]').hidden = false;

  const kickabout = host.querySelector('#kickabout');
  q('[data-md="scoresheet"]').hidden = !kickabout;

  const beats = {
    1: ['01 / 05', 'We all remember Palmer’s equaliser. Who remembers yours?'],
    reading: ['01 / 05', 'Checking the match record up to 85:00…'],
    2: ['02 / 05', 'For every pass England completed in midfield, Spain made more than five.', 'See how we know', () => act('method')],
    method: ['03 / 05', 'The analyst saw nothing after 85:00. Now we will.', 'Play the next minute', playMinute],
    3: ['04 / 05', 'Watch the run into the box.'],
    goal: ['04 / 05', 'Now imagine having that for the games you play.', 'Back to Tuesday night', () => act(4)],
    4: ['05 / 05', 'What happens when that mate stops coming?', 'Start again', openShow],
  };
  const advance = q('[data-md="advance"]');
  let forward;
  function guide(key) {
    const [number, line, label, action] = beats[key];
    forward = action;
    setText('[data-md="number"]', number);
    const prompts = {
      1: 'You can replay the match. Can you replay the AI’s decision?',
      reading: 'Each tool call, model response and citation check becomes a span.',
      2: 'That’s the answer. Let’s look at the trace behind it.',
      method: 'The trace stops at 85:00. The match doesn’t.',
    };
    const cue = board && Number(key) === 1 ? 'Move the players. Press high or drop deep? Make your call.' : line;
    setText('[data-md="cue"]', tracing && prompts[key] || cue);
    setText('[data-md="label"]', tracing && Number(key) === 2 ? 'See the Langfuse trace' : label || '');
    advance.hidden = !action;
    if (!action || action === openShow) advance.removeAttribute('aria-keyshortcuts');
    else advance.setAttribute('aria-keyshortcuts', 'ArrowRight');
  }
  on('[data-md="advance"]', () => forward?.());
  traceView();
  on('[data-md="lfSwitch"]', () => {
    tracing = !tracing;
    traceView();
    guide(stage.dataset.act === '3' && finished ? 'goal' : stage.dataset.act);
  });
  // Disabling a choice can move keyboard focus to the document while the answer loads.
  document.addEventListener('keydown', event => {
    if (!stage.open || event.key !== 'ArrowRight' || event.repeat || event.altKey || event.ctrlKey ||
        event.metaKey || event.shiftKey || !forward || forward === openShow ||
        event.target?.closest?.('.md-tactics')) return;
    event.preventDefault();
    forward();
  }, { signal: lifetime.signal, capture: true });

  function act(n) {
    stage.querySelectorAll('.md-act').forEach((el) => { el.hidden = el.dataset.act !== String(n); });
    stage.dataset.act = n;
    guide(n);
    board?.enter(n);
    stage.scrollTop = 0;
    q(`[data-act="${n}"]`).scrollTop = 0;
    const h = stage.querySelector('[data-act="' + n + '"] .md-h');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }

  function refresh() {
    const state = getState();
    const mode = state && state.mode;
    setText('[data-md="modelabel"]', !state ? 'Loading the replay…'
      : mode === 'claude' ? 'Claude · Agent SDK'
      : mode === 'recorded' ? 'Claude · recorded'
      : mode === 'tokenrouter' ? 'TokenRouter · test'
      : 'Local analysis');
    setText('[data-md="ask"]', mode === 'claude' ? 'Ask Claude first' : 'Ask the analyst first');
    const ready = !!state && state.at === 5100;
    q('[data-md="go"]').disabled = !ready || busy;
    q('[data-md="hold"]').disabled = !ready || busy;
    q('[data-md="ask"]').disabled = !ready || busy;
    if (!ready) return; // Never show the later score on the opening poster.
    setText('[data-md="score"]', 'SPAIN ' + state.score[0] + ' – ' + state.score[1] + ' ENGLAND');
  }

  async function decide(choice) {
    if (busy) return;
    busy = true;
    call = choice;
    const mode = getState().mode;
    const playback = mode === 'recorded';
    act('reading');
    setText('[data-md="engine"]', playback ? 'Claude · Recorded investigation' :
      mode === 'claude' ? 'Connecting to Claude…' : mode === 'tokenrouter' ? 'TokenRouter · Test' : 'Local analysis');
    const my = ++v;
    q('[data-md="err"]').hidden = true;
    const list = q('[data-md="steps"]');
    list.textContent = '';
    refresh();
    const question = 'Did England take control?';
    list.setAttribute('aria-label', question);
    function showStep(step) {
      let li = list.querySelector(`[data-step="${step.id}"]`);
      if (!li) {
        li = document.createElement('li');
        li.dataset.step = step.id;
        list.append(li);
      }
      li.dataset.state = step.state;
      const title = document.createElement('strong');
      title.textContent = step.title || step.name;
      const detail = document.createElement('span');
      detail.textContent = step.detail || (step.state === 'running' ? 'Working…' : '');
      if (tracing && step.state !== 'running') detail.textContent = `${step.ms}ms · ${detail.textContent}`;
      li.replaceChildren(title, detail);
      if (step.model && (mode === 'claude' || playback)) {
        const model = step.model === 'claude-sonnet-4-6' ? 'Claude Sonnet 4.6' : step.model;
        setText('[data-md="engine"]', `${model} · Agent SDK · ${playback ? 'Recorded' : 'Live investigation'}`);
      }
      if (step.name === 'local_summary') setText('[data-md="engine"]', 'Local analysis');
      const run = q('.md-investigation');
      run.scrollTop = run.scrollHeight;
      stage.scrollTop = stage.scrollHeight;
    }
    try {
      const response = await fetch(askUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
        body: JSON.stringify({ at: 5100, question }),
      });
      const result = await readInvestigation(response, (ev) => {
        if (!playback && my === v && ev.type === 'step' && ev.step) showStep(ev.step);
      });
      if (my !== v || !stage.open) return;
      if (!result || typeof result.title !== 'string') throw new Error('interrupted');
      // Public playback arrives in one packet. Pace only its recorded events.
      const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
      if (playback) {
        for (const step of result.investigation?.steps || []) {
          if (my !== v || !stage.open) return;
          showStep(step);
          if (!reduced()) await pause(520);
        }
      }
      if (!reduced() && list.childElementCount) await pause(750);
      if (my !== v || !stage.open) return;
      adopt(result, question, call);
      original = result;
      const st = getState();
      setText('[data-md="call"]', 'Your call · ' + call + (board && call !== 'ASKED FIRST' ? ' / ' + board.planShape() : ''));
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
      renderTrace(trace);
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
      ['barS', 'barE'].forEach((key, i) => {
        const group = q(`[data-md="${key}"]`);
        group.replaceChildren(...Array.from({ length: cur[i] }, (_, n) => {
          const mark = document.createElement('i');
          mark.style.animationDelay = `${n * 18}ms`;
          return mark;
        }));
      });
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
    } catch {
      if (my === v && stage.open) {
        act(1);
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
    skipNow = null;
    const finishShow = () => {
      if (finished || my !== v || !stage.open) return;
      finished = true;
      board?.stop();
      q('[data-md="skip"]').hidden = true;
      q('[data-md="finalFilm"]').hidden = true;
      const now = getState();
      setText('[data-md="stampScore"]', 'SPAIN ' + now.score[0] + '–' + now.score[1] + ' ENGLAND');
      setText('[data-md="goalClock"]', mmss(goal.t));
      setText('[data-md="scorer"]', goal.player + ' · Goal');
      const ins = original || {};
      const claude = ins.source?.startsWith('Claude');
      setText('[data-md="readLabel"]', claude ? 'What Claude saw' : 'What the analyst saw');
      setText('[data-md="takeaway"]', claude
        ? 'Claude didn’t predict the goal. It spotted what the scoreline concealed.'
        : 'The score was level. The pressure wasn’t.');
      setText('[data-md="frozenT"]', ins.title || '');
      setText('[data-md="frozenS"]', ins.source || '');
      q('[data-md="stamp"]').hidden = false;
      guide('goal');
      setText('[data-md="cue"]', 'Your call: ' + call + '. Now imagine this for your own games.');
      q('[data-md="stamp"]').classList.remove('md-stamp-in');
      void q('[data-md="stamp"]').offsetWidth;
      q('[data-md="stamp"]').classList.add('md-stamp-in');
      swell();
    };
    skipNow = finishShow;
    if (board) { board.goal(goal, finishShow); return; }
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
    q('.md-audit').open = false;
    call = null;
    busy = true; // block decisions until fresh 85:00 state lands
    finished = false;
    const my = ++v;
    setText('[data-md="keep"]', 'Download your match card ↓');
    act(1);
    q('[data-md="steps"]').textContent = '';
    q('[data-md="err"]').hidden = true;
    q('[data-md="retry"]').hidden = true;
    q('[data-md="svg"]').removeAttribute('hidden');
    q('[data-md="seg"]').hidden = false;
    q('[data-md="finalFilm"]').hidden = true;
    q('[data-md="film"]').hidden = true;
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
      if (!board && st && (st.shots || []).some(s => Array.isArray(s.frame))) {
        import('./board.js').then(({ mountBoard }) => {
          if (my !== v || !stage.open || stage.dataset.act !== '1' || board) return;
          board = mountBoard(stage, { getState, mmss, reduced, signal: lifetime.signal });
          board.enter(1);
          guide(1);
        }).catch(() => { /* Original illustrated programme works offline without optional board. */ });
      }
    });
    if (!stage.open) stage.showModal();
  }

  function closeShow(target) {
    v++;
    board?.stop();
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
  on('[data-md="retry"]', openShow);
  on('[data-md="skip"]', () => { board?.stop(); if (skipNow) skipNow(); });
  on('[data-md="keep"]', async () => {
    const current = v;
    await downloadSnapshot();
    if (v === current && stage.dataset.act === '3') {
      setText('[data-md="keep"]', 'Moment saved ✓');
    }
  });
  on('[data-md="scoresheet"]', () => closeShow('kickabout'));
  on('[data-md="explore"]', () => closeShow());
  stage.addEventListener('close', () => { v++; board?.stop(); }, { signal: lifetime.signal });
  stage.addEventListener('cancel', () => { v++; }, { signal: lifetime.signal });

  const opener = host.querySelector('#openShow');
  if (opener) opener.addEventListener('click', openShow, { signal: lifetime.signal });

  if (location.hash !== '#analysis') openShow();

  return () => {
    v++;
    board?.stop();
    lifetime.abort();
    if (stage.open) stage.close();
    if (fsRequested && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    stage.remove();
  };
}
