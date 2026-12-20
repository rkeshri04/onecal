/** Writes dist/sw.js after a build, listing the files that build produced. */
import type { AstroIntegration } from 'astro';
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import ts from 'typescript';

const PAGES = ['/', '/feeds'];
const PUBLIC = ['/manifest.webmanifest', '/icon.svg', '/icons/icon-192.png'];

export const serviceWorker = (): AstroIntegration => ({
  name: 'onecal:service-worker',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      // Browsers that run a service worker take woff2, never the woff fallback.
      const assets = (await readdir(new URL('_astro/', dir))).filter((f) => !f.endsWith('.woff')).sort();
      const shell = [...PAGES, ...PUBLIC, ...assets.map((f) => `/_astro/${f}`)];
      const source = await readFile('src/pwa/sw.ts', 'utf8');
      const html = await Promise.all(['index.html', 'feeds.html'].map((f) => readFile(new URL(f, dir), 'utf8')));
      // Public files keep their names when they change, so their contents count towards the version.
      const files = await Promise.all(PUBLIC.map((path) => readFile(new URL(`.${path}`, dir), 'base64')));
      // Changes when the app does, not when only the events do.
      const version = createHash('sha256').update([source, ...shell, ...html, ...files].join('\n')).digest('hex').slice(0, 12);
      const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022 } });
      const header = `const VERSION = ${JSON.stringify(version)};\nconst SHELL = ${JSON.stringify(shell)};\n`;
      await writeFile(new URL('sw.js', dir), header + outputText);
    },
  },
});
