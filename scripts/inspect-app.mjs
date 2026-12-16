import { _electron as electron } from '@playwright/test';
const app = await electron.launch({
  args: ['.', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1' },
});
const page = await app.firstWindow();
page.on('console', (msg) => console.log('CONSOLE', msg.type(), msg.text()));
page.on('pageerror', (error) => console.log('PAGE ERROR', error.message));
await page.reload();
await page.waitForTimeout(2500);
console.log('BODY', await page.locator('body').innerText());
await app.close();
