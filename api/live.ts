/** Vercel function for `/api/live`. */
import { liveResponse } from '../src/live/handler.ts';

export const GET = (request: Request) => liveResponse(new URL(request.url));
