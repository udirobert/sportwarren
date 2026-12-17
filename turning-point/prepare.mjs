import { mkdir, writeFile } from 'node:fs/promises';

const root = new URL('./data/', import.meta.url);
const base = 'https://raw.githubusercontent.com/statsbomb/open-data/master/';
await mkdir(root, { recursive: true });

async function download(path, file, validate) {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!validate(bytes)) throw new Error(`Unexpected StatsBomb data for ${path}`);
  await writeFile(new URL(file, root), bytes);
}

await Promise.all([
  download('data/events/3943043.json', 'events.json', bytes => {
    const events = JSON.parse(bytes);
    return events[0]?.team.name === 'Spain' && events[1]?.team.name === 'England'
      && events.at(-1)?.type.name === 'Half End' && events.at(-1).minute === 94;
  }),
  download('img/SB%20-%20Icon%20Lockup%20-%20Colour%20positive.png', 'statsbomb.png',
    bytes => bytes.toString('ascii', 1, 4) === 'PNG'),
]);
console.log('StatsBomb Open Data: Euro 2024 final cached for offline replay.');
