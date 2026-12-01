// Première scène : charge la palette de couleurs du back, puis reprend là où le joueur
// était (dans une salle, ou à sa place dans le bâtiment). Vérifie aussi si les codes de
// triche sont disponibles (en développement seulement).

import Phaser from 'phaser';
import { preparerEcran } from './ecran';
import { HAUTEUR, LARGEUR, texte } from './outils';
import { lirePosition } from './plan';
import { services } from './services';
import { detecterTriche } from './triche';

export class SceneDepart extends Phaser.Scene {
  constructor() {
    super('Depart');
  }

  create(): void {
    preparerEcran(this);
    texte(this, LARGEUR / 2, HAUTEUR / 2, 'Chargement…', { origine: [0.5, 0.5] });
    void this.demarrer();
  }

  private async demarrer(): Promise<void> {
    try {
      const reponse = await fetch('/api/couleurs');
      if (reponse.ok) this.registry.set('couleurs', await reponse.json());
    } catch {
      /* sans palette, les couleurs s'affichent en gris */
    }
    this.registry.set('triche', await detecterTriche());
    const s = services(this);
    const salle = s.salles.find((x) => x.id === s.partie.salleCourante());
    const ouverts = s.partie.partie()?.etages_ouverts ?? [];
    if (salle && ouverts.includes(salle.etage)) this.scene.start('Salle', { salleId: salle.id });
    else this.scene.start('Etage', lirePosition());
  }
}
