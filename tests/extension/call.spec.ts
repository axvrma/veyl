import { test, expect, type Page } from './fixtures';
async function enable(page: Page) {
  await page.evaluate(() => {
    const capture = HTMLCanvasElement.prototype.captureStream;
    (window as any).canvasStreams = [];
    HTMLCanvasElement.prototype.captureStream = function (rate) {
      const stream = capture.call(this, rate);
      (window as any).canvasStreams.push(stream);
      return stream;
    };
  });
  await page.getByRole('button', { name: 'Enable for this tab', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Capture empty room', exact: true })).toBeEnabled({
    timeout: 35000,
  });
}
async function call(page: Page) {
  return page.evaluate(async () => {
    const stream: MediaStream = (window as any).prejoinPromise
      ? await (window as any).prejoinPromise
      : await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    (window as any).callStream = stream;
    const video = document.createElement('video');
    video.id = 'test-receiver';
    video.muted = true;
    video.autoplay = true;
    video.srcObject = stream;
    document.body.append(video);
    await video.play();
    const context = new AudioContext();
    await context.resume();
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    context.createMediaStreamSource(stream).connect(analyser);
    const silent = context.createGain();
    silent.gain.value = 0;
    analyser.connect(silent);
    silent.connect(context.destination);
    (window as any).meter = { context, analyser };
    return stream.getTracks().map((t) => ({
      kind: t.kind,
      state: t.readyState,
      label: t.label,
      settings: t.getSettings(),
    }));
  });
}
async function rms(page: Page) {
  return page.evaluate(() => {
    const data = new Float32Array(2048);
    (window as any).meter.analyser.getFloatTimeDomainData(data);
    return Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length);
  });
}
test('offline extension delivers processed camera/audio, vanishes, preserves meeting mute and releases devices', async ({
  page,
  context,
}) => {
  await context.setOffline(true);
  await page.evaluate(() => {
    (window as any).prejoinResolved = false;
    (window as any).prejoinPromise = navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    (window as any).prejoinPromise.then(() => ((window as any).prejoinResolved = true));
  });
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => (window as any).prejoinResolved)).toBe(false);
  await enable(page);
  const tracks = await call(page);
  expect(tracks.map((t) => t.kind).sort()).toEqual(['audio', 'video']);
  expect(tracks.every((t) => t.state === 'live')).toBe(true);
  expect(tracks.find((t) => t.kind === 'video')?.label).toBe(
    await page.evaluate(() => (window as any).canvasStreams[0].getVideoTracks()[0].label),
  );
  await expect.poll(() => rms(page), { timeout: 8000 }).toBeGreaterThan(0.001);
  await page.getByRole('button', { name: 'Capture empty room', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Vanish', exact: true })).toBeEnabled({
    timeout: 18000,
  });
  await page.getByRole('button', { name: 'Vanish', exact: true }).click();
  await expect(page.locator('#snap-vanish-studio')).toHaveAttribute('data-state', 'INVISIBLE', {
    timeout: 7000,
  });
  await expect.poll(() => rms(page), { timeout: 3000 }).toBeLessThan(0.00001);
  await page.evaluate(() => ((window as any).callStream.getAudioTracks()[0].enabled = false));
  await page.getByRole('button', { name: 'Reappear', exact: true }).click();
  await expect(page.locator('#snap-vanish-studio')).toHaveAttribute('data-state', 'VISIBLE', {
    timeout: 7000,
  });
  expect(await page.evaluate(() => (window as any).callStream.getAudioTracks()[0].enabled)).toBe(
    false,
  );
  await page.evaluate(() => ((window as any).callStream.getAudioTracks()[0].enabled = true));
  await expect.poll(() => rms(page), { timeout: 8000 }).toBeGreaterThan(0.001);
  await page.getByRole('button', { name: 'Stop camera & microphone', exact: true }).click();
  expect(
    await page.evaluate(() =>
      (window as any).callStream
        .getTracks()
        .every((t: MediaStreamTrack) => t.readyState === 'ended'),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(async () => {
      try {
        await navigator.mediaDevices.getUserMedia({ video: true });
        return 'unexpected raw fallback';
      } catch (e) {
        return (e as DOMException).name;
      }
    }),
  ).toBe('NotReadableError');
  await expect(page.locator('iframe[title="Snap Vanish local vision"]')).toHaveCount(0);
});

