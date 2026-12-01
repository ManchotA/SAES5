// Fenêtre de lecture des documents (notes, carnets, fiches) et des textes d'histoire.

import Phaser from 'phaser';
import { Ecran } from './ecran';
import { HAUTEUR, LARGEUR, texte } from './outils';

export class Lecteur {
  ouvert = false;
  private readonly groupe: Phaser.GameObjects.Container;
  private readonly titre: Phaser.GameObjects.Text;
  private readonly corps: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, ecran: Ecran) {
    const voile = scene.add.rectangle(0, 0, LARGEUR, HAUTEUR, 0x000000, 0.65).setOrigin(0);
    const feuille = scene.add
      .rectangle(LARGEUR / 2, HAUTEUR / 2, 400, 236, 0xf1e9d2)
      .setStrokeStyle(2, 0x8a7a5a);
    const bande = scene.add.rectangle(LARGEUR / 2, 40, 380, 1, 0xc9b98f);
    this.titre = texte(scene, LARGEUR / 2, 29, '', {
      taille: 10,
      couleur: '#3b2f1e',
      origine: [0.5, 0.5],
    });
    this.corps = texte(scene, 54, 48, '', { taille: 8, couleur: '#2b2418', largeur: 372 });
    const aide = texte(scene, LARGEUR / 2, HAUTEUR - 22, 'E ou Échap : fermer', {
      taille: 7,
      couleur: '#7a6a4a',
      origine: [0.5, 1],
    });
    this.groupe = scene.add.container(0, 0, [voile, feuille, bande, this.titre, this.corps, aide]);
    this.groupe.setDepth(100).setVisible(false);
    ecran.versHud(this.groupe);
  }

  ouvrir(titre: string, contenu: string): void {
    this.titre.setText(titre);
    this.corps.setText(contenu);
    this.groupe.setVisible(true);
    this.ouvert = true;
  }

  fermer(): void {
    this.groupe.setVisible(false);
    this.ouvert = false;
  }
}
