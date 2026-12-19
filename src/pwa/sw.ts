/**
 * The service worker: the app opens offline and shows the last data it fetched.
 * `integration.ts` compiles this file and defines VERSION and SHELL above it.
 */
declare const VERSION: string;
/** Every file the page needs to start. */
declare const SHELL: string[];

const sw = self as unknown as ServiceWorkerGlobalScope;
const SHELL_PREFIX = 'onecal-shell-';
const SHELL_CACHE = SHELL_PREFIX + VERSION;
/** Kept across versions: a new build must not lose the last data. */
const DATA_CACHE = 'onecal-data';
const EVENTS = '/data/events.json';
/** A network that says nothing for this long is as good as offline. */
const TIMEOUT_MS = 6000;

const fromNetwork = (request: Request) => fetch(request, { signal: AbortSignal.timeout(TIMEOUT_MS) });
const cached = async (cache: string, key: RequestInfo) => (await caches.open(cache)).match(key, { ignoreVary: true });

async function install(): Promise<void> {
  const shell = await caches.open(SHELL_CACHE);
  await shell.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' })));
  // The first visit fetched the data before this worker was in charge. Missing it isn't fatal.
  await (await caches.open(DATA_CACHE)).add(EVENTS).catch(() => {});
  await sw.skipWaiting();
}

async function activate(): Promise<void> {
  const old = (await caches.keys()).filter((key) => key.startsWith(SHELL_PREFIX) && key !== SHELL_CACHE);
  await Promise.all(old.map((key) => caches.delete(key)));
  await sw.clients.claim();
}

/** Network first. A copy served from the cache says so, and the page labels its age. */
async function data(event: FetchEvent): Promise<Response> {
  try {
    const response = await fromNetwork(event.request);
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(DATA_CACHE).then((c) => c.put(event.request, copy)));
      return response;
    }
    return (await cached(DATA_CACHE, event.request)) ?? response;
  } catch {
    const last = await cached(DATA_CACHE, event.request);
    if (!last) return Response.error();
    const headers = new Headers(last.headers);
    headers.set('x-onecal-offline', '1');
    return new Response(last.body, { status: last.status, headers });
  }
}

/** Network first. Offline, a day link gets the shell, which reads the date from the address. */
async function page(request: Request, path: string): Promise<Response> {
  try {
    return await fromNetwork(request);
  } catch {
    return (await cached(SHELL_CACHE, path)) ?? (await cached(SHELL_CACHE, '/')) ?? Response.error();
  }
}

sw.addEventListener('install', (event) => event.waitUntil(install()));
sw.addEventListener('activate', (event) => event.waitUntil(activate()));

sw.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== sw.location.origin) return;

  if (url.pathname.startsWith('/data/')) event.respondWith(data(event));
  else if (request.mode === 'navigate') event.respondWith(page(request, url.pathname));
  // Build assets are named by their content, so a cached one is never wrong.
  else if (SHELL.includes(url.pathname)) event.respondWith(cached(SHELL_CACHE, request).then((hit) => hit ?? fetch(request)));
});
