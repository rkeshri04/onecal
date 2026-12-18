/** Fails when the last fetch raised an alert, so the scheduled job notifies its owner. */
import { appendFile } from 'node:fs/promises';
import { HEALTH_FILE, readJson } from '../src/pipeline/files.ts';
import type { Health } from '../src/pipeline/health.ts';

const health = await readJson<Health | null>(HEALTH_FILE, null);
if (!health) throw new Error(`${HEALTH_FILE} is missing. Run pnpm fetch-events first.`);

const lines = health.alerts.map((a) => `${a.id}: ${a.message}`);
for (const line of lines) console.log(process.env['GITHUB_ACTIONS'] ? `::warning::${line}` : line);

const summary = process.env['GITHUB_STEP_SUMMARY'];
if (summary) {
  const rows = health.sources.map(
    (s) => `| ${s.id} | ${s.ok ? 'ok' : 'failed'} | ${s.count ?? '–'} | +${s.added} −${s.removed} ~${s.changed} |`,
  );
  await appendFile(summary, ['| Source | Status | Events | Change |', '| --- | --- | --- | --- |', ...rows, '', ...lines].join('\n'));
}

if (lines.length) process.exitCode = 1;
else console.log('No alerts.');
