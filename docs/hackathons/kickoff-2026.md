# SportWarren: The Turning Point

**Ask the Cottage / Anthropic / Craven Cottage / 17 December 2026**

The hackathon demo is now integrated natively into the app at `/turning-point`.
The temporary Netlify mirror (`sportwarren-56`) was deleted after the event.

**Who scored last Tuesday?** In a grassroots squad, the answer is often
buried in a group chat or in one teammate's head. SportWarren keeps the
scoresheets together so the squad can ask about a game years later.
The Euro final shows what the analyst can tell us when every pass is
recorded. The six-a-side example shows what it can do with just a tally.

Freeze the Euro 2024 final at 85:00. Ask a question, inspect the evidence
and then play the next minute. Save both the read and what happened next.
This is a replay of real second-half events, not a live feed or a forecast.
Your choice personalises the keepsake. It does not change history.

**At the table:** the local demo calls Claude live in demo mode. The
Messages API chooses evidence tools; the Claude Agent SDK writes the
verdict. **On the public link:** the fixed 85:00 question replays that
recorded Claude investigation, clearly labelled, with the original steps
and timestamps. Other questions use the local analyst. The hosted edition
has no model keys, private sessions or database. The [public handler](../../turning-point/public-replay.mjs)
uses the same clock cutoff, evidence and frontend as the live demo.

## What I built today

SportWarren **predates kickoff()**. Its grassroots match records, live
goal capture, player recaps, sharing helpers, Prisma models, Moments
gallery and V3 visual system were already here. I used them rather than
rebuilding a football product for a single evening.

| New for this challenge | Where to look |
| --- | --- |
| Fullscreen dugout decision, evidence board, animated final possession, optional stadium sound and the Tuesday-night back page | [Matchday Mode](../../turning-point/public/matchday.js) |
| Replay clock, cutoff filter, equal-window comparison, clickable shot sequences | [Match engine](../../turning-point/match.mjs) |
| Evidence tools, player aliases, Claude tool selection, Agent SDK verdict, citation checks and fallback | [Analyst](../../turning-point/analyst.mjs) |
| Streaming investigation, timings, usage and optional Langfuse export | [Investigation](../../turning-point/investigation.mjs) |
| Five-minute rolling midfield counts, materialised with ClickHouse via chDB | [SQL and preparation](../../turning-point/midfield.mjs) |
| Public App Router replay, tactical pitch, reveal, sharing and before/after PNG | [Next.js route](../../src/app/turning-point) and [shared replay controls](../../turning-point/public/app.js) |
| Shared scorer tool and grassroots evidence adapter | [Scoresheet](../../turning-point/scorebook.mjs) and [session analysis](../../src/lib/match/session-intelligence.ts) |
| Questions on the spectator scoreboard, private recap and analysis pages | [Ask the scoresheet](../../src/components/session/AskScoresheet.tsx) |
| Saving a verified personal contribution into the existing Moments archive | [Server action](../../src/server/actions/save-session-moment.ts) |

The source is in the existing SportWarren repository. The [challenge diff](https://github.com/udirobert/sportwarren/compare/45aa199f8e8e899c468b50cd06eaa9403e0f1540...kickoff-2026)
uses the public pre-event revision as its base.

## Run the integrated demo

Use Node 24+ and pnpm 10.33.2 from the repository root. The public route
does not require signing in or seeding a database.

```sh
pnpm install --frozen-lockfile
pnpm turning-point:prepare
pnpm dev --webpack -H 127.0.0.1 -p 4320
```

Open [The Turning Point](http://127.0.0.1:4320/turning-point).
Preparation installs the analyst dependencies, downloads [StatsBomb Open
Data](https://github.com/statsbomb/open-data) match `3943043` and its logo,
and computes the chart. The Next.js Node process loads the analyst directly;
there is no second server to start. Run from a prepared checkout, not a
static export or a stripped build artifact.

For Claude, put `ANALYST_MODE=demo` and `ANTHROPIC_API_KEY` in the ignored
`turning-point/.env` and install the `claude` CLI on `PATH`. Only a deliberate
ask invokes the model. Demo mode never routes a question to TokenRouter.
Use `ANALYST_MODE=local` to rehearse without a model or telemetry.
See [configuration and tracing](../../turning-point/README.md#configuration-env-never-committed)
for free-model testing and optional Langfuse setup. The same engine also
has a [lightweight runner](../../turning-point/README.md#run) for stadium
Wi-Fi or a machine without the full Next.js app installed.

## Two minutes at the table

After the judge chooses, use the right arrow key or the yellow button to
advance. Downloads and investigation details are optional.

1. **0:00** - Hand the judge the decision at 1-1. Either choice asks the
   same question: **Did England take control?** The model sees elapsed
   events with team and player aliases, not the final score.
2. **0:20** - Compare 12:52 either side of Palmer's goal. Spain's completed
   passes starting in the middle third rise from 12 to 45. England's fall
   from 20 to 8. That's evidence of circulation, not a measure of pressing.
3. **0:50** - Choose **See how we know**. Connect the Claude verdict to
   the ClickHouse rolling windows and Langfuse trace. **Inspect each step**
   expands the investigation without leaving the presentation.
4. **1:15** - Choose **Play the next minute**. Watch the final possession,
   then compare the result to the earlier answer. Save the moment.
5. **1:40** - Pick **Back to Tuesday night**. This labelled example
   uses fictional players, not a private squad. In the integrated app,
   **Ask the scoresheet** opens the same panel used by real groups.
   A tally supports **Who scored?**, not **When did it change?**

## What the data can support

The live scoreboard and private session views use recorded SportWarren
totals locally, not Claude or Langfuse. No private player link, contact
details or roster is needed by the replay model. Internal games may use the
home field as a counter for *all* goals, so the new record does not treat
that as a home win. A personal archive write requires a completed session,
attendance, a player stat row and a verified or finalised match. It does not
change the score, player attributes or XP.

The public replay exports an image, not a database entry. **Save to my
moments** on a verified personal recap records the player's contribution
once per match. WhatsApp and Telegram share intents carry the contribution
and credited totals, not the private recap URL.

```sh
pnpm turning-point:test
pnpm exec vitest run src/test/session-intelligence.test.ts
```
