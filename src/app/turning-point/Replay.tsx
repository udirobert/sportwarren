'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { PALETTE, TYPE, V3IdentityLine, V3Ribbon, V3SectionLabel } from '@/components/v3';
import { AskScoresheet } from '@/components/session/AskScoresheet';
import { scoringRead } from '@/lib/match/session-intelligence';
import { buildShareLinks } from '@/lib/share/links';
import * as replayModule from '../../../turning-point/public/app.js';

type MountOptions = {
  api?: string;
  askUrl?: string;
  logo?: string;
  onShare?: (payload: { at: number; title: string; body: string }) => Promise<'shared' | 'copied'> | void;
};
const mountReplay = (replayModule as { mountReplay: (root: HTMLElement, opts?: MountOptions) => () => void }).mountReplay;

const cssVars = Object.fromEntries(
  Object.entries(PALETTE)
    .filter(([, v]) => typeof v === 'string')
    .map(([k, v]) => [`--${k}`, v]),
) as React.CSSProperties;

async function shareMoment({ title, body }: { at: number; title: string; body: string }): Promise<'shared' | 'copied'> {
  const url = `${window.location.origin}/turning-point`;
  const { webShare } = buildShareLinks({ text: `“${title}” — ${body}`, url });
  if (navigator.share) {
    await navigator.share(webShare);
    return 'shared';
  }
  await navigator.clipboard.writeText(`${webShare.text}\n${url}`);
  return 'copied';
}

