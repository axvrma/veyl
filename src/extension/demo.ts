let stream: MediaStream | undefined;
let context: AudioContext | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
const video = document.querySelector<HTMLVideoElement>('#received')!;
function disconnect() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  void context?.close();
  context = undefined;
  clearInterval(timer);
  video.srcObject = null;
  document.querySelector('#call-state')!.textContent = 'Not connected';
  document.querySelector('#audio-state')!.textContent = 'Microphone level: —';
}
document.querySelector<HTMLButtonElement>('#connect')!.onclick = async () => {
  disconnect();
  try {
    const studio = document.querySelector<HTMLElement>('#snap-vanish-studio');
    if (
      studio?.dataset.armed !== 'true' ||
      !['VISIBLE', 'INVISIBLE', 'VANISHING', 'REAPPEARING'].includes(studio.dataset.state || '')
    )
      throw new Error('Enable Snap Vanish in the panel before connecting this demo.');
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    video.srcObject = stream;
    await video.play();
    context = new AudioContext();
    await context.resume();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    // No connection to speakers. Inspect samples only; no recording.
    const samples = new Float32Array(1024);
    timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(
        samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length,
      );
      document.querySelector('#audio-state')!.textContent = `Microphone level: ${rms.toFixed(5)}`;
      document.querySelector('#call-state')!.textContent = stream
        ?.getTracks()
        .every((track) => track.readyState === 'live')
        ? 'Processed stream connected'
        : 'Tracks ended';
    }, 100);
    document.querySelector('#error')!.textContent = '';
  } catch (error) {
    document.querySelector('#error')!.textContent = String(error);
  }
};
document.querySelector<HTMLButtonElement>('#disconnect')!.onclick = disconnect;
window.addEventListener('pagehide', disconnect);
