// Rez-de-chaussée : le poste de sécurité, où l'on apprend à se servir du boîtier.

import Phaser from 'phaser';
import { texte } from '../outils';
import { PLAFOND, SOL } from './piece';
import { Decor, THEMES } from './types';

export function tuto(): Decor {
  let plante: Phaser.GameObjects.Graphics | null = null;

  return {
    theme: THEMES.securite,
    sortie: { x: 452, style: 'vitree' },
    terminal: 220,
    documents: [
      { id: 'note_securite', x: 92, support: 'affiche' },
      { id: 'registre', x: 330, support: 'livre' },
    ],

    dessiner({ scene }) {
      const g = scene.add.graphics().setDepth(1);

      // Enseigne
      g.fillStyle(0x1f2937).fillRect(120, PLAFOND + 6, 240, 18);
      texte(scene, 240, PLAFOND + 15, 'LE COMPLEXE · POSTE DE SÉCURITÉ', {
        taille: 9,
        couleur: '#f2c94c',
        origine: [0.5, 0.5],
      }).setDepth(2);

      // Panneau de liège derrière la note
      g.fillStyle(0x8d6e63).fillRect(58, SOL - 126, 68, 56);
      g.fillStyle(0x5d4037)
        .fillRect(58, SOL - 126, 68, 2)
        .fillRect(58, SOL - 72, 68, 2);
      g.fillStyle(0xfff59d).fillRect(112, SOL - 118, 8, 8);
      g.fillStyle(0x90caf9).fillRect(64, SOL - 84, 9, 7);

      // Écrans de surveillance, dont un affiche le plan du bâtiment
      for (const x of [180, 220, 260]) {
        g.fillStyle(0x111827).fillRect(x - 18, 60, 36, 28);
        g.fillStyle(x === 220 ? 0x0b2a22 : 0x1f2933).fillRect(x - 16, 62, 32, 24);
      }
      g.fillStyle(0x4b5563);
      for (let y = 63; y < 86; y += 3) {
        g.fillRect(166, y, 28, 1);
        g.fillRect(246, y, 28, 1);
      }
      const plan = scene.add.graphics().setDepth(2);
      plan.lineStyle(1, 0x8bd36f);
      for (let n = 0; n < 3; n++) plan.strokeRect(210, 70 + n * 5, 20, 5);
      plan.fillStyle(0xf2c94c).fillTriangle(220, 63, 216, 68, 224, 68);
      texte(scene, 220, 92, 'Plan : sortie par le toit', {
        taille: 7,
        couleur: '#9aa0a6',
        origine: [0.5, 0],
      }).setDepth(2);

      // Casiers
      g.fillStyle(0x546e7a).fillRect(374, SOL - 74, 48, 74);
      g.fillStyle(0x455a64).fillRect(397, SOL - 74, 2, 74);
      g.fillStyle(0x37474f);
      for (const x of [380, 403])
        for (let y = SOL - 68; y < SOL - 58; y += 3) g.fillRect(x, y, 12, 1);

      // Caméra au plafond
      g.fillStyle(0x263238)
        .fillRect(30, PLAFOND, 3, 7)
        .fillRect(25, PLAFOND + 7, 14, 6);
      g.fillStyle(0xe53935).fillCircle(27, PLAFOND + 10, 1);

      // Plante desséchée
      g.fillStyle(0x795548).fillRect(144, SOL - 14, 14, 14);
      g.lineStyle(1, 0x8d7b68);
      g.lineBetween(151, SOL - 14, 146, SOL - 30).lineBetween(151, SOL - 14, 156, SOL - 27);
      plante = scene.add.graphics().setDepth(2).setVisible(false);
      plante.fillStyle(0x66bb6a);
      for (const [dx, dy] of [
        [-5, -28],
        [5, -25],
        [0, -33],
        [-3, -20],
        [4, -18],
      ]) {
        plante.fillEllipse(151 + dx, SOL + dy, 7, 4);
      }
    },

    restaurer() {
      plante?.setVisible(true);
    },
  };
}
