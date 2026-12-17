# Kaggle — NFL Big Data Bowl 2027

**Competition:** [NFL Big Data Bowl 2027](https://www.kaggle.com/competitions/nfl-big-data-bowl-2027)
**Prize:** $100,000 · **Entry deadline:** 2027-01-06 (confirm final timeline on the rules page)
**Tracks:** Open + University

## Task

Find non-obvious, actionable linkages between **10 Hz NFL Scouting Combine sensor
tracking** (position, speed, acceleration, deceleration, change of direction) and
players' **regular-season NFL game performance**. This is an analytics competition —
the deliverable is a framework/metrics/writeup for coaches and scouts, not a
tabular leaderboard.

## Why SportWarren

SportWarren is already a sports-performance data platform (match records,
peer-rating consensus, formations). Panna (match-event intelligence) lives under
the same umbrella. The Big Data Bowl is the same problem class at elite level:
turn raw performance signals into scout-facing ratings.

Supporting references (not the host project):
- `imperfect-form` — camera pose/movement kinematics; its "measure what the body
  actually did" pipeline is the closest existing movement-feature code.
- `vertiqal` — MediaPipe pose feature extraction (cadence, foot strike,
  overstride) — reusable patterns for kinematic feature engineering.

## Workstreams

1. **Sensor feature pipeline** — parse Combine tracking into per-drill movement
   metrics: top speed, accel/decel profiles, change-of-direction sharpness,
   separation into breaks, body control. Reuse pose/kinematics feature ideas
   from imperfect-form/vertiqal.
2. **Outcome linkage** — join Combine athletes to NFL regular-season tracking
   outcomes (snap counts, per-play grades, PFR-style proxies provided by the
   comp). Build position-stratified models (DB, WR, LB, etc.).
3. **Scout-facing artifact** — a "combine metric → projected performance" view;
   SportWarren's rating-consensus UX is the template for presenting it.
4. **Writeup** — the comp scores analytical insight; document negative results
   (kaggriculture/kyotos postmortem style: honest, dated, one place).

## Submission path

Kaggle analytics track: writeup + supporting code/notebook on Kaggle. Check
rules for the University track (may require .edu affiliation).

## Timeline

- Now → Jan 6: enter competition, EDA on Combine + game tracking data.
- Jan: feature pipeline + linkage models.
- After entry deadline: analysis + writeup (confirm competition end date on the
  rules page before scheduling).

## Strategy (grounded in kytos VCC 2026 postmortem)

- **Decompose the judged score.** The deliverable is insight quality, not a
  metric — treat each claimed linkage (metric novelty, position-specificity,
  scout-actionability) as its own component needing evidence, like the six VCC
  metrics. No linkage ships without its own validation story.
- **Measurement-grade features, not raw correlations.** Per-athlete movement
  features with uncertainty (the LFC+SE analog), position-stratified — not
  end-to-end trajectory models.
- **Harvest all data, incl. public bulk.** Use everything the comp provides
  *plus* public NFL tracking (nflverse, Next Gen Stats public sets) — the
  FlowState lesson: half the winning data was bulk screens nobody thought
  counted.
- **GBM-on-features before deep learning** — methods gap, not resources gap.
- **Probe discipline:** pre-register hypotheses, hold out players/seasons for
  validation, honest run log, one place for facts.
- **Cut fast:** if a linkage family shows no signal in days, close the axis —
  don't knob-sweep (the k008–k011 dispersion sweep lesson).

## Research findings (Tavily sweep, 2026-11-22)

**Winner playbook (2024 champion Matt Chang et al.):**
- Read previous BDB submissions *first* — calibrate what the NFL rewards and
  reuse visualization/submission conventions. Discussion-forum kernels are
  fair game ("don't reinvent the wheel").
- Know the data's caveats before modeling (filtered play sets, tracking start
  times, ID errors — they found a Robby Anderson/Robbie Anderson mixup).
- **Keep it simple:** their neural net overfit; XGBoost generalized better.
  ~9 weeks of tracking data is *not* big data for NNs.
- Verify twice: technical (held-out test) **and football-sense** (judges are
  NFL staff). Writeup is 2000 words — selective, audience-first.

**Expert guidance (Ron Yurko, statthinksportsanalytics):**
- Always report **base rates**; compare against a simple lasso/logistic model
  on tracking features before claiming model value.
- Report **uncertainty**: k-fold CV means + standard errors.
- The differentiator isn't prediction accuracy — it's **what you do with the
  model output** downstream. SumerSports published a transformer arch +
  tutorial for BDB tracking data.

