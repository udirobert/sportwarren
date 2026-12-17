# SportWarren — The Turning Point

**[Play the 56-second test](https://sportwarren-56.netlify.app/)** · [What I built today](../docs/hackathons/kickoff-2026.md)

At 85:00 of the Euro 2024 final, freeze the match and ask Claude. Inspect the shots behind its answer, then play the next minute. The saved moment pairs what the analyst knew then with what happened next.

Built for Anthropic's **Ask the Cottage** at Craven Cottage. A small Node server serves HTML, CSS and JavaScript directly. No build step.

**This is a second-half simulated replay, not a live feed.** The match is
over; the timeline scrubs through real event data at up to 6× speed.

## Requirements

- Node 24+
- `claude` CLI on `PATH` (only needed for `ANALYST_MODE=demo`; installed
  dependencies must be installed with `--omit=optional` so no extra
  binaries are downloaded — the native CLI is used instead)

## Install

```sh
npm ci --omit=optional
```

## Data preparation (one-time)

```sh
npm run prepare:match      # downloads + prepares StatsBomb events into data/
npm run prepare:midfield   # builds the midfield-swing curve (chdb-wasm)
```

## Test

```sh
npm test
```

## Run

```sh
npm start                # listens on http://127.0.0.1:4317 (PORT to override)
```

This runner listens on localhost only. The public Netlify edition replays
the recorded Claude answer to "Did England take control?" at 85:00 only.
Other public questions run locally against the elapsed evidence. No model
secrets, Langfuse credentials or private SportWarren records are deployed.

## Configuration (.env, never committed)

`server.mjs` re-reads `turning-point/.env` on each ask — change it without
restarting. `.env` is gitignored; do not commit it.

| Variable | Values | Effect |
|---|---|---|
| `ANALYST_MODE` | `test` (default) | Free TokenRouter only: DeepSeek V4.1 Flash 1214, then GLM 5.3 Flash, then the built-in local analyst. Uses `TOKENROUTER_API_KEY`. |
| | `demo` | Anthropic Claude API + Agent SDK via the `claude` CLI. Uses `ANTHROPIC_API_KEY`. If demo fails it falls back to local analysis only — it never shares a prompt with another service. |
| | `local` | Forces fully offline analysis. |

No provider ever receives another provider's keys: `demo` uses only the
Anthropic key path, `test` uses only `TOKENROUTER_API_KEY`.

## Tracing (optional, server-side only)

Each ask produces an `investigation` record — id, step timings, tool evidence
and token usage — returned in the answer payload and downloadable from the
"Show work" disclosure in the UI.

Traces can also be exported to [Langfuse](https://langfuse.com/integrations/native/opentelemetry)
via OTLP/HTTP JSON, server-side only:

| Variable | Effect |
|---|---|
| `LANGFUSE_PUBLIC_KEY` + `LANGFUSE_SECRET_KEY` | enable export |
| `LANGFUSE_BASE_URL` | defaults to `https://cloud.langfuse.com` — set to your project's region |

No traces are sent to Langfuse when the keys are unset or `ANALYST_MODE=local`.
Traces never contain the raw fan question, original prompts, API keys or
model reasoning — only the question length, curated evidence summaries and
timings.

## Demo script (2 minutes)

1. **0:00** — Open http://127.0.0.1:4317. Hand over the dugout decision. At 85:00 it's 1–1. Both choices ask: "Did England take control?"
2. **0:25** — Compare the 12:52 either side of Palmer's equaliser: Spain go from 12 to 45 completed passes starting in midfield; England from 20 to 8. This measures ball circulation, not possession or pressing.
3. **0:55** — Press the right arrow for **See how we know**. Claude selects evidence via the Messages API. The Agent SDK writes the verdict. ClickHouse/chDB calculates the separate five-minute windows.
4. **1:20** — Choose **Play the next minute**. Compare what happens with the read captured at 85:00. This is evidence, not a prediction.
5. **1:45** — **Back to Tuesday night**. Today it's a European final. Tomorrow it's the game your friends played last Tuesday.

## Credits

Event data: [StatsBomb Open Data](https://github.com/statsbomb/open-data)
(official logo served from `data/statsbomb.png`, fetched by
`prepare:match`). Fonts: Antonio + JetBrains Mono via Fontsource.

### Tactical board assets (optional)

`public/pitch-data.js` is generated: `pnpm exec tsx turning-point/render-pitch.tsx`
(from the repo root). It embeds the SportWarren `PitchMarkingsSvg` markings and the
real `pressure`/`counter` `TACTICAL_PRESETS` formations. The tactics board is a
**preset preview, not player tracking**; shot `.frame` data is partial (players in
frame only) and build-ups are compressed for playback. If `pitch-data.js` or
`board.js` is missing, Matchday Mode falls back to the illustrated programme.
