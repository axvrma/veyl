import { app } from 'electron';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
/** Optional signed bundle integration. Never installs or activates an extension implicitly. */
export class NativeCamera {
  private writer?: ChildProcessWithoutNullStreams;
  private ready = false;
  private generation = 0;
  private activator?: ChildProcessWithoutNullStreams;
  onActivation: (message: string) => void = () => {};
  onFailure: () => void = () => {};
  get canActivate() {
    const contents = resolve(process.resourcesPath, '..');
    return (
      process.platform === 'darwin' &&
      app.isPackaged &&
      existsSync(join(contents, 'MacOS', 'SnapVanishActivate')) &&
      existsSync(
        join(contents, 'Library', 'SystemExtensions', 'com.snapvanish.camera.systemextension'),
      )
    );
  }
  activate(): string {
    if (!this.canActivate)
      return 'This development build has no signed camera extension. See native setup instructions.';
    if (!app.getPath('exe').startsWith('/Applications/'))
      return 'Move Snap Vanish to /Applications before activating its camera extension.';
    if (this.activator) return 'Camera activation is already awaiting macOS approval.';
    const helper = join(resolve(process.resourcesPath, '..'), 'MacOS', 'SnapVanishActivate');
    const processHandle = spawn(helper, [], { stdio: 'pipe' });
    this.activator = processHandle;
    let pending = '';
    processHandle.stdout.on('data', (bytes) => {
      const lines = (pending + bytes.toString()).split('\n');
      pending = lines.pop() ?? '';
      for (const line of lines) {
        if (line === 'APPROVAL_REQUIRED')
          this.onActivation(
            'Approve Snap Vanish Camera in System Settings → General → Login Items & Extensions.',
          );
        else if (line === 'REBOOT_REQUIRED')
          this.onActivation('macOS requires a restart to finish camera activation.');
        else if (line === 'ACTIVATED')
          this.onActivation(
            'Camera activation completed. Refresh the device list or restart the engine.',
          );
      }
    });
    processHandle.stderr.on('data', () =>
      this.onActivation(
        'macOS rejected camera activation. Check the signing identity, entitlements, and provisioning in native setup instructions.',
      ),
    );
    processHandle.once('error', () => {
      this.activator = undefined;
      this.onActivation('The camera activation helper could not run.');
    });
    processHandle.once('exit', () => {
      this.activator = undefined;
    });
    return 'Camera activation requested. macOS may require your approval.';
  }
  shutdown() {
    this.stop();
    this.activator?.kill();
    this.activator = undefined;
  }
  dropped = 0;
  get available() {
    return this.ready;
  }
  async start(): Promise<boolean> {
    this.stop();
    const generation = this.generation;
    if (process.platform !== 'darwin' || !app.isPackaged) return false;
    const path = join(process.resourcesPath, 'native');
    if (!existsSync(join(path, 'config.json')) || !existsSync(join(path, 'frame-writer')))
      return false;
    try {
      const { appGroup } = JSON.parse(readFileSync(join(path, 'config.json'), 'utf8'));
      if (typeof appGroup !== 'string' || !/^[A-Z0-9]{10}\.sv$/.test(appGroup)) return false;
      const writer = spawn(join(path, 'frame-writer'), [appGroup], { stdio: 'pipe' });
      this.writer = writer;
      return await new Promise<boolean>((resolve) => {
        const timeout = setTimeout(() => {
          if (generation === this.generation) this.stop();
          resolve(false);
        }, 3000);
        writer.stdout.once('data', (data) => {
          clearTimeout(timeout);
          if (generation !== this.generation) {
            resolve(false);
            return;
          }
          this.ready = data.toString().startsWith('READY');
          resolve(this.ready);
        });
        writer.once('error', () => {
          clearTimeout(timeout);
          if (generation === this.generation) {
            const active = this.ready;
            this.ready = false;
            if (active) this.onFailure();
          }
          resolve(false);
        });
        writer.once('exit', () => {
          clearTimeout(timeout);
          if (generation === this.generation) {
            const active = this.ready;
            this.ready = false;
            if (active) this.onFailure();
          }
          resolve(false);
        });
        writer.stdin.on('error', () => {
          if (generation === this.generation) {
            const active = this.ready;
            this.ready = false;
            if (active) this.onFailure();
          }
        });
        writer.stderr.on('data', () => {
          /* Do not expose paths or raw frames through logs. */
        });
      });
    } catch {
      this.stop();
      return false;
    }
  }
  frame(width: unknown, height: unknown, pixels: unknown): boolean {
    if (
      !this.ready ||
      !this.writer ||
      this.writer.stdin.destroyed ||
      this.writer.stdin.writableNeedDrain
    ) {
      ++this.dropped;
      return false;
    }
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      Number(width) < 1 ||
      Number(height) < 1 ||
      Number(width) > 1920 ||
      Number(height) > 1080
    )
      return false;
    if (!(pixels instanceof Uint8Array) || pixels.byteLength !== Number(width) * Number(height) * 4)
      return false;
    const header = Buffer.allocUnsafe(8);
    header.writeUInt32LE(Number(width), 0);
    header.writeUInt32LE(Number(height), 4);
    this.writer.stdin.cork();
    this.writer.stdin.write(header);
    this.writer.stdin.write(pixels);
    this.writer.stdin.uncork();
    return true;
  }
  stop() {
    ++this.generation;
    this.ready = false;
    const writer = this.writer;
    this.writer = undefined;
    if (writer) {
      writer.stdin.end();
      const timeout = setTimeout(() => writer.kill(), 500);
      timeout.unref();
      writer.once('exit', () => clearTimeout(timeout));
    }
  }
}
