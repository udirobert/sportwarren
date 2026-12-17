import { existsSync, readFileSync } from 'node:fs';
import events from './data/events.json' with { type: 'json' };
import { scorebook } from './scorebook.mjs';

const curveFile = new URL('./data/midfield.json', import.meta.url);
const windows = existsSync(curveFile) ? JSON.parse(readFileSync(curveFile, 'utf8')) : [];

const shortNames = {
  'Nicholas Williams Arthuer': 'Nico Williams',
  'Lamine Yamal Nasraoui Ebana': 'Lamine Yamal',
  'Daniel Olmo Carvajal': 'Dani Olmo',
  'Mikel Oyarzabal Ugarte': 'Mikel Oyarzabal',
  'Marc Cucurella Saseta': 'Marc Cucurella',
  'Rodrigo Hernández Cascante': 'Rodri',
  'José Ignacio Fernández Iglesias': 'Nacho',
  'Álvaro Borja Morata Martín': 'Álvaro Morata',
  'Daniel Carvajal Ramos': 'Dani Carvajal',
  'Robin Aime Robert Le Normand': 'Robin Le Normand',
  'Martín Zubimendi Ibáñez': 'Martín Zubimendi',
  'Fabián Ruiz Peña': 'Fabián Ruiz',
  'Unai Simón Mendibil': 'Unai Simón',
  'Mikel Merino Zazón': 'Mikel Merino',
};
const name = person => shortNames[person.name] ?? person.name;
const teamNames = ['Spain', 'England'];
const half = 45 * 60;
export const clock = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const seconds = e => e.minute * 60 + e.second;
const insideBox = ([x, y]) => x >= 102 && y >= 18 && y <= 62;
const round = n => Number(n.toFixed(3));

// A shot freeze-frame is a partial snapshot, not tracking data. Keep it
// out of the analyst's input, and only attach it to shots past the cutoff check.
const shotFrames = new Map(events.filter(e => e.period === 2 && e.shot).map(e => [
  e.index,
  (e.shot.freeze_frame ?? []).map(({ location: [x, y], teammate, player, position }) => ({
    x, y, teammate, player: name(player), keeper: position.name === 'Goalkeeper',
  })),
]));

// Keep only event-time facts. StatsBomb passes also have forward references
// (assisted_shot_id, goal_assist) which must never reach a replay client.
const actions = events.filter(e => e.period === 2 && ['Shot', 'Pass', 'Carry', 'Substitution'].includes(e.type.name))
  .map(e => {
    const kind = e.type.name;
    const base = { id: e.index, t: seconds(e), team: teamNames.indexOf(e.team.name), player: name(e.player), kind };
    if (e.substitution) return { ...base, on: name(e.substitution.replacement) };
    const [x, y] = e.location;
    const end = (e.pass ?? e.carry ?? e.shot).end_location.slice(0, 2);
    const move = { ...base, x, y, end, possession: e.possession };
    if (e.shot) return { ...move, playerId: e.player.id, outcome: e.shot.outcome.name, xg: e.shot.statsbomb_xg };
    return { ...move, complete: !e.pass?.outcome };
  });

function statsFor(rows) {
  return teamNames.map((_, i) => {
    const team = rows.filter(e => e.team === i);
    const shots = team.filter(e => e.kind === 'Shot');
    const passes = team.filter(e => e.kind === 'Pass' && e.complete);
    return {
      shots: shots.length,
      xg: round(shots.reduce((sum, s) => sum + s.xg, 0)),
      entries: team.filter(e => e.complete && !insideBox([e.x, e.y]) && insideBox(e.end)).length,
      passes: passes.length,
      middleThirdPasses: passes.filter(e => e.x >= 40 && e.x < 80).length,
    };
  });
}

function shotWithBuildUp(s, rows) {
  const sequence = rows.filter(e => e.id < s.id && e.possession === s.possession && e.team === s.team && e.complete)
    .slice(-6).map(({ x, y, end, player, kind }) => ({ x, y, end, player, kind }));
  return { ...s, xg: round(s.xg), sequence };
}

export function evidence(at, midfield = windows) {
  if (!Number.isInteger(at) || at < half || at > 5641) throw new RangeError('Outside second half');
  const rows = actions.filter(e => e.t <= at);
  const shots = rows.filter(e => e.kind === 'Shot').map(s => shotWithBuildUp(s, rows));
  const goals = shots.filter(s => s.outcome === 'Goal');
  const score = teamNames.map((_, i) => goals.filter(s => s.team === i).length);
  const equaliser = goals.find(g => g.team === 1);
  const start = equaliser?.t ?? Math.max(half, at - 600);
  const before = Math.max(half, start - (at - start));
  const stats = statsFor(rows.filter(e => e.t > start));
  const curve = midfield.slice(0, at - half + 1).filter(p => p.t % 30 === 0 || p.t === at);
  return {
    at, start, score, stats, shots, curve,
    previous: { start: before, end: start, stats: statsFor(rows.filter(e => e.t > before && e.t <= start)) },
    subs: rows.filter(e => e.kind === 'Substitution'),
    entries: rows.filter(e => e.t > start && e.complete && !insideBox([e.x, e.y]) && insideBox(e.end)),
  };
}

export function scorersThrough({ shots }) {
  return scorebook(shots.filter(s => s.outcome === 'Goal')
    .map(s => ({ key: String(s.playerId), name: s.player, goals: 1 })));
}

export function localInsight(match, question = '') {
  const { at, start, stats: [spain, england], shots, score } = match;
  const last = shots.at(-1);
  const equaliser = shots.find(s => s.team === 1 && s.outcome === 'Goal');
  const trace = [
    `Second half through ${clock(at)}. Spain first, England second.`,
    `After ${clock(start)}: ${spain.shots} vs ${england.shots} shots, ${spain.xg.toFixed(3)} vs ${england.xg.toFixed(3)} expected goals.`,
    `${spain.entries} vs ${england.entries} box entries by completed pass or carry from outside.`,
    `${spain.middleThirdPasses} vs ${england.middleThirdPasses} completed passes starting in the middle third.`,
  ];
  function report(title, body, picks = shots.slice(-2)) {
    const refs = [...new Set(picks.filter(Boolean).map(s => s.id))];
    return { title, body, refs, trace, source: 'Local analysis' };
  }
  if (/\b(who scored|scorers?|scoresheet)\b/i.test(question)) {
    const { scorers } = scorersThrough(match);
    return report('On the scoresheet', scorers.length
      ? `${scorers.map(s => `${s.name} (${s.goals})`).join(', ')}. Second half through ${clock(at)}.`
      : 'No second-half goals recorded yet.', shots.filter(s => s.outcome === 'Goal'));
  }
  if (/\b(best|biggest|highest|quality|xg)\b/i.test(question)) {
    if (!last) return report('No shots yet', 'There is no second-half chance to compare at this point.');
    const best = shots.reduce((a, b) => a.xg > b.xg ? a : b);
    return report(`${best.player} had the clearest chance`,
      `At ${clock(best.t)}, ${teamNames[best.team]} created the highest-rated shot of the half so far (${best.xg.toFixed(3)} xG). Outcome: ${best.outcome}.`,
      [best]);
  }
  if (/\b(midfield|middle|passing|passes)\b/i.test(question)) {
    return report('Through the middle', `Since ${clock(start)}, Spain completed ${spain.middleThirdPasses} passes starting in the middle third, England ${england.middleThirdPasses}. That measures circulation, not how heavily the players were pressed.`, []);
  }
  if (question && !/\b(control|momentum|shots?|changed|threat|pressure|ahead)\b/i.test(question)) {
    return report('Local replay only', 'Ask about control, midfield passes or the best chance. Open questions need a connected Claude analyst.', []);
  }
  if (equaliser && score[0] > 1) {
    const goal = shots.find(s => s.t > start && s.outcome === 'Goal');
    return report('Spain find a way through',
      `Cucurella picked out ${goal.player} at ${clock(goal.t)}. ${england.shots ? `England have since had ${england.shots} shots.` : 'England have not taken a shot since Palmer equalised.'}`,
      [shots[shots.indexOf(goal) - 1], goal, last]);
  }
  if (equaliser && spain.shots) {
    if (question && /\b(control|momentum|changed)\b/i.test(question)) {
      const [prevSpain, prevEngland] = match.previous.stats;
      return report('Spain are running the midfield',
        `Compare the ${clock(at - start)} either side of Palmer's goal. Spain went from ${prevSpain.middleThirdPasses} to ${spain.middleThirdPasses} completed passes from the middle third; England went from ${prevEngland.middleThirdPasses} to ${england.middleThirdPasses} and haven't had another shot.`, [equaliser, last]);
    }
    return report('Level, but not in control',
      `Since Palmer equalised, England have not taken a shot. Spain have entered the box ${spain.entries} times to England's ${england.entries}. At ${clock(last.t)}, ${last.player} forced a save.`, [equaliser, last]);
  }
  if (equaliser) {
    return report('Palmer puts England level', `One finish from ${equaliser.xg.toFixed(3)} xG changed the score. Neither side has taken another shot yet.`, [equaliser]);
  }
  if (!last) return report('A fresh half', 'The second half is under way. Neither side has taken a shot yet.');
  return report('Spain lead through Williams',
    `Since ${clock(start)}, Spain have ${spain.shots} shots to England's ${england.shots}. The latest came from ${last.player} at ${clock(last.t)}.`);
}

export function snapshot(at, midfield = windows) {
  const match = evidence(at, midfield);
  const { start, score, stats, shots, curve, previous } = match;
  const replayShots = shots.map(shot => ({ ...shot, frame: shotFrames.get(shot.id) }));
  return { at, start, score, stats, shots: replayShots, curve, previous, insight: localInsight(match) };
}
