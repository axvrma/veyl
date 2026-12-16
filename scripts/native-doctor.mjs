import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Read-only: no enrollment, certificate creation, extension activation or driver installation.
const run = (command, args) => {
  const result = spawnSync(command, args, { encoding: 'utf8', timeout: 10000, stdio: 'pipe' });
  return result.status === 0 ? (result.stdout + result.stderr).trim() : null;
};
const app = resolve('release/mac-arm64/Snap Vanish.app');
const contents = app + '/Contents';
const checks = [];
const check = (name, passed, detail) =>
  checks.push({ name, state: passed ? 'passed' : 'blocked', detail });
check('macOS', process.platform === 'darwin', 'Camera Extensions require macOS.');
const sdk = process.platform === 'darwin' && run('/usr/bin/xcrun', ['--show-sdk-path']);
check(
  'Native compiler SDK',
  !!sdk,
  sdk ? 'macOS SDK available.' : 'Install Apple Command Line Tools.',
);
const identities =
  process.platform === 'darwin' &&
  run('/usr/bin/security', ['find-identity', '-v', '-p', 'codesigning']);
const identityCount = [...(identities || '').matchAll(/^\s*\d+\)\s+[A-Fa-f0-9]{40}\s+/gm)].length;
check(
  'Apple signing identity',
  identityCount > 0,
  identityCount
    ? `${identityCount} valid signing identities found; team/capabilities still require validation.`
    : 'No valid identity. A paid Apple developer team is required for the System Extension capability; a free Personal Team is insufficient.',
);
const binaries = ['camera-extension', 'frame-writer', 'activate-camera'];
check(
  'Compiled native components',
  binaries.every((name) => existsSync('native/macos/build/' + name)),
  'Run pnpm native:check to compile and test the real CMIO extension and frame transport.',
);
check('Packaged host', existsSync(contents + '/Info.plist'), 'Build with pnpm package.');
const extension = contents + '/Library/SystemExtensions/com.snapvanish.camera.systemextension';
check(
  'Embedded camera extension',
  existsSync(extension + '/Contents/Info.plist'),
  'Embedding needs a real Team ID: node scripts/bundle-native.mjs "/path/Snap Vanish.app" TEAM_ID.',
);
const verified =
  existsSync(app) && run('/usr/bin/codesign', ['--verify', '--deep', '--strict', app]) !== null;
const signature = existsSync(app) && run('/usr/bin/codesign', ['--display', '--verbose=4', app]);
const signed =
  verified &&
  /TeamIdentifier=[A-Z0-9]{10}(?:\n|$)/.test(signature || '') &&
  /Authority=(?:Developer ID Application:|Apple Development:|Mac Developer:)/.test(signature || '');
check(
  'Verified host signature',
  signed,
  'An unsigned/ad-hoc development app cannot activate the system camera.',
);
const extensions = process.platform === 'darwin' && run('/usr/bin/systemextensionsctl', ['list']);
const cameraLine = (extensions || '')
  .split('\n')
  .find((line) => line.includes('com.snapvanish.camera '));
check(
  'Snap Vanish Camera registered',
  !!cameraLine?.includes('[activated enabled]'),
  cameraLine
    ? cameraLine.trim()
    : 'Snap Vanish Camera is not registered. No extension was installed by this check.',
);
const audio =
  process.platform === 'darwin' && run('/usr/sbin/system_profiler', ['SPAudioDataType']);
check(
  'Virtual audio device',
  /blackhole|snap vanish microphone|loopback|vb-audio/i.test(audio || ''),
  'Processed microphone output also needs a compatible virtual audio device; this check does not install one.',
);
const report = {
  at: new Date().toISOString(),
  source: 'read-only local native setup check; no private certificate names or keys recorded',
  systemIntegrationReady: checks.every((item) => item.state === 'passed'),
  checks,
  references: [
    'https://developer.apple.com/help/account/reference/supported-capabilities-macos/',
    'https://developer.apple.com/documentation/coremediaio/creating-a-camera-extension-with-core-media-i-o',
    'https://developer.apple.com/programs/enroll/',
  ],
};
if (process.argv.includes('--report'))
  writeFileSync('docs/measurements/native-readiness.json', JSON.stringify(report, null, 2) + '\n');
for (const item of checks)
  console.log(`${item.state === 'passed' ? 'PASS' : 'BLOCKED'} ${item.name}: ${item.detail}`);
process.exitCode = report.systemIntegrationReady ? 0 : 1;
