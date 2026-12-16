import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PartieService } from '../../services/partie.service';
import { ParametresService } from '../../services/parametres.service';

@Component({
  selector: 'app-menu',
  standalone: true,
  template: `
    <main class="menu-container">
      @if (showIntro()) {
        <div class="intro-overlay" [class.fade-out]="isFadingOut()" (click)="enterMenu()">
          <h1 class="intro-title">SAE S5</h1>
          <div class="intro-prompt">
            <span>{{ t().intro }}</span>
          </div>
        </div>
      }

      <div class="menu-content">
        <header class="menu-header">
          <div class="system-badge">{{ t().badge }}</div>
          <h1 class="game-title">{{ t().title }}</h1>
          <p class="game-subtitle">{{ t().subtitle }}</p>
        </header>

        @if (erreur()) { 
          <div class="error-alert">
            <span>[ERREUR]</span> {{ erreur() }}
          </div> 
        }

        @if (!parametresOuverts()) {
          <nav class="menu-actions">
            <button class="menu-btn primary" (click)="nouvellePartie()" [disabled]="!!erreur()">
              {{ t().lancer }}
            </button>
            @if (enCours()) {
              <button class="menu-btn continue" (click)="continuer()">
                {{ t().continuer }}
              </button>
            }
            <button class="menu-btn secondary" (click)="parametresOuverts.set(true)">
              {{ t().parametres }}
            </button>
          </nav>
        } @else {
          <section class="settings-panel">
            <h2>{{ t().parametres }}</h2>
            <div class="setting-row language-row">
              <span>{{ t().langue }} :</span>
              <div class="lang-buttons">
                <button class="lang-btn" [class.active]="params.valeurs().langue === 'fr'" (click)="changerLangue('fr')">
                  🇫🇷 FR
                </button>
                <button class="lang-btn" [class.active]="params.valeurs().langue === 'en'" (click)="changerLangue('en')">
                  🇬🇧 EN
                </button>
              </div>
            </div>
            <label class="setting-row">
              <span>{{ t().volume }} : {{ params.valeurs().volume }}%</span>
              <input type="range" min="0" max="100"
                     [value]="params.valeurs().volume" (input)="changerVolume($event)" />
            </label>
            <label class="setting-row checkbox">
              <input type="checkbox"
                     [checked]="params.valeurs().afficherChrono" (change)="changerChrono($event)" />
              <span>{{ t().chrono }}</span>
            </label>
            <div class="settings-buttons">
              <button class="menu-btn secondary" (click)="pleinEcran()">{{ t().pleinEcran }}</button>
              <button class="menu-btn danger" (click)="parametresOuverts.set(false)">{{ t().retour }}</button>
            </div>
          </section>
        }
      </div>
    </main>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

    .menu-container {
      position: relative;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      background: linear-gradient(135deg, rgba(8, 12, 10, 0.8) 0%, rgba(8, 12, 10, 0.35) 60%, rgba(8, 12, 10, 0.85) 100%), url('/atrium.png');
      background-size: cover;
      background-position: center;
      color: #cbd5e1;
      font-family: 'Inter', sans-serif;
      overflow: hidden;
      padding: 4rem 6rem;
    }

    .menu-content {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2.5rem;
      max-width: 600px;
      width: 100%;
      animation: fadeInContent 0.8s ease-out;
    }

    @keyframes fadeInContent {
      from { opacity: 0; transform: translateY(15px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .menu-header {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.5rem;
    }

    .system-badge {
      font-size: 0.75rem;
      letter-spacing: 0.2em;
      color: #38bdf8;
      text-transform: uppercase;
      font-weight: 600;
      text-shadow: 0 0 10px rgba(56, 189, 248, 0.3);
    }

    .game-title {
      font-size: 3.8rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #f8fafc;
      margin: 0;
      line-height: 1.1;
      text-shadow: 0 0 25px rgba(56, 189, 248, 0.4), 0 4px 15px rgba(0, 0, 0, 0.9);
    }

    .game-subtitle {
      font-size: 0.85rem;
      letter-spacing: 0.25em;
      color: #94a3b8;
      text-transform: uppercase;
      margin: 0;
      font-weight: 500;
    }

    .menu-actions, .settings-panel {
      display: flex;
      flex-direction: column;
      gap: 1.2rem;
      width: 100%;
      max-width: 380px;
    }

    .settings-panel h2 {
      font-size: 1.3rem;
      font-weight: 600;
      color: #e2e8f0;
      margin: 0 0 0.5rem 0;
      letter-spacing: 0.1em;
    }

    .menu-btn {
      position: relative;
      background: transparent;
      border: none;
      padding: 0.5rem 0;
      font-family: 'Inter', sans-serif;
      font-size: 1.25rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: #cbd5e1;
      text-align: left;
      cursor: pointer;
      transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      display: flex;
      align-items: center;
      gap: 1rem;
    }

    .menu-btn::before {
      content: '';
      display: inline-block;
      width: 0px;
      height: 2px;
      background: #38bdf8;
      transition: width 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      box-shadow: 0 0 10px #38bdf8;
    }

    .menu-btn:hover:not(:disabled) {
      color: #f8fafc;
      transform: translateX(10px);
      text-shadow: 0 0 12px rgba(56, 189, 248, 0.6);
    }

    .menu-btn:hover:not(:disabled)::before {
      width: 24px;
    }

    .menu-btn.primary {
      color: #f8fafc;
    }

    .menu-btn.continue {
      color: #93c5fd;
    }

    .menu-btn.danger {
      color: #fca5a5;
    }
    .menu-btn.danger::before {
      background: #ef4444;
      box-shadow: 0 0 10px #ef4444;
    }

    .menu-btn:disabled {
      color: #475569;
      cursor: not-allowed;
      transform: none !important;
    }
    .menu-btn:disabled::before {
      display: none;
    }

    .setting-row {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      font-size: 0.85rem;
      color: #94a3b8;
      background: rgba(15, 23, 19, 0.6);
      padding: 0.75rem 1rem;
      border-left: 2px solid #334155;
      backdrop-filter: blur(4px);
    }

    .setting-row.language-row {
      flex-direction: row;
      justify-content: space-between;
      align-items: center;
    }

    .lang-buttons {
      display: flex;
      gap: 0.5rem;
    }

    .lang-btn {
      background: #1e293b;
      border: 1px solid #475569;
      color: #94a3b8;
      padding: 0.3rem 0.6rem;
      border-radius: 4px;
      font-size: 0.85rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.20s ease;
    }

    .lang-btn.active {
      background: #38bdf8;
      border-color: #38bdf8;
      color: #0f172a;
      box-shadow: 0 0 10px rgba(56, 189, 248, 0.4);
    }

    .setting-row.checkbox {
      flex-direction: row;
      align-items: center;
      gap: 0.85rem;
      cursor: pointer;
    }

    .setting-row input[type="range"], .setting-row input[type="checkbox"] {
      accent-color: #38bdf8;
      cursor: pointer;
    }

    .settings-buttons {
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
      margin-top: 0.5rem;
    }

    .error-alert {
      background: rgba(127, 29, 29, 0.5);
      border-left: 3px solid #ef4444;
      color: #fee2e2;
      padding: 0.75rem 1rem;
      font-size: 0.85rem;
      backdrop-filter: blur(4px);
      letter-spacing: 0.05em;
    }

    .intro-overlay {
      position: absolute;
      inset: 0;
      z-index: 10;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2rem;
      background: rgba(10, 14, 12, 0.4);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      cursor: pointer;
      opacity: 1;
      transition: opacity 0.9s ease, backdrop-filter 0.9s ease;
    }

    .intro-overlay.fade-out {
      opacity: 0;
      backdrop-filter: blur(0px);
      -webkit-backdrop-filter: blur(0px);
      pointer-events: none;
    }

    .intro-title {
      font-size: 7rem;
      font-weight: 800;
      letter-spacing: 0.1em;
      color: #f8fafc;
      text-shadow: 0 4px 20px rgba(0, 0, 0, 0.8);
      margin: 0;
      text-align: center;
    }

    .intro-prompt {
      font-size: 1.15rem;
      letter-spacing: 0.15em;
      color: #94a3b8;
      animation: pulse 2s infinite;
      text-align: center;
    }

    @keyframes pulse {
      0%, 100% { opacity: 0.6; }
      50% { opacity: 1; }
    }
  `],
})
export class MenuComponent {
  private router = inject(Router);
  private partie = inject(PartieService);
  protected params = inject(ParametresService);