**Data:** `nflverse/ngs-data` + `nflreadpy` for public NFL tracking; comp
provides Combine + regular-season tracking.

## Compute placement (space-constrained Mac)

This Mac is storage/compute constrained — **all heavy work is remote** (Modal
first per kytos' compute order; Nebius as GPU overflow). Local = docs, small
feature prototyping on sampled plays only.

- **Remote:** bulk tracking-data download + feature extraction (Combine +
  regular-season tracking is tens of GB), full-corpus GBM training runs,
  trajectory visualization batch jobs.
- **Local OK:** pandas on a few sampled games, scorer/metric unit tests,
  writeup drafting.
- Modal volumes for the processed feature store so notebooks reference it
  instead of re-deriving (kaggriculture pattern).

## Publication phases (competition-IP boundary)

This is a private product repo — the Kaggle work should live in a scratch
subdirectory or branch, not the main tree. Two axes matter: **credentials**
(never commit data dumps or keys — standard hygiene) and **competition
disclosure timing**.

| Phase | Public | Private/local |
|---|---|---|
| **During comp** | Nothing method-revealing. BDB is judged on a written submission, not a public notebook — there is no rules-mandated disclosure | Tracking-data derivatives, engineered features, model results, draft writeup sections |
| **At submission** | The BDB submission itself (writeup + notebook) is the intended public artifact — that's the competition's whole format | Intermediate failed experiments stay local unless they support the writeup |
| **Post-comp** | The movement→performance analytics module can ship as a SportWarren feature; publishable writeup already exists | Nothing |

Note: BDB rules allow use of public discussion-forum kernels — reading prior
submissions is expected (winner advice). *Reusing* their code in your own
submission is a judgment call per rules; cite what you borrow.

## Evolution

SportWarren gains a movement→performance analytics module that later feeds its
amateur-football ratings — the same "signals → consensus rating" loop, different
population.

## Status (2026-12-02)

Work lives in `/Users/udingethe/Dev/research/bdb-2027` (separate git repo; data
gitignored, heavy extraction on Modal). **Not** in this tree, per the IP
boundary above.

All five registered hypotheses are tested. Headline: combine movement transfers
to in-game movement **for defensive linemen only** (`top_speed` r = +0.487,
`smoothness` +0.430, `accel_burst` +0.428, 3 of 44 tests surviving Bonferroni);
the 3-cone / shuttle family transfers nowhere; route separation is a reliable
skill (0.80) that neither the draft nor the combine can see, and it survives the
coverage objection — both shells are reliable alone (man 0.66, zone 0.82), the
same receiver ranks similarly in both (r = +0.56), and the draft null holds
inside each shell separately. H1–H3 are nulls with a measured detection floor
(r ≈ 0.28) that makes them informative rather than ambiguous.

Writeup: `bdb-2027/docs/submission.md`, rewritten 2026-12-02 to the three-beat
thesis (*what transfers / what doesn't / what nobody measures*, detection floor
as the spine) — 1,613 words of prose, **six figures + three tables** (9 elements,
under the 10 ceiling). Every figure is generated by `bdb-2027/scripts/09_figures.py`
from numbers the scripts print. Reproduce with the numbered scripts in
`bdb-2027/scripts/`.

**Public notebook (2026-12-02):** `bdb-2027/notebooks/bdb2027.ipynb` is
*generated* from the library (`src/bdb27/`) by `scripts/10_build_notebook.py`,
so it cannot drift from the repo's analysis; `scripts/11_run_notebook.py`
executes it end-to-end outside Jupyter (~140 s locally) as a pre-upload check.
It reproduces every headline number and all six figures from the competition
files — including the unit audit (`dis` is metres) that became Figure 1.

### Format reality (2026-12-02)

The research is done; the packaging is not, and the packaging is scored. Two
pass/fail gates (combine→NFL linkage, and *an attached public Kaggle Notebook
plus embedded visuals*), then a weighted rubric: **Football 30%, Data Science
30%, Writeup 20%, Visualization 20%**, capped at 2,000 words and **fewer than
10** tables or figures. Prizes are $45,000 per track — three finalists at
$10,000, three runners-up at $5,000 — plus a $10,000 Grand Prize that requires
presenting in person at the Combine. 859 teams as of 2026-12-02.

As of 2026-12-03 the **v1 entry is submitted** to the Open Track
(account `papajams`): the writeup (three-beat thesis, 1,613 words,
6 figures + 3 tables, two attached files), and a public notebook that
runs COMPLETE on Kaggle (~7 min against the mounted competition data,
all six figures and every headline number rebuilt). Both pass/fail
gates pass; the entry is scored. Getting the notebook to run on Kaggle
took two environment fixes no local check could catch — batch commits
mount competition data one level deeper than the editor's interactive
sessions, and papermill rejects `%%writefile` with an empty body — both
fixed in `scripts/10_build_notebook.py`. The v2 backlog is resolved
(2026-12-03, same day): the notebook now carries the career-snaps ladder
as section 7, every headline number in the writeup matches what the
public notebook prints on Kaggle's runtime (two GBM cells and the
planted-signal ratio drifted in the last decimal with library versions,
and the writeup now quotes the notebook — the canonical public artifact),
and the submission was updated via Kaggle's Update Submission. All four
backlog items are closed in `bdb-2027/docs/strategy.md`.
Rubric detail and provenance: `bdb-2027/docs/competition-format.md`.
Plan: `bdb-2027/docs/strategy.md`.

