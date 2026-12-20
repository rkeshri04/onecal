import type { APIRoute } from 'astro';
import { DATA_FILE, readJson } from '../../pipeline/files.ts';
import type { DataFile } from '../../schema/event.ts';

export const GET: APIRoute = async () =>
  Response.json(await readJson<DataFile>(DATA_FILE, { generated_at: new Date().toISOString(), sources: [], events: [] }));
