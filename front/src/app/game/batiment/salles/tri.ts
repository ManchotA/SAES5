// Étage 2, salle de tri : les déchets tombent de la trémie et défilent sur le tapis, de plus
// en plus vite ; le joueur appuie sur la couleur de la bonne poubelle avant leur chute.
// Les poubelles n'ont plus d'étiquette : les consignes sont sur une affiche, à l'autre bout
// de la salle, dans le noir. Une erreur fait reculer le compteur (paramètre « penalite »).
// La saleté de la salle disparaît à mesure que les déchets sont triés.
// Indices : { "consignes": { "canette": "jaune", "bocal": "vert", ... } }

import Phaser from 'phaser';
import { PLAFOND, SOL, dessinerGravats, dessinerTuyau, poserNeon } from '../ambiance';
import { OMBRE } from '../obscurite';
import { couleur, hasardStable, nombre, nuance, texte, versMs } from '../outils';
import { Decor, THEMES } from './types';

type Graphics = Phaser.GameObjects.Graphics;

const LARGEUR_SALLE = 820;
const DEBUT = 440;
const FIN = 700;
const Y_TAPIS = 150;

/** Dessine un déchet centré en (0, 0) dans `g`. */
export function dessinerDechet(g: Graphics, type: string, e = 1): void {
  switch (type) {
    case 'bouteille_plastique':
      g.fillStyle(0xcfe8f3, 0.9).fillRect(-3 * e, -6 * e, 6 * e, 11 * e);
      g.fillStyle(0x29b6f6).fillRect(-3 * e, -2 * e, 6 * e, 3 * e);
      g.fillStyle(0xcfe8f3).fillRect(-1.5 * e, -8 * e, 3 * e, 2 * e);
      g.fillStyle(0x1e88e5).fillRect(-1.5 * e, -9 * e, 3 * e, 1 * e);
      break;
    case 'canette':
      g.fillStyle(0xc62828).fillRect(-3 * e, -5 * e, 6 * e, 10 * e);
      g.fillStyle(0xbdbdbd)
        .fillRect(-3 * e, -6 * e, 6 * e, 1 * e)
        .fillRect(-3 * e, 5 * e, 6 * e, 1 * e);
      g.fillStyle(0xffffff, 0.6).fillRect(-1 * e, -3 * e, 1 * e, 6 * e);
      break;
    case 'pot_yaourt':
      g.fillStyle(0xf5f5f5).fillTriangle(-4 * e, -3 * e, 4 * e, -3 * e, 3 * e, 4 * e);
      g.fillTriangle(-4 * e, -3 * e, 3 * e, 4 * e, -3 * e, 4 * e);
      g.fillStyle(0x90caf9).fillRect(-4.5 * e, -4 * e, 9 * e, 1.5 * e);
      break;
    case 'journal':
      g.fillStyle(0xd7d2c8).fillRect(-5 * e, -4 * e, 10 * e, 8 * e);
      g.fillStyle(0x6d6a64);
      for (let y = -3; y < 3; y += 1.6) g.fillRect(-4 * e, y * e, 8 * e, 0.6 * e);
      break;
    case 'carton':
      g.fillStyle(0xa1744a).fillRect(-5 * e, -4 * e, 10 * e, 8 * e);
      g.fillStyle(0x7b5534).fillRect(-5 * e, -1 * e, 10 * e, 1 * e);
      g.fillStyle(0xd7b98e).fillRect(-1 * e, -4 * e, 2 * e, 8 * e);
      break;
    case 'bouteille_verre':
      g.fillStyle(0x2e7d32, 0.9).fillRect(-3 * e, -4 * e, 6 * e, 10 * e);
      g.fillStyle(0x2e7d32, 0.9).fillRect(-1.2 * e, -9 * e, 2.4 * e, 5 * e);
      g.fillStyle(0xffffff, 0.45).fillRect(-2 * e, -2 * e, 1 * e, 6 * e);
      break;
    case 'bocal':
      g.fillStyle(0xb3d9cf, 0.7).fillRoundedRect(-4 * e, -4 * e, 8 * e, 9 * e, 1.5 * e);
      g.fillStyle(0x9e9e9e).fillRect(-4 * e, -6 * e, 8 * e, 2 * e);
      g.fillStyle(0xffffff, 0.5).fillRect(-3 * e, -2 * e, 1 * e, 5 * e);
      break;
    case 'pile':
      g.fillStyle(0x212121).fillRect(-2.5 * e, -5 * e, 5 * e, 10 * e);
      g.fillStyle(0xb87333).fillRect(-2.5 * e, -5 * e, 5 * e, 4 * e);
      g.fillStyle(0xbdbdbd).fillRect(-1 * e, -6.5 * e, 2 * e, 1.5 * e);
      break;
    case 'ampoule':
      g.fillStyle(0xfff3b0, 0.9).fillCircle(0, -2 * e, 4 * e);
      g.fillStyle(0x9e9e9e).fillRect(-2 * e, 2 * e, 4 * e, 4 * e);
      g.fillStyle(0x616161).fillRect(-2 * e, 3 * e, 4 * e, 1 * e);
      break;
    default:
      g.fillStyle(0x9e9e9e).fillRect(-4 * e, -4 * e, 8 * e, 8 * e);
  }
}

