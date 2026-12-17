export const FIXTURES = ['quiet', 'normal', 'insane'] as const;
export type FixtureName = (typeof FIXTURES)[number];
