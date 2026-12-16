// Run after packaging. Produces a reviewable native bundle; does not sign or install anything.
import { cp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const [bundle, team] = process.argv.slice(2);
if (!bundle || !team || !/^[A-Z0-9]{10}$/.test(team))
  throw new Error('Usage: node scripts/bundle-native.mjs "/path/Snap Vanish.app" TEAM_ID');
const app = resolve(bundle);
// Validate the host and every input before changing the bundle.
const hostInfo = app + '/Contents/Info.plist';
const hostId = execFileSync(
  '/usr/bin/plutil',
  ['-extract', 'CFBundleIdentifier', 'raw', hostInfo],
  {
    encoding: 'utf8',
  },
).trim();
if (hostId !== 'com.snapvanish.app') throw new Error('Expected the packaged Snap Vanish host app.');
for (const binary of ['camera-extension', 'frame-writer', 'activate-camera'])
  await readFile('native/macos/build/' + binary);
const ext =
  app + '/Contents/Library/SystemExtensions/com.snapvanish.camera.systemextension/Contents';
await mkdir(ext + '/MacOS', { recursive: true });
await mkdir(app + '/Contents/Resources/native', { recursive: true });
await cp('native/macos/build/camera-extension', ext + '/MacOS/camera-extension');
await cp('native/macos/build/frame-writer', app + '/Contents/Resources/native/frame-writer');
// The activation helper must reside in Contents/MacOS so Bundle.main resolves the containing host app.
await cp('native/macos/build/activate-camera', app + '/Contents/MacOS/SnapVanishActivate');
const info = (await readFile('native/macos/CameraExtension.Info.plist', 'utf8')).replaceAll(
  'TEAMID',
  team,
);
await writeFile(ext + '/Info.plist', info);
// The system-install usage message belongs on the containing host as well as the extension.
execFileSync('/usr/bin/plutil', [
  '-replace',
  'NSSystemExtensionUsageDescription',
  '-string',
  'Installs Snap Vanish Camera so other apps can receive your locally processed video.',
  hostInfo,
]);
await writeFile(
  app + '/Contents/Resources/native/config.json',
  JSON.stringify({ appGroup: team + '.sv' }) + '\n',
);
for (const name of ['camera', 'host'])
  await writeFile(
    'native/macos/build/' + name + '.entitlements',
    (await readFile('native/macos/' + name + '.entitlements', 'utf8')).replaceAll('TEAMID', team),
  );
console.log(
  'Prepared unsigned native bundle at ' +
    app +
    '. Sign and provision using the workflow in docs/NATIVE.md before activation.',
);
