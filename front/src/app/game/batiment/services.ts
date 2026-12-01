// Accès, depuis les scènes Phaser, aux services Angular rangés dans le registre du jeu
// par GameComponent (game.ts), et à la palette de couleurs chargée au départ.

import Phaser from 'phaser';
import { SallePublique } from '../../services/models';
import { ParametresService } from '../../services/parametres.service';
import { PartieService } from '../../services/partie.service';
import { Couleurs } from './outils';

export interface Services {
  partie: PartieService;
  parametres: ParametresService;
  salles: SallePublique[];
  couleurs: Couleurs;
  retourMenu: () => void;
}

export function services(scene: Phaser.Scene): Services {
  const registre = scene.registry;
  return {
    partie: registre.get('partie') as PartieService,
    parametres: registre.get('parametres') as ParametresService,
    salles: (registre.get('salles') as SallePublique[] | undefined) ?? [],
    couleurs: (registre.get('couleurs') as Couleurs | undefined) ?? {},
    retourMenu: registre.get('retourMenu') as () => void,
  };
}

/** Message d'erreur lisible d'une requête refusée par le back ({ "erreur": "..." }). */
export function messageErreur(erreur: unknown): string {
  const corps = (erreur as { error?: { erreur?: unknown } } | null)?.error;
  return typeof corps?.erreur === 'string' ? corps.erreur : 'Action impossible pour le moment.';
}
