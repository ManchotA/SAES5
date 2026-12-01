// Étage 2, salle des générateurs : six générateurs en panne, à relancer un par un, de gauche
// à droite. Le voyant du générateur à relancer donne la couleur des circuits : fixe, il faut
// couper au boîtier tous les circuits de cette couleur ; clignotant (manche inversée), tous
// les autres. Une jauge au-dessus du terminal montre le temps qui reste. Aucun texte : tout
// se lit sur les machines, dans le noir.

import Phaser from 'phaser';
import { PLAFOND, SOL, dessinerCables, dessinerGravats, dessinerTuyau } from '../ambiance';
import { OMBRE } from '../obscurite';
import { couleur, nombre, versMs } from '../outils';
import { Decor, THEMES } from './types';

const LARGEUR_SALLE = 660;
const GENERATEURS = [112, 196, 280, 380, 464, 548];
const TERMINAL = 330;
const MARCHE = 0x3ddc84;

export function generateurs(): Decor {
  const theme = { ...THEMES.technique, accent: 0xffb74d };
  let voyants: Phaser.GameObjects.Rectangle[] = [];
  let etincelles: Phaser.GameObjects.Graphics | null = null;
  let jauge: Phaser.GameObjects.Rectangle | null = null;
  let finManche = 0;
  let debutManche = 0;
  let prochaineEtincelle = 0;

  return {
    theme,
    largeur: LARGEUR_SALLE,
    sortie: { x: 30, style: 'danger' },
    terminal: TERMINAL,
    documents: [{ id: 'rapport_panne', x: 630, support: 'feuille' }],

    dessiner({ scene, obscurite }) {
      const g = scene.add.graphics().setDepth(1);
      dessinerTuyau(g, 0, LARGEUR_SALLE, PLAFOND + 10, 0x6b5a3a, 5);
      dessinerCables(g, 0, LARGEUR_SALLE, PLAFOND + 24, 4);
      dessinerGravats(g, 330 - 60, 30, 2);

      // Les générateurs, leurs câbles et leur voyant
      voyants = GENERATEURS.map((x) => {
        g.lineStyle(2, 0x111111)
          .lineBetween(x - 8, PLAFOND + 30, x - 8, SOL - 66)
          .lineBetween(x + 8, PLAFOND + 30, x + 8, SOL - 66);
        g.fillStyle(0x455a64).fillRoundedRect(x - 22, SOL - 66, 44, 66, 6);
        g.fillStyle(0x37474f).fillRect(x - 18, SOL - 46, 36, 22);
        g.fillStyle(0x263238);
        for (let y = SOL - 43; y < SOL - 26; y += 3) g.fillRect(x - 16, y, 32, 1);
        g.fillStyle(0xbfc6cc).fillCircle(x, SOL - 56, 6);
        g.lineStyle(1, 0x263238).lineBetween(x, SOL - 56, x + 4, SOL - 59);
        g.fillStyle(0x111111).fillRect(x - 5, SOL - 76, 10, 7);
        return scene.add.rectangle(x, SOL - 72.5, 7, 4, 0x2b2e31).setDepth(OMBRE + 1);
      });

      // Jauge de temps au-dessus du terminal
      g.fillStyle(0x0b1016).fillRect(TERMINAL - 32, SOL - 92, 64, 8);
      jauge = scene.add
        .rectangle(TERMINAL - 30, SOL - 88, 60, 4, 0xffb74d)
        .setOrigin(0, 0.5)
        .setDepth(OMBRE + 1);
      obscurite.ajouterLumiere({ x: TERMINAL, y: SOL - 88, rayon: 22, force: 0.35 });

      etincelles = scene.add.graphics().setDepth(OMBRE + 1);
      finManche = 0;
    },

    maj({ scene, couleurs, resolue }, etat) {
      const reussies = resolue() ? GENERATEURS.length : nombre(etat?.['manches_reussies']);
      const clignote = Math.floor(scene.time.now / 260) % 2 === 0;

      voyants.forEach((voyant, i) => {
        if (i < reussies) voyant.setFillStyle(MARCHE).setVisible(true);
        else if (etat && i === reussies) {
          // Le générateur à relancer donne la couleur des circuits
          voyant.setFillStyle(couleur(couleurs, etat['cible']));
          voyant.setVisible(!etat['inverse'] || clignote);
        } else voyant.setFillStyle(0x2b2e31).setVisible(true);
      });

      if (etat) {
        const fin = versMs(etat['fin_manche_a']) ?? 0;
        if (fin !== finManche) {
          finManche = fin;
          debutManche = Date.now();
        }
        const reste = Phaser.Math.Clamp(
          (finManche - Date.now()) / Math.max(1, finManche - debutManche),
          0,
          1,
        );
        jauge?.setDisplaySize(60 * reste, 4).setFillStyle(reste < 0.3 ? 0xe53935 : 0xffb74d);
      } else {
        jauge?.setDisplaySize(resolue() ? 60 : 0, 4).setFillStyle(MARCHE);
      }

      // Étincelles des générateurs encore en panne
      if (scene.time.now > prochaineEtincelle) {
        prochaineEtincelle = scene.time.now + 140;
        etincelles?.clear();
        GENERATEURS.forEach((x, i) => {
          if (i < reussies || Math.random() < 0.6) return;
          const dx = (Math.random() - 0.5) * 30;
          etincelles?.lineStyle(1, 0xffeb3b).lineBetween(x + dx, SOL - 66, x + dx + 3, SOL - 72);
        });
      }
    },
  };
}
