import { beforeEach, describe, expect, it, vi } from 'vitest';
import { archivedResult, askScoresheet, scoringRead, sessionRead } from '@/lib/match/session-intelligence';
import { saveSessionMoment } from '@/server/actions/save-session-moment';

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  session: { findFirst: vi.fn() },
  moment: { upsert: vi.fn() },
}));
vi.mock('@/lib/db', () => ({ prisma: db }));

const match = {
  id: 'game', matchDate: new Date('2026-12-15T19:00Z'), status: 'verified',
  homeSquadId: 'club', awaySquadId: 'club', homeScore: 6, awayScore: 0,
  playerStats: [
    { profileId: 'one', goals: 3, assists: 1, profile: { user: { name: 'Jo' } } },
    { profileId: 'two', goals: 3, assists: 0, profile: { user: { name: 'Jo' } } },
  ],
};

describe('session evidence', () => {
  it('answers from the available rows without inferring a sequence or an assist from a goal', () => {
    const read = sessionRead(match, 'one')!;
    expect(askScoresheet(read, 'Who scored?').title).toContain('shared');
    expect(askScoresheet(read, 'How many different scorers?').title).toBe('2 different scorers');
    expect(askScoresheet(read, 'How did I do?').body).toContain('1 assist');
    expect(askScoresheet(read, 'Who scored first?').body).toContain('no timed events');
    expect(askScoresheet(read, 'Who scored after the equaliser?').body).toContain('no timed events');
    expect(askScoresheet(read, 'Who made the most assists?').title).toContain('recorded goals');
  });

  it('reads one verified game, preserving tied names and internal totals without claiming a 6-0 win', () => {
    const later = { ...match, id: 'other', matchDate: new Date('2026-12-16'), status: 'pending' };
    const record = archivedResult([later, match]);
    expect(record.id).toBe('game');
    const read = sessionRead(record, 'one')!;
    expect(read.title).toBe('2 players shared the lead');
    expect(read.goals).toBe(6);
    expect(read.scorers).toHaveLength(2);
    expect(read.personal).toContain('3 goals and 1 assist');
    expect(read.label).not.toContain('6-0');
    expect(read.detail).not.toContain('Jo');
    expect(sessionRead(record, 'absent')).toBeNull();
    expect(sessionRead({ ...record, awaySquadId: 'visitors' }, 'one')?.label).toContain('6-0');
  });

  it('does not credit a team goal to a player or treat blank stats as a goalless match', () => {
    const read = sessionRead({ ...match, playerStats: [{ ...match.playerStats[0], goals: 0 }] }, 'one')!;
    expect(read.title).toContain('No goals credited');
    expect(read.goals).toBe(0);
    expect(read.scorers).toEqual([]);
    expect(scoringRead([{ name: '01234 111 222', profileId: 'hidden-id', goals: 1 }]).scorers)
      .toEqual([{ name: 'Player 1', goals: 1 }]);
  });
});

describe('archive a private session read', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.user.findUnique.mockResolvedValue({ playerProfile: { id: 'one' } });
    db.session.findFirst.mockResolvedValue({ matches: [match] });
  });

  it('only writes a verified contribution to the attendee’s own record, once per match', async () => {
    await Promise.all([1, 2].map(() => saveSessionMoment('private-token', 'night', 'game')));
    expect(db.session.findFirst.mock.calls[0][0].where).toEqual({
      id: 'night', status: 'completed', attendees: { some: { profileId: 'one', status: 'in' } },
    });
    const [first, second] = db.moment.upsert.mock.calls.map(([input]) => input);
    expect(first.where.id).toBe(second.where.id);
    expect(first.create).toMatchObject({ subjectId: 'one', sourceEventId: 'game', kind: 'turning_point' });
    expect(first.create.detail).toContain('3 goals and 1 assist');
    expect(JSON.stringify(first)).not.toMatch(/private-token|Jo/);
  });

  it('rejects an unknown viewer, missing attendance, a stale match, a dispute and absent player stats', async () => {
    db.user.findUnique.mockResolvedValueOnce(null);
    db.session.findFirst.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ matches: [match] })
      .mockResolvedValueOnce({ matches: [{ ...match, status: 'disputed' }] })
      .mockResolvedValueOnce({ matches: [{ ...match, playerStats: [] }] });
    for (const id of ['game', 'game', 'different', 'game', 'game']) {
      expect(await saveSessionMoment('token', 'night', id)).toBe(false);
    }
    expect(db.moment.upsert).not.toHaveBeenCalled();
  });
});