test('worker failure ends outgoing tracks and enabled capture never falls back to the raw camera', async ({
  page,
}) => {
  await enable(page);
  await call(page);
  await page.locator('iframe[title="Snap Vanish local vision"]').evaluate((el) => el.remove());
  await expect(page.locator('#snap-vanish-studio')).toHaveAttribute('data-state', 'ERROR', {
    timeout: 15000,
  });
  expect(
    await page.evaluate(() =>
      (window as any).callStream
        .getTracks()
        .every((t: MediaStreamTrack) => t.readyState === 'ended'),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(async () => {
      try {
        await navigator.mediaDevices.getUserMedia({ audio: true });
        return 'unexpected raw fallback';
      } catch (e) {
        return (e as DOMException).name;
      }
    }),
  ).toBe('NotReadableError');
});

test('strict-site audio fallback gates real samples and preserves analysis', async ({ page }) => {
  await page.evaluate(async () => {
    const context = new AudioContext();
    Object.getPrototypeOf(context.audioWorklet).addModule = () =>
      Promise.reject(new DOMException('Blocked by fixture CSP', 'SecurityError'));
    await context.close();
  });
  await enable(page);
  await call(page);
  await expect(page.locator('#snap-vanish-studio')).toHaveAttribute(
    'data-processor',
    /Page audio processor/,
  );
  await expect.poll(() => rms(page), { timeout: 8000 }).toBeGreaterThan(0.001);
  await page.getByText('Mute processed microphone', { exact: true }).click();
  await expect.poll(() => rms(page), { timeout: 3000 }).toBeLessThan(0.00001);
  await page.getByText('Mute processed microphone', { exact: true }).click();
  await expect.poll(() => rms(page), { timeout: 5000 }).toBeGreaterThan(0.001);
});

test('processed tracks reach a WebRTC receiver while the call tab is in the background', async ({
  page,
  context,
  extensionBrowser,
}) => {
  await enable(page);
  await call(page);
  await page.evaluate(async () => {
    const sender = new RTCPeerConnection({ iceServers: [] });
    const receiver = new RTCPeerConnection({ iceServers: [] });
    (window as any).peers = { sender, receiver };
    const received = new MediaStream();
    receiver.ontrack = ({ track }) => received.addTrack(track);
    (window as any).callStream
      .getTracks()
      .forEach((track: MediaStreamTrack) => sender.addTrack(track, (window as any).callStream));
    const gather = (peer: RTCPeerConnection) =>
      new Promise<void>((resolve, reject) => {
        if (peer.iceGatheringState === 'complete') {
          resolve();
          return;
        }
        const timer = setTimeout(() => reject(new Error('Local ICE gathering timeout')), 5000);
        peer.addEventListener('icegatheringstatechange', () => {
          if (peer.iceGatheringState === 'complete') {
            clearTimeout(timer);
            resolve();
          }
        });
      });
    await sender.setLocalDescription(await sender.createOffer());
    await gather(sender);
    await receiver.setRemoteDescription(sender.localDescription!);
    await receiver.setLocalDescription(await receiver.createAnswer());
    await gather(receiver);
    await sender.setRemoteDescription(receiver.localDescription!);
    const playback = document.createElement('video');
    playback.muted = true;
    playback.autoplay = true;
    playback.srcObject = received;
    document.body.append(playback);
    await playback.play();
    const context = new AudioContext();
    await context.resume();
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    context.createMediaStreamSource(received).connect(analyser);
    const silent = context.createGain();
    silent.gain.value = 0;
    analyser.connect(silent);
    silent.connect(context.destination);
    (window as any).meter = { context, analyser };
  });
  const frames = () =>
    page.evaluate(async () => {
      const stats = await (window as any).peers.receiver.getStats();
      let frames = 0;
      stats.forEach((stat: any) => {
        if (stat.type === 'inbound-rtp' && stat.kind === 'video') frames += stat.framesDecoded || 0;
      });
      return frames;
    });
  await expect.poll(frames, { timeout: 10000 }).toBeGreaterThan(5);
  try {
    await expect.poll(() => rms(page), { timeout: 5000 }).toBeGreaterThan(0.001);
  } catch (error) {
    console.log('Chrome test logs', extensionBrowser.recentLogs());
    console.log(
      'Receiver diagnostics',
      await page.evaluate(async () => {
        const stats: unknown[] = [];
        (await (window as any).peers.receiver.getStats()).forEach((s: any) => {
          if (s.kind === 'audio') stats.push(s);
        });
        return {
          ui: document.querySelector('[data-diagnostics]')?.textContent,
          state: document.querySelector('#snap-vanish-studio')?.getAttribute('data-state'),
          context: (window as any).meter.context.state,
          stats,
        };
      }),
    );
    throw error;
  }
  const before = await frames();
  const other = await context.newPage();
  await other.goto('about:blank');
  await other.bringToFront();
  await expect.poll(() => page.evaluate(() => document.hidden)).toBe(true);
  await expect.poll(frames, { timeout: 7000 }).toBeGreaterThan(before + 20);
  await page.bringToFront();
  await page.getByText('Mute processed microphone', { exact: true }).click();
  await expect.poll(() => rms(page), { timeout: 4000 }).toBeLessThan(0.00001);
  await page.evaluate(() => {
    (window as any).callStream.getTracks().forEach((track: MediaStreamTrack) => track.stop());
    (window as any).peers.sender.close();
    (window as any).peers.receiver.close();
  });
  await expect(page.locator('#snap-vanish-studio')).toHaveAttribute('data-state', 'DISABLED', {
    timeout: 7000,
  });
});

test('regular-camera choice releases queued requests and requires reload before switching back', async ({
  page,
}) => {
  await page.evaluate(() => {
    (window as any).prejoinPromise = navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
  });
  await page.getByRole('button', { name: 'Use regular camera', exact: true }).click();
  expect(
    await page.evaluate(async () =>
      (await (window as any).prejoinPromise)
        .getTracks()
        .every((track: MediaStreamTrack) => track.readyState === 'live'),
    ),
  ).toBe(true);
  await expect(page.locator('#snap-vanish-studio')).toHaveAttribute('data-armed', 'false');
  await expect(page.locator('iframe[title="Snap Vanish local vision"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Reload tab to use Snap Vanish', exact: true }).click();
  await expect(page.locator('#snap-vanish-studio')).toHaveAttribute('data-mode', 'choice');
  await expect(
    page.getByRole('button', { name: 'Enable for this tab', exact: true }),
  ).toBeEnabled();
});
