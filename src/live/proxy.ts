/** Answers `/api/live` from Vite's dev and preview servers, using the deployed handler. */
import type { AstroUserConfig } from 'astro';
import { liveResponse } from './handler.ts';

type Proxy = NonNullable<NonNullable<NonNullable<AstroUserConfig['vite']>['server']>['proxy']>;

export const liveProxy: Proxy = {
  '/api/live': {
    // Nothing is proxied: the response is written here, and Vite stops once it has ended.
    async bypass(req, res) {
      if (!res) return false;
      const response = await liveResponse(new URL(req.url!, 'http://localhost'));
      res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
      return req.url;
    },
  },
};