export function Replay() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    // The replay engine (turning-point data + node_modules) only exists on the
    // API host — the Vercel frontend serves the shell and static assets but
    // has no match data. In production the client calls the API host
    // cross-origin; locally the Next dev server has everything in-process.
    const host = window.location.hostname;
    const base = host === 'www.sportwarren.com' || host === 'sportwarren.com' ? 'https://api.sportwarren.com' : '';
    return mountReplay(root, {
      api: `${base}/api/turning-point`,
      askUrl: `${base}/api/turning-point/ask`,
      logo: '/turning-point/assets/statsbomb.png',
      onShare: shareMoment,
    });
  }, []);

  return (
    <div ref={ref} id="main-content" className="tp-replay" style={cssVars}>
      <link rel="stylesheet" href="/turning-point/assets/style.css" />

      <V3Ribbon marginBottom={0} />

      <header className="masthead">
        <Link href="/" className="brand" aria-label="SportWarren home">
          <V3IdentityLine context="Ask the Cottage" marginBottom={0} />
        </Link>
        <div className="masthead-actions"><button id="openShow" className="md-open" type="button">Matchday mode</button>
        <div id="modeBadge" className="mode-badge" role="status">
          <i className="md-dot" aria-hidden="true"></i>
          <span id="modeText">Analysis</span>
        </div></div>
      </header>

      <main className="page">
        <section className="match-head">
          <div className="hero">
            <p className="meta-line">Euro 2024 · Final · Berlin <span className="meta-date">· 14 Jul 2024</span></p>
            <h1 className="title">The Turning <span className="title-red">Point</span></h1>
          </div>
          <section className="scoreboard" aria-label="Scoreboard">
            <div className="team team-spain">
              <svg className="flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#c60b1e" /><rect y="5" width="30" height="10" fill="#ffc400" /></svg>
              <span className="team-name">Spain</span>
            </div>
            <div className="score-wrap">
              <span id="scoreline" className="scoreline">0&thinsp;–&thinsp;0</span>
              <span id="clock" className="clock">45:00</span>
            </div>
            <div className="team team-england">
              <span className="team-name">England</span>
              <svg className="flag" viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#fff" /><rect x="12.5" width="5" height="20" fill="#ce1124" /><rect y="7.5" width="30" height="5" fill="#ce1124" /></svg>
            </div>
          </section>
          <div className="head-side">
            <p className="replay-tag">2nd half replay<br /><strong>6&times;</strong></p>
          </div>
        </section>

        <section className="timeline" aria-label="Match timeline">
          <button id="playBtn" className="t-btn" aria-label="Play">▶</button>
          <div className="scrub-wrap">
            <input id="scrubber" type="range" min="2700" max="5641" step="1" defaultValue="5100" aria-label="Match time scrubber" />
            <div id="goalMarkers" className="goal-markers" aria-hidden="true"></div>
          </div>
          <button id="resetBtn" className="t-btn t-btn-label" aria-label="Reset to 85 minutes">&#8635; 85:00</button>
          <button id="jumpBtn" className="t-btn t-btn-label" aria-label="Jump ahead 60 seconds">+60s</button>
        </section>

        <section className="spread">
          <div className="col-pitch">
            <div className="pitch-frame">
              <svg id="pitch" viewBox="0 0 1200 800" role="group" aria-label="Football pitch with shot locations"></svg>
              <div id="goalStamp" className="goal-stamp" hidden></div>
            </div>
            <div className="caption-row">
              <button id="prevShot" className="nav-btn" aria-label="Previous shot">&#8592;</button>
              <div id="shotCaption" className="shot-caption" aria-live="polite"></div>
              <button id="nextShot" className="nav-btn" aria-label="Next shot">&#8594;</button>
            </div>
            <div className="legend">
              <span className="lg"><i className="dot dot-spain"></i>Spain</span>
              <span className="lg"><i className="dot dot-england"></i>England</span>
              <span className="lg"><i className="dash"></i>Lead-up</span>
              <span className="lg"><i className="solid-arrow"></i>Shot</span>
            </div>
            <div className="prev-cmp" id="prevCmp" hidden>
              <V3SectionLabel marginBottom={6}>Middle-third passes</V3SectionLabel>
              <div className="pc-row" id="pcPrev">
                <span className="pc-label" id="pcPrevLabel"></span>
                <div className="pc-bars"><div className="pc-fill pc-spain" id="pcPrevS"></div><div className="pc-fill pc-england" id="pcPrevE"></div></div>
                <span className="pc-count" id="pcPrevCount"></span>
              </div>
              <div className="pc-row" id="pcCur">
                <span className="pc-label" id="pcCurLabel"></span>
                <div className="pc-bars"><div className="pc-fill pc-spain" id="pcCurS"></div><div className="pc-fill pc-england" id="pcCurE"></div></div>
                <span className="pc-count" id="pcCurCount"></span>
              </div>
            </div>
            <div className="compare" aria-label="Since restart comparison">
              <div className="cmp-head">Since <span id="cmpStart">–</span></div>
              <table className="cmp-table">
                <thead><tr><th></th><th>Shots</th><th>xG</th><th>Box entries</th><th>Passes</th></tr></thead>
                <tbody>
                  <tr><td className="cmp-team">Spain</td><td id="cmpS0"></td><td id="cmpS1"></td><td id="cmpS2"></td><td id="cmpS3"></td></tr>
                  <tr><td className="cmp-team">England</td><td id="cmpE0"></td><td id="cmpE1"></td><td id="cmpE2"></td><td id="cmpE3"></td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="col-verdict">
            <section id="lead" hidden>
              <p className="eyebrow">The question at 85:00</p>
              <h2 className="lead-h">England drew level.<br /><em>Did they take control?</em></h2>
              <p className="lead-p">Palmer made it 1–1 at 72:08. Ask the match using only what&rsquo;s happened so far.</p>
            </section>

            <form id="askForm" className="ask">
              <label htmlFor="askInput" className="ask-label">Ask the match <span id="askWindow" className="ask-window">Evidence through 85:00</span></label>
              <div className="ask-row">
                <input id="askInput" type="text" maxLength={300} autoComplete="off" required placeholder="Ask about this half&hellip;" />
                <button id="askBtn" type="submit" disabled>Ask &#8594;</button>
              </div>
              <div className="sugg">
                <button type="button" className="sugg-btn" data-q="Who had the best chance?">Best chance?</button>
                <button type="button" className="sugg-btn" data-q="Who took over midfield and when?">Who won midfield?</button>
                <button type="button" className="sugg-btn" data-q="Did England take control?" data-lead>Did England take control?</button>
              </div>
            </form>

            <div id="askError" className="ask-error" role="alert" aria-live="polite" hidden></div>
            <div id="askLoading" className="ask-loading" role="status" aria-live="polite" hidden>Reading the match&hellip;</div>

            <div id="ledger" className="ledger" hidden>
              <div className="ledger-head"><span id="ledgerLock">Replay locked · –</span><span id="ledgerTime">0.0s</span></div>
              <ol id="ledgerList" className="ledger-list"></ol>
            </div>

            <div id="verdictBox" className="verdict-box" aria-live="polite">
              <p className="src-label" id="srcLabel">Match record</p>
              <h2 id="verdictTitle" className="verdict-title">–</h2>
              <p id="verdictBody" className="verdict-body"></p>
              <div className="refs" id="refs"></div>
            </div>

            <div className="action-row">
              <button id="revealBtn" className="reveal-btn" type="button" hidden>See the next 60s &#8594;</button>
              <button id="dlBtn" className="dl-btn" type="button" hidden>&#8595; Save moment</button>
              <button id="shareMoment" className="dl-btn" type="button" hidden>Share with squad</button>
              <span id="shareStatus" role="status" aria-live="polite"></span>
            </div>

            <aside id="frozenBox" className="frozen" hidden>
              <p className="fr-eyebrow" id="frEyebrow">At 85:00</p>
              <p className="fr-q" id="frQ"></p>
              <p className="fr-title" id="frTitle"></p>
              <p className="fr-body" id="frBody"></p>
              <p className="fr-goal" id="frGoal"></p>
            </aside>

            <details className="trace" id="traceBox">
              <summary id="traceSummary">Match record</summary>
              <div id="traceMeta" className="trace-meta"></div>
              <ol id="traceList" className="trace-list"></ol>
              <button id="traceDl" className="dl-btn" type="button" hidden>Download trace</button>
            </details>

            <figure id="swing" hidden>
              <figcaption><V3SectionLabel marginBottom={0} rightSlot={<span>ClickHouse / 5 min</span>}>Midfield swing</V3SectionLabel></figcaption>
              <svg id="swingSvg" viewBox="0 0 500 102" role="img" aria-label="Rolling difference in completed middle-third passes"></svg>
              <small id="swingCaption"></small>
            </figure>
          </div>
        </section>

        <details id="kickabout" style={{ borderTop: '2px solid var(--ink)', marginTop: 24, paddingBlock: 16 }}>
          <summary style={{ cursor: 'pointer', fontFamily: TYPE.display, fontSize: 28, textTransform: 'uppercase' }}>Try a Tuesday night six-a-side &rarr;</summary>
          <div style={{ maxWidth: 680, margin: '0 auto' }}>
            <AskScoresheet example record={scoringRead([{ profileId: 'a', name: 'Sam', goals: 3 }, { profileId: 'b', name: 'Alex', goals: 2 }, { profileId: 'c', name: 'Mo', goals: 1 }])} />
          </div>
        </details>

        <p style={{ fontFamily: "var(--font-mono, 'JetBrains Mono', monospace)", fontSize: 12, color: 'var(--inkLight)', borderTop: '1px solid var(--ink)', marginTop: 20, paddingTop: 12 }}>
          Your squad&rsquo;s match report uses what you actually logged.{' '}
          <Link href="/match?mode=history">Your match record &rarr;</Link>
        </p>

        <footer className="footer">
          <img src="/turning-point/assets/statsbomb.png" alt="StatsBomb" className="sb-logo" />
          <span>Data: <a href="https://github.com/statsbomb/open-data" rel="noopener">StatsBomb Open Data</a> · EURO 2024 Final, second half · Every match leaves a mark</span>
        </footer>
      </main>
    </div>
  );
}
