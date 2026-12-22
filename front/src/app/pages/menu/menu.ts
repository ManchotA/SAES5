import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PartieService } from '../../services/partie.service';
import { ParametresService } from '../../services/parametres.service';
import { BoitierService } from '../../services/boitier.service';

@Component({
  selector: 'app-menu',
  standalone: true,
  template: `
    <main class="menu">
      <header>
        <h1>LE COMPLEXE</h1>
        <p class="sous-titre">Projet S5 · Escape game</p>
      </header>

      @if (erreur()) { <p class="erreur">{{ erreur() }}</p> }

      @if (!parametresOuverts()) {
        <nav>
          <button (click)="nouvellePartie()" [disabled]="!!erreur()">Nouvelle partie</button>
          @if (enCours()) {
            <button (click)="continuer()">Continuer</button>
          }
          <button (click)="parametresOuverts.set(true)">Paramètres</button>
        </nav>
      } @else {
        <section>
          <label class="reglage">
            Volume : {{ params.valeurs().volume }} %
            <input type="range" min="0" max="100"
                   [value]="params.valeurs().volume" (input)="changerVolume($event)" />
          </label>
          <label class="reglage case">
            <input type="checkbox"
                   [checked]="params.valeurs().afficherChrono" (change)="changerChrono($event)" />
            Afficher le chrono
          </label>
          <button (click)="pleinEcran()">Plein écran</button>
          <button (click)="boitier.basculer()" [disabled]="!boitier.supporte">
            {{ boitier.consoleConnectee() ? 'Console connectée (déconnecter)' : 'Connecter la console' }}
          </button>
          @if (!boitier.supporte) {
            <p class="astuce">Console indisponible : utilise Chrome ou Edge.</p>
          }
          @if (boitier.erreur()) { <p class="erreur">{{ boitier.erreur() }}</p> }
          @if (boitier.consoleConnectee()) {
            <button (click)="boitier.envoyerProgramme()" [disabled]="boitier.occupe()">
              {{ boitier.occupe() ? 'Envoi en cours…' : 'Envoyer le programme sur la console' }}
            </button>
            <p class="astuce">
              {{ boitier.occupe() ? 'La console redémarre, patiente quelques secondes.'
                 : boitier.programmeActif() ? 'Programme actif.' : 'Programme absent ou arrêté : envoie-le.' }}
            </p>
          }
          <button (click)="parametresOuverts.set(false)">Retour</button>
        </section>
      }
    </main>
  `,
  styles: [`
    .menu {
      min-height: 100vh; box-sizing: border-box; padding: 4rem 6rem;
      display: flex; flex-direction: column; justify-content: center; gap: 2.5rem;
      color: #cfd8dc; font-family: Consolas, 'Courier New', monospace;
      /* Le halo de la lampe du joueur, dans le noir du bâtiment */
      background: radial-gradient(circle at 72% 58%, #4a4f55 0, #33373c 12%, #1d2023 24%, #0b0d10 42%);
    }
    h1 { margin: 0; font-size: 3.8rem; letter-spacing: .08em; line-height: 1.1; color: #f8fafc; }
    .sous-titre { margin: .5rem 0 0; font-size: .9rem; letter-spacing: .2em; color: #8a929a; }
    nav, section { display: flex; flex-direction: column; gap: 1.1rem; width: 100%; max-width: 440px; }
    button {
      display: flex; align-items: center; gap: 1rem; margin-left: -1rem; padding: .5rem 0;
      border: 0; background: none; color: inherit; cursor: pointer;
      font: 700 1.25rem Consolas, 'Courier New', monospace; letter-spacing: .06em; text-align: left;
      transition: color .2s, transform .2s;
    }
    button::before { content: ''; width: 0; height: 3px; background: #f2c94c; transition: width .2s; }
    button:hover:not(:disabled), button:focus-visible { color: #fff; transform: translateX(10px); outline: none; }
    button:hover:not(:disabled)::before, button:focus-visible::before { width: 24px; }
    button:disabled { color: #59616a; cursor: not-allowed; }
    .reglage {
      display: flex; flex-direction: column; gap: .5rem; padding: .75rem 1rem;
      background: #15181bcc; border-left: 3px solid #37474f;
    }
    .reglage.case { flex-direction: row; align-items: center; cursor: pointer; }
    input { accent-color: #f2c94c; cursor: pointer; }
    .erreur { margin: 0; color: #ff6b6b; }
    .astuce { margin: 0; color: #9aa4ad; font-size: .9rem; }
  `],
})
export class MenuComponent {
  private router = inject(Router);
  private partie = inject(PartieService);
  protected params = inject(ParametresService);
  protected boitier = inject(BoitierService);

  protected erreur = signal('');
  protected parametresOuverts = signal(false);
  protected enCours = computed(() => this.partie.partie()?.statut === 'en_cours');

  constructor() {
    this.partie.init().catch(() =>
      this.erreur.set('Impossible de joindre le back. Est-il lancé ?'));
  }

  async nouvellePartie() {
    if (this.enCours() && !confirm('Une partie est en cours. La recommencer depuis le début ?')) return;
    try {
      await this.partie.nouvelle();
      this.router.navigate(['/jeu']);
    } catch {
      this.erreur.set('Impossible de lancer la partie.');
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
