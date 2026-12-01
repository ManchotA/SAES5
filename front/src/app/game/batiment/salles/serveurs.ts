// Étage 2, salle des serveurs : le Simon se joue sur le boîtier, et chaque manche réussie
// rallume une baie de serveurs. L'écran de supervision n'affiche que l'état des machines,
// comme un vrai écran : un signal qui défile pendant que le boîtier montre la suite, puis
// autant de cases vides que de signaux attendus.

import Phaser from 'phaser';
import { OMBRE } from '../obscurite';
import { nombre, texte } from '../outils';
import { PLAFOND, SOL } from './piece';
import { Decor, THEMES } from './types';

const BAIES = [96, 148, 200, 252, 304];

export function serveurs(): Decor {
  let voyants: Phaser.GameObjects.Graphics | null = null;
  let message: Phaser.GameObjects.Text | null = null;
  let prochaine = 0;

  return {
    theme: { ...THEMES.technique, mur: 0x232a35, murBas: 0x1c222b, accent: 0x66bb6a },
    sortie: { x: 452, style: 'blindee' },
    terminal: 398,
    documents: [{ id: 'procedure', x: 44, support: 'feuille' }],

    dessiner({ scene }) {
      const g = scene.add.graphics().setDepth(1);

      // Chemin de câbles au plafond
      g.fillStyle(0x37474f).fillRect(60, PLAFOND + 6, 280, 5);
      g.lineStyle(1, 0x111111);
      for (const x of BAIES)
        g.lineBetween(x - 6, PLAFOND + 11, x - 6, 118).lineBetween(x + 6, PLAFOND + 11, x + 6, 118);

      // Les baies de serveurs
      for (const x of BAIES) {
        g.fillStyle(0x161b22).fillRect(x - 20, 118, 40, SOL - 118);
        g.fillStyle(0x263238).fillRect(x - 20, 118, 40, 4);
        g.fillStyle(0x0d1117);
        for (let y = 124; y < SOL - 4; y += 9) g.fillRect(x - 17, y, 34, 7);
      }

      // Écran de supervision
      g.fillStyle(0x0d1117).fillRect(130, 54, 140, 34);
      g.lineStyle(2, 0x37474f).strokeRect(130, 54, 140, 34);
      message = texte(scene, 200, 71, 'HORS LIGNE', {
        taille: 8,
        couleur: '#66bb6a',
        origine: [0.5, 0.5],
      })
        .setDepth(OMBRE + 2)
        .setData('emissif', true);

      voyants = scene.add.graphics().setDepth(OMBRE + 1);
      prochaine = 0;
    },

    maj({ scene, resolue }, etat) {
      const relancees = resolue() ? BAIES.length : nombre(etat?.['manches_reussies']);
      const phase = etat?.['phase'];
      if (resolue()) message?.setText('EN LIGNE');
      else if (!etat) message?.setText('HORS LIGNE');
      else if (phase === 'saisie') message?.setText('_ '.repeat(nombre(etat['longueur'])).trim());
      else message?.setText('>'.repeat(1 + (Math.floor(scene.time.now / 250) % 4)).padEnd(4, ' '));

      if (scene.time.now < prochaine) return;
      prochaine = scene.time.now + 160;
      voyants?.clear();
      BAIES.forEach((x, baie) => {
        for (let rangee = 0; rangee < 11; rangee++) {
          for (let colonne = 0; colonne < 3; colonne++) {
            let teinte = 0x3b1414;
            if (baie < relancees) teinte = Math.random() < 0.8 ? 0x66bb6a : 0x1b5e20;
            else if (etat && baie === relancees) teinte = Math.random() < 0.5 ? 0xffb300 : 0x4a3500;
            voyants?.fillStyle(teinte).fillRect(x - 13 + colonne * 10, 126 + rangee * 9, 4, 2);
          }
        }
      });
    },
  };
}
