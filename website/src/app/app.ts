import {
  Component,
  ApplicationConfig,
  provideZonelessChangeDetection,
  inject,
  Injectable,
} from '@angular/core';
import { provideRouter, RouterOutlet } from '@angular/router';
import { provideClientHydration, withEventReplay, Title, Meta } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
@Injectable({ providedIn: 'root' })
export class Seo {
  private title = inject(Title);
  private meta = inject(Meta);
  private document = inject(DOCUMENT);
  set(path: string, title: string, description: string) {
    this.title.setTitle(title);
    this.meta.updateTag({ name: 'description', content: description });
    const url = 'https://veyl.axvrma.com' + path;
    for (const [property, content] of Object.entries({
      'og:title': title,
      'og:description': description,
      'og:url': url,
      'og:type': 'website',
      'og:site_name': 'VEYL',
      'og:image': 'https://veyl.axvrma.com/assets/social.png',
      'og:image:width': '1200',
      'og:image:height': '630',
    }))
      this.meta.updateTag({ property, content });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    let canonical = this.document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.rel = 'canonical';
      this.document.head.appendChild(canonical);
    }
    canonical.href = url;
    this.meta.updateTag({
      name: 'robots',
      content: path === '/404' ? 'noindex,follow' : 'index,follow',
    });
  }
}
@Component({
  selector: 'veyl-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <a class="skip" href="#main">Skip to content</a>
    <header class="site-header">
      <a class="brand" href="/" aria-label="VEYL home">
        <img src="/assets/icon.svg" alt="" width="30" height="30" />
        <span>VEYL</span>
      </a>
      <nav aria-label="Main navigation">
        <a href="/#experience">Experience</a>
        <a href="/#how-it-works">How it works</a>
        <a href="/engineering">Engineering</a>
        <a href="/privacy">Privacy</a>
      </nav>
      <a class="button button-small" href="/#install">
        Get VEYL
        <span aria-hidden="true">↗</span>
      </a>
    </header>
    <main id="main"><router-outlet /></main>
    <footer class="site-footer">
      <div>
        <a class="brand" href="/" aria-label="VEYL home">
          <img src="/assets/icon.svg" alt="" width="28" height="28" />
          <span>VEYL</span>
        </a>
        <p>Control your presence.</p>
      </div>
      <div class="footer-links">
        <a href="/engineering">Engineering</a>
        <a href="/privacy">Privacy</a>
        <a href="/#install">Installation</a>
        <a href="https://axvrma.com" target="_blank" rel="noopener noreferrer">Abhishek Verma ↗</a>
      </div>
      <p class="credit">Designed and engineered by Abhishek Verma.</p>
      <span class="footer-note">A little magic. Entirely on your device.</span>
    </footer>
  `,
})
export class App {}
export const config: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(withEventReplay()),
    provideRouter([
      { path: '', loadComponent: () => import('./home').then((m) => m.Home) },
      { path: 'engineering', loadComponent: () => import('./pages').then((m) => m.Engineering) },
      { path: 'privacy', loadComponent: () => import('./pages').then((m) => m.Privacy) },
      { path: '404', loadComponent: () => import('./pages').then((m) => m.NotFound) },
      { path: '**', loadComponent: () => import('./pages').then((m) => m.NotFound) },
    ]),
  ],
};
