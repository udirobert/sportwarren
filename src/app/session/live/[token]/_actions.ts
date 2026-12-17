/**
 * Server actions for the live capture screen.
 *
 * These mutate the DB directly, called from the client `<LiveCapture />`
 * component. No tRPC — keep the latency minimum for tap-to-score.
 */

'use server';

import { prisma } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import {
  bibsOptimizer,
  formatBibsForTelegram,
} from '@/server/services/personalization/bibs-optimizer';
import { broadcastToSquadGroups } from '@/server/services/communication/squad-broadcast';

interface CaptainContext {
  userId: string;
  squadId: string;
}

async function resolveCaptain(token: string): Promise<CaptainContext | null> {
  const user = await prisma.user.findUnique({
    where: { walletAddress: token },
    include: {
      squads: { include: { squad: true } },
    },
  });
  if (!user) return null;
  const captainMembership = user.squads.find((m) => m.role === 'captain') ?? user.squads[0];
  if (!captainMembership) return null;
  return { userId: user.id, squadId: captainMembership.squadId };
}

/**
 * Push the suggested Bibs split to the squad's linked Telegram group chat.
 * Captain-triggered from the teams page — the delightful "here's how the
 * sides shake out" drop, using the real confirmed players the captain
 * ticked (not a day-before guess). Recomputes the split server-side from
 * the same inputs so the message can't be tampered with client-side.
 */
export async function broadcastTeams(
  token: string,
  playersPerSide: number,
  confirmedUserIds: string[],
): Promise<{ ok: boolean; sent?: number; error?: string }> {
  const captain = await resolveCaptain(token);
  if (!captain) return { ok: false, error: 'Not authorised' };

  const squad = await prisma.squad.findUnique({
    where: { id: captain.squadId },
    select: { name: true },
  });

  const result = await bibsOptimizer({
    prisma,
    squadId: captain.squadId,
    confirmedUserIds,
    playersPerSide,
  });
  if (!result.ok) return { ok: false, error: result.message };

  const message = formatBibsForTelegram(result, squad?.name ?? 'the squad');
  const { sent } = await broadcastToSquadGroups({
    message,
    squadIds: [captain.squadId],
    keyboard: {
      inline_keyboard: [
        [
          {
            text: '⚙️ Adjust the teams',
            url: `${process.env.NEXT_PUBLIC_APP_URL ?? 'https://sportwarren.com'}/session/live/${encodeURIComponent(token)}/teams?format=${playersPerSide}&confirmed=${confirmedUserIds.join(',')}`,
          },
        ],
      ],
    },
  });

  return { ok: true, sent };
}

export async function startSession(token: string): Promise<{ sessionId: string; matchId: string }> {
  const captain = await resolveCaptain(token);
  if (!captain) throw new Error('Captain not found');

  // Check for an active session already open for this squad
  // NOTE: If an existing open session is found and it's missing the
  // beforeAttributes snapshot (e.g. from a pre-migration session or a
  // partial flow), we do NOT retroactively capture it — the snapshot
  // only covers the moment the captain triggers a fresh start. This is
  // an edge case that degrades gracefully on the analysis page (no
  // delta shown).
  const existingOpen = await prisma.session.findFirst({
    where: { squadId: captain.squadId, status: { in: ['open', 'balanced'] } },
    include: { matches: true },
  });
  if (existingOpen) {
    const m = existingOpen.matches[0];
    if (m) {
      // Only the scorekeeper who opened the game may keep scoring it —
      // a second member must not silently start a parallel session.
      if (m.submittedBy !== captain.userId) {
        throw new Error('The scorekeeper who started this game is logging goals.');
      }
      return { sessionId: existingOpen.id, matchId: m.id };
    }
  }

  const session = await prisma.session.create({
    data: {
      squadId: captain.squadId,
      name: `Session · ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}`,
      date: new Date(),
      status: 'open',
    },
  });

  const match = await prisma.match.create({
    data: {
      homeSquadId: captain.squadId,
      awaySquadId: captain.squadId,
      playersPerSide: 6,
      hasKeeper: false,
      matchFormat: '6v6',
      homeScore: 0,
      awayScore: 0,
      submittedBy: captain.userId,
      status: 'pending',
      matchDate: new Date(),
      sessionId: session.id,
    },
  });

  // Seed PlayerMatchStats rows for every squad member. Include the twin so
  // the before-attributes snapshot below actually captures baseline stats —
  // without it `playerProfile.twin` is undefined and beforeAttributes is
  // never written, silently breaking the analysis-page card-movement delta
  // and the prediction-payoff weakness callback.
  const members = await prisma.squadMember.findMany({
    where: { squadId: captain.squadId },
    include: {
      user: {
        include: { playerProfile: { include: { twin: true } } },
      },
    },
  });

  for (const member of members) {
    if (!member.user.playerProfile) continue;
    await prisma.playerMatchStats.create({
      data: {
        matchId: match.id,
        profileId: member.user.playerProfile.id,
        teamSide: null,
        goals: 0,
        assists: 0,
        minutesPlayed: 0,
      },
    });

    // Add to session attendees
    await prisma.sessionAttendee.upsert({
      where: {
        sessionId_profileId: {
          sessionId: session.id,
          profileId: member.user.playerProfile.id,
        },
      },
      update: {},
      create: {
        sessionId: session.id,
        profileId: member.user.playerProfile.id,
      },
    });
  }

  // ── Capture pre-session twin attribute snapshot ──
  // Freeze each player's baseAttributes at the moment the session starts.
  // The analysis page compares this snapshot against current twin state
  // to show real before/after deltas — goals scored → shooting bumped,
  // minutes played → physical moved, etc. — rather than estimated projections.
  const profileIdsWithTwins = members
    .filter((m) => m.user.playerProfile?.twin)
    .map((m) => ({
      profileId: m.user.playerProfile!.id,
      attrs: (m.user.playerProfile!.twin!.baseAttributes as Record<string, number>) ?? {},
    }));

  if (profileIdsWithTwins.length > 0) {
    const beforeAttributes: Record<string, Record<string, number>> = {};
    for (const p of profileIdsWithTwins) {
      beforeAttributes[p.profileId] = p.attrs;
    }
    await prisma.session.update({
      where: { id: session.id },
      data: { beforeAttributes },
    });
  }

  revalidatePath(`/session/live/${token}`);
  return { sessionId: session.id, matchId: match.id };
}

