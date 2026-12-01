// Commandes du joueur : flèches ou Q/D pour marcher, flèches haut/bas ou Z/S pour les
// échelles et les escaliers, E (ou Entrée) pour interagir, Échap pour fermer.
// Les chiffres restent libres pour le boîtier virtuel.

import Phaser from 'phaser';

type Touche = Phaser.Input.Keyboard.Key;

export class Controles {
  private readonly gauche: Touche[];
  private readonly droite: Touche[];
  private readonly haut: Touche[];
  private readonly bas: Touche[];
  private readonly action: Touche[];
  private readonly echap: Touche;

  constructor(scene: Phaser.Scene) {
    const clavier = scene.input.keyboard!;
    this.gauche = [clavier.addKey('LEFT'), clavier.addKey('Q')];
    this.droite = [clavier.addKey('RIGHT'), clavier.addKey('D')];
    this.haut = [clavier.addKey('UP'), clavier.addKey('Z')];
    this.bas = [clavier.addKey('DOWN'), clavier.addKey('S')];
    this.action = [clavier.addKey('E'), clavier.addKey('ENTER')];
    this.echap = clavier.addKey('ESC');
  }

  /** -1 vers la gauche, 1 vers la droite, 0 à l'arrêt. */
  get direction(): number {
    return Controles.axe(this.gauche, this.droite);
  }

  /** -1 vers le haut, 1 vers le bas, 0 sinon. */
  get vertical(): number {
    return Controles.axe(this.haut, this.bas);
  }

  /** Haut ou bas vient d'être enfoncé : -1, 1, ou 0. */
  verticalAppuye(): number {
    const juste = (touches: Touche[]) =>
      touches.some((touche) => Phaser.Input.Keyboard.JustDown(touche));
    return (juste(this.bas) ? 1 : 0) - (juste(this.haut) ? 1 : 0);
  }

  interagir(): boolean {
    return this.action.some((touche) => Phaser.Input.Keyboard.JustDown(touche));
  }

  fermer(): boolean {
    return Phaser.Input.Keyboard.JustDown(this.echap);
  }

  private static axe(moins: Touche[], plus: Touche[]): number {
    const enfoncee = (touches: Touche[]) => touches.some((touche) => touche.isDown);
    return (enfoncee(plus) ? 1 : 0) - (enfoncee(moins) ? 1 : 0);
  }
}