/** Affiche des consignes : une colonne par poubelle, avec les déchets qui y vont. */
function dessinerAffiche(
  scene: Phaser.Scene,
  consignes: [string, string][],
  couleurs: Record<string, [number, number, number]>,
  x: number,
): void {
  const bacs = [...new Set(consignes.map(([, teinte]) => teinte))];
  const largeur = bacs.length * 30 + 10;
  const g = scene.add.graphics().setDepth(2);
  g.fillStyle(0xe8e3d3).fillRect(x, PLAFOND + 40, largeur, 112);
  g.fillStyle(0xb7ae95).fillRect(x, PLAFOND + 40, largeur, 2);
  texte(scene, x + largeur / 2, PLAFOND + 50, 'CONSIGNES DE TRI', {
    taille: 6,
    couleur: '#2b2b2b',
    origine: [0.5, 0.5],
  }).setDepth(3);
  bacs.forEach((teinte, i) => {
    const cx = x + 20 + i * 30;
    g.fillStyle(couleur(couleurs, teinte)).fillRect(cx - 12, PLAFOND + 58, 24, 6);
    consignes
      .filter(([, t]) => t === teinte)
      .forEach(([type], rang) => {
        const icone = scene.add.graphics({ x: cx, y: PLAFOND + 76 + rang * 24 }).setDepth(3);
        dessinerDechet(icone, type, 1);
      });
  });
}