  protected showIntro = signal(true);
  protected isFadingOut = signal(false);
  protected erreur = signal('');
  protected parametresOuverts = signal(false);
  protected enCours = computed(() => this.partie.partie()?.statut === 'en_cours');

  protected t = computed(() => {
    const l = this.params.valeurs().langue;
    return l === 'en' ? {
      intro: 'Click to access main menu',
      badge: 'SECTOR 4 — EVACUATION PROTOCOL',
      title: 'QUARANTINE ZONE',
      subtitle: 'PROJECT S5 — ESCAPE GAME',
      lancer: 'START GAME',
      continuer: 'CONTINUE GAME',
      parametres: 'SETTINGS',
      volume: 'Audio Volume',
      chrono: 'Show Timer',
      pleinEcran: 'Fullscreen',
      retour: 'Back',
      langue: 'Language',
      erreurBack: 'Unable to connect to backend. Is it running?',
      erreurLancer: 'Unable to start game.'
    } : {
      intro: "Clique pour accéder à l'écran d'accueil",
      badge: "SECTEUR 4 — PROTOCOLE D'ÉVACUATION",
      title: 'ZONE QUARANTAINE',
      subtitle: 'PROJET S5 — ESCAPE GAME',
      lancer: 'LANCER LA PARTIE',
      continuer: 'CONTINUER LA PARTIE',
      parametres: 'PARAMÈTRES',
      volume: 'Volume Audio',
      chrono: 'Afficher le chronomètre',
      pleinEcran: 'PLEIN ÉCRAN',
      retour: 'RETOUR',
      langue: 'Langue',
      erreurBack: 'Impossible de joindre le back. Est-il lancé ?',
      erreurLancer: 'Impossible de lancer la partie.'
    };
  });

  constructor() {
    this.partie.init().catch(() =>
      this.erreur.set(this.t().erreurBack));
  }

  enterMenu() {
    if (this.isFadingOut()) return;
    this.isFadingOut.set(true);
    setTimeout(() => {
      this.showIntro.set(false);
    }, 900);
  }

  changerLangue(lang: 'fr' | 'en') {
    this.params.maj({ langue: lang });
  }

  async nouvellePartie() {
    if (this.enCours() && !confirm(this.params.valeurs().langue === 'en' ? 'Game in progress. Restart from the beginning?' : 'Une partie est en cours. La recommencer depuis le début ?')) return;
    try {
      await this.partie.nouvelle();
      this.router.navigate(['/jeu']);
    } catch {
      this.erreur.set(this.t().erreurLancer);
    }
  }

  continuer() { this.router.navigate(['/jeu']); }

  changerVolume(e: Event) {
    this.params.maj({ volume: +(e.target as HTMLInputElement).value });
  }
  changerChrono(e: Event) {
    this.params.maj({ afficherChrono: (e.target as HTMLInputElement).checked });
  }
  pleinEcran() { document.documentElement.requestFullscreen?.(); }
}
