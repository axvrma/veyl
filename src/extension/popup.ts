export {};
declare const chrome: any;
document.querySelector<HTMLButtonElement>('#open')!.onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'show-studio' });
    window.close();
  } catch {
    document.querySelector('#message')!.textContent =
      'Open Teams Web or Google Meet, then reload the tab after installing this extension. Native desktop apps are not supported.';
  }
};
document.querySelector<HTMLButtonElement>('#demo')!.onclick = () => {
  chrome.tabs.create({ url: chrome.runtime.getURL('demo.html') });
};
