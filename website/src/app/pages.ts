import { Component, inject } from '@angular/core';
import { Seo } from './app';
@Component({
  standalone: true,
  template: `
    <article class="document wrap">
      <a class="back-link" href="/">← Back to VEYL</a>
      <span class="section-index">ENGINEERING / v0.2.0</span>
      <h1>
        A little magic.
        <br />
        <em>A lot of engineering.</em>
      </h1>
      <p class="document-lead">
        A browser-native media pipeline that turns a finger snap into GPU particles and synchronized
        silence. Everything below describes the shipped extension.
      </p>
      <section>
        <h2>Inside a call tab</h2>
        <p>
          Manifest V3 content scripts run at document start on the targeted Meet and Teams Web
          origins. The popup opens the controls; processing happens inside an enabled tab. There is
          no background service worker.
        </p>
        <div
          class="architecture"
          role="img"
          aria-label="Popup opens per-tab controls. Camera and microphone feed local vision, graphics and audio analysis, then processed tracks go to the meeting app."
        >
          <div class="diagram-row">
            <span>Extension popup</span>
            <b>→</b>
            <span>Per-tab controls</span>
          </div>
          <div class="diagram-row">
            <span>Camera + microphone</span>
            <b>↓</b>
            <span>MAIN-world capture hook</span>
          </div>
          <div class="diagram-process">
            <span>
              Extension-origin frame
              <br />
              <small>Hand + segmentation workers</small>
            </span>
            <span>
              Call-tab processing
              <br />
              <small>WebGL2 + audio gate</small>
            </span>
          </div>
          <div class="diagram-row">
            <span>Canvas + audio destination</span>
            <b>→</b>
            <span>Meeting track clones</span>
          </div>
        </div>
        <p>
          Early camera requests wait for an explicit choice: VEYL or the regular camera. Enabled
          calls receive clones of processed tracks. A failed or stopped engine ends issued tracks
          and rejects new requests; it does not silently return raw capture. Selecting the regular
          camera explicitly restores ordinary capture. After raw capture has been used, switching
          back requires a reload.
        </p>
      </section>
      <section>
        <h2>Two signals. One gesture.</h2>
        <p>
          MediaPipe hand landmarks feed a temporal snap detector. Acoustic transients provide
          confirmation. Sensitivity adjusts recognition; motion history, confirmation timing and
          cooldown help reject unrelated movement. Typing or an ordinary hand wave should not
          intentionally trigger the effect. This is not a guarantee of perfect accuracy.
        </p>
        <p>
          Hand inference uses an OffscreenCanvas GPU delegate with a CPU initialization fallback.
          Bounded workers allow one inference request at a time. Masks and landmarks cross a local
          MessagePort; full-resolution video is not serialized into JSON.
        </p>
      </section>
      <section>
        <h2>A room worth remembering</h2>
        <p>
          Person segmentation produces a foreground mask with edge smoothing. Empty-room calibration
          has a three-second lead-in followed by a three-second GPU average, guarded against a
          visible person. The resulting clean plate fills the output while invisible. This is
          calibrated capture, not AI inpainting. Camera movement, lighting changes and scene changes
          can require recalibration.
        </p>
        <p>
          Segmentation pauses while invisible. Before reappearing, the pipeline obtains a fresh
          mask. Inference startup and steady-state watchdogs stop a stalled pipeline.
        </p>
      </section>
      <section id="graphics">
        <h2>30,000 particles. No particle objects.</h2>
        <p>
          The WebGL2 compositor uses instanced quads, GLSL erosion, wind, turbulence and rotation.
          Particle colours come from the foreground. The GPU holds the live frame, mask and
          background textures; fully invisible output uses the entire clean plate. Reconstruction
          reverses the effect with a current foreground mask.
        </p>
        <p>
          The budget adapts downward when GPU timings are available. Balanced and low quality reduce
          the particle count. The website demonstration reuses this compositor with bundled
          illustration assets and a fixed foreground mask, without camera capture or inference.
        </p>
      </section>
      <section>
        <h2>Audio with a clear boundary</h2>
        <p>
          A shared sample gate and transient detector run in an AudioWorklet, with a ScriptProcessor
          fallback when page policy blocks the worklet. Outgoing processed samples are silent during
          both transitions and invisibility. Input analysis continues locally for the next snap.
          Audio is not played to physical speakers.
        </p>
        <p>
          Each call consumer gets track clones. VEYL does not change the call application’s mute
          control or override a muted track when returning. Background behavior remains sensitive to
          browser scheduling and power-saving modes.
        </p>
      </section>
      <section>
        <h2>The browser is the boundary</h2>
        <p>
          Only the top document is targeted. A meeting that captures in another frame, caches APIs
          before injection or retains an old stream can require additional integration. MAIN-world
          code shares the page’s trust boundary; it is not a defence against a malicious meeting
          provider. Screen sharing is not intercepted.
        </p>
        <p>
          The extension-origin frame loads packaged models and WebAssembly under the extension CSP.
          The meeting page’s CSP stays intact. No native driver, virtual camera, native messaging
          host or companion application is used.
        </p>
      </section>
      <section>
        <h2>Measured, with context.</h2>
        <p>
          These are historical samples from a 15-second local real-camera probe, recorded on 16
          December 2026 before the final permission-budget and pre-join hardening. They are not
          remote meeting or sustained performance benchmarks.
        </p>
        <div class="metrics">
          <div>
            <strong>
              30
              <small>FPS</small>
            </strong>
            <span>Last camera/output sample</span>
          </div>
          <div>
            <strong>
              18.0
              <small>ms</small>
            </strong>
            <span>Last hand GPU inference sample</span>
          </div>
          <div>
            <strong>
              10.6
              <small>ms</small>
            </strong>
            <span>Last segmentation sample</span>
          </div>
        </div>
        <p>
          Probe settings: 1280 × 720 video, 48 kHz stereo processed audio, normal browser sandbox.
          Hardware and browser version were not captured in this historical report. Outgoing audio
          measured zero after mute; tracks ended after Stop. No media was recorded.
        </p>
        <table>
          <caption>Evidence still to collect</caption>
          <thead>
            <tr>
              <th>Metric</th>
              <th>Status / method</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>GPU render time</td>
              <td>Pending sustained disjoint-timer measurements</td>
            </tr>
            <tr>
              <td>Memory budget</td>
              <td>Pending repeated and hour-long sessions</td>
            </tr>
            <tr>
              <td>Gesture reliability / response</td>
              <td>Pending labelled physical-snap trials</td>
            </tr>
            <tr>
              <td>End-to-end meeting latency</td>
              <td>Pending authenticated remote-call measurement</td>
            </tr>
            <tr>
              <td>Meet / Teams Web delivery</td>
              <td>Experimental; authenticated meeting validation pending</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section>
        <h2>The stack, without the scaffolding.</h2>
        <p>
          The extension uses TypeScript, Manifest V3, MediaPipe Tasks Vision, WebGL2 / GLSL, Web
          Audio and native browser media APIs. esbuild produces extension bundles. Vitest covers
          deterministic state, gestures and sample processing; Playwright exercises the installed
          extension, GPU privacy, lifecycle and local WebRTC transport using synthetic media.
        </p>
        <p>
          The marketing site uses standalone Angular and static prerendering. It is independently
          built and does not ship MediaPipe, inference models or WebAssembly. Read the
          <a href="/privacy">privacy policy</a>
          for permissions and data flow.
        </p>
      </section>
      <a class="button" href="/#install">
        Try VEYL
        <span aria-hidden="true">↗</span>
      </a>
    </article>
  `,
})
export class Engineering {
  constructor() {
    inject(Seo).set(
      '/engineering',
      'Engineering — VEYL',
      'Inside VEYL: local hand tracking, calibrated backgrounds, GPU particles and processed audio in a Manifest V3 Chrome extension.',
    );
  }
}
@Component({
  standalone: true,
  template: `
    <article class="document wrap">
      <a class="back-link" href="/">← Back to VEYL</a>
      <span class="section-index">PRIVACY / UPDATED 16 DECEMBER 2026</span>
      <h1>
        Your camera.
        <br />
        <em>Your rules.</em>
      </h1>
      <p class="document-lead">
        VEYL processes camera and microphone input locally to create disappearance effects. No
        account, telemetry or recording is built into the extension.
      </p>
      <section>
        <h2>What VEYL processes</h2>
        <p>
          When you explicitly enable VEYL for a tab and grant the browser’s camera and microphone
          permissions, it captures the selected physical inputs. Local hand tracking, person
          segmentation, audio transient analysis and GPU rendering generate processed video and
          audio tracks.
        </p>
        <p>
          Your meeting service receives those processed tracks as part of your ordinary call. VEYL’s
          privacy design does not change that service’s policies, recording settings or handling of
          call participants’ data. The website’s interactive demo uses bundled illustration assets
          and never requests camera or microphone access.
        </p>
      </section>
      <section>
        <h2>Permissions, explained</h2>
        <table>
          <thead>
            <tr>
              <th>Access</th>
              <th>Why it is used</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>activeTab</code></td>
              <td>
                Lets the toolbar action interact with the current supported tab and open its
                controls.
              </td>
            </tr>
            <tr>
              <td>Declared content-script sites</td>
              <td>
                Google Meet and the listed Teams Web host families receive document-start scripts
                that offer per-tab processing.
              </td>
            </tr>
            <tr>
              <td>Camera and microphone</td>
              <td>
                Requested through browser media permission prompts when capture starts, for effects
                and snap analysis.
              </td>
            </tr>
          </tbody>
        </table>
        <p>
          Content scripts match
          <code>meet.google.com</code>
          , subdomains of
          <code>teams.microsoft.com</code>
          ,
          <code>teams.live.com</code>
          and
          <code>teams.cloud.microsoft</code>
          . Packaged vision, audio and icon resources are exposed to those same origins for local
          integration. There is no browsing-history, clipboard, native-messaging or all-sites
          permission.
        </p>
      </section>
      <section>
        <h2>What stays in memory</h2>
        <p>
          Live frames, reduced inference images, hand landmarks, segmentation masks, the calibrated
          empty-room image and short audio-analysis buffers are held in browser memory while
          processing. VEYL does not save recordings, upload those buffers to a VEYL service or write
          them to local storage.
        </p>
        <p>
          The implementation uses no extension storage, localStorage, sessionStorage, cookies or
          user account. Controls and calibration are scoped to the tab session. Stopping capture
          releases input and output tracks; leaving the tab or closing it ends that session.
          Ordinary browser memory reclamation determines when freed memory is overwritten.
        </p>
      </section>
      <section>
        <h2>Network and third-party code</h2>
        <p>
          Computer-vision models, MediaPipe WebAssembly and worker code are packaged with the
          extension. Runtime inference does not call a cloud AI API or download models from a CDN.
          MediaPipe Tasks Vision is the extension’s third-party runtime dependency; its licence and
          notice accompany the download.
        </p>
        <p>
          The meeting platform still makes its normal network requests and sends your call media.
          The website serves static pages, illustration assets and the extension ZIP. It includes no
          analytics, tracking scripts or third-party font requests. A hosting provider may process
          ordinary request metadata in its infrastructure logs under its own policies. VEYL does not
          collect those logs through application code.
        </p>
      </section>
      <section>
        <h2>You remain in control</h2>
        <p>
          The engine starts only after your per-tab choice. Stop camera &amp; microphone ends issued
          tracks while keeping the tab protected. Turn off for this tab explicitly restores regular
          capture for future requests. Navigation resets the choice. Switching from a previously
          used raw camera to VEYL requires a reload.
        </p>
        <p>
          Outgoing processed audio is gated silent during transitions and invisibility; local
          analysis continues so a return snap can be recognized. Your meeting’s mute state remains
          under that application’s control. Camera movement and lighting changes may require a new
          empty-room calibration.
        </p>
      </section>
      <section>
        <h2>Limits and contact</h2>
        <p>
          VEYL is experimental software targeting browser calls, not an operating-system privacy
          boundary. MAIN-world processing shares the page’s trust boundary. Do not treat the effect
          as protection from a malicious meeting service or a guarantee against all browser or
          platform failures.
        </p>
        <p>
          VEYL is designed and engineered by
          <a href="https://axvrma.com" target="_blank" rel="noopener noreferrer">Abhishek Verma</a>
          . Author information is available at that website; no dedicated support email has been
          published here. Material changes to processing or permissions will be reflected in this
          page with an updated date.
        </p>
      </section>
    </article>
  `,
})
export class Privacy {
  constructor() {
    inject(Seo).set(
      '/privacy',
      'Privacy — VEYL',
      'How VEYL handles camera, microphone, permissions, packaged models and local processing. No account, recording or telemetry.',
    );
  }
}
@Component({
  standalone: true,
  template: `
    <section class="not-found wrap">
      <span class="section-index">404 / OUT OF FRAME</span>
      <h1>
        This page
        <br />
        <em>vanished.</em>
      </h1>
      <p>The address may have changed. Your way back is right here.</p>
      <a class="button" href="/">
        Return to VEYL
        <span aria-hidden="true">↗</span>
      </a>
    </section>
  `,
})
export class NotFound {
  constructor() {
    inject(Seo).set('/404', 'Page not found — VEYL', 'This page is out of frame. Return to VEYL.');
  }
}
