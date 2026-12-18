import { bea } from './bea.ts';
import { bls } from './bls.ts';
import { census } from './census.ts';
import { cycling } from './cycling.ts';
import { espn, LEAGUES } from './espn.ts';
import { fomc } from './fomc.ts';
import { jolpica } from './jolpica.ts';
import { ll2 } from './ll2.ts';
import { nasdaq } from './nasdaq.ts';
import type { Adapter } from './types.ts';

export const adapters = (env: { ONECAL_CONTACT?: string | undefined }): Adapter[] => [
  bls(env.ONECAL_CONTACT),
  bea,
  census,
  fomc,
  ll2,
  ...LEAGUES.map(espn),
  cycling,
  jolpica,
  nasdaq,
];
