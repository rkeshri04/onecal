import type { APIRoute, GetStaticPaths } from 'astro';
import { buildFeed, FEEDS } from '../../pipeline/feeds.ts';
import { readJson, STORE_FILE } from '../../pipeline/files.ts';
import type { Store } from '../../pipeline/run.ts';

export const getStaticPaths = (() => Object.keys(FEEDS).map((feed) => ({ params: { feed } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) =>
  new Response(buildFeed(params['feed']!, await readJson<Store>(STORE_FILE, {})), {
    headers: { 'content-type': 'text/calendar; charset=utf-8' },
  });
