/**
 * Lists every script the app needs in the head of each page that runs it, so they download
 * together. Without this the browser finds each import only after fetching the file before it.
 */
import type { AstroIntegration } from 'astro';
import { readdir, readFile, writeFile } from 'node:fs/promises';

const ISLAND = /(?:component|renderer)-url="([^"]+\.js)"/g;
const STATIC_IMPORT = /(?:\bfrom|\bimport)\s*"(\.\/[^"]+\.js)"/g;

export const modulePreload = (): AstroIntegration => ({
  name: 'onecal:modulepreload',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const file = (path: string) => readFile(new URL(`.${path}`, dir), 'utf8');

      /** The entry files and everything they import, directly or not. */
      const graph = async (entries: string[]) => {
        const seen = new Set(entries);
        for (const path of seen) {
          for (const [, imported] of (await file(path)).matchAll(STATIC_IMPORT)) {
            seen.add(new URL(imported!, `file://${path}`).pathname);
          }
        }
        return [...seen];
      };

      for (const name of (await readdir(dir)).filter((f) => f.endsWith('.html'))) {
        const html = await file(`/${name}`);
        const entries = [...html.matchAll(ISLAND)].map((m) => m[1]!);
        if (!entries.length) continue;
        const links = (await graph(entries)).map((href) => `<link rel="modulepreload" href="${href}">`).join('');
        await writeFile(new URL(name, dir), html.replace('</head>', `${links}</head>`));
      }
    },
  },
});
