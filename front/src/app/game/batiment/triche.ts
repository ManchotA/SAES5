// Codes de triche, seulement en développement (dev.bat) : le back n'ouvre les routes
// /api/triche qu'en mode développement, et ce menu n'existe que si elles répondent.
// La touche ² (` sur un clavier QWERTY) ouvre le menu, puis une lettre choisit l'action.

import Phaser from 'phaser';
import { SallePublique } from '../../services/models';
import { Ecran } from './ecran';
import { HAUTEUR, LARGEUR, texte } from './outils';
import { Services } from './services';

export interface ContexteTriche {
  /** Salle où se trouve le joueur, s'il est dans une salle. */
  salle?: string;
  /** Étage où se trouve le joueur. */
  etage: number;
  /** Couper ou remettre l'obscurité. */
  basculerLumiere: () => void;
  /** Aller dans une salle, ou sur le toit (null). */
  aller: (salle: SallePublique | null) => void;
}

const DESTINATIONS = 'ABCDFGHIJK';

/** Vérifie une fois, au départ, que les codes de triche sont disponibles. */
export async function detecterTriche(): Promise<boolean> {
  try {
    return (await fetch('/api/triche')).ok;
  } catch {
    return false;
  }
}

export class Triche {
  ouvert = false;
  private readonly panneau?: Phaser.GameObjects.Container;
  private readonly salles: SallePublique[];

  constructor(
    scene: Phaser.Scene,
    ecran: Ecran,
    private readonly s: Services,
    private readonly contexte: ContexteTriche,
  ) {
    this.salles = s.salles.filter((salle) => salle.etage !== 4).slice(0, DESTINATIONS.length);
    if (!scene.registry.get('triche')) return;

    const lignes = [
      'TRICHE (développement)',
      '',
      'R  Résoudre cette salle',
      "O  Ouvrir l'étage du dessus",
      'T  Chrono remis à zéro',
      'L  Lumière / obscurité',
      'V  Gagner la partie',
      '',
      ...this.salles.map((salle, i) => `${DESTINATIONS[i]}  ${salle.nom}`),
      'Y  Le toit',
      '',
      '²  Fermer',
    ];
    const fond = scene.add.graphics();
    fond.fillStyle(0x000000, 0.85).fillRect(LARGEUR - 176, 6, 170, HAUTEUR - 12);
    fond.lineStyle(1, 0xff5252).strokeRect(LARGEUR - 176, 6, 170, HAUTEUR - 12);
    const liste = texte(scene, LARGEUR - 168, 12, lignes.join('\n'), {
      taille: 7,
      couleur: '#ffcdd2',
    });
    this.panneau = scene.add.container(0, 0, [fond, liste]).setDepth(120).setVisible(false);
    ecran.versHud(this.panneau);

    const surTouche = (evenement: KeyboardEvent) => this.touche(evenement);
    scene.input.keyboard?.on('keydown', surTouche);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.input.keyboard?.off('keydown', surTouche),
    );
  }

  private touche(evenement: KeyboardEvent): void {
    if (evenement.code === 'Backquote') {
      this.ouvert = !this.ouvert;
      this.panneau?.setVisible(this.ouvert);
      return;
    }
    if (!this.ouvert) return;
    const lettre = evenement.key.toUpperCase();
    const fermer = () => {
      this.ouvert = false;
      this.panneau?.setVisible(false);
    };
    const destination = DESTINATIONS.indexOf(lettre);
    if (lettre === 'ESCAPE') fermer();
    else if (lettre === 'R' && this.contexte.salle) this.appeler(`resoudre/${this.contexte.salle}`);
    else if (lettre === 'O') this.appeler(`ouvrir/${this.etageSuivant()}`);
    else if (lettre === 'T') this.appeler('temps');
    else if (lettre === 'L') this.contexte.basculerLumiere();
    else if (lettre === 'V') this.gagner();
    else if (lettre === 'Y') this.allerAuToit();
    else if (destination >= 0 && destination < this.salles.length) {
      const salle = this.salles[destination];
      fermer();
      void this.appeler(`ouvrir/${salle.etage}`).then(() => this.contexte.aller(salle));
    }
  }

  private etageSuivant(): number {
    const etages = [...new Set(this.s.salles.map((salle) => salle.etage))].sort((a, b) => a - b);
    return etages.find((etage) => etage > this.contexte.etage) ?? this.contexte.etage;
  }

  private gagner(): void {
    const finale = this.s.salles.find((salle) => salle.etage === 4);
    if (finale) void this.appeler(`resoudre/${finale.id}`);
  }

  private allerAuToit(): void {
    this.ouvert = false;
    this.panneau?.setVisible(false);
    void this.appeler('ouvrir/4').then(() => this.contexte.aller(null));
  }

  private async appeler(action: string): Promise<void> {
    try {
      await fetch(`/api/triche/${action}`, { method: 'POST' });
      await this.s.partie.rafraichir();
    } catch {
      /* back injoignable : rien à faire */
    }
  }
}
