/** The scheduled job: fetch every source, then write the store and events.json. */
import { adapters } from '../src/adapters/index.ts';
import { CACHE_DIR, DATA_FILE, HEALTH_FILE, readJson, STORE_FILE, writeJson } from '../src/pipeline/files.ts';
import { assess, type Health } from '../src/pipeline/health.ts';
import { cachedGet } from '../src/pipeline/http.ts';
import { runPipeline, type Store } from '../src/pipeline/run.ts';

const previous = await readJson<Store>(STORE_FILE, {});
const lastHealth = await readJson<Health | null>(HEALTH_FILE, null);
const { store, data, errors } = await runPipeline(adapters(process.env), previous, new Date(), cachedGet(CACHE_DIR));
await writeJson(STORE_FILE, store);
await writeJson(DATA_FILE, data);
await writeJson(HEALTH_FILE, assess(lastHealth, previous, store, data, errors));

for (const { id, stale, count, fetched_at } of data.sources) {
  console.log(`${id.padEnd(10)} ${String(count).padStart(4)}  ${stale ? `STALE, last good ${fetched_at ?? 'never'}` : 'ok'}`);
}
console.log(`${data.events.length} events written to ${DATA_FILE}`);
