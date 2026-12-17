import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const root = path.join(process.cwd(), 'turning-point');

/**
 * Serve the standalone demo's static assets to the embedded Next page.
 * Fixed allowlist — no user-controlled paths.
 */
const ASSETS: Record<string, { file: string; type: string; transform?: (s: string) => string }> = {
  'style.css': { file: 'public/style.css', type: 'text/css; charset=utf-8', transform: scopedCss },
  'statsbomb.png': { file: 'data/statsbomb.png', type: 'image/png' },
  'antonio.woff2': {
    file: 'node_modules/@fontsource-variable/antonio/files/antonio-latin-wght-normal.woff2',
    type: 'font/woff2',
  },
  'mono.woff2': {
    file: 'node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
    type: 'font/woff2',
  },
};

/**
 * Reuse the standalone stylesheet inside a React tree:
 * - the @font-face prefix stays global (font loading is document-scoped)
 * - everything from the universal reset on is wrapped in @scope (.tp-replay)
 * - body/html selectors become :scope so they style the wrapper element
 * - font URLs are repointed at this asset route
 */
function scopedCss(source: string): string {
  const split = source.indexOf('* {');
  const faces = (split >= 0 ? source.slice(0, split) : '')
    .replace('/antonio.woff2', '/turning-point/assets/antonio.woff2')
    .replace('/mono.woff2', '/turning-point/assets/mono.woff2');
  let rest = split >= 0 ? source.slice(split) : source;
  rest = rest
    .replace(/^html\s*\{/gm, ':scope {')
    .replace(/^body\s*\{/gm, ':scope {');
  return faces + '\n@scope (.tp-replay) {\n' + rest +
    '\n[hidden]{display:none!important}' +
    // Next-only additions: shrink the React-rendered brand/masthead on phones
    '\n.tp-replay .brand{white-space:normal;min-width:0}' +
    '\n.tp-replay .action-row{flex-wrap:wrap}' +
    '\n.tp-replay #swing figcaption>div{width:100%;gap:8px}' +
    '\n@media (max-width:480px){' +
    '.tp-replay .masthead{gap:10px}' +
    '.tp-replay .brand>div{font-size:9px!important;gap:7px!important}' +
    '.tp-replay .mode-badge{font-size:9px;padding:3px 7px}' +
    '}\n}\n';
}

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  const asset = ASSETS[file];
  if (!asset) {
    return new Response('Not found', { status: 404 });
  }
  try {
    const buf = await readFile(path.join(root, asset.file));
    const payload = asset.transform ? asset.transform(buf.toString('utf8')) : new Uint8Array(buf);
    return new Response(payload, {
      headers: {
        'Content-Type': asset.type,
        'Cache-Control': 'no-cache',
      },
    });
  } catch {
    return new Response('Asset missing — run pnpm turning-point:prepare', { status: 503 });
  }
}
