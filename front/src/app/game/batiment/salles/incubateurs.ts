// Étage 1, salle des incubateurs : une serre de deux écrans de large, avec une mezzanine.
// Cinq graines sous cloche, réparties dans la salle et numérotées dans le désordre (trois en
// bas, deux en haut de l'échelle). Elles se réveillent dans l'ordre de leur numéro, pas de
// leur place, en suivant la fiche des graines, coupée en deux pages : l'une près de l'entrée,
// l'autre sur la mezzanine. Chaque graine réveillée devient une fleur ; les cinq fleurs, dans
// l'ordre des numéros, donnent le code final. Rien n'indique quel incubateur attend son tour.
//
// Indices : { "graines": [{ "couleur": "jaune", "tige": true, "tachetee": false,
//   "fleur": "rouge", "place": 2 }, ...] }, dans l'ordre des numéros. « place » est l'un des
//   emplacements de la salle (EMPLACEMENTS, de 0 à 4).

import Phaser from 'phaser';
import { PLAFOND, SOL, dessinerGravats, dessinerRacinesMurales, poserNeon } from '../ambiance';
import { Couleurs, couleur, nombre, texte } from '../outils';
import { Terrain } from '../terrain';
import { Decor, THEMES } from './types';

const LARGEUR_SALLE = 1000;
const MEZZANINE = SOL - 92;
const ECHELLE_X = 548;
const EMPLACEMENTS = [
  { x: 190, sol: SOL },
  { x: 330, sol: SOL },
  { x: 440, sol: SOL },
  { x: 700, sol: MEZZANINE },
  { x: 880, sol: MEZZANINE },
];
type Graphics = Phaser.GameObjects.Graphics;

function dessinerGraine(
  g: Graphics,
  x: number,
  sol: number,
  graine: Record<string, unknown>,
  couleurs: Couleurs,
) {
  g.fillStyle(0x4e342e).fillEllipse(x, sol - 26, 22, 6);
  if (graine['tige'] === true) {
    g.fillStyle(0x7cb342).fillRect(x - 0.5, sol - 42, 1.5, 12);
    g.fillStyle(0x7cb342).fillEllipse(x + 3, sol - 40, 6, 3);
  }
  g.fillStyle(couleur(couleurs, graine['couleur'])).fillEllipse(x, sol - 30, 11, 8);
  if (graine['tachetee'] === true) {
    g.fillStyle(0x3e2723);
    g.fillCircle(x - 2.5, sol - 31, 1)
      .fillCircle(x + 2, sol - 29, 1)
      .fillCircle(x + 1, sol - 32.5, 0.8);
  }
}

function dessinerFleur(g: Graphics, x: number, sol: number, teinte: number) {
  g.fillStyle(0x4e342e).fillEllipse(x, sol - 26, 22, 6);
  g.fillStyle(0x558b2f).fillRect(x - 1, sol - 62, 2, 36);
  g.fillStyle(0x7cb342)
    .fillEllipse(x - 5, sol - 44, 9, 4)
    .fillEllipse(x + 5, sol - 52, 9, 4);
  g.fillStyle(teinte);
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    g.fillCircle(x + Math.cos(angle) * 5, sol - 66 + Math.sin(angle) * 5, 3.5);
  }
  g.fillStyle(0xfff176).fillCircle(x, sol - 66, 2.5);
}

function dessinerMezzanine(g: Graphics): void {
  g.fillStyle(0x3b4148).fillRect(520, MEZZANINE, 470, 5);
  g.fillStyle(0x2a2f35).fillRect(520, MEZZANINE + 5, 470, 3);
  for (let x = 524; x < 990; x += 52) {
    g.fillStyle(0x2a2f35).fillRect(x, MEZZANINE + 8, 3, SOL - MEZZANINE - 8);
  }
  g.lineStyle(1, 0x5b636b).lineBetween(580, MEZZANINE - 20, 990, MEZZANINE - 20);
  for (let x = 580; x <= 990; x += 41) g.lineBetween(x, MEZZANINE - 20, x, MEZZANINE);
  g.fillStyle(0x6b737b);
  g.fillRect(ECHELLE_X - 8, MEZZANINE - 22, 2, SOL - MEZZANINE + 22);
  g.fillRect(ECHELLE_X + 6, MEZZANINE - 22, 2, SOL - MEZZANINE + 22);
  for (let y = MEZZANINE - 16; y < SOL; y += 9) g.fillRect(ECHELLE_X - 7, y, 14, 2);
}

