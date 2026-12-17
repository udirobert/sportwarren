'use server';

import { createHash } from 'node:crypto';
import { prisma } from '@/lib/db';
import { playerResult, sessionRead } from '@/lib/match/session-intelligence';

export async function saveSessionMoment(playerToken: string, sessionId: string, matchId: string) {
  if (![playerToken, sessionId, matchId].every(s => typeof s === 'string' && s.length > 0 && s.length <= 256)) {
    return false;
  }
  const player = await prisma.user.findUnique({
    where: { walletAddress: playerToken },
    select: { playerProfile: { select: { id: true } } },
  });
  const profileId = player?.playerProfile?.id;
  if (!profileId) return false;

  // A private recap is not authority to archive an arbitrary match. Reload
  // the record and build the card here, never from client-supplied text.
  const session = await prisma.session.findFirst({
    where: {
      id: sessionId, status: 'completed',
      attendees: { some: { profileId, status: 'in' } },
    },
    select: {
      matches: {
        select: {
          id: true, matchDate: true, status: true,
          homeScore: true, awayScore: true, homeSquadId: true, awaySquadId: true,
          playerStats: { select: { profileId: true, goals: true, assists: true } },
        },
      },
    },
  });
  const match = session && playerResult(session.matches, profileId);
  if (!match || match.id !== matchId) return false;
  const read = sessionRead(match, profileId);
  if (!read?.verified) return false;

  // Stable primary key makes simultaneous taps idempotent, including across
  // server instances. An archived snapshot is not rewritten on a repeat tap.
  const id = createHash('sha256').update(JSON.stringify(['turning_point', profileId, match.id])).digest('hex');
  await prisma.moment.upsert({
    where: { id },
    create: {
      id, subjectType: 'player', subjectId: profileId, sourceEventId: match.id,
      kind: 'turning_point', tier: 'standard', label: read.label, detail: read.detail,
    },
    update: {},
    select: { id: true },
  });
  return true;
}
