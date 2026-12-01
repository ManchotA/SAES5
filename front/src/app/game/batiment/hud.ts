// Interface à l'écran : le chrono (si activé dans les paramètres), un message en bas
// pour les rares cas où le jeu doit dire quelque chose, et une alerte si le boîtier est
// déconnecté (utile à l'équipe pendant l'exposition).

import Phaser from 'phaser';
import { Ecran } from './ecran';
import { HAUTEUR, LARGEUR, minutes, texte, versMs } from './outils';
import { Services } from './services';

export class Hud {
  private readonly chrono: Phaser.GameObjects.Text;
  private readonly message: Phaser.GameObjects.Text;
  private readonly alerte: Phaser.GameObjects.Text;
  private finMessage = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly s: Services,
    ecran: Ecran,
  ) {
    this.chrono = texte(scene, LARGEUR / 2, 4, '', {
      taille: 9,
      couleur: '#ffd54f',
      origine: [0.5, 0],
      fond: '#00000088',
    });
    this.message = texte(scene, LARGEUR / 2, HAUTEUR - 6, '', {
      taille: 8,
      origine: [0.5, 1],
      aligne: 'center',
      largeur: 440,
      fond: '#000000cc',
    });
    this.alerte = texte(scene, 6, 4, 'Boîtier déconnecté', {
      taille: 7,
      couleur: '#ff6b6b',
      fond: '#00000088',
    });
    for (const objet of [this.chrono, this.message, this.alerte]) objet.setDepth(90);
    ecran.versHud(this.chrono, this.message, this.alerte);
    this.message.setVisible(false);
    this.alerte.setVisible(false);
  }

  /** Affiche un message en bas de l'écran pendant `duree` millisecondes. */
  dire(contenu: string, duree = 3500): void {
    this.message.setText(contenu).setVisible(true);
    this.finMessage = this.scene.time.now + duree;
  }

  maj(): void {
    const fin = versMs(this.s.partie.partie()?.fin_a);
    const visible = fin !== null && this.s.parametres.valeurs().afficherChrono;
    this.chrono.setVisible(visible);
    if (visible) this.chrono.setText(minutes(fin - Date.now()));
    this.alerte.setVisible(!this.s.partie.boitierConnecte());
    if (this.scene.time.now > this.finMessage) this.message.setVisible(false);
  }
}
