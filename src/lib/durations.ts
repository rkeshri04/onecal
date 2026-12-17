import type { Category } from '../schema/event.ts';

/** How long an event stays current when its source gives no end time. */
export const DURATION_MINUTES: Record<Category, number> = { sports: 180, motorsport: 120, launch: 30, econ: 15, earnings: 15 };
