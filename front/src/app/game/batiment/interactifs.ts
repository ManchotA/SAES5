// Objets avec lesquels le joueur peut interagir : quand il est assez près, une bulle
// « E » s'affiche au-dessus de l'objet, avec juste son nom, et la touche E déclenche son
// action.

import Phaser from 'phaser';
import { LARGEUR, texte } from './outils';
import { SOL } from './salles/piece';

export interface Interactif {
  x: number;
  /** Hauteur de la bulle (au-dessus de l'objet). */
  y: number;
  /** Hauteur des pieds pour l'atteindre (le sol, ou une passerelle). */
  sol?: number;
  portee?: number;
  /** Nom de l'objet, ou null s'il n'y a rien à faire ici pour l'instant. */
  libelle: () => string | null;
  action: () => void;
}

export class Interactifs {
  private readonly liste: Interactif[] = [];
  private readonly bulle: Phaser.GameObjects.Container;
  private readonly texteBulle: Phaser.GameObjects.Text;
  private courant: Interactif | null = null;

  constructor(scene: Phaser.Scene) {
    const touche = scene.add.rectangle(0, 0, 9, 9, 0xf2c94c).setStrokeStyle(1, 0x1b1b1b);
    const lettre = texte(scene, 0, 0, 'E', { taille: 7, couleur: '#1b1b1b', origine: [0.5, 0.5] });
    this.texteBulle = texte(scene, 7, 0, '', { taille: 7, origine: [0, 0.5], fond: '#000000cc' });
    this.bulle = scene.add.container(0, 0, [touche, lettre, this.texteBulle]);
    this.bulle.setDepth(80).setVisible(false);
  }

  ajouter(interactif: Interactif): void {
    this.liste.push(interactif);
  }

  /** Cherche l'objet le plus proche du joueur et place la bulle au-dessus. */
  maj(x: number, y: number, gauche = 0): void {
    this.courant = null;
    let meilleure = Infinity;
    for (const objet of this.liste) {
      const distance = Math.abs(objet.x - x);
      if (Math.abs((objet.sol ?? SOL) - y) > 6) continue;
      if (distance > (objet.portee ?? 16) || distance >= meilleure) continue;
      if (objet.libelle() === null) continue;
      meilleure = distance;
      this.courant = objet;
    }
    if (!this.courant) {
      this.bulle.setVisible(false);
      return;
    }
    this.texteBulle.setText(this.courant.libelle() ?? '');
    const largeur = 12 + this.texteBulle.width;
    const min = gauche + 6;
    const max = gauche + LARGEUR - largeur - 2;
    const bord = Phaser.Math.Clamp(this.courant.x - largeur / 2, min, max);
    this.bulle.setPosition(bord + 4, this.courant.y).setVisible(true);
  }

  activer(): void {
    this.courant?.action();
  }

  get actif(): Interactif | null {
    return this.courant;
  }

  cacher(): void {
    this.courant = null;
    this.bulle.setVisible(false);
  }
}
