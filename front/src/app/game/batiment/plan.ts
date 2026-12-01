// Plan du bâtiment : chaque étage est un long couloir, plus large que l'écran, que l'on
// découvre en marchant. On y trouve les portes des salles (à des places et avec des formes
// différentes d'un étage à l'autre) et la cage d'escalier, verrouillée tant que les salles
// de l'étage ne sont pas restaurées. La sortie est sur le toit.

import { SallePublique } from '../../services/models';
import { Palette, PALETTES } from './ambiance';
import { StylePorte } from './portes';

export interface PlanEtage {
  etage: number;
  nom: string;
  largeur: number;
  palette: Palette;
  /** Cage d'escalier (on y monte et on y descend). */
  escalier: number;
  /** Position du joueur quand il arrive de l'escalier. */
  arrivee: number;
}

export const ETAGES: PlanEtage[] = [
  {
    etage: 0,
    nom: 'Rez-de-chaussée',
    largeur: 1180,
    palette: PALETTES.hall,
    escalier: 1100,
    arrivee: 1060,
  },
  {
    etage: 1,
    nom: 'Niveau 1 · Serres',
    largeur: 1240,
    palette: PALETTES.serre,
    escalier: 1100,
    arrivee: 1060,
  },
  {
    etage: 2,
    nom: 'Niveau 2 · Technique',
    largeur: 1240,
    palette: PALETTES.technique,
    escalier: 1100,
    arrivee: 1060,
  },
  {
    etage: 4,
    nom: 'Toit',
    largeur: 760,
    palette: PALETTES.technique,
    escalier: 110,
    arrivee: 150,
  },
];

/** Porte d'entrée verrouillée (rez-de-chaussée) et issue de secours (toit). */
export const PORTE_ENTREE = 70;
export const ISSUE_TOIT = 600;

interface Emplacement {
  x: number;
  style: StylePorte;
}

const PLAN: Record<string, Emplacement> = {
  e0_tuto: { x: 560, style: 'vitree' },
  e1_racines: { x: 330, style: 'arche' },
  e1_lumiere: { x: 610, style: 'double' },
  e1_incubateurs: { x: 870, style: 'hublot' },
  e2_tri: { x: 840, style: 'coulissante' },
  e2_generateurs: { x: 260, style: 'danger' },
  e2_serveurs: { x: 560, style: 'blindee' },
};

export function planEtage(etage: number): PlanEtage {
  return ETAGES.find((e) => e.etage === etage) ?? ETAGES[0];
}

/** Emplacement de la porte d'une salle dans son couloir. */
export function emplacement(salle: SallePublique, salles: SallePublique[]): Emplacement {
  const prevu = PLAN[salle.id];
  if (prevu) return prevu;
  const memeEtage = salles.filter((s) => s.etage === salle.etage && !PLAN[s.id]);
  const rang = memeEtage.findIndex((s) => s.id === salle.id);
  return { x: 180 + rang * 120, style: 'vitree' };
}

// --- Position du joueur dans le bâtiment, gardée pendant la session ---

export interface Position {
  etage: number;
  x: number;
}

const CLE_POSITION = 'sae5.position';

export function lirePosition(): Position {
  try {
    const brute = sessionStorage.getItem(CLE_POSITION);
    if (brute) {
      const position = JSON.parse(brute) as Partial<Position>;
      if (typeof position.etage === 'number' && typeof position.x === 'number') {
        return { etage: position.etage, x: position.x };
      }
    }
  } catch {
    /* stockage indisponible ou abîmé : départ à l'entrée */
  }
  return { etage: 0, x: PORTE_ENTREE + 50 };
}

export function ecrirePosition(position: Position | null): void {
  try {
    if (position) sessionStorage.setItem(CLE_POSITION, JSON.stringify(position));
    else sessionStorage.removeItem(CLE_POSITION);
  } catch {
    /* stockage indisponible */
  }
}
