/** Cloudflare Pages Function for `/api/live`. */
import { liveResponse } from '../../src/live/handler.ts';

export const onRequestGet = ({ request }: { request: Request }) => liveResponse(new URL(request.url));
