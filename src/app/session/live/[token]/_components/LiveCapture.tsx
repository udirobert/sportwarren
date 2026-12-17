/**
 * LiveCapture — client-side grid the captain taps to record goals.
 *
 * Uses React useOptimistic so taps feel instant while server actions
 * persist in the background. Phone-friendly: large hit targets, no
 * accidental double-tap on a single render (uses transition).
 */

'use client';

import React, { useOptimistic, useTransition, useState, useEffect, useRef } from 'react';
import { PALETTE, MiniAvatar } from '../../../../preview/_components/MiniAvatar';
import { addGoal, undoLastGoal, endSession } from '../_actions';

/**
 * PR milestones that trigger a celebration banner.
 * 1 = first goal of the night, 3 = hat trick, 5 = nap, 7 = stunner.
 */
const MILESTONE_LABELS: Record<number, string> = {
  1: 'FIRST GOAL',
  3: 'HAT TRICK',
  5: 'FIVE — NAP',
  7: 'SEVEN — GET IN',
};

interface Celebration {
  id: string;
  player: PlayerSlot;
  label: string;
}

interface PlayerSlot {
  profileId: string;
  userId: string;
  name: string;
  position: string | null;
  goals: number;
  avatar: {
    kit?: string;
    accent?: string;
    skin?: string;
    hair?: string;
    hairStyle?: string;
    number?: string;
  };
}

interface LiveCaptureProps {
  token: string;
  sessionId: string;
  matchId: string;
  players: PlayerSlot[];
}

type OptimisticUpdate =
  | { type: 'add'; profileId: string }
  | { type: 'undo'; profileId: string };