export function tri(): Decor {
  let objet: Graphics | null = null;
  let numero = 0;
  let type = '';
  let debut = 0;
  let fin = 0;
  let triesAvant = 0;
  let compteur: Phaser.GameObjects.Text | null = null;
  let taches: Phaser.GameObjects.Ellipse[] = [];
  const poubelles: Record<string, number> = {};

  return {
    theme: THEMES.technique,
    largeur: LARGEUR_SALLE,
    sortie: { x: 40, style: 'coulissante' },
    terminal: 760,
    documents: [
      { id: 'mode_emploi', x: 786, support: 'feuille' },
      { id: 'sensibilisation', x: 290, support: 'affiche' },
    ],

    dessiner({ scene, salle, couleurs, obscurite }) {
      const g = scene.add.graphics().setDepth(1);
      dessinerTuyau(g, 0, LARGEUR_SALLE, PLAFOND + 12, 0x5d6b73, 6);
      dessinerGravats(g, 360, 50, 6);
      poserNeon(scene, obscurite, 180, 'casse', 3);

      // Lampe de travail au-dessus du tapis
      g.fillStyle(0x2b2f33).fillRect(568, PLAFOND, 2, 48);
      g.fillStyle(0x37474f).fillTriangle(556, PLAFOND + 56, 582, PLAFOND + 56, 569, PLAFOND + 46);
      scene.add.rectangle(569, PLAFOND + 57, 14, 2, 0xfff3c4).setDepth(OMBRE + 1);
      obscurite.ajouterLumiere({
        x: 569,
        y: Y_TAPIS + 10,
        rayon: 120,
        force: 0.85,
        etirement: 0.8,
      });

      // Trémie d'où tombent les déchets, puis le tapis roulant
      g.fillStyle(0x546e7a)
        .fillTriangle(DEBUT - 28, 96, DEBUT + 20, 96, DEBUT + 2, 140)
        .fillTriangle(DEBUT - 28, 96, DEBUT - 16, 140, DEBUT + 2, 140);
      g.fillStyle(0x37474f).fillRect(DEBUT - 6, Y_TAPIS, FIN - DEBUT + 12, 9);
      g.fillStyle(0x263238);
      for (let x = DEBUT; x <= FIN; x += 18) g.fillCircle(x, Y_TAPIS + 4.5, 3.5);
      g.fillStyle(0x455a64);
      for (const x of [DEBUT + 10, (DEBUT + FIN) / 2, FIN - 10]) {
        g.fillRect(x - 2, Y_TAPIS + 9, 4, SOL - Y_TAPIS - 9);
      }

      // Consignes au mur, loin du tapis ; poubelles sans étiquette sous le tapis
      const brutes = salle.indices?.['consignes'];
      const consignes = (brutes && typeof brutes === 'object' ? Object.entries(brutes) : []).filter(
        (entree): entree is [string, string] => typeof entree[1] === 'string',
      );
      dessinerAffiche(scene, consignes, couleurs, 96);
      const bacs = [...new Set(consignes.map(([, teinte]) => teinte))];
      bacs.slice(0, 4).forEach((teinte, i) => {
        const x = DEBUT + 40 + i * 62;
        consignes.filter(([, t]) => t === teinte).forEach(([nom]) => (poubelles[nom] = x));
        const c = nuance(couleur(couleurs, teinte), 0.8);
        g.fillStyle(nuance(c, 0.6)).fillRect(x - 19, SOL - 34, 38, 4);
        g.fillStyle(c).fillRect(x - 17, SOL - 30, 34, 30);
        g.fillStyle(nuance(c, 0.7)).fillRect(x - 17, SOL - 6, 34, 6);
        g.fillStyle(0x3e3a2f, 0.5).fillRect(x - 10, SOL - 22, 14, 9);
      });

      // Compteur du tapis, qui brille dans le noir
      const ecran = scene.add.graphics().setDepth(OMBRE + 1);
      ecran.fillStyle(0x0b1016).fillRect(708, 60, 40, 20);
      compteur = texte(scene, 728, 70, '--', {
        taille: 9,
        couleur: '#4fc3f7',
        origine: [0.5, 0.5],
      })
        .setDepth(OMBRE + 2)
        .setData('emissif', true);

      // Saleté au sol, qui disparaît à chaque déchet bien trié
      taches = [];
      for (let i = 0; i < 15; i++) {
        const x = 20 + hasardStable(i + 3) * (LARGEUR_SALLE - 40);
        const tache = scene.add.ellipse(x, SOL + 4, 18 + hasardStable(i) * 16, 6, 0x3e3a2f, 0.9);
        taches.push(tache.setDepth(9));
      }
      objet = null;
      numero = 0;
      triesAvant = 0;
    },

    maj({ scene, resolue }, etat) {
      const tries = resolue() ? 99 : nombre(etat?.['tries']);
      compteur?.setText(resolue() ? 'OK' : etat ? String(tries).padStart(2, '0') : '--');
      taches.forEach((tache, i) => tache.setVisible(i >= tries));

      const dechet = etat?.['dechet'] as { numero?: unknown; type?: unknown } | null | undefined;
      if (dechet && nombre(dechet.numero) !== numero) {
        objet?.destroy();
        numero = nombre(dechet.numero);
        type = String(dechet.type);
        debut = Date.now();
        fin = versMs(etat?.['fin_dechet_a']) ?? debut + 2000;
        objet = scene.add.graphics({ x: DEBUT, y: Y_TAPIS - 6 }).setDepth(5);
        dessinerDechet(objet, type, 1.2);
      }
      if (dechet && objet) {
        const avancee = Phaser.Math.Clamp((Date.now() - debut) / Math.max(1, fin - debut), 0, 1);
        objet.x = DEBUT + (FIN - DEBUT) * avancee;
      } else if (!dechet && objet) {
        // Le déchet est parti : dans sa poubelle s'il a été bien trié, par terre sinon
        const parti = objet;
        const bienTrie = tries > triesAvant && poubelles[type] !== undefined;
        scene.tweens.add({
          targets: parti,
          x: bienTrie ? poubelles[type] : FIN + 20,
          y: bienTrie ? SOL - 30 : SOL + 6,
          alpha: 0,
          duration: 300,
          onComplete: () => parti.destroy(),
        });
        objet = null;
      }
      triesAvant = tries;
    },
  };
}
