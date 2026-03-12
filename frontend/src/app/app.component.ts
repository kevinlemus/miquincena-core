import { Component } from "@angular/core";
import { TranslateService } from "@ngx-translate/core";

@Component({
  selector: "app-root",
  template: `
    <div class="shell">
      <header class="hero">
        <div class="hero-copy">
          <div class="brand-line">
            <span class="brand-pill">MiQuincena</span>
            <span class="domain-pill">quincena.app</span>
          </div>
          <p class="eyebrow">{{ "APP_TAGLINE" | translate }}</p>
          <h1>{{ "TITLE" | translate }}</h1>
          <p class="subhead">{{ "APP_SUBTITLE" | translate }}</p>
        </div>
        <app-language-toggle></app-language-toggle>
      </header>

      <main>
        <app-scheduler></app-scheduler>
      </main>
    </div>
  `,
  styles: [
    `
      .shell {
        width: min(100%, 1680px);
        margin: 0 auto;
        padding: 28px;
      }

      .hero {
        display: flex;
        justify-content: space-between;
        gap: 24px;
        align-items: flex-start;
        margin-bottom: 28px;
      }

      .hero-copy {
        max-width: 980px;
      }

      .brand-line {
        display: flex;
        gap: 10px;
        align-items: center;
        flex-wrap: wrap;
        margin-bottom: 16px;
      }

      .brand-pill,
      .domain-pill {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        padding: 8px 14px;
        font-size: 0.88rem;
        font-weight: 600;
      }

      .brand-pill {
        background: rgba(255, 255, 255, 0.68);
        color: #5f5c78;
        border: 1px solid rgba(255, 255, 255, 0.5);
      }

      .domain-pill {
        background: rgba(178, 230, 221, 0.58);
        color: #2e6f66;
      }

      .eyebrow {
        margin: 0 0 8px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        font-size: 12px;
        color: #6e7a8a;
      }

      h1 {
        margin: 0;
        font-size: clamp(2.2rem, 5vw, 4.6rem);
        line-height: 0.96;
        color: #4f5f86;
      }

      .subhead {
        max-width: 880px;
        margin: 12px 0 0;
        color: #5d687a;
        font-size: 1.05rem;
        line-height: 1.6;
      }

      @media (max-width: 980px) {
        .shell {
          padding: 18px;
        }

        .hero {
          display: grid;
        }
      }
    `,
  ],
})
export class AppComponent {
  constructor(private translate: TranslateService) {
    translate.addLangs(["en", "es"]);
    translate.setDefaultLang("en");
    const browserLang = translate.getBrowserLang() ?? "en";
    translate.use(browserLang.match(/en|es/) ? browserLang : "en");
    this.ensureFavicon();
  }

  private ensureFavicon(): void {
    const href = "/miquincena-favicon.ico?v=3";
    this.setFaviconLink("icon", href);
    this.setFaviconLink("shortcut icon", href);
  }

  private setFaviconLink(rel: string, href: string): void {
    const head = document.head;
    let link = head.querySelector(
      `link[rel="${rel}"]`,
    ) as HTMLLinkElement | null;

    if (!link) {
      link = document.createElement("link");
      link.rel = rel;
      head.appendChild(link);
    }

    link.type = "image/x-icon";
    link.href = href;
  }
}
