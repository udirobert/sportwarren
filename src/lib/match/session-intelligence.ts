import { scorebook } from '../../../turning-point/scorebook.mjs';

type Stat = {
  profileId: string;
  goals: number;
  assists: number;
  profile?: { user: { name: string | null } };
};

type RecordMatch = {
  id: string;
  matchDate: Date;
  status: string;
  homeSquadId: string;
  awaySquadId: string;
  homeScore: number | null;
  awayScore: number | null;
  playerStats: Stat[];
};

export function verifiedResult(status: string) {
  return status === 'verified' || status === 'finalized';
}

// The recap, the personal read and the saved moment must refer to the
// same match, even on a night with several games.
export function archivedResult<T extends Pick<RecordMatch, 'id' | 'status' | 'matchDate'>>(matches: T[]) {
  return [...matches].sort((a, b) =>
    Number(verifiedResult(b.status)) - Number(verifiedResult(a.status))
    || b.matchDate.getTime() - a.matchDate.getTime()
    || a.id.localeCompare(b.id))[0];
}

export function scorerLabel(name: string | null, index: number) {
  const label = name?.trim();
  return !label || label.replace(/\D/g, '').length >= 7 || label.includes('@')
    ? `Player ${index + 1}` : label.slice(0, 40);
}

export function scoringRead(rows: Array<{ profileId: string; name: string | null; goals: number }>) {
  const { goals, leaders, scorers } = scorebook(rows.map((row, index) => ({
    key: row.profileId, name: scorerLabel(row.name, index), goals: row.goals,
  })));
  const lead = leaders[0];
  const title = !lead ? 'No goals credited yet'
    : leaders.length === 1 ? `${lead.name} led the scoring`
    : `${leaders.length} players shared the lead`;
  const body = !lead ? 'No goals are attributed to a player in this record.'
    : goals === 1 ? `${lead.name} scored the only credited goal.`
    : leaders.length === 1 ? `${lead.name} scored ${lead.goals} of the ${goals} credited goals.`
    : `${leaders.length} players scored ${lead.goals} each. ${goals} goals were credited in all.`;
  return { title, body, scorers, goals };
}

export function sessionRead(match: RecordMatch, profileId: string) {
  const own = match.playerStats.find(row => row.profileId === profileId);
  if (!own) return null;
  const scoring = scoringRead(match.playerStats.map(row => ({
    profileId: row.profileId, goals: row.goals, name: row.profile?.user.name ?? null,
  })));
  const date = match.matchDate.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
  // LiveCapture stores every goal in homeScore for an internal kickabout.
  // Even verified scores there are NOT results between opposing sides.
  const internal = match.homeSquadId === match.awaySquadId;
  const score = internal || match.homeScore == null || match.awayScore == null
    ? null : `${match.homeScore}-${match.awayScore}`;
  const label = `${internal ? 'Kickabout' : 'Match'}${score ? ` ${score}` : ''} / ${date}`;
  const contribution = `${own.goals} ${own.goals === 1 ? 'goal' : 'goals'} and ${own.assists} ${own.assists === 1 ? 'assist' : 'assists'}`;
  const personal = `${contribution} credited to you.`;
  const spread = `${scoring.goals} ${scoring.goals === 1 ? 'goal' : 'goals'} credited to ${scoring.scorers.length} ${scoring.scorers.length === 1 ? 'player' : 'players'}.`;
  const verified = verifiedResult(match.status);
  const state = verified ? 'Verified' : match.status === 'disputed' ? 'Disputed' : 'Provisional';
  // Only this allowlist may go to the private card or a share intent.
  const detail = `${contribution} on my record. ${spread}`;
  return { ...scoring, label, personal, spread, detail, verified, state };
}

export type SessionRead = NonNullable<ReturnType<typeof sessionRead>>;

export type Scoresheet = ReturnType<typeof scoringRead>;

// A tally is not an event stream. Don't guess a timeline, team split or
// assist order. Unsupported questions should disclose the missing evidence.
export function askScoresheet(record: Scoresheet | SessionRead, question: string) {
  const q = question.trim().toLowerCase().replace(/[?!.,]/g, '');
  const unavailable = {
    title: 'The scoresheet can’t tell us that',
    body: 'There are no timed events or passes here. We can see who scored, but not when the game changed or who controlled midfield.',
  };
  if (/\b(why|when|minute|first|last|winner|winning|equaliser|control|changed|turning|comeback|before|after|time|midfield|xg|best)\b/.test(q)) {
    return unavailable;
  }
  if ('personal' in record && /\b(i|my|me)\b/.test(q) && /\b(do|did|score|scored|assists?|contribution|goals?)\b/.test(q)) {
    return { title: 'Your contribution', body: record.personal };
  }
  if (/\b(share|shared|spread|different|how many (goals|players|scorers))\b/.test(q)) {
    if (!record.goals) return { title: record.title, body: record.body };
    const count = record.scorers.length;
    const title = count === 1 ? 'One player on the scoresheet' : `${count} different scorers`;
    const body = count === 1 ? record.body
      : `${record.goals} goals were credited. ${record.scorers.filter(s => s.goals > 1).length} of the ${count} scorers scored more than once.`;
    return { title, body };
  }
  if (/^who (scored|got the goals|leads|is leading|is top scorer)\b|^top scorers?$/.test(q)) {
    return { title: record.title, body: record.body };
  }
  return { title: 'Ask about the recorded goals', body: 'Try “Who scored?” or “How many different scorers?” This is a local read of the scoresheet.' };
}