/**
 * The scorekeeper's own pending kickabout: internal (both squads = the
 * session's squad), pending, in an open/balanced session, submitted by
 * this user. Used to lock the match row before any goal write.
 */
function openMatch(captain: CaptainContext, id: string) {
  return {
    id,
    submittedBy: captain.userId,
    homeSquadId: captain.squadId,
    awaySquadId: captain.squadId,
    status: 'pending',
    session: { is: { squadId: captain.squadId, status: { in: ['open', 'balanced'] } } },
  };
}

async function changeGoal(token: string, matchId: string, profileId: string, undo: boolean) {
  const captain = await resolveCaptain(token);
  if (!captain) throw new Error('Scorekeeper not found');
  await prisma.$transaction(async (tx) => {
    // Serialize taps, corrections and the final whistle on the same match row.
    const locked = await tx.match.updateMany({
      where: openMatch(captain, matchId),
      data: { updatedAt: new Date() },
    });
    if (!locked.count) throw new Error('This game is not open for scoring');
    const where = { matchId_profileId: { matchId, profileId } };
    const stat = await tx.playerMatchStats.findUniqueOrThrow({
      where,
      select: { id: true, goals: true },
    });
    if (undo && stat.goals === 0) return;
    if (undo) {
      const last = await tx.goalCapture.findFirst({
        where: { statId: stat.id, voidedAt: null },
        orderBy: { id: 'desc' },
        select: { id: true },
      });
      if (last) await tx.goalCapture.update({ where: { id: last.id }, data: { voidedAt: new Date() } });
    } else {
      await tx.goalCapture.create({ data: { statId: stat.id } });
    }
    const delta = undo ? -1 : 1;
    await tx.playerMatchStats.update({ where, data: { goals: { increment: delta } } });
    const { _sum } = await tx.playerMatchStats.aggregate({ where: { matchId }, _sum: { goals: true } });
    await tx.match.update({ where: { id: matchId }, data: { homeScore: _sum.goals ?? 0 } });
  });
  revalidatePath(`/session/live/${token}`);
}

export async function addGoal(
  token: string,
  matchId: string,
  profileId: string,
): Promise<void> {
  return changeGoal(token, matchId, profileId, false);
}

export async function undoLastGoal(
  token: string,
  matchId: string,
  profileId: string,
): Promise<void> {
  return changeGoal(token, matchId, profileId, true);
}

export async function endSession(token: string, sessionId: string, matchId: string): Promise<void> {
  const captain = await resolveCaptain(token);
  if (!captain) throw new Error('Captain not found');

  await prisma.$transaction(async (tx) => {
    // Claim the match first: a second whistle on an already-closed game
    // must not re-credit goals or rewrite the record.
    const claimed = await tx.match.updateMany({
      where: { ...openMatch(captain, matchId), sessionId },
      data: { status: 'verified' },
    });
    if (!claimed.count) throw new Error('This game is not open for scoring');

    // Sum goals → final score
    const stats = await tx.playerMatchStats.findMany({
      where: { matchId },
    });
    const totalGoals = stats.reduce((s, st) => s + st.goals, 0);

    await tx.match.update({
      where: { id: matchId },
      data: { homeScore: totalGoals },
    });

    // ── Capture post-session twin attribute snapshot ──
    // Freeze each player's baseAttributes at the moment the session ends so
    // the analysis page can show the exact end-of-session state. This is the
    // "after" half of the before/after delta computation — the before snapshot
    // was captured by startSession().
    const playerProfiles = await tx.playerProfile.findMany({
      where: { id: { in: stats.map((s) => s.profileId) } },
      include: { twin: true },
    });

    const afterAttributes: Record<string, Record<string, number>> = {};
    for (const profile of playerProfiles) {
      if (profile.twin?.baseAttributes) {
        afterAttributes[profile.id] = profile.twin.baseAttributes as Record<string, number>;
      }
    }

    await tx.session.update({
      where: { id: sessionId },
      data: {
        status: 'completed',
        ...(Object.keys(afterAttributes).length > 0 ? { afterAttributes } : {}),
      },
    });

    // Bump PlayerProfile.totalGoals + totalMatches for everyone who scored
    for (const stat of stats) {
      if (stat.goals > 0 || stat.minutesPlayed > 0) {
        await tx.playerProfile.update({
          where: { id: stat.profileId },
          data: {
            totalGoals: { increment: stat.goals },
            totalMatches: { increment: 1 },
          },
        });
      }
    }
  });

  revalidatePath(`/session/live/${token}`);
}
