import { Component } from "@angular/core";
import { TranslateService } from "@ngx-translate/core";

@Component({
  selector: "app-language-toggle",
  template: `
    <div class="language-toggle">
      <button
        type="button"
        [class.active]="translate.currentLang !== 'es'"
        (click)="switchLang('en')"
      >
        EN
      </button>
      <button
        type="button"
        [class.active]="translate.currentLang === 'es'"
        (click)="switchLang('es')"
      >
        ES
      </button>
    </div>
  `,
  styles: [
    `
      .language-toggle {
        display: inline-flex;
        gap: 8px;
        background: rgba(255, 255, 255, 0.82);
        padding: 8px;
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, 0.08);
      }
    `,
    `
      .language-toggle button {
        border: 0;
        border-radius: 999px;
        padding: 10px 14px;
        background: transparent;
        cursor: pointer;
        font: inherit;
      }
    `,
    `
      .language-toggle button.active {
        background: #0f172a;
        color: white;
      }
    `,
  ],
})
export class LanguageToggleComponent {
  constructor(public translate: TranslateService) {}

  switchLang(lang: string) {
    this.translate.use(lang);
  }
}
