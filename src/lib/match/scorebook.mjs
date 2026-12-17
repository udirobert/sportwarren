// A row can be one elapsed goal or a player's recorded tally. Never group
// by a display name: two squad members may share one.
export function scorebook(rows) {
  const totals = new Map();
  for (const { key, name, goals } of rows) {
    if (!Number.isSafeInteger(goals) || goals < 0) throw new RangeError('Invalid goal tally');
    if (!goals) continue;
    const previous = totals.get(key);
    totals.set(key, { name, goals: (previous?.goals ?? 0) + goals });
  }
  const scorers = [...totals.values()].sort((a, b) => b.goals - a.goals);
  return {
    goals: scorers.reduce((sum, row) => sum + row.goals, 0),
    scorers,
    leaders: scorers.filter(row => row.goals === scorers[0].goals),
  };
}
