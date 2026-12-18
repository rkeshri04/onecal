/** The ICS subscribe feeds, shared by the build and the settings sheet. */
import type { Category } from '../schema/event.ts';

export type FeedInfo = { slug: string; name: string } & ({ category: Category } | { subcategory: string });

const category = (slug: Category, name: string): FeedInfo => ({ slug, name, category: slug });
const league = (slug: string, subcategory: string): FeedInfo => ({ slug, name: subcategory, subcategory });

/** A fixed list, so a subscribed URL never disappears during a quiet week. */
export const FEED_LIST: FeedInfo[] = [
  category('sports', 'Sports'),
  category('econ', 'Economy'),
  category('launch', 'Launches'),
  category('motorsport', 'Motorsport'),
  league('nfl', 'NFL'),
  league('nba', 'NBA'),
  league('premier-league', 'Premier League'),
  league('bls', 'BLS'),
  league('bea', 'BEA'),
  league('fomc', 'FOMC'),
  league('f1', 'F1'),
];