Note the honest tension: the host asks entrants to focus on **one** position
group or drill, and this entry covers five hypotheses across five position
groups. The defence is that position-specificity is the finding.

### Field intel and v1.2 (2026-12-03)

Competition research (web + GitHub + the live Kaggle tabs) is recorded at
`bdb-2027/docs/competition-intel-2026-12.md`: 860 teams, a quiet visible
field, two strong seen competitors — PatrickMockridge (dollar-denominated
free-agent chain) and Jay Kelley's "Cut Force" (route-level cornering metric,
r = 0.23, which tensions our COD null from a different level of measurement).
Historical winners = one crisp question + one named metric + great
presentation. Assessed odds: **paid place ~10–15%, finalist ~5–8%**.

The v1.2 upgrades that follow (both live on Kaggle, resubmitted via Update
Submission): the protocol table is now the named **Combine Translation
Protocol**, and the COD null states its scope (pooled, position-stratified,
construct-level) in one sentence so it cannot be read broader than the
evidence. Word count 1,996 by the most conservative count (tables and captions
included). Standing items until Jan 6: a human glance at the rendered writeup
and periodic Discussion-tab checks for host clarifications.

### v1.3 (2026-12-03): the route level, tested

Two odds-improving analyses ran and are committed to `bdb-2027`. The DL
career-value test is null (movement adds nothing to career snaps even at the
one position where it transfers to games — GBM ΔR² −0.029, t −3.37). The
route-level cornering test — the highest-value item, rebuilt at a visible
competitor's ("Cut Force") level of measurement — found route cornering is a
stable trait (reliability 0.685) that the combine's COD family does not
predict at all (only Bonferroni-significant cell sign-flipped, −0.254) and
that tracks separation only suggestively (partial r +0.22, below the floor at
n = 85). Integrated into the submission as notebook section 7 (v9, COMPLETE,
numbers printed and greppable) and a labeled-exploratory §3 passage; word
count 1,975 on Kaggle by the most conservative count. The entry now answers
the strongest visible competitor on evidence rather than scope language.

All three v1.3 items are closed as of 2026-12-03: item 3 (public discussion
post of the metric trap, thread 764565) shipped after verifying the
cross-file unit split — `dis` is metres in combine_tracking but yards in
game_tracking (median ratio to the x/y step: 0.914 vs 0.9995).

### Publication cleanup (2026-12-05)

Two live Kaggle surfaces were wrong and are fixed. The notebook title had been
cut by Kaggle's 50-character cap — it published as *"What transfers from the
combine, what doesn't, wha"*. It was republished as notebook v10 under
**"What transfers, what doesn't, what nobody measures"** (50 chars exactly),
generated by the same `scripts/10_build_notebook.py`, against the same pinned
docker image, so the re-run reproduced v9 to the digit (planted-signal
0.6209 ± 0.0144 naive vs 0.3929 ± 0.2282 grouped; H5 DL `top_speed` r =
+0.4869; H3 r = +0.0742; six figures; 947.6 s). The old slug redirects, so the
writeup's project link still resolves. The profile bio was empty and now
reads: *"I measure things and publish what fails, not just what works — mostly
10 Hz sports tracking and agent evaluation. Every headline number in my
writeups is printed by a public notebook, including the nulls."*

Audited and unchanged: the writeup title (complete), 1,981 raw-markdown words
(< 2,000), 6 figures + 3 tables (< 10), all six figure URLs live, the attached
notebook card, and the two attached files. Left for the user's decision: the
Gemma paper-track writeup *"The Record Decides"* repeats its own title as an H2
at the top of its body; that hackathon is closed.
