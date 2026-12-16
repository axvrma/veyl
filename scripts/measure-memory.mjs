import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const processes = execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,rss=,comm='], { encoding: 'utf8' })
  .split('\n')
  .filter((line) => line.includes('release/mac-arm64/Snap Vanish.app/'))
  .map((line) => {
    const match = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.+)$/);
    return match
      ? {
          pid: Number(match[1]),
          parent: Number(match[2]),
          rssKB: Number(match[3]),
          component: match[4].split('/').at(-1),
        }
      : null;
  })
  .filter(Boolean);
if (!processes.length) throw new Error('Run the packaged physical app first.');
const report = {
  at: new Date().toISOString(),
  processes,
  rssTotalMB: processes.reduce((sum, p) => sum + p.rssKB, 0) / 1024,
};
try {
  report.footprint = execFileSync(
    '/usr/bin/footprint',
    ['--noCategories', '--swapped', ...processes.map((p) => String(p.pid))],
    { encoding: 'utf8', timeout: 15000 },
  );
} catch (error) {
  report.footprint = error.stdout?.toString() || String(error.message);
}
writeFileSync('docs/measurements/memory-physical.json', JSON.stringify(report, null, 2) + '\n');
console.log(report.footprint);