export function LiveCapture({ token, sessionId, matchId, players }: LiveCaptureProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [optimisticPlayers, applyOptimistic] = useOptimistic(
    players,
    (state: PlayerSlot[], update: OptimisticUpdate) => {
      return state.map((p) => {
        if (p.profileId !== update.profileId) return p;
        const newGoals = update.type === 'add' ? p.goals + 1 : Math.max(0, p.goals - 1);
        return { ...p, goals: newGoals };
      });
    },
  );
  const [showEndModal, setShowEndModal] = useState(false);
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const lastGoalsRef = useRef<Map<string, number>>(
    new Map(players.map((p) => [p.profileId, p.goals])),
  );

  const totalGoals = optimisticPlayers.reduce((s, p) => s + p.goals, 0);

  // Detect milestone crossings
  useEffect(() => {
    const last = lastGoalsRef.current;
    for (const p of optimisticPlayers) {
      const prev = last.get(p.profileId) ?? 0;
      if (p.goals > prev && MILESTONE_LABELS[p.goals]) {
        const id = `${p.profileId}-${p.goals}-${Date.now()}`;
        setCelebrations((curr) => [
          ...curr,
          { id, player: p, label: MILESTONE_LABELS[p.goals] },
        ]);
        setTimeout(() => {
          setCelebrations((curr) => curr.filter((c) => c.id !== id));
        }, 3200);
      }
      last.set(p.profileId, p.goals);
    }
  }, [optimisticPlayers]);

  const handleGoal = (profileId: string) => {
    startTransition(async () => {
      applyOptimistic({ type: 'add', profileId });
      try {
        await addGoal(token, matchId, profileId);
        setError('');
      } catch {
        setError('Could not save that goal. Tap again to retry.');
      }
    });
  };

  const handleUndo = (profileId: string) => {
    startTransition(async () => {
      applyOptimistic({ type: 'undo', profileId });
      try {
        await undoLastGoal(token, matchId, profileId);
        setError('');
      } catch {
        setError('Could not undo that goal. Try again.');
      }
    });
  };

  const handleEnd = () => {
    startTransition(async () => {
      try {
        await endSession(token, sessionId, matchId);
        window.location.href = `/session/live/${encodeURIComponent(token)}?done=1`;
      } catch {
        setShowEndModal(false);
        setError('Could not end the session. Nothing was finalized — try again.');
      }
    });
  };

  // Sort: highest scorers first
  const sortedPlayers = [...optimisticPlayers].sort((a, b) => b.goals - a.goals);

  return (
    <div
      style={{
        minHeight: '100vh',
        background: PALETTE.cream,
        padding: '20px 16px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        color: PALETTE.ink,
        paddingBottom: 120,
      }}
    >
      <div style={{ maxWidth: 540, margin: '0 auto' }}>
        {/* Top: session info + total score */}
        <div
          style={{
            background: PALETTE.ink,
            color: PALETTE.cream,
            padding: '20px 18px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderLeft: `6px solid ${PALETTE.mustard}`,
            marginBottom: 20,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: 'JetBrains Mono, monospace',
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                opacity: 0.7,
              }}
            >
              Live · Session running
            </div>
            <div
              style={{
                fontFamily: 'Antonio, Impact, sans-serif',
                fontSize: 32,
                fontWeight: 800,
                letterSpacing: '-0.01em',
                textTransform: 'uppercase',
              }}
            >
              {totalGoals} goals tonight
            </div>
          </div>
          <button
            onClick={() => setShowEndModal(true)}
            style={{
              background: 'transparent',
              color: PALETTE.cream,
              border: `2px solid ${PALETTE.cream}`,
              padding: '8px 14px',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              cursor: 'pointer',
            }}
          >
            End
          </button>
        </div>

        {/* Instructions */}
        <p
          style={{
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 12,
            color: PALETTE.inkLight,
            lineHeight: 1.5,
            marginBottom: 16,
            textAlign: 'center',
          }}
        >
          Tap a player to add a goal. Long-press to undo. Goals add up
          across the whole night — no per-game stress.
        </p>

        {error && (
          <p
            role="alert"
            style={{
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 12,
              fontWeight: 700,
              color: PALETTE.cream,
              background: PALETTE.red,
              padding: '10px 12px',
              marginBottom: 16,
              textAlign: 'center',
            }}
          >
            {error}
          </p>
        )}

        {/* Player grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 12,
          }}
        >
          {sortedPlayers.map((player) => (
            <PlayerTap
              key={player.profileId}
              player={player}
              onGoal={() => handleGoal(player.profileId)}
              onUndo={() => handleUndo(player.profileId)}
            />
          ))}
        </div>

        {/* Celebration banner stack */}
        {celebrations.length > 0 && (
          <div
            style={{
              position: 'fixed',
              top: 16,
              left: 16,
              right: 16,
              zIndex: 200,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              pointerEvents: 'none',
            }}
          >
            {celebrations.map((c) => (
              <CelebrationBanner key={c.id} celebration={c} />
            ))}
          </div>
        )}

        {/* End session modal */}
        {showEndModal && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              zIndex: 100,
            }}
            onClick={() => setShowEndModal(false)}
          >
            <div
              style={{
                background: PALETTE.cream,
                padding: 28,
                maxWidth: 360,
                width: '100%',
                border: `2px solid ${PALETTE.ink}`,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  fontFamily: 'Antonio, Impact, sans-serif',
                  fontSize: 32,
                  fontWeight: 800,
                  marginBottom: 12,
                  textTransform: 'uppercase',
                }}
              >
                End session?
              </div>
              <p
                style={{
                  fontFamily: 'JetBrains Mono, monospace',
                  fontSize: 13,
                  color: PALETTE.inkLight,
                  lineHeight: 1.6,
                  marginBottom: 24,
                }}
              >
                Final total: {totalGoals} goals. After this, twins update
                and recap cards generate. No more goals can be added.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  onClick={handleEnd}
                  disabled={isPending}
                  style={{
                    background: PALETTE.mustard,
                    color: PALETTE.ink,
                    padding: '14px',
                    border: `2px solid ${PALETTE.red}`,
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                  }}
                >
                  End it · finalize
                </button>
                <button
                  onClick={() => setShowEndModal(false)}
                  style={{
                    background: 'transparent',
                    color: PALETTE.ink,
                    padding: '14px',
                    border: `2px solid ${PALETTE.ink}`,
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                  }}
                >
                  Nope, keep going
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CelebrationBanner({ celebration }: { celebration: Celebration }) {
  return (
    <div
      style={{
        background: PALETTE.mustard,
        color: PALETTE.ink,
        padding: '14px 16px',
        border: `3px solid ${PALETTE.red}`,
        boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        animation: 'celebrationSlide 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
    >
      <MiniAvatar
        kit={celebration.player.avatar.kit}
        accent={celebration.player.avatar.accent}
        skin={celebration.player.avatar.skin}
        hair={celebration.player.avatar.hair}
        hairStyle={celebration.player.avatar.hairStyle}
        number={celebration.player.avatar.number}
        size={52}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontFamily: 'Antonio, Impact, sans-serif',
            fontSize: 24,
            fontWeight: 800,
            lineHeight: 1,
            letterSpacing: '-0.01em',
            textTransform: 'uppercase',
            color: PALETTE.red,
          }}
        >
          {celebration.label}
        </div>
        <div
          style={{
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 12,
            fontWeight: 700,
            color: PALETTE.ink,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginTop: 2,
          }}
        >
          {celebration.player.name}
        </div>
      </div>
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes celebrationSlide {
              from { transform: translateY(-20px) scale(0.92); opacity: 0; }
              to { transform: translateY(0) scale(1); opacity: 1; }
            }
          `,
        }}
      />
    </div>
  );
}

function PlayerTap({
  player,
  onGoal,
  onUndo,
}: {
  player: PlayerSlot;
  onGoal: () => void;
  onUndo: () => void;
}) {
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isPressing, setIsPressing] = useState(false);

  // Clear any pending long-press on unmount
  useEffect(() => () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  }, []);

  const startPress = (e: React.PointerEvent<HTMLButtonElement>) => {
    // Primary button / single touch only — no mouse+touch double counting.
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setIsPressing(true);
    pressTimer.current = setTimeout(() => {
      onUndo();
      pressTimer.current = null;
      setIsPressing(false);
    }, 600);
  };

  const endPress = (didTap: boolean) => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
      if (didTap) onGoal();
    }
    setIsPressing(false);
  };

  return (
    <button
      onPointerDown={startPress}
      onPointerUp={() => endPress(true)}
      onPointerCancel={() => endPress(false)}
      onPointerLeave={() => endPress(false)}
      onClick={(e) => {
        // Keyboard activation (Enter/Space) has no pointer event pair —
        // count it as a tap. Pointer-origin clicks already ran onPointerUp.
        if (e.detail === 0) onGoal();
      }}
      style={{
        position: 'relative',
        background: player.goals > 0 ? 'rgba(74,117,73,0.12)' : PALETTE.cream,
        border: `2px solid ${player.goals > 0 ? PALETTE.sage : PALETTE.ink}`,
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        cursor: 'pointer',
        transition: 'transform 0.05s, background 0.15s',
        transform: isPressing ? 'scale(0.96)' : 'scale(1)',
        userSelect: 'none',
        touchAction: 'manipulation',
      }}
    >
      <MiniAvatar
        kit={player.avatar.kit}
        accent={player.avatar.accent}
        skin={player.avatar.skin}
        hair={player.avatar.hair}
        hairStyle={player.avatar.hairStyle}
        number={player.avatar.number}
        size={72}
      />
      <div
        style={{
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 13,
          fontWeight: 700,
          color: PALETTE.ink,
          textAlign: 'center',
        }}
      >
        {player.name}
      </div>
      {player.goals > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 8,
            right: 8,
            background: PALETTE.ink,
            color: PALETTE.cream,
            width: 32,
            height: 32,
            borderRadius: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          {player.goals}
        </div>
      )}
    </button>
  );
}
