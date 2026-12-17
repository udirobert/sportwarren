type Scorer = { name: string; goals: number };
export function scorebook(rows: ReadonlyArray<Scorer & { key: string }>): {
  goals: number;
  scorers: Scorer[];
  leaders: Scorer[];
};
