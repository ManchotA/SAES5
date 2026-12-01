// Étage 1, salle de la lumière : un laboratoire de pigments plongé dans le noir, avec une
// mezzanine accessible par une échelle. Une fois le terminal allumé, le boîtier commande
// les trois diodes de la lampe (rouge, verte, bleue, touches 6, 7 et 8), qui se
// mélangent comme des lumières : rouge + vert = jaune, etc.
//
// La couleur de la lumière change vraiment celle des objets, comme en physique : ce
// qu'éclaire la lampe est multiplié par sa couleur (un objet vert éclairé en rouge paraît
// noir). Seul le halo de la lampe est coloré ; le reste de la salle garde sa lumière basse,
// neutre, pour que l'œil garde un repère (sinon, dans une salle toute jaune, un pot jaune
// paraît blanc). Les échantillons de pigments, sur la mezzanine, n'ont donc pas la même
// couleur selon la lumière : le protocole, posé à côté, dit sous laquelle faire le relevé.
// La roue des couleurs aide à la fabriquer ; le nuancier, lui, est une fausse piste.
//
// Indices :
// - "echantillons" : pour chaque pot (de 1 à 5), les couleurs de lumière qu'il renvoie,
//   ex. ["rouge", "bleu"] pour un pigment magenta ;
// - "nuancier" : couleurs des cinq carrés du nuancier (fausse piste).

import Phaser from 'phaser';
import { PLAFOND, SOL, dessinerGravats, poserNeon } from '../ambiance';
import { HALO, OMBRE, RAYON_TEXTURE } from '../obscurite';
import { EtatEnigme, couleur, texte } from '../outils';
import { Terrain } from '../terrain';
import { Decor, THEMES } from './types';

const LARGEUR_SALLE = 960;
const MEZZANINE = SOL - 92;
const ECHELLE_X = 586;
const NOIR_LUMIERE = 0x14;

type Graphics = Phaser.GameObjects.Graphics;

/** Couleur 0xRRGGBB d'un mélange de lumières (ou d'un pigment) rouge, vert, bleu. */
function melange(composantes: unknown): number {
  const liste = Array.isArray(composantes) ? composantes : [];
  const canal = (nom: string) => (liste.includes(nom) ? 0xff : NOIR_LUMIERE);
  return (canal('rouge') << 16) | (canal('vert') << 8) | canal('bleu');
}

/** Roue de la synthèse additive : là où les lumières se superposent, leurs couleurs s'ajoutent. */
function poserRoue(scene: Phaser.Scene, g: Graphics, x: number, y: number): void {
  g.fillStyle(0x0c0c0c).fillRect(x - 46, y - 46, 92, 96);
  const cle = 'roue-additive';
  if (!scene.textures.exists(cle)) {
    const taille = 80;
    const toile = scene.textures.createCanvas(cle, taille, taille);
    if (!toile) return;
    const contexte = toile.getContext();
    const image = contexte.createImageData(taille, taille);
    const disques = [
      [40, 28],
      [28, 49],
      [52, 49],
    ];
    for (let py = 0; py < taille; py++) {
      for (let px = 0; px < taille; px++) {
        const dans = disques.map(([cx, cy]) => Math.hypot(px + 0.5 - cx, py + 0.5 - cy) < 21);
        const i = (py * taille + px) * 4;
        image.data[i] = dans[0] ? 255 : 12;
        image.data[i + 1] = dans[1] ? 255 : 12;
        image.data[i + 2] = dans[2] ? 255 : 12;
        image.data[i + 3] = 255;
      }
    }
    contexte.putImageData(image, 0, 0);
    toile.refresh();
  }
  scene.add.image(x, y + 2, cle).setDepth(2);
}

function dessinerMezzanine(g: Graphics): void {
  // Passerelle métallique, garde-corps et échelle
  g.fillStyle(0x3b4148).fillRect(556, MEZZANINE, 384, 5);
  g.fillStyle(0x2a2f35).fillRect(556, MEZZANINE + 5, 384, 3);
  for (let x = 560; x < 940; x += 46)
    g.fillStyle(0x2a2f35).fillRect(x, MEZZANINE + 8, 3, SOL - MEZZANINE - 8);
  g.lineStyle(1, 0x5b636b).lineBetween(600, MEZZANINE - 20, 940, MEZZANINE - 20);
  for (let x = 600; x <= 940; x += 34) g.lineBetween(x, MEZZANINE - 20, x, MEZZANINE);
  g.fillStyle(0x6b737b);
  g.fillRect(ECHELLE_X - 8, MEZZANINE - 22, 2, SOL - MEZZANINE + 22);
  g.fillRect(ECHELLE_X + 6, MEZZANINE - 22, 2, SOL - MEZZANINE + 22);
  for (let y = MEZZANINE - 16; y < SOL; y += 9) g.fillRect(ECHELLE_X - 7, y, 14, 2);
}

export function lumiere(): Decor {
  let filtre: Phaser.GameObjects.Image | null = null;

  return {
    theme: THEMES.labo,
    largeur: LARGEUR_SALLE,
    sortie: { x: 36, style: 'double' },
    terminal: 470,
    documents: [
      { id: 'notice', x: 112, support: 'feuille' },
      { id: 'note_service', x: 764, support: 'livre' },
      { id: 'protocole', x: 860, support: 'pupitre', sol: MEZZANINE },
    ],
    terrain: (largeur) =>
      new Terrain(
        [
          { x1: 16, x2: largeur - 16, y: SOL },
          { x1: 560, x2: 932, y: MEZZANINE },
        ],
        [{ x: ECHELLE_X, haut: MEZZANINE, bas: SOL }],
      ),

    dessiner({ scene, salle, couleurs, obscurite }) {
      const g = scene.add.graphics().setDepth(1);
      poserNeon(scene, obscurite, 300, 'casse', 2);
      poserNeon(scene, obscurite, 700, 'casse', 5);
      dessinerGravats(g, 420, 40, 8);

      // Roue des couleurs, comme en cours de physique
      poserRoue(scene, g, 252, 112);
      texte(scene, 252, 56, 'SYNTHÈSE ADDITIVE', {
        taille: 6,
        couleur: '#d0d6dc',
        origine: [0.5, 0.5],
      }).setDepth(2);

      // Nuancier de référence (fausse piste)
      const nuancier = salle.indices?.['nuancier'];
      g.fillStyle(0x5d4a3a).fillRect(348, SOL - 76, 74, 76);
      g.fillStyle(0x4a3a2c).fillRect(352, SOL - 72, 66, 40);
      (Array.isArray(nuancier) ? nuancier : []).slice(0, 5).forEach((nom, i) => {
        g.fillStyle(couleur(couleurs, nom)).fillRect(356 + i * 12, SOL - 62, 9, 14);
      });
      texte(scene, 385, SOL - 82, 'NUANCIER', {
        taille: 5,
        couleur: '#c9d1d9',
        origine: [0.5, 0.5],
      }).setDepth(2);

      // Paillasses sous la mezzanine
      for (const x of [640, 740, 840]) {
        g.fillStyle(0x4b5157).fillRect(x, SOL - 26, 70, 4);
        g.fillStyle(0x3a3f44)
          .fillRect(x + 4, SOL - 22, 4, 22)
          .fillRect(x + 62, SOL - 22, 4, 22);
        g.fillStyle(0x7d8a95, 0.8).fillRect(x + 20, SOL - 36, 6, 10);
        g.fillStyle(0x6a7c58, 0.8).fillRect(x + 40, SOL - 33, 8, 7);
      }

      dessinerMezzanine(g);

      // Étagère des échantillons, sur la mezzanine
      const pigments = salle.indices?.['echantillons'];
      g.fillStyle(0x4b5157).fillRect(680, MEZZANINE - 44, 156, 3);
      g.fillStyle(0x3a3f44)
        .fillRect(684, MEZZANINE - 41, 3, 41)
        .fillRect(828, MEZZANINE - 41, 3, 41);
      (Array.isArray(pigments) ? pigments : []).slice(0, 5).forEach((composantes, i) => {
        const x = 700 + i * 28;
        g.fillStyle(0xb9c4cc, 0.9).fillRect(x - 6, MEZZANINE - 62, 12, 18);
        g.fillStyle(melange(composantes)).fillRect(x - 5, MEZZANINE - 57, 10, 12);
        g.fillStyle(0x3a3f44).fillRect(x - 6, MEZZANINE - 64, 12, 3);
        texte(scene, x, MEZZANINE - 37, String(i + 1), {
          taille: 6,
          couleur: '#d0d6dc',
          origine: [0.5, 0.5],
        }).setDepth(2);
      });
      // Étiquette collée au-dessus de l'étagère
      g.fillStyle(0xd9d6cc).fillRect(718, MEZZANINE - 82, 80, 9);
      texte(scene, 758, MEZZANINE - 77.5, 'RELEVÉ : LUMIÈRE JAUNE', {
        taille: 5,
        couleur: '#2b2b2b',
        origine: [0.5, 0.5],
      }).setDepth(2);
      g.fillStyle(0x15191d, 0.5).fillRect(0, PLAFOND, LARGEUR_SALLE, 2);

      // Le filtre : ce qu'éclaire la lampe prend sa couleur
      filtre = scene.add
        .image(0, 0, HALO)
        .setDepth(OMBRE - 1)
        .setBlendMode(Phaser.BlendModes.MULTIPLY)
        .setVisible(false);
    },

    maj({ joueur, obscurite, resolue }, etat: EtatEnigme | null) {
      if (!filtre) return;
      const teinte = etat ? melange(etat['composantes'] ?? ['rouge', 'vert', 'bleu']) : 0xffffff;
      filtre.setVisible(teinte !== 0xffffff && !resolue());
      if (!filtre.visible) return;
      filtre
        .setTint(teinte)
        .setPosition(joueur.x + joueur.corps.scaleX * 6, joueur.lampeY)
        .setScale((obscurite.rayonLampe * 1.15) / RAYON_TEXTURE);
    },

    restaurer() {
      filtre?.setVisible(false);
    },
  };
}
