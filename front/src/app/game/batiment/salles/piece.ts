// Éléments communs à toutes les salles : la pièce (murs de béton, sol, plafond), le
// terminal, les supports de documents et la saleté qui disparaît quand la salle est
// restaurée.

import Phaser from 'phaser';
import { PLAFOND, SOL, dessinerMurs } from '../ambiance';
import { OMBRE } from '../obscurite';
import { hasardStable, nuance } from '../outils';
import { Support, Theme } from './types';

export { PLAFOND, SOL };

export function dessinerPiece(
  scene: Phaser.Scene,
  theme: Theme,
  largeur: number,
  graine = 1,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(0);
  dessinerMurs(g, largeur, theme, graine);
  return g;
}

/** Console du terminal. Renvoie l'écran, qui brille dans le noir. */
export function dessinerTerminal(scene: Phaser.Scene, x: number): Phaser.GameObjects.Rectangle {
  const g = scene.add.graphics().setDepth(3);
  g.fillStyle(0x37474f).fillRect(x - 12, SOL - 30, 24, 30);
  g.fillStyle(0x263238).fillRect(x - 14, SOL - 32, 28, 4);
  g.fillStyle(0x455a64).fillRect(x - 10, SOL - 52, 20, 20);
  g.fillStyle(0x1c2328).fillRect(x - 3, SOL - 32, 6, 2);
  g.fillStyle(0x90a4ae);
  for (let i = 0; i < 5; i++) g.fillRect(x - 9 + i * 4, SOL - 26, 3, 2);
  return scene.add.rectangle(x, SOL - 42, 16, 14, 0x263238).setDepth(OMBRE + 1);
}

/** Support d'un document. Renvoie la hauteur où placer la bulle « E ». */
export function dessinerSupport(
  scene: Phaser.Scene,
  support: Support,
  x: number,
  sol = SOL,
): number {
  const g = scene.add.graphics().setDepth(3);
  switch (support) {
    case 'feuille':
      g.fillStyle(0xd9d6cc).fillRect(x - 6, sol - 92, 12, 15);
      g.fillStyle(0x8e8a80);
      for (let y = sol - 89; y < sol - 80; y += 3) g.fillRect(x - 4, y, 8, 1);
      g.fillStyle(0xb71c1c).fillCircle(x, sol - 92, 1.5);
      return sol - 102;
    case 'affiche':
      g.fillStyle(0x5d4037).fillRect(x - 15, sol - 112, 30, 34);
      g.fillStyle(0xd8cf8a).fillRect(x - 11, sol - 108, 14, 14);
      g.fillStyle(0xd9d6cc).fillRect(x - 1, sol - 104, 11, 15);
      g.fillStyle(0x8e8a80);
      for (let y = sol - 101; y < sol - 92; y += 3) g.fillRect(x + 1, y, 7, 1);
      return sol - 122;
    case 'livre':
      g.fillStyle(0x4e3b30).fillRect(x - 12, sol - 22, 24, 3);
      g.fillStyle(0x3e2e25).fillRect(x - 10, sol - 19, 2, 19);
      g.fillStyle(0x3e2e25).fillRect(x + 8, sol - 19, 2, 19);
      g.fillStyle(0x6e2424).fillRect(x - 7, sol - 26, 14, 4);
      g.fillStyle(0xd9d6cc).fillRect(x - 6, sol - 25, 12, 1);
      return sol - 36;
    case 'pupitre':
      g.fillStyle(0x4e3b30).fillRect(x - 2, sol - 24, 4, 24);
      g.fillStyle(0x4e3b30).fillRect(x - 7, sol - 2, 14, 2);
      g.fillStyle(0x5d4037).fillTriangle(x - 9, sol - 24, x + 9, sol - 30, x + 9, sol - 24);
      g.fillStyle(0xd9d6cc).fillRect(x - 6, sol - 31, 10, 6);
      return sol - 42;
  }
}

/** Saleté posée sur la salle : un voile et des taches, qui s'effacent à la restauration. */
export function creerPollution(
  scene: Phaser.Scene,
  teinte: number,
  largeur: number,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(8);
  g.fillStyle(teinte, 0.3).fillRect(0, PLAFOND, largeur, SOL - PLAFOND + 6);
  for (let i = 0; i < (26 * largeur) / 480; i++) {
    const x = hasardStable(i + 1) * largeur;
    const surLeSol = i % 2 === 0;
    const y = surLeSol ? SOL - 2 + hasardStable(i + 50) * 6 : PLAFOND + hasardStable(i + 90) * 150;
    const taille = 4 + hasardStable(i + 7) * (surLeSol ? 10 : 6);
    g.fillStyle(nuance(teinte, 0.6), surLeSol ? 0.75 : 0.35);
    g.fillEllipse(x, y, taille * 2, taille * (surLeSol ? 0.7 : 1.2));
  }
  return g;
}
