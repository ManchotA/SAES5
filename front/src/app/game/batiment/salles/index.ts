// Décor de chaque salle, par identifiant (celui de content/salles.json).
// Une salle sans décor dédié reçoit une pièce simple avec son terminal.

import { generateurs } from './generateurs';
import { incubateurs } from './incubateurs';
import { lumiere } from './lumiere';
import { racines } from './racines';
import { serveurs } from './serveurs';
import { tri } from './tri';
import { tuto } from './tuto';
import { Decor, THEMES } from './types';

const DECORS: Record<string, () => Decor> = {
  e0_tuto: tuto,
  e1_racines: racines,
  e1_lumiere: lumiere,
  e1_incubateurs: incubateurs,
  e2_tri: tri,
  e2_generateurs: generateurs,
  e2_serveurs: serveurs,
};

function generique(): Decor {
  return {
    theme: THEMES.securite,
    sortie: { x: 30, style: 'vitree' },
    terminal: 240,
    dessiner: () => undefined,
  };
}

/** Un décor neuf à chaque visite (chaque décor garde ses propres objets à l'écran). */
export function decorDe(salleId: string): Decor {
  return (DECORS[salleId] ?? generique)();
}
