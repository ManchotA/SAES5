// Éléments de décor d'un complexe industriel abandonné, communs aux couloirs et aux
// salles : murs de béton tachés, plafond technique, tuyaux, néons cassés ou fatigués,
// panneaux de sortie lumineux, gravats, flaques, racines qui percent les murs.
// Tout est dessiné en code ; `graine` rend le désordre identique à chaque visite.

import Phaser from 'phaser';
import { Obscurite, OMBRE } from './obscurite';
import { HAUTEUR, hasardStable, nuance, texte } from './outils';

type Graphics = Phaser.GameObjects.Graphics;

export const PLAFOND = 22;
export const SOL = 226;

export interface Palette {
  mur: number;
  murBas: number;
  sol: number;
  plafond: number;
  /** Couleur des taches d'humidité et de rouille. */
  tache: number;
}

export const PALETTES = {
  hall: { mur: 0x4a4f55, murBas: 0x3b3f44, sol: 0x2c2e31, plafond: 0x1d1f22, tache: 0x3a3226 },
  serre: { mur: 0x3f4a42, murBas: 0x333d35, sol: 0x3a3127, plafond: 0x1b211c, tache: 0x2f3a22 },
  technique: {
    mur: 0x3d434c,
    murBas: 0x30353d,
    sol: 0x24272c,
    plafond: 0x17191d,
    tache: 0x4a3222,
  },
} satisfies Record<string, Palette>;

/** Murs de béton en panneaux, plinthe, sol carrelé et plafond, de 0 à `largeur`. */
export function dessinerMurs(g: Graphics, largeur: number, p: Palette, graine = 1): void {
  g.fillStyle(p.plafond).fillRect(0, 0, largeur, PLAFOND);
  g.fillStyle(p.mur).fillRect(0, PLAFOND, largeur, SOL - PLAFOND);
  // Panneaux de béton, légèrement différents les uns des autres
  for (let x = 0, i = 0; x < largeur; x += 64, i++) {
    const teinte = nuance(p.mur, 0.92 + hasardStable(graine * 31 + i) * 0.14);
    g.fillStyle(teinte).fillRect(x + 1, PLAFOND + 2, 62, SOL - PLAFOND - 44);
    g.fillStyle(nuance(p.mur, 0.75)).fillRect(x, PLAFOND, 1, SOL - PLAFOND - 42);
    // Trous de banche
    g.fillStyle(nuance(p.mur, 0.7));
    g.fillRect(x + 14, PLAFOND + 30, 2, 2).fillRect(x + 46, PLAFOND + 30, 2, 2);
    g.fillRect(x + 14, PLAFOND + 110, 2, 2).fillRect(x + 46, PLAFOND + 110, 2, 2);
  }
  g.fillStyle(p.murBas).fillRect(0, SOL - 42, largeur, 42);
  g.fillStyle(nuance(p.murBas, 0.7)).fillRect(0, SOL - 43, largeur, 2);
  g.fillStyle(p.sol).fillRect(0, SOL, largeur, HAUTEUR - SOL);
  g.fillStyle(nuance(p.sol, 1.35)).fillRect(0, SOL, largeur, 1);
  g.fillStyle(nuance(p.sol, 0.8));
  for (let x = 0; x < largeur; x += 22) g.fillRect(x, SOL + 1, 1, HAUTEUR - SOL);
  g.fillRect(0, SOL + 20, largeur, 1);

  // Coulures d'humidité depuis le plafond, fissures
  for (let i = 0; i < largeur / 70; i++) {
    const x = hasardStable(graine * 7 + i) * largeur;
    const longueur = 20 + hasardStable(graine * 13 + i) * 90;
    g.fillStyle(p.tache, 0.55).fillRect(x, PLAFOND, 3 + hasardStable(i + graine) * 5, longueur);
    g.fillStyle(p.tache, 0.35).fillRect(x - 2, PLAFOND, 9, longueur * 0.4);
  }
  g.lineStyle(1, nuance(p.mur, 0.6), 0.9);
  for (let i = 0; i < largeur / 120; i++) {
    let x = hasardStable(graine * 17 + i) * largeur;
    let y = PLAFOND + 20 + hasardStable(graine * 19 + i) * 100;
    for (let segment = 0; segment < 5; segment++) {
      const nx = x + (hasardStable(i * 5 + segment) - 0.5) * 14;
      const ny = y + 6 + hasardStable(i * 7 + segment) * 8;
      g.lineBetween(x, y, nx, ny);
      x = nx;
      y = ny;
    }
  }
  // Ombre sous le plafond
  g.fillStyle(0x000000, 0.3).fillRect(0, PLAFOND, largeur, 5);
}

/** Tuyau horizontal avec ses colliers. */
export function dessinerTuyau(
  g: Graphics,
  x1: number,
  x2: number,
  y: number,
  couleur = 0x5d6b73,
  epaisseur = 5,
): void {
  g.fillStyle(nuance(couleur, 0.7)).fillRect(x1, y, x2 - x1, epaisseur);
  g.fillStyle(couleur).fillRect(x1, y, x2 - x1, epaisseur - 2);
  g.fillStyle(nuance(couleur, 1.3)).fillRect(x1, y + 1, x2 - x1, 1);
  for (let x = x1 + 20; x < x2; x += 48) {
    g.fillStyle(0x22262a).fillRect(x, y - 2, 3, epaisseur + 4);
    g.fillRect(x + 1, PLAFOND, 1, y - PLAFOND);
  }
}

/** Chemin de câbles qui pendouillent sous le plafond. */
export function dessinerCables(g: Graphics, x1: number, x2: number, y: number, graine = 1): void {
  g.fillStyle(0x2a2d31).fillRect(x1, y, x2 - x1, 3);
  const couleurs = [0x1c1c1c, 0x3b2f2f, 0x2c3a2c, 0x5a4a1e];
  for (let x = x1 + 10, i = 0; x < x2 - 20; x += 30 + hasardStable(graine + i) * 40, i++) {
    const pend = 4 + hasardStable(graine * 3 + i) * 16;
    const courbe = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(x, y + 3),
      new Phaser.Math.Vector2(x + 14, y + 3 + pend * 2),
      new Phaser.Math.Vector2(x + 28, y + 3),
    );
    g.lineStyle(1, couleurs[i % couleurs.length]);
    courbe.draw(g, 12);
  }
}

export type EtatNeon = 'casse' | 'fatigue' | 'eteint';

/**
 * Plafonnier à néon. Un néon fatigué grésille et éclaire un peu ; un néon éteint se
 * rallume quand le lieu est restauré (renvoie sa lumière, de force 0 au départ).
 */
export function poserNeon(
  scene: Phaser.Scene,
  obscurite: Obscurite,
  x: number,
  etat: EtatNeon,
  graine = 1,
): ReturnType<Obscurite['ajouterLumiere']> | null {
  const g = scene.add.graphics().setDepth(4);
  g.fillStyle(0x2b2f33).fillRect(x - 18, PLAFOND, 36, 4);
  if (etat === 'casse') {
    // Tube tombé, qui pend par un fil
    const pente = hasardStable(graine) > 0.5 ? 1 : -1;
    g.lineStyle(1, 0x111111).lineBetween(x + 14 * pente, PLAFOND + 4, x + 14 * pente, PLAFOND + 18);
    g.lineStyle(3, 0x8d949a).lineBetween(x - 16 * pente, PLAFOND + 6, x + 14 * pente, PLAFOND + 18);
    g.fillStyle(0xb0bec5)
      .fillRect(x - 6, SOL - 2, 3, 2)
      .fillRect(x + 4, SOL - 1, 2, 1);
    return null;
  }
  const tube = scene.add.rectangle(x, PLAFOND + 5, 32, 3, 0xe8f4ff).setDepth(OMBRE + 1);
  const lumiere = obscurite.ajouterLumiere({
    x,
    y: PLAFOND + 95,
    rayon: 62,
    etirement: 1.7,
    force: etat === 'fatigue' ? 0.7 : 0,
    clignote: etat === 'fatigue',
  });
  const allume = () => tube.setFillStyle(obscurite.intensite(lumiere) > 0.3 ? 0xe8f4ff : 0x59616a);
  scene.events.on(Phaser.Scenes.Events.UPDATE, allume);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
    scene.events.off(Phaser.Scenes.Events.UPDATE, allume),
  );
  return lumiere;
}

/** Panneau vert de sortie de secours, qui brille dans le noir. */
export function poserPanneauSortie(
  scene: Phaser.Scene,
  obscurite: Obscurite,
  x: number,
  y: number,
  fleche: 'gauche' | 'droite' | 'haut' = 'droite',
): void {
  const g = scene.add.graphics().setDepth(OMBRE + 1);
  g.fillStyle(0x0b3d1e).fillRect(x - 14, y - 6, 28, 12);
  g.fillStyle(0x19c26b).fillRect(x - 13, y - 5, 26, 10);
  // Petit bonhomme qui court vers la porte
  g.fillStyle(0xeafff2);
  g.fillRect(x - 7, y - 3, 2, 2)
    .fillRect(x - 8, y - 1, 3, 3)
    .fillRect(x - 9, y + 2, 2, 2);
  g.fillRect(x - 6, y + 2, 2, 2);
  const sens = fleche === 'gauche' ? -1 : 1;
  if (fleche === 'haut') g.fillRect(x + 4, y - 3, 2, 6).fillRect(x + 2, y - 2, 6, 1);
  else g.fillRect(x + 1, y, 9, 1).fillRect(x + (sens > 0 ? 7 : 1), y - 1, 2, 3);
  obscurite.ajouterLumiere({ x, y: y + 8, rayon: 34, force: 0.55 });
}

/** Tas de gravats et morceaux de dalles de plafond tombées. */
export function dessinerGravats(g: Graphics, x: number, largeur: number, graine = 1): void {
  for (let i = 0; i < largeur / 4; i++) {
    const px = x + hasardStable(graine * 11 + i) * largeur;
    const taille = 2 + hasardStable(graine * 5 + i) * 5;
    const milieu = 1 - Math.abs(px - x - largeur / 2) / (largeur / 2);
    const py = SOL - hasardStable(graine * 3 + i) * milieu * 10;
    g.fillStyle(nuance(0x6b6b66, 0.7 + hasardStable(i + graine) * 0.5));
    g.fillRect(px, py - taille, taille, taille);
  }
  g.fillStyle(0x8a8f8c).fillRect(x + largeur * 0.3, SOL - 4, 14, 3);
  g.fillStyle(0x777c79).fillRect(x + largeur * 0.55, SOL - 3, 10, 3);
}

/** Flaque d'eau croupie au sol. */
export function dessinerFlaque(g: Graphics, x: number, largeur: number): void {
  g.fillStyle(0x1d2a30, 0.9).fillEllipse(x, SOL + 6, largeur, 5);
  g.fillStyle(0x6c8a99, 0.35).fillEllipse(x - largeur * 0.15, SOL + 5, largeur * 0.4, 1.5);
}

/** Racines et lianes qui percent le plafond et descendent le long du mur. */
export function dessinerRacinesMurales(g: Graphics, x1: number, x2: number, graine = 1): void {
  for (let i = 0; i < (x2 - x1) / 45; i++) {
    const x = x1 + hasardStable(graine * 23 + i) * (x2 - x1);
    const longueur = 30 + hasardStable(graine * 29 + i) * 150;
    const points: Phaser.Math.Vector2[] = [];
    for (let y = PLAFOND; y < PLAFOND + longueur; y += 12) {
      points.push(new Phaser.Math.Vector2(x + Math.sin(y / 15 + i) * 5, y));
    }
    if (points.length < 2) continue;
    g.lineStyle(2 + (i % 2), i % 3 === 0 ? 0x3b2a1c : 0x4a3a28);
    new Phaser.Curves.Spline(points).draw(g, 24);
    g.fillStyle(0x3f5a2c);
    for (const point of points.slice(1)) {
      if (hasardStable(point.y + i) > 0.6) g.fillEllipse(point.x + 3, point.y, 5, 3);
    }
  }
  // Mousse au pied du mur
  for (let x = x1; x < x2; x += 6) {
    const h = hasardStable(x + graine) * 6;
    g.fillStyle(0x324a28, 0.8).fillRect(x, SOL - h, 6, h);
  }
}

/** Plaque gravée à côté d'une porte (nom de la salle). */
export function poserPlaque(scene: Phaser.Scene, x: number, y: number, nom: string): void {
  const g = scene.add.graphics().setDepth(3);
  const plaque = texte(scene, x, y, nom.toUpperCase(), {
    taille: 6,
    couleur: '#c9d1d9',
    origine: [0.5, 0.5],
  }).setDepth(4);
  g.fillStyle(0x2a2e33).fillRect(x - plaque.width / 2 - 4, y - 5, plaque.width + 8, 10);
  g.fillStyle(0x8a929a).fillRect(x - plaque.width / 2 - 4, y - 5, plaque.width + 8, 1);
}
