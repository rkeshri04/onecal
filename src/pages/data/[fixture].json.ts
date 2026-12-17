import type { APIRoute, GetStaticPaths } from 'astro';
import insane from '../../fixtures/insane.json';
import normal from '../../fixtures/normal.json';
import quiet from '../../fixtures/quiet.json';
import { FIXTURES, type FixtureName } from '../../lib/fixture-names.ts';
import { buildEventFile, type FixtureDay } from '../../lib/fixtures.ts';

const days: Record<FixtureName, FixtureDay> = { quiet, normal, insane };

export const getStaticPaths = (() => FIXTURES.map((fixture) => ({ params: { fixture } }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => Response.json(buildEventFile(params['fixture'] as FixtureName, days));