export function incubateurs(): Decor {
  const theme = THEMES.labo;
  let plantes: Graphics | null = null;
  let derniere = -1;

  /** Les graines du contenu, avec leur emplacement dans la salle. */
  const graines = (brutes: unknown) =>
    (Array.isArray(brutes) ? brutes : []).slice(0, EMPLACEMENTS.length).map((graine, i) => {
      const infos = (graine ?? {}) as Record<string, unknown>;
      const place = nombre(infos['place'], i);
      return { infos, ...(EMPLACEMENTS[place] ?? EMPLACEMENTS[i]) };
    });

  return {
    theme,
    largeur: LARGEUR_SALLE,
    sortie: { x: 36, style: 'hublot' },
    terminal: 600,
    documents: [
      { id: 'fiche_graines', x: 100, support: 'pupitre' },
      { id: 'fiche_graines_2', x: 966, support: 'feuille', sol: MEZZANINE },
      { id: 'bon_livraison', x: 770, support: 'livre' },
    ],
    terrain: (largeur) =>
      new Terrain(
        [
          { x1: 16, x2: largeur - 16, y: SOL },
          { x1: 524, x2: 984, y: MEZZANINE },
        ],
        [{ x: ECHELLE_X, haut: MEZZANINE, bas: SOL }],
      ),

    dessiner({ scene, salle, obscurite }) {
      const g = scene.add.graphics().setDepth(1);
      dessinerRacinesMurales(g, 0, LARGEUR_SALLE, 21);
      dessinerGravats(g, 270, 30, 5);
      poserNeon(scene, obscurite, 320, 'fatigue', 7);
      poserNeon(scene, obscurite, 760, 'casse', 9);
      dessinerMezzanine(g);

      // Socles numérotés et rampes de lampes horticoles
      graines(salle.indices?.['graines']).forEach(({ x, sol }, i) => {
        g.fillStyle(0x263238).fillRect(x - 8, PLAFOND + 10, 16, 4);
        g.fillStyle(0x607d8b).fillRect(x - 18, sol - 22, 36, 22);
        g.fillStyle(0x455a64).fillRect(x - 19, sol - 24, 38, 3);
        g.fillStyle(0x8a929a).fillRect(x - 7, sol - 15, 14, 9);
        texte(scene, x, sol - 10.5, `N°${i + 1}`, {
          taille: 5,
          couleur: '#1c2328',
          origine: [0.5, 0.5],
        }).setDepth(2);
      });

      plantes = scene.add.graphics().setDepth(3);

      // Cloches de verre, devant les plantes
      const verre = scene.add.graphics().setDepth(4);
      for (const { x, sol } of graines(salle.indices?.['graines'])) {
        verre.fillStyle(0xb3e5fc, 0.16).fillEllipse(x, sol - 52, 32, 58);
        verre.lineStyle(1, 0xe1f5fe, 0.55).strokeEllipse(x, sol - 52, 32, 58);
        verre.fillStyle(0xffffff, 0.25).fillRect(x - 9, sol - 70, 2, 18);
      }
      derniere = -1;
    },

    maj({ salle, couleurs, resolue }, etat) {
      const liste = graines(salle.indices?.['graines']);
      const reveillees = resolue() ? liste.length : nombre(etat?.['etapes_reussies']);
      if (reveillees === derniere) return;
      derniere = reveillees;
      plantes?.clear();
      liste.forEach(({ infos, x, sol }, i) => {
        if (!plantes) return;
        if (i < reveillees) dessinerFleur(plantes, x, sol, couleur(couleurs, infos['fleur']));
        else dessinerGraine(plantes, x, sol, infos, couleurs);
      });
    },

    restaurer() {
      derniere = -1;
    },
  };
}
