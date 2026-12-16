const allowed = (origin: string) => {
  if (origin === location.origin) return true;
  try {
    const url = new URL(origin);
    return (
      url.protocol === 'https:' &&
      /^(meet\.google\.com|(?:[\w-]+\.)*teams\.(microsoft\.com|live\.com|cloud\.microsoft))$/.test(
        url.hostname,
      )
    );
  } catch {
    return false;
  }
};
let connected = false;
window.addEventListener('message', (event) => {
  if (
    connected ||
    event.source !== parent ||
    !allowed(event.origin) ||
    event.data?.type !== 'snap-vision-connect' ||
    !event.ports[0]
  )
    return;
  connected = true;
  const port = event.ports[0];
  const workers = new Map<number, Worker>();
  port.onmessage = ({ data }) => {
    if (!Number.isInteger(data.id) || data.id < 0 || data.id > 32) return;
    if (data.type === 'create') {
      if (workers.has(data.id) || workers.size >= 2) return;
      const worker = new Worker('workers/vision.js');
      workers.set(data.id, worker);
      worker.onmessage = ({ data: result }) =>
        port.postMessage({ id: data.id, data: result }, result.mask ? [result.mask.buffer] : []);
      worker.onerror = () =>
        port.postMessage({
          id: data.id,
          data: { type: 'error', message: 'Local vision worker failed.' },
        });
    } else if (data.type === 'terminate') {
      workers.get(data.id)?.terminate();
      workers.delete(data.id);
    } else if (data.type === 'message') {
      const worker = workers.get(data.id);
      if (!worker) {
        data.data?.bitmap?.close();
        return;
      }
      if (data.data?.type === 'init') data.data.base = new URL('./', location.href).href;
      worker.postMessage(data.data, data.data?.bitmap ? [data.data.bitmap] : []);
    }
  };
  port.start();
  port.postMessage({ type: 'connected' });
  window.addEventListener('pagehide', () => {
    workers.forEach((worker) => worker.terminate());
    port.close();
  });
});
