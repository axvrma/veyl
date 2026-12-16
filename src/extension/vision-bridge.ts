/** Reduced ImageBitmaps cross a local MessagePort; full camera/audio stays in the call tab. */
export class VisionBridge {
  private frame?: HTMLIFrameElement;
  private port?: MessagePort;
  private nextId = 0;
  private workers = new Map<number, { onmessage: ((event: MessageEvent) => void) | null }>();
  async open(base: string) {
    this.close();
    const frame = document.createElement('iframe');
    this.frame = frame;
    frame.title = 'Snap Vanish local vision';
    frame.src = base + 'vision.html';
    frame.id = 'snap-vanish-vision-frame';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.close();
        reject(
          new Error(
            'Local vision frame could not load. Check this site’s extension access and reload.',
          ),
        );
      }, 10000);
      frame.onload = () => {
        if (this.frame !== frame) return;
        const channel = new MessageChannel();
        this.port = channel.port1;
        channel.port1.onmessage = ({ data }) => {
          if (data.type === 'connected') {
            clearTimeout(timer);
            resolve();
          } else
            this.workers
              .get(data.id)
              ?.onmessage?.(new MessageEvent('message', { data: data.data }));
        };
        frame.contentWindow!.postMessage({ type: 'snap-vision-connect' }, new URL(base).origin, [
          channel.port2,
        ]);
      };
      document.documentElement.append(frame);
    });
  }
  createWorker = () => {
    const id = this.nextId++;
    const port = this.port;
    if (!port) throw new Error('Vision bridge is not connected.');
    const worker = {
      onmessage: null as ((event: MessageEvent) => void) | null,
      onerror: null,
      postMessage: (data: unknown, transfer: Transferable[] = []) =>
        port.postMessage({ type: 'message', id, data }, transfer),
      terminate: () => {
        port.postMessage({ type: 'terminate', id });
        this.workers.delete(id);
      },
    };
    this.workers.set(id, worker);
    port.postMessage({ type: 'create', id });
    return worker as unknown as Worker;
  };
  close() {
    this.workers.clear();
    this.port?.close();
    this.port = undefined;
    this.frame?.remove();
    this.frame = undefined;
    this.nextId = 0;
  }
}
