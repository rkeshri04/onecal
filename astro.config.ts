import preact from '@astrojs/preact';
import { defineConfig } from 'astro/config';
import { modulePreload } from './src/build/modulepreload.ts';
import { liveProxy } from './src/live/proxy.ts';
import { serviceWorker } from './src/pwa/integration.ts';

export default defineConfig({
  // The public address, needed only for the absolute URLs in link previews.
  ...(process.env['SITE_URL'] ? { site: process.env['SITE_URL'] } : {}),
  // The service worker goes last: its version covers the pages as finally written.
  integrations: [preact(), modulePreload(), serviceWorker()],
  // /feeds and /2027-03-14 are served without a trailing slash or a redirect.
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'always' },
  devToolbar: { enabled: false },
  // Serves /api/live in dev and preview; deployed, `functions/` does.
  vite: { server: { proxy: liveProxy } },
});
