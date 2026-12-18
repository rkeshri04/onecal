/** Where the pipeline keeps its output. Paths are relative to the project root. */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export const STORE_FILE = 'data/store.json';
export const DATA_FILE = 'data/events.json';
export const HEALTH_FILE = 'data/health.json';
export const CACHE_DIR = '.cache/http';

/** A missing or unreadable file gives the fallback: a bad run must not stop the next one. */
export async function readJson<T>(path: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') console.warn(`${path} is unreadable, starting over`);
    return fallback;
  }
}

/** Writes beside the target first, so an interrupted run never leaves half a file. */
export async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(`${path}.tmp`, JSON.stringify(value));
  await rename(`${path}.tmp`, path);
}
