// Échap pendant la partie : un petit panneau pour revenir au menu. Le chrono continue de
// tourner (c'est le back qui le tient) et la partie est gardée : « Continuer » la reprend.

import Phaser from 'phaser';
import { Controles } from './controles';
import { Ecran } from './ecran';
import { HAUTEUR, LARGEUR, texte } from './outils';

export class Pause {
  private ouverte = false;
  private readonly panneau: Phaser.GameObjects.Container;
  private readonly toucheMenu: Phaser.Input.Keyboard.Key;

  constructor(
    scene: Phaser.Scene,
    ecran: Ecran,
    private readonly controles: Controles,
    private readonly quitter: () => void,
  ) {
    this.toucheMenu = scene.input.keyboard!.addKey('M');
    const fond = scene.add.graphics();
    fond.fillStyle(0x000000, 0.65).fillRect(0, 0, LARGEUR, HAUTEUR);
    fond.fillStyle(0x15181b).fillRect(LARGEUR / 2 - 90, HAUTEUR / 2 - 34, 180, 68);
    fond.fillStyle(0xf2c94c).fillRect(LARGEUR / 2 - 90, HAUTEUR / 2 - 34, 180, 2);
    const lignes = texte(
      scene,
      LARGEUR / 2,
      HAUTEUR / 2 + 1,
      'M : retour au menu\nÉchap : reprendre\n\nLe chrono continue de tourner.',
      { taille: 8, couleur: '#cfd8dc', origine: [0.5, 0.5], aligne: 'center' },
    );
    this.panneau = scene.add.container(0, 0, [fond, lignes]).setDepth(110).setVisible(false);
    ecran.versHud(this.panneau);
  }

  /** À chaque image. Renvoie true si le panneau est ouvert : le jeu n'écoute alors plus le joueur. */
  maj(): boolean {
    if (this.controles.fermer()) {
      this.ouverte = !this.ouverte;
      this.panneau.setVisible(this.ouverte);
      return true;
    }
    if (this.ouverte && Phaser.Input.Keyboard.JustDown(this.toucheMenu)) this.quitter();
    return this.ouverte;
  }
}
