// ISOLATED world: the page never receives extension APIs or general message execution.
export {};
declare const chrome: any;
const bootstrap = () =>
  window.postMessage(
    { type: 'snap-vanish-bootstrap', base: chrome.runtime.getURL('') },
    location.origin,
  );
window.addEventListener('message', (event) => {
  if (
    event.source === window &&
    event.origin === location.origin &&
    event.data?.type === 'snap-vanish-request-bootstrap'
  )
    bootstrap();
});
chrome.runtime.onMessage.addListener(
  (message: { type: string }, _sender: unknown, respond: (result: unknown) => void) => {
    if (message.type === 'show-studio') {
      window.postMessage({ type: 'snap-vanish-show' }, location.origin);
      respond({ available: true });
    }
  },
);
bootstrap();
