// Ce que chaque salle décrit : ses couleurs, où sont la sortie, le terminal et les
// documents, et comment dessiner son décor et ses indices.

import Phaser from 'phaser';
import { SallePublique } from '../../../services/models';
import { Palette } from '../ambiance';
import { Joueur } from '../joueur';
import { Obscurite, ReglagesObscurite } from '../obscurite';
import { Couleurs, EtatEnigme } from '../outils';
import { StylePorte } from '../portes';
import { Terrain } from '../terrain';

export interface Theme extends Palette {
  /** Couleur des écrans et des lumières de la salle une fois restaurée. */
  accent: number;
  /** Teinte de la saleté qui recouvre la salle tant qu'elle n'est pas restaurée. */
  pollution: number;
}

export type Support = 'feuille' | 'affiche' | 'livre' | 'pupitre';

export interface ContexteSalle {
  scene: Phaser.Scene;
  salle: SallePublique;
  couleurs: Couleurs;
  /** Hauteur du sol de la salle. */
  sol: number;
  largeur: number;
  obscurite: Obscurite;
  joueur: Joueur;
  /** Nombre propre à la partie en cours : sert aux tirages au hasard (même tirage à chaque visite). */
  graine: number;
  resolue: () => boolean;
}

export interface Decor {
  theme: Theme;
  /** Largeur de la salle : 480 pour un écran, plus pour une salle à explorer. */
  largeur?: number;
  sortie: { x: number; style: StylePorte };
  terminal: number;
  documents?: { id: string; x: number; support: Support; sol?: number }[];
  /** Passerelles et échelles. Par défaut, un simple sol. */
  terrain?: (largeur: number) => Terrain;
  /** Noir de la salle avant sa restauration (lampe, mémoire, ambiance). */
  obscurite?: Omit<ReglagesObscurite, 'largeur'>;
  /** Dessine le décor fixe et les indices. */
  dessiner(ctx: ContexteSalle): void;
  /** Appelée à chaque image : `etat` vaut l'avancement de l'énigme, ou null si elle n'est pas lancée. */
  maj?(ctx: ContexteSalle, etat: EtatEnigme | null): void;
  /** Appelée quand la salle vient d'être restaurée (ou l'était déjà en entrant). */
  restaurer?(ctx: ContexteSalle): void;
}

export const THEMES = {
  securite: {
    mur: 0x474c52,
    murBas: 0x393d42,
    sol: 0x26282b,
    plafond: 0x1a1c1f,
    tache: 0x3d3428,
    accent: 0xf2c94c,
    pollution: 0x4e4334,
  },
  serre: {
    mur: 0x3c473d,
    murBas: 0x303a31,
    sol: 0x3a3026,
    plafond: 0x1a201a,
    tache: 0x2e3a22,
    accent: 0x8bd36f,
    pollution: 0x4d4629,
  },
  labo: {
    mur: 0x3a4544,
    murBas: 0x2e3837,
    sol: 0x302e2a,
    plafond: 0x181f1e,
    tache: 0x2f3a2c,
    accent: 0x9be37a,
    pollution: 0x4d4629,
  },
  technique: {
    mur: 0x3b414a,
    murBas: 0x2f343c,
    sol: 0x1f2227,
    plafond: 0x15171b,
    tache: 0x4a3222,
    accent: 0x4fc3f7,
    pollution: 0x45423a,
  },
} satisfies Record<string, Theme>;
