import { Component, inject } from '@angular/core';
import { Seo } from './app';
import { Demo } from './demo';
import { HeroEffect } from './hero-effect';
@Component({
  standalone: true,
  imports: [Demo, HeroEffect],
  template: `
    <section class="hero wrap" aria-labelledby="hero-title">
      <div class="eyebrow">
        <span class="live-dot"></span>
        A LITTLE MAGIC FOR YOUR VIDEO CALLS
      </div>
      <h1 id="hero-title">
        Control your
        <br />
        <em>presence.</em>
        <span class="hero-spark" aria-hidden="true">✦</span>
      </h1>
      <div class="hero-bottom">
        <p class="hero-description">
          Disappear with a snap. Reappear with another.
          <br />
          Make an ordinary video call a little extraordinary.
        </p>
        <div class="hero-actions">
          <a class="button" href="#install">
            Download for Chrome
            <span aria-hidden="true">↗</span>
          </a>
          <a class="text-link" href="#experience">
            Experience VEYL
            <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>
      <div class="hero-meta">
        <span>CHROME EXTENSION</span>
        <span>LOCAL PROCESSING</span>
        <span>NO ACCOUNT REQUIRED</span>
      </div>
      <div class="hero-preview">
        <img
          class="hero-photo"
          src="/assets/scene.webp"
          alt="Illustrative home-studio video call with a person seated at a desk"
          width="1280"
          height="720"
          fetchpriority="high"
        />
        <veyl-hero-effect />
        <div class="preview-top">
          <span>
            <i class="live-dot"></i>
            YOUR NEXT CALL, REIMAGINED
          </span>
          <span class="preview-label">ILLUSTRATIVE DEMO</span>
        </div>
        <div class="preview-caption">
          <span class="preview-person">You, with a little magic.</span>
          <span class="tiny-brand">
            VEYL
            <span aria-hidden="true">✦</span>
          </span>
        </div>
      </div>
      <div class="under-preview">
        <span>Be there. Then, beautifully, don’t.</span>
        <span>
          SCROLL TO EXPLORE
          <span aria-hidden="true">↓</span>
        </span>
      </div>
    </section>
    <section class="intro wrap">
      <span class="section-index">01 / THE EXPERIENCE</span>
      <h2>
        A small gesture.
        <br />
        <span class="muted">Quite an entrance.</span>
        <br />
        Even better exit.
      </h2>
      <p>
        Your camera-off moment deserves more than a black square. VEYL turns your foreground into
        thousands of drifting particles, revealing the room behind you.
      </p>
    </section>
    <section id="experience" class="experience wrap" aria-labelledby="experience-title">
      <div class="section-heading">
        <div>
          <span class="section-index">TRY IT FOR YOURSELF</span>
          <h2 id="experience-title">
            Now you see me.
            <br />
            <span class="muted">Now you don’t.</span>
          </h2>
        </div>
        <p>
          No camera. No microphone.
          <br />
          Just a little preview of the magic.
        </p>
      </div>
      <veyl-demo />
    </section>
    <section class="local-strip wrap">
      <span class="mini-mark" aria-hidden="true">◇</span>
      <p>
        On your call.
        <br />
        <strong>On your terms.</strong>
      </p>
      <span>
        Local vision. GPU particles.
        <br />
        No cloud AI. No account.
      </span>
      <a href="/engineering" class="text-link">
        Under the hood
        <span aria-hidden="true">↗</span>
      </a>
    </section>
    <section class="showcase wrap" aria-labelledby="showcase-title">
      <div class="showcase-copy">
        <span class="section-index">02 / THE CONTROLS</span>
        <h2 id="showcase-title">
          A little power.
          <br />
          <span class="muted">Zero ceremony.</span>
        </h2>
        <p>
          Open the extension. Enable it for your call. Your controls stay right where you need them:
          inside the browser tab.
        </p>
        <ul class="control-notes">
          <li>
            <span>01</span>
            <div>
              <strong>Your room, remembered.</strong>
              <p>
                Capture an empty room before joining. That clean plate is what appears when you
                disappear.
              </p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <strong>Your gesture, your timing.</strong>
              <p>Tune snap sensitivity and effect duration. Or use the Vanish / Reappear button.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <strong>Sound follows sight.</strong>
              <p>
                Processed audio goes silent while you vanish. Your meeting’s mute button stays
                yours.
              </p>
            </div>
          </li>
        </ul>
      </div>
      <div class="product-images">
        <div class="product-screenshot">
          <div class="browser-chrome">
            <i></i>
            <i></i>
            <i></i>
            <span>VEYL · in-tab controls</span>
          </div>
          <img
            src="/assets/controls.webp"
            alt="Actual VEYL in-tab controls with camera selection, background capture, sensitivity and duration"
            width="322"
            height="907"
            loading="lazy"
          />
        </div>
        <div class="popup-screenshot">
          <img
            src="/assets/popup.webp"
            alt="Actual VEYL extension popup with Open controls and Try the local demo buttons"
            width="331"
            height="341"
            loading="lazy"
          />
          <span>THE TOOLBAR POPUP</span>
        </div>
        <p class="screenshot-caption">Actual extension UI · captured locally</p>
      </div>
    </section>
    <section id="how-it-works" class="steps-section wrap" aria-labelledby="steps-title">
      <div class="section-heading">
        <div>
          <span class="section-index">03 / GETTING STARTED</span>
          <h2 id="steps-title">
            Three steps.
            <br />
            <span class="muted">A little magic.</span>
          </h2>
        </div>
        <a href="#install" class="text-link">
          Let’s get you set up
          <span aria-hidden="true">↗</span>
        </a>
      </div>
      <div class="steps">
        <article>
          <span class="step-number">01</span>
          <h3>Make yourself at home.</h3>
          <p>
            Install VEYL in Chrome. Open a targeted browser call and choose
            <strong>Enable for this tab</strong>
            before joining.
          </p>
        </article>
        <article>
          <span class="step-number">02</span>
          <h3>Leave the room. Then vanish.</h3>
          <p>
            Capture an empty room using the guided countdown. Sit back down, join your call and snap
            in camera view.
          </p>
        </article>
        <article>
          <span class="step-number">03</span>
          <h3>Back, just like that.</h3>
          <p>
            Once Invisible appears, snap again. The particles return, your image reforms and
            processed audio resumes.
          </p>
        </article>
      </div>
    </section>
    <section class="feature-story wrap">
      <div class="particle-study" aria-hidden="true">
        <span>V</span>
        <div class="dust-field"></div>
        <small>30,000 PARTICLES. ONE MOMENT.</small>
      </div>
      <div>
        <span class="section-index">THE EFFECT</span>
        <h2>
          Don’t just turn
          <br />
          your camera off.
          <br />
          <em>Disappear.</em>
        </h2>
        <p>
          Your foreground becomes GPU-rendered dust. A calibrated image of your empty room stays
          behind. GPU rendering runs locally on your device.
        </p>
        <a href="/engineering#graphics" class="text-link">
          Meet the particle engine
          <span aria-hidden="true">↗</span>
        </a>
      </div>
    </section>
    <section class="feature-pair wrap">
      <article>
        <span class="line-icon" aria-hidden="true">⌁</span>
        <span class="section-index">ONE GESTURE. TOTAL CONTROL.</span>
        <h3>
          A snap, with
          <br />
          a second opinion.
        </h3>
        <p>
          Visual hand tracking recognizes the motion. Acoustic analysis helps confirm it.
          Sensitivity and cooldown reduce unintended triggers; lighting, framing and background
          noise still matter.
        </p>
      </article>
      <article>
        <span class="line-icon" aria-hidden="true">◌</span>
        <span class="section-index">DISAPPEAR FROM SIGHT. AND SOUND.</span>
        <h3>
          Silence that
          <br />
          stays in sync.
        </h3>
        <p>
          Audio analysis keeps listening locally for your return snap, while outgoing processed
          audio is gated silent during transitions and invisibility. VEYL never overrides your
          meeting mute.
        </p>
      </article>
    </section>
    <section class="compatibility wrap" aria-labelledby="compat-title">
      <div>
        <span class="section-index">YOUR EVERYDAY CALLS</span>
        <h2 id="compat-title">
          Made for the browser.
          <br />
          <span class="muted">Ready to be explored.</span>
        </h2>
        <p>
          Early access. Integration is tested locally; authenticated calls on these services still
          need validation.
        </p>
      </div>
      <div class="platforms">
        <div>
          <span class="platform-icon meet" aria-hidden="true">▰</span>
          <strong>Google Meet</strong>
          <span class="status">Experimental</span>
        </div>
        <div>
          <span class="platform-icon teams" aria-hidden="true">T</span>
          <strong>
            Microsoft Teams
            <small>on the web</small>
          </strong>
          <span class="status">Experimental</span>
        </div>
        <div>
          <span class="platform-icon zoom" aria-hidden="true">z</span>
          <strong>
            Zoom
            <small>on the web</small>
          </strong>
          <span class="status planned">Planned</span>
        </div>
      </div>
      <p class="compat-note">
        Chrome only. Native FaceTime, Teams and Zoom applications are not supported. Platform names
        identify integration targets; no affiliation is implied.
      </p>
    </section>
    <section class="privacy-story wrap">
      <span class="privacy-symbol" aria-hidden="true">⌾</span>
      <span class="section-index">PRIVATE BY DESIGN</span>
      <h2>
        Your camera.
        <br />
        <em>Your rules.</em>
      </h2>
      <p>
        Computer vision, audio analysis and particles run on your device. No account. No telemetry.
        No recording. Your meeting platform receives the processed streams as part of your normal
        call.
      </p>
      <a href="/privacy" class="text-link">
        Read the privacy policy
        <span aria-hidden="true">↗</span>
      </a>
    </section>
    <section id="install" class="install-section wrap" aria-labelledby="install-title">
      <div class="install-top">
        <span class="section-index">YOUR NEXT CALL STARTS HERE</span>
        <span class="release-pill">EARLY ACCESS · v0.2.0</span>
      </div>
      <h2 id="install-title">
        Make your next call
        <br />
        <em>extraordinary.</em>
      </h2>
      <div class="install-actions">
        <a class="button" href="/downloads/VEYL-Extension-0.2.0.zip" download>
          Download for Chrome
          <span aria-hidden="true">↓</span>
        </a>
        <span>
          Free · Manual install · Chrome 120+
          <br />
          Not yet on the Chrome Web Store
        </span>
      </div>
      <details class="install-guide" open>
        <summary>
          Install in about a minute
          <span aria-hidden="true">+</span>
        </summary>
        <ol>
          <li>Download the extension ZIP.</li>
          <li>Extract the ZIP into a permanent folder.</li>
          <li>
            Open
            <code>chrome://extensions</code>
            in Chrome.
          </li>
          <li>
            Turn on
            <strong>Developer mode</strong>
            .
          </li>
          <li>
            Click
            <strong>Load unpacked</strong>
            .
          </li>
          <li>Select the extracted extension folder, not the ZIP.</li>
        </ol>
        <p>
          Open or reload your call tab, enable VEYL before joining, allow camera and microphone
          access, then capture an empty room. Existing calls must rejoin to acquire processed
          tracks.
        </p>
      </details>
      <p class="download-note">
        Version 0.2.0 · MIT licensed ·
        <a href="/downloads/release.json">Download checksum & release details ↗</a>
      </p>
    </section>
  `,
})
export class Home {
  constructor() {
    inject(Seo).set(
      '/',
      'VEYL — Control Your Presence',
      'Disappear from video calls with a finger snap. VEYL brings cinematic visual effects to your browser through a privacy-first Chrome extension.',
    );
  }
}
