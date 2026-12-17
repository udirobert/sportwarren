import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { AsyncChdb } from 'chdb-wasm';
import events from './data/events.json' with { type: 'json' };

// Materialise all replay cutoffs offline. Bucket by second before windowing:
// 300 rows of raw events would measure an arbitrary length of playing time.
const sql = `
WITH per_second AS (
  SELECT t, countIf(team = 0) AS esp, countIf(team = 1) AS eng
  FROM file('/passes.csv', 'CSV', 't UInt32, team UInt8, x Float64, completed UInt8')
  WHERE completed = 1 AND x >= 40 AND x < 80
  GROUP BY t
)
SELECT t,
       toUInt32(sum(esp) OVER recent) AS spain,
       toUInt32(sum(eng) OVER recent) AS england
FROM (SELECT toUInt32(number + 2700) AS t FROM numbers(2942)) AS clock
LEFT JOIN per_second USING (t)
WINDOW recent AS (ORDER BY t ROWS BETWEEN 299 PRECEDING AND CURRENT ROW)
ORDER BY t`;

const passes = events.filter(e => e.period === 2 && e.type.name === 'Pass');
const csv = passes.map(e => [
  e.minute * 60 + e.second, e.team.name === 'Spain' ? 0 : 1, e.location[0], Number(!e.pass.outcome),
].join(',')).join('\n');
const moduleUrl = fileURLToPath(new URL('./st/chdb.mjs', import.meta.resolve('chdb-wasm')));
const db = await AsyncChdb.create({ moduleUrl });
try {
  await db.putFile('/passes.csv', new TextEncoder().encode(csv));
  const result = await db.query(sql, 'JSONEachRow');
  const curve = result.text().trim().split('\n').map(line => JSON.parse(line));
  if (curve.length !== 2942 || curve.some((row, i) => row.t !== i + 2700)) {
    throw new Error('Missing replay seconds');
  }
  await writeFile(new URL('./data/midfield.json', import.meta.url), JSON.stringify(curve));
  console.log(`ClickHouse / chDB: ${passes.length} passes, ${curve.length} five-minute windows.`);
} finally {
  await db.terminate();
}
