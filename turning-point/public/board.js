// Tactical board + match-replay panels for Matchday Mode. Optional module —
// loaded dynamically only when snapshots carry shot .frame data; the original
// illustrated programme stays the fallback. All dynamic text via textContent.
import assets from './pitch-data.js';

const ns = 'http://www.w3.org/2000/svg';
function draw(parent, tag, attrs = {}) {
    const node = document.createElementNS(ns, tag);
    for (const [k, val] of Object.entries(attrs)) node.setAttribute(k, String(val));
    parent.append(node);
    return node;
}
function field(host) {
    const svg = draw(host, 'svg', { viewBox: '-4 -4 113 76', class: 'md-field', role: 'img', 'aria-label': 'Tactical pitch' });
    draw(svg, 'rect', { x: 0, y: 0, width: 105, height: 68, fill: assets.stadium.green900 });
    draw(svg, 'image', { href: assets.pitch, x: -4, y: -3.8, width: 76, height: 112.6, transform: 'translate(105 0) rotate(90)', opacity: .72 });
    return svg;
}
const point = (x, y) => [x * 105 / 120, y * 68 / 80]; // shot coordinates already attack right

export function mountBoard(stage, { getState, mmss, reduced, signal }) {
    stage.classList.add('md-has-board');
    const q = (sel) => stage.querySelector(sel);
    let raf = 0;
    let idleTimer = 0;
    let paused = false;
    let planId = null;
    let dragging = null;
    let clipPaused = false;
    let clipToken = 0;
    let film = null;
    let filmHome = null;
    let filmNext = null;
    let tactics = null;
    let lastShot = null;

    // ---------- shared clip renderer ----------
    function makeFilm(host) {
        host.innerHTML = `
<div class="md-film-head">
  <span class="md-film-tag" data-tag></span>
  <h3 class="md-film-title">MATCH REPLAY · EVENT DATA</h3>
  <button type="button" class="md-t-btn" data-pause>Pause</button>
  <button type="button" class="md-t-btn" data-replay hidden>Replay</button>
</div>
<div class="md-film-tabs" data-tabs hidden></div>
<div class="md-film-canvas"></div>
<p class="md-third" data-third aria-live="polite"></p>
<div class="md-track"><i data-track></i></div>
<p class="md-film-note">Shot positions · Players in frame only</p>`;
        const canvas = host.querySelector('.md-film-canvas');
        const svg = field(canvas);
        return {
            host, svg,
            routes: draw(svg, 'g', {}),
            trail: draw(svg, 'g', {}),
            actors: draw(svg, 'g', {}),
            halo: draw(svg, 'circle', { class: 'md-halo', r: 1.9, visibility: 'hidden' }),
            ball: draw(svg, 'circle', { r: 1.05, class: 'md-ball2', visibility: 'hidden' }),
            tag: host.querySelector('[data-tag]'),
            caption: host.querySelector('[data-third]'),
            track: host.querySelector('[data-track]'),
            pause: host.querySelector('[data-pause]'),
            replay: host.querySelector('[data-replay]'),
            tabs: host.querySelector('[data-tabs]'),
        };
    }

    function playClip(film, shot, { clock } = {}, onFinish) {
        stop();
        const my = ++clipToken;
        const final = !!clock;
        clipPaused = false;
        film.pause.hidden = final;
        film.pause.textContent = 'Pause';
        film.replay.hidden = true;
        film.tabs.hidden = final;
        film.tag.textContent = final ? 'SPAIN · NEXT MINUTE' : `${mmss(shot.t)} · ${shot.team === 0 ? 'SPAIN' : 'ENGLAND'}`;
        if (!final) lastShot = shot;
        for (const tab of film.tabs.children) tab.setAttribute('aria-pressed', String(Number(tab.dataset.second) === shot.t));
        film.routes.replaceChildren();
        film.trail.replaceChildren();
        film.actors.replaceChildren();
        film.halo.setAttribute('visibility', 'hidden');
        film.ball.setAttribute('visibility', 'hidden');
        const moves = [...(shot.sequence || []), shot];
        const durations = moves.map(m => m.kind === 'Shot' ? 660
            : Math.max(240, Math.min(950, Math.hypot(m.end[0] - m.x, m.end[1] - m.y) * 36 + 220)));
        const length = durations.reduce((a, b) => a + b, 0);
        const segments = moves.map(m => {
            const [x, y] = point(m.x, m.y);
            const [u, v] = point(...(m.end || [m.x, m.y]));
            const line = draw(film.routes, 'path', {
                d: `M${x} ${y}L${u} ${v}`, pathLength: 1,
                'stroke-dasharray': 1, 'stroke-dashoffset': 1,
                class: `md-route md-route-${(m.kind || 'pass').toLowerCase()}`,
            });
            return { line, x, y, u, v, m };
        });
        // Cinematic camera: cover the build-up through the goal, then ease to the box.
        const left = Math.max(-4, Math.min(47, Math.min(...segments.map(s => s.x)) - 6));
        const width = 109 - left;
        const minY = Math.min(...segments.flatMap(s => [s.y, s.v]));
        const maxY = Math.max(...segments.flatMap(s => [s.y, s.v]));
        const height = Math.max(width * 76 / 113, maxY - minY + 8);
        const startBox = [left, Math.max(-4, Math.min(72 - height, (minY + maxY - height) / 2)), width, height];
        const endBox = [63, 21, 46, 31];
        const setBox = (b) => film.svg.setAttribute('viewBox', b.map(n => n.toFixed(2)).join(' '));
        setBox(startBox);
        const caption = film.caption;
        let lastCap = '';
        const t0 = performance.now();
        let t0adj = 0;
        let prevNow = t0;
        const ease = k => k * k * (3 - 2 * k);
        let actorsShown = false;
        let finished = false;
        film.track.parentElement.hidden = false;
        const finish = () => {
            if (finished) return;
            finished = true;
            caption.textContent = shot.player + ' · ' + shot.outcome;
            film.pause.hidden = true;
            film.replay.hidden = final;
            const done = onFinish;
            if (final && !reduced()) film._hold = setTimeout(() => done?.(), 1100);
            else done?.();
        };
        const frame = (now) => {
            if (my !== clipToken || !stage.open) return;
            if (clipPaused) t0adj += now - prevNow;
            prevNow = now;
            const elapsedMs = Math.min(Math.max(reduced() ? length : now - t0 - t0adj, 0), length);
            film.track.style.width = (elapsedMs / length * 100) + '%';
            clock?.(5100 + (shot.t - 5100) * elapsedMs / length);
            let acc = 0, idx = 0;
            while (idx < segments.length - 1 && acc + durations[idx] < elapsedMs) acc += durations[idx++];
            const k = Math.min(1, Math.max(0, (elapsedMs - acc) / durations[idx]));
            for (let i = 0; i < segments.length; i++) {
                const s = segments[i];
                const local = i < idx ? 1 : i === idx ? k : 0;
                s.line.setAttribute('stroke-dashoffset', String(1 - local));
                if (i < idx && !s.marker) {
                    s.marker = draw(film.trail, 'circle', { cx: s.x, cy: s.y, r: 0.7, class: 'md-trail' });
                }
            }
            const s = segments[idx];
            const bx = s.x + (s.u - s.x) * k;
            const by = s.y + (s.v - s.y) * k;
            const ball = film.ball;
            ball.setAttribute('visibility', 'visible');
            ball.setAttribute('cx', bx);
            ball.setAttribute('cy', by);
            ball.setAttribute('class', s.m.kind === 'Shot' ? 'md-ball2 md-ball-shot' : 'md-ball2');
            const halo = film.halo;
            halo.setAttribute('visibility', 'visible');
            halo.setAttribute('cx', bx);
            halo.setAttribute('cy', by);
            const cap = (s.m.player || 'The ball') + ' · ' + s.m.kind;
            if (cap !== lastCap) { lastCap = cap; caption.textContent = cap; }
            const zoomStart = length - durations.at(-1) - (durations.at(-2) || 0);
            const zk = ease(Math.min(1, Math.max(0, (elapsedMs - zoomStart) / Math.max(1, length - zoomStart))));
            setBox([
                startBox[0] + (endBox[0] - startBox[0]) * zk,
                startBox[1] + (endBox[1] - startBox[1]) * zk,
                startBox[2] + (endBox[2] - startBox[2]) * zk,
                startBox[3] + (endBox[3] - startBox[3]) * zk,
            ]);
            // recorded .frame players appear only at the shot — never animated
            if (s.m.kind === 'Shot' && !actorsShown && Array.isArray(shot.frame)) {
                actorsShown = true;
                for (const a of shot.frame) {
                    const [ax, ay] = point(a.x, a.y);
                    const england = a.teammate ? shot.team === 1 : shot.team === 0;
                    const cls = a.keeper ? 'md-actor md-keeper' : england ? 'md-actor md-opp' : 'md-actor';
                    const c = draw(film.actors, 'circle', { cx: ax, cy: ay, r: 0.82, class: cls });
                    draw(c, 'title', {}).textContent = a.player;
                }
                draw(film.actors, 'circle', { cx: s.x, cy: s.y, r: 1.5, class: 'md-shoot-ring' });
            }
            if (elapsedMs >= length) { finish(); return; }
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
    }

    // ---------- act-2 evidence film ----------
    function buildFilm() {
        if (film) return film;
        const host = q('[data-md="film"]');
        filmHome = host.parentElement;
        filmNext = host.nextSibling;
        film = makeFilm(host);
        film._hold = 0;
        film.pause.hidden = false;
        film.tabs.hidden = false;
        const shots = getState()?.shots || [];
        const choices = [
            { t: 4328, label: '72:08 · Palmer' },
            { t: 4873, label: '81:13 · Yamal' },
        ];
        for (const c of choices) {
            const shot = shots.find(s => s.t === c.t);
            if (!shot) continue;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'md-film-tab';
            b.textContent = c.label;
            b.dataset.second = String(c.t);
            b.setAttribute('aria-pressed', 'false');
            b.addEventListener('click', () => playClip(film, shot), { signal });
            film.tabs.append(b);
        }
        film.pause.addEventListener('click', () => {
            clipPaused = !clipPaused;
            film.pause.textContent = clipPaused ? 'Resume' : 'Pause';
        }, { signal });
        film.replay.addEventListener('click', () => { if (lastShot) playClip(film, lastShot); }, { signal });
        return film;
    }

    function playEvidence() {
        const host = q('[data-md="film"]');
        if (!host) return;
        buildFilm();
        if (film.host.parentElement !== filmHome) filmHome.insertBefore(film.host, filmNext);
        host.hidden = false;
        const shots = getState()?.shots || [];
        const yamal = shots.find(s => s.t === 4873);
        const palmer = shots.find(s => s.t === 4328);
        const first = yamal || palmer || shots.find(s => Array.isArray(s.frame));
        if (!first) return;
        if (reduced()) { playClip(film, first); return; }
        playClip(film, first, {}, () => {
            const second = first === yamal ? palmer : null;
            if (second) {
                film._hold = setTimeout(() => {
                    if (!stage.open) return;
                    playClip(film, second);
                }, 2000);
            }
        });
    }

    // ---------- act-1 tactics board ----------
    const puckXY = new Array(11).fill([6, 34]);
    const pucks = [];
    let arrowLayer = null;
    let tacticsSvg = null;

    function place(i, px, py, role) {
        puckXY[i] = [px, py];
        const g = pucks[i];
        g.style.transform = `translate(${px}px,${py}px)`;
        if (role) {
            g.querySelector('text').textContent = role;
            g.setAttribute('aria-label', role + ' · move with arrow keys');
        }
    }

    function arrowsFor(id) {
        arrowLayer.replaceChildren();
        const press = id === 'pressure';
        const indices = press ? [8, 9, 10] : [5, 7, 9];
        for (const i of indices) {
            const [px, py] = puckXY[i];
            const dir = press ? 1 : -1;
            const tx = Math.min(103, Math.max(2, px + dir * 11));
            const ty = py;
            draw(arrowLayer, 'path', {
                d: `M${px} ${py}L${tx} ${ty}`, class: 'md-run-path',
                'stroke-dasharray': '1.6 1.2',
            });
            draw(arrowLayer, 'path', {
                d: `M${tx - dir * 2} ${ty - 1.4}L${tx} ${ty}L${tx - dir * 2} ${ty + 1.4}`,
                class: 'md-run-tip',
            });
        }
    }

    function preview(id) {
        if (id === planId) return; // Hovering a choice shouldn't reset dragged positions.
        planId = id;
        const { slots, instructions } = assets.plans[id];
        const high = instructions.defensiveLine === 'high';
        slots.forEach(({ x, y, role }, i) => {
            const px = i === 0 ? 6 : high ? (100 - y) * .98 + 7 : (100 - y) * .8 - 4;
            const py = 34 + (x - 50) * (high ? .87 : .69);
            place(i, px, py, role);
        });
        arrowsFor(id);
        tactics.querySelectorAll('[data-plan]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plan === id)));
    }

    function setPaused(value) {
        paused = value;
        tactics.classList.toggle('md-frozen', value);
        tactics.querySelector('[data-pause]').textContent = value ? 'Play' : 'Pause';
        if (value) stopIdle(); else startIdle();
    }

    function buildTactics() {
        if (tactics) return;
        const paper = q('.md-paperpitch');
        if (!paper) return;
        paper.hidden = true;
        tactics = document.createElement('div');
        tactics.className = 'md-tactics';
        tactics.dataset.md = 'tactics';
        tactics.innerHTML = `<div class="md-board-top"><span>85:00&nbsp;&nbsp;/&nbsp;&nbsp;YOUR TACTICS</span><button type="button" class="md-t-btn" data-pause>Pause</button></div><div class="md-board-canvas"></div><div class="md-preview-tabs"><button type="button" aria-pressed="true" data-plan="pressure">4-3-3 · High press</button><button type="button" aria-pressed="false" data-plan="counter">4-5-1 · Counter</button></div><p class="md-tactic-hint">Preview only · Drag a player or choose a shape</p>`;
        paper.insertAdjacentElement('afterend', tactics);
        tacticsSvg = field(tactics.querySelector('.md-board-canvas'));
        tacticsSvg.setAttribute('role', 'group');
        arrowLayer = draw(tacticsSvg, 'g', {});
        const puckLayer = draw(tacticsSvg, 'g', {});
        const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
        for (let i = 0; i < 11; i++) {
            const g = draw(puckLayer, 'g', { class: 'md-puck', tabindex: '0', role: 'button' });
            draw(g, 'circle', { r: 3.3, class: 'md-puck-c' });
            draw(g, 'text', { 'text-anchor': 'middle', dy: 1.1, class: 'md-puck-t' });
            g.addEventListener('pointerdown', (e) => {
                setPaused(true);
                dragging = i;
                g.setPointerCapture(e.pointerId);
                arrowLayer.replaceChildren();
                e.preventDefault();
            }, { signal });
            g.addEventListener('pointermove', (e) => {
                if (dragging !== i) return;
                const ctm = tacticsSvg.getScreenCTM();
                if (!ctm) return;
                const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
                place(i, clamp(p.x, 3.5, 101.5), clamp(p.y, 3.5, 64.5));
            }, { signal });
            g.addEventListener('pointerup', () => { dragging = null; }, { signal });
            g.addEventListener('pointercancel', () => { dragging = null; }, { signal });
            g.addEventListener('lostpointercapture', () => { dragging = null; }, { signal });
            g.addEventListener('keydown', (e) => {
                const step = 1.6;
                const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
                if (!d) return;
                setPaused(true);
                arrowLayer.replaceChildren();
                e.preventDefault();
                const [px, py] = puckXY[i];
                place(i, clamp(px + d[0], 3.5, 101.5), clamp(py + d[1], 3.5, 64.5));
            }, { signal });
            pucks.push(g);
        }
        // map the decision choices to the real presets on intent, not click
        const bind = (sel, plan) => {
            const btn = q(sel);
            if (!btn) return;
            const show = () => { setPaused(true); preview(plan); };
            btn.addEventListener('pointerenter', show, { signal });
            btn.addEventListener('pointerdown', show, { signal });
            btn.addEventListener('focus', show, { signal });
        };
        bind('[data-md="go"]', 'pressure');
        bind('[data-md="hold"]', 'counter');
        tactics.querySelectorAll('[data-plan]').forEach(b => b.addEventListener('click', () => {
            setPaused(true);
            preview(b.dataset.plan);
        }, { signal }));
        tactics.querySelector('[data-pause]').addEventListener('click', () => setPaused(!paused), { signal });
    }

    function startIdle() {
        stopIdle();
        if (reduced() || paused) return;
        idleTimer = setInterval(() => preview(planId === 'pressure' ? 'counter' : 'pressure'), 3600);
    }
    function stopIdle() { if (idleTimer) { clearInterval(idleTimer); idleTimer = 0; } }

    function enter(n) {
        stop();
        if (n === 1 || n === '1') {
            buildTactics();
            if (tactics) {
                planId = null;
                preview('pressure');
                setPaused(reduced());
                tactics.querySelector('[data-pause]').hidden = reduced();
            }
            return;
        }
        if (n === 2 || n === '2') playEvidence();
    }

    function stop() {
        clipToken++;
        clipPaused = false;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        if (film?._hold) { clearTimeout(film._hold); film._hold = 0; }
        stopIdle();
        dragging = null;
    }

    function goal(shot, onFinish) {
        const host = q('[data-md="finalFilm"]');
        const old = q('[data-md="svg"]');
        const seg = q('[data-md="seg"]');
        if (old) old.setAttribute('hidden', '');
        if (seg) seg.hidden = true;
        if (!host || !film) { onFinish(); return; }
        host.append(film.host);
        host.hidden = false;
        playClip(film, shot, { clock: t => { const c = q('[data-md="clock"]'); if (c) c.textContent = mmss(Math.round(t)); } }, onFinish);
    }

    return {
        enter, stop, goal,
        preview,
        planShape: () => assets.plans[planId].shape,
    };
}
