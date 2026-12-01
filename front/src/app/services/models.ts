export interface DocumentSalle { id: string; titre: string; texte: string; }

export interface SallePublique {
  id: string;
  etage: number;
  nom: string;
  documents: DocumentSalle[];
  /** Ce que le jeu dessine pour aider à trouver la solution (contrat §1). */
  indices?: Record<string, unknown>;
}

export type Statut = 'aucune' | 'en_cours' | 'gagnee' | 'perdue';

/** Avancement de l'énigme en cours (contrat §1). Les champs nommés ici sont ceux de la
 *  mécanique « sequence » ; les autres mécaniques envoient leurs propres champs. */
export interface EnigmeEtat {
  etapes_reussies: number;
  nb_etapes: number;
  longueur_etape: number;
  [champ: string]: unknown;
}

export interface Partie {
  statut: Statut;
  fin_a: string | null;
  etages_ouverts: number[];
  salles_resolues: string[];
  enigme_en_cours: string | null;
  enigme_etat: EnigmeEtat | null;
}

export type TypeEvenement =
  | 'enigme_progression'
  | 'enigme_resolue'
  | 'partie_terminee'
  | 'boitier_deconnecte'
  | 'boitier_reconnecte';

export interface EvenementWs {
  type: TypeEvenement;
  salle?: string;
  partie: Partie;
}