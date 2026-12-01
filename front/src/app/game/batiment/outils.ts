// Outils de dessin partagés par les scènes du bâtiment : tout est dessiné en code,
// avec des formes simples, sans aucune image.

import Phaser from 'phaser';

export const LARGEUR = 480;
export const HAUTEUR = 270;
/** Agrandissement du canevas : les textes sont dessinés à cette résolution (voir ecran.ts). */
export const ZOOM = 4;

export type Rvb = [number, number, number];
export type Couleurs = Record<string, Rvb>;
export type EtatEnigme = Record<string, unknown>;

/** Couleur Phaser (0xRRGGBB) d'un nom de la palette du contenu, ou `defaut`. */
export function couleur(couleurs: Couleurs, nom: unknown, defaut = 0x888888): number {
  const rvb = typeof nom === 'string' ? couleurs[nom] : undefined;
  return rvb ? (rvb[0] << 16) | (rvb[1] << 8) | rvb[2] : defaut;
}

/** Éclaircit (facteur > 1) ou assombrit (facteur < 1) une couleur 0xRRGGBB. */
export function nuance(valeur: number, facteur: number): number {
  const canal = (decalage: number) =>
    Math.min(255, Math.round(((valeur >> decalage) & 0xff) * facteur));
  return (canal(16) << 16) | (canal(8) << 8) | canal(0);
}

export interface OptionsTexte {
  taille?: number;
  couleur?: string;
  origine?: [number, number];
  largeur?: number;
  aligne?: 'left' | 'center' | 'right';
  fond?: string;
  contour?: string;
}

export function texte(
  scene: Phaser.Scene,
  x: number,
  y: number,
  contenu: string,
  options: OptionsTexte = {},
): Phaser.GameObjects.Text {
  const style: Phaser.Types.GameObjects.Text.TextStyle = {
    fontFamily: 'monospace',
    fontSize: `${options.taille ?? 8}px`,
    color: options.couleur ?? '#e8eaed',
    align: options.aligne ?? 'left',
    resolution: ZOOM,
  };
  if (options.largeur) style.wordWrap = { width: options.largeur };
  if (options.fond) {
    style.backgroundColor = options.fond;
    style.padding = { x: 3, y: 2 };
  }
  if (options.contour) {
    style.stroke = options.contour;
    style.strokeThickness = 2;
  }
  const [ox, oy] = options.origine ?? [0, 0];
  return scene.add.text(x, y, contenu, style).setOrigin(ox, oy);
}

/** Durée en minutes:secondes. */
export function minutes(ms: number): string {
  const secondes = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, '0')}`;
}

/** Heure envoyée par le back (heure locale du PC, sans fuseau), en millisecondes. */
export function versMs(iso: unknown): number | null {
  return typeof iso === 'string' ? new Date(iso).getTime() : null;
}

export function nombre(valeur: unknown, defaut = 0): number {
  return typeof valeur === 'number' ? valeur : defaut;
}

/** Nombre pseudo-aléatoire stable (même décor à chaque visite). */
export function hasardStable(graine: number): number {
  const x = Math.sin(graine * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}
