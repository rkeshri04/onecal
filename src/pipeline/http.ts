import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FetchOptions } from '../adapters/types.ts';

const TIMEOUT_MS = 30_000;

/** GET with a disk cache, so reruns don't spend a source's rate limit. */
export const cachedGet =
  (directory: string) =>
  async (url: string, { ttlMinutes, userAgent = 'OneCal/0.1' }: FetchOptions): Promise<string> => {
    const file = join(directory, createHash('sha256').update(url).digest('hex'));
    const age = await stat(file).then(
      (s) => Date.now() - s.mtimeMs,
      () => Infinity,
    );
    if (age < ttlMinutes * 60_000) return readFile(file, 'utf8');

    const response = await fetch(url, { headers: { 'user-agent': userAgent }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`${response.status} from ${new URL(url).host}`);
    const body = await response.text();
    await mkdir(directory, { recursive: true });
    await writeFile(file, body);
    return body;
  };
