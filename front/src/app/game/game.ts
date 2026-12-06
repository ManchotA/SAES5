import { Component, ElementRef, NgZone, OnDestroy, AfterViewInit, ViewChild, inject } from '@angular/core';
import { Router } from '@angular/router';
import Phaser from 'phaser';
import { gameConfig } from './game.config';
import { ApiService } from '../services/api.service';
import { PartieService } from '../services/partie.service';
import { ParametresService } from '../services/parametres.service';

@Component({
  selector: 'app-game',
  standalone: true,
  template: `
    <div class="game-container">
      @if (parametres.valeurs().afficherChrono && partie.partie()) {
        <header class="hud-bar">
          <div class="hud-left">
            <span class="badge" [class.connected]="partie.boitierConnecte()" [class.disconnected]="!partie.boitierConnecte()">
              Boîtier: {{ partie.boitierConnecte() ? 'Connecté' : 'Déconnecté' }}
            </span>
            <span class="statut-partie">Statut : {{ partie.partie()?.statut }}</span>
          </div>
          <div class="hud-center">
            <span class="salles-resolues">Salles résolues : {{ partie.partie()?.salles_resolues?.length ?? 0 }}</span>
          </div>
          <div class="hud-right">
            <button class="menu-btn" (click)="retourMenu()">Menu</button>
          </div>
        </header>
      }
      @if (erreur) { <p class="erreur">{{ erreur }}</p> }
      <div #host class="game-host"></div>
    </div>
  `,
  styles: [`
    .game-container { position: relative; width: 100%; height: 100vh; overflow: hidden; background: #111; }
    .game-host { width: 100%; height: 100%; display: flex; justify-content: center; }
    .hud-bar {
      position: absolute; top: 0; left: 0; right: 0; z-index: 10;
      display: flex; justify-content: space-between; align-items: center;
      padding: 0.75rem 1.5rem; background: rgba(0, 0, 0, 0.75); color: #fff;
      font-family: sans-serif; backdrop-filter: blur(5px); border-bottom: 1px solid #333;
    }
    .hud-left, .hud-center, .hud-right { display: flex; align-items: center; gap: 1rem; }
    .badge { padding: 0.25rem 0.6rem; border-radius: 4px; font-size: 0.85rem; font-weight: bold; }
    .badge.connected { background: #2e7d32; color: #fff; }
    .badge.disconnected { background: #c62828; color: #fff; }
    .statut-partie, .salles-resolues { font-size: 0.95rem; color: #ddd; }
    .menu-btn {
      padding: 0.4rem 0.9rem; background: #3388ff; border: none; border-radius: 4px;
      color: white; font-weight: bold; cursor: pointer; transition: background 0.2s;
    }
    .menu-btn:hover { background: #2563eb; }
    .erreur { position: absolute; top: 4rem; left: 1rem; color: #f66; font-family: sans-serif; z-index: 20; }
  `],
})
export class GameComponent implements AfterViewInit, OnDestroy {
  @ViewChild('host', { static: true }) host!: ElementRef<HTMLDivElement>;

  private zone = inject(NgZone);
  private router = inject(Router);
  private api = inject(ApiService);
  protected partie = inject(PartieService);
  protected parametres = inject(ParametresService);
  private game?: Phaser.Game;
  private detruit = false;

  erreur = '';

  retourMenu() {
    this.router.navigate(['/']);
  }

  async ngAfterViewInit() {
    try {
      const salles = await this.api.getSalles();
      await this.partie.init();

      if (this.detruit) return;
      if (this.partie.partie()?.statut !== 'en_cours') {   // pas de partie : retour au menu
        this.router.navigate(['/']);
        return;
      }

      this.zone.runOutsideAngular(() => {
        this.game = new Phaser.Game({
          ...gameConfig,
          parent: this.host.nativeElement,
          callbacks: {
            preBoot: (game) => {
              game.registry.set('api', this.api);
              game.registry.set('partie', this.partie);
              game.registry.set('parametres', this.parametres);
              game.registry.set('salles', salles);
              game.registry.set('retourMenu', () => this.zone.run(() => this.router.navigate(['/'])));
            },
          },
        });
      });
    } catch (e) {
      console.error(e);
      this.erreur = 'Impossible de joindre le back. Est-il lancé ?';
    }
  }

  ngOnDestroy() {
    this.detruit = true;
    this.game?.destroy(true);
  }
}