// Étage 1, salle des racines : une serre souterraine de trois écrans de large. Cinq
// grosses racines partent du bac d'origine, à gauche (étiquettes I à V), et traversent
// toute la salle à l'horizontale en se croisant sans arrêt, jusqu'aux bacs à fleurs du
// fond. Le noir oblige à les suivre à la lampe, et des rejets sans issue brouillent la
// piste.
//
// L'enchevêtrement est tiré au hasard à chaque partie (même tirage pour toute la partie).
// Les fleurs sont ensuite placées à l'arrivée de chaque racine : la réponse reste celle
// du contenu, quel que soit le tirage.
// Indices : { "racines": ["bleu", "jaune", ...] } (couleur de la fleur de la racine I, II…).

import Phaser from 'phaser';
import { PLAFOND, SOL, dessinerGravats, dessinerRacinesMurales, poserNeon } from '../ambiance';
import { OMBRE } from '../obscurite';
import { couleur, texte } from '../outils';
import { Decor, THEMES } from './types';

const LARGEUR_SALLE = 1440;
const DEBUT = 160;
const FIN = 1286;
const ETENDUE = 44;
const ESPACE = 18;
const CHIFFRES = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const BRUN = 0x2e1f14;
const ECORCE = 0x5b3e27;

type Graphics = Phaser.GameObjects.Graphics;

interface Croisement {
  x: number;
  /** Échange les racines des voies `voie` et `voie + 1`. */
  voie: number;
}

/** Générateur pseudo-aléatoire (mulberry32), pour rejouer le même tirage. */
function tirage(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hauteur de chaque voie, de haut en bas. */
function voies(n: number): number[] {
  return Array.from({ length: n }, (_, i) => SOL - 14 - (n - 1 - i) * ESPACE);
}

/**
 * Tire une suite de croisements entre racines voisines. Renvoie aussi `arrivee[i]`, la
 * voie où finit la racine i. Aucune racine ne finit sur sa voie de départ.
 */
export function enchevetrer(
  n: number,
  alea: () => number,
): { croisements: Croisement[]; arrivee: number[] } {
  for (let essai = 0; ; essai++) {
    const croisements: Croisement[] = [];
    let derniere = -1;
    for (let x = DEBUT + 50; x < FIN - 70; x += 48 + alea() * 26) {
      let voie = Math.floor(alea() * (n - 1));
      if (voie === derniere) voie = (voie + 1 + Math.floor(alea() * (n - 2))) % (n - 1);
      croisements.push({ x, voie });
      derniere = voie;
      const autre = Math.floor(alea() * (n - 1));
      if (alea() < 0.35 && Math.abs(autre - voie) >= 2) croisements.push({ x: x + 4, voie: autre });
    }
    const occupant = Array.from({ length: n }, (_, i) => i);
    for (const { voie } of croisements) {
      [occupant[voie], occupant[voie + 1]] = [occupant[voie + 1], occupant[voie]];
    }
    const arrivee = Array<number>(n);
    occupant.forEach((racine, voie) => (arrivee[racine] = voie));
    if (arrivee.every((voie, racine) => voie !== racine) || essai > 50) {
      return { croisements, arrivee };
    }
  }
}

/** Le chemin d'une racine : sa hauteur pour chaque x. */
function chemin(racine: number, croisements: Croisement[], hauteurs: number[]) {
  const etapes: { x: number; de: number; vers: number }[] = [];
  let voie = racine;
  for (const c of croisements) {
    if (c.voie === voie) etapes.push({ x: c.x, de: voie, vers: ++voie });
    else if (c.voie + 1 === voie) etapes.push({ x: c.x, de: voie, vers: --voie });
  }
  return (x: number): number => {
    let y = hauteurs[racine];
    for (const e of etapes) {
      if (x < e.x) break;
      const t = Math.min(1, (x - e.x) / ETENDUE);
      const doux = t * t * (3 - 2 * t);
      y = hauteurs[e.de] + (hauteurs[e.vers] - hauteurs[e.de]) * doux;
    }
    return y + Math.sin(x / 21 + racine * 2.3) * 1.6;
  };
}

function tracer(g: Graphics, points: Phaser.Math.Vector2[], epaisseur: number): void {
  g.lineStyle(epaisseur, BRUN).strokePoints(points);
  g.lineStyle(Math.max(1, epaisseur - 2), ECORCE).strokePoints(
    points.map((p) => new Phaser.Math.Vector2(p.x, p.y - 0.6)),
  );
}

export function racines(): Decor {
  let feuillage: Graphics | null = null;

  return {
    theme: THEMES.serre,
    largeur: LARGEUR_SALLE,
    sortie: { x: 40, style: 'arche' },
    terminal: 1392,
    documents: [
      { id: 'carnet', x: 96, support: 'pupitre' },
      { id: 'planning', x: 742, support: 'feuille' },
    ],
    obscurite: { ambiance: 0.16 },

    dessiner({ scene, salle, couleurs, obscurite, graine }) {
      const fond = scene.add.graphics().setDepth(1);
      dessinerRacinesMurales(fond, 0, LARGEUR_SALLE, 11);
      dessinerGravats(fond, 560, 60, 3);
      for (const [x, etat] of [
        [300, 'casse'],
        [720, 'fatigue'],
        [1160, 'casse'],
      ] as const) {
        poserNeon(scene, obscurite, x, etat, x);
      }

      const fins = salle.indices?.['racines'];
      const couleursFleurs = (Array.isArray(fins) ? fins : []).slice(0, CHIFFRES.length);
      const n = couleursFleurs.length;
      if (n < 2) return;
      const hauteurs = voies(n);
      const alea = tirage(graine);
      const { croisements, arrivee } = enchevetrer(n, alea);

      // Bac d'origine, à gauche, et ses étiquettes
      fond.fillStyle(0x3b2d22).fillRect(118, hauteurs[0] - 22, 44, SOL - hauteurs[0] + 22);
      fond.fillStyle(0x4a3828).fillRect(114, hauteurs[0] - 26, 52, 6);
      fond.fillStyle(0x6b4f35).fillRect(130, hauteurs[0] - 40, 3, SOL - hauteurs[0] + 40);
      hauteurs.forEach((y, i) => {
        fond.fillStyle(0x8a6d4b).fillRect(124, y - 4, 12, 8);
        texte(scene, 130, y, CHIFFRES[i], {
          taille: 6,
          couleur: '#2a1d12',
          origine: [0.5, 0.5],
        }).setDepth(2);
      });

      // Étagère des bacs à fleurs, au fond
      fond.fillStyle(0x3a3f44).fillRect(FIN + 8, hauteurs[0] - 30, 3, SOL - hauteurs[0] + 30);
      fond.fillRect(FIN + 52, hauteurs[0] - 30, 3, SOL - hauteurs[0] + 30);
      const fleurs = scene.add.graphics().setDepth(3);
      hauteurs.forEach((y) => {
        fond.fillStyle(0x4b5157).fillRect(FIN + 6, y + 5, 52, 2);
        fleurs.fillStyle(0x5a4636).fillRect(FIN + 8, y - 5, 18, 10);
      });
      couleursFleurs.forEach((nom, racine) => {
        const y = hauteurs[arrivee[racine]];
        const x = FIN + 17;
        fleurs.fillStyle(0x4f7942).fillRect(x - 1, y - 13, 2, 9);
        fleurs.fillStyle(couleur(couleurs, nom));
        for (const [dx, dy] of [
          [0, -3],
          [3, 0],
          [0, 3],
          [-3, 0],
        ]) {
          fleurs.fillCircle(x + dx, y - 15 + dy, 2.2);
        }
        fleurs.fillStyle(0xf5e6a8).fillCircle(x, y - 15, 1.3);
      });

      // Les racines elles-mêmes, et des rejets sans issue pour brouiller la piste
      const tiges = scene.add.graphics().setDepth(2);
      feuillage = scene.add.graphics().setDepth(3).setVisible(false);
      const ordre = Array.from({ length: n }, (_, i) => i).sort(() => alea() - 0.5);
      for (const racine of ordre) {
        const y = chemin(racine, croisements, hauteurs);
        const points: Phaser.Math.Vector2[] = [];
        for (let x = DEBUT - 14; x <= FIN + 12; x += 3)
          points.push(new Phaser.Math.Vector2(x, y(x)));
        tracer(tiges, points, 4);
        for (let x = DEBUT + 20; x < FIN; x += 22 + alea() * 30) {
          const yy = y(x);
          tiges.lineStyle(1, BRUN).lineBetween(x, yy + 1, x + 3 - alea() * 6, yy + 4 + alea() * 4);
          if (alea() < 0.4) feuillage.fillStyle(0x5fae45).fillEllipse(x, yy - 3, 6, 3);
        }
      }
      for (let i = 0; i < 2 * n + 4; i++) {
        const racine = Math.floor(alea() * n);
        const y = chemin(racine, croisements, hauteurs);
        const depart = DEBUT + 60 + alea() * (FIN - DEBUT - 200);
        const longueur = 60 + alea() * 110;
        const cible = hauteurs[Math.floor(alea() * n)] + (alea() - 0.5) * 8;
        const points: Phaser.Math.Vector2[] = [];
        for (let x = depart; x <= depart + longueur; x += 3) {
          const t = (x - depart) / longueur;
          const doux = t * t * (3 - 2 * t);
          points.push(new Phaser.Math.Vector2(x, y(depart) + (cible - y(depart)) * doux));
        }
        tracer(tiges, points, 3);
        const bout = points[points.length - 1];
        tiges.lineStyle(1, BRUN);
        for (let k = 0; k < 3; k++) {
          tiges.lineBetween(bout.x, bout.y, bout.x + 3 + alea() * 4, bout.y - 3 + alea() * 6);
        }
      }

      // Plaque de la console d'irrigation
      const plaque = scene.add.graphics().setDepth(3);
      plaque.fillStyle(0x2a2e33).fillRect(1362, SOL - 92, 60, 12);
      texte(scene, 1392, SOL - 86, 'IRRIGATION', {
        taille: 6,
        couleur: '#c9d1d9',
        origine: [0.5, 0.5],
      }).setDepth(4);
      // Petit voyant de la pompe, qui brille dans le noir
      scene.add.rectangle(1418, SOL - 60, 3, 3, 0xffb300).setDepth(OMBRE + 1);
      fond.fillStyle(0x1b211c, 0.6).fillRect(0, PLAFOND, LARGEUR_SALLE, 3);
    },

    restaurer() {
      feuillage?.setVisible(true);
    },
  };
}
