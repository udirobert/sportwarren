import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * In-process loader for the standalone Turning Point analyst/match engine.
 * The .mjs modules live under <repo>/turning-point (installed separately via
 * `npm --prefix turning-point ci --omit=optional`), so they — and the Claude
 * SDK/CLI they may pull in — stay out of the client bundle and out of CI when
 * not installed. Dynamic native import keeps bundlers from tracing them.
 */

type Engine = {
  ask: (at: number, q: string, emit: (event: unknown) => void) => Promise<unknown>;
  snapshot: (at: number) => Record<string, unknown>;
  status: () => { mode: string };
};

const MISSING_MSG = 'Run pnpm turning-point:prepare';

let cached: Promise<Engine> | null = null;

async function load(): Promise<Engine> {
  if (!cached) {
    cached = (async () => {
      const base = path.join(process.cwd(), 'turning-point');
      const loadModule = (file: string) =>
        import(/* webpackIgnore: true */ /* turbopackIgnore: true */ pathToFileURL(path.join(base, file)).href);
      try {
        const [analyst, match] = await Promise.all([loadModule('analyst.mjs'), loadModule('match.mjs')]);
        return { ask: analyst.ask, snapshot: match.snapshot, status: analyst.status };
      } catch (error) {
        cached = null;
        throw new Error(`${MISSING_MSG} (${error instanceof Error ? error.message : String(error)})`);
      }
    })();
  }
  return cached;
}

export async function getReplayEngine(): Promise<Engine> {
  return load();
}
