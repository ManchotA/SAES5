"""Mécanique « generateurs » (salle des générateurs, étage 2) : les 10 touches s'allument de
couleurs au hasard, et le joueur doit éteindre vite toutes les touches de la couleur cible,
sans toucher les autres, avant la fin du temps. Plusieurs manches à réussir.

Paramètres :
- couleurs : noms des couleurs utilisées, au moins 2, ex. ["rouge", "vert", "bleu"] ;
- manches : nombre de manches à réussir (4 par défaut) ;
- duree_manche_s : temps pour chaque manche, en secondes (8 par défaut) ;
- duree_min_s (facultatif) : temps de la dernière manche. Le temps diminue d'une manche
  à l'autre, de duree_manche_s à duree_min_s ;
- cibles : nombre de touches à éteindre à chaque manche (3 par défaut, de 1 à 9) ;
- cibles_max (facultatif) : nombre de touches à éteindre à la dernière manche. Il augmente
  d'une manche à l'autre, de cibles à cibles_max ;
- inverses (facultatif, 0 par défaut) : une manche sur « inverses » est inversée. Il faut
  alors éteindre toutes les touches qui ne sont PAS de la couleur cible ;
- graine (facultatif) : fixe les tirages, pour rejouer la salle à l'identique.

La couleur cible est donnée au front (enigme_etat.cible et enigme_etat.inverse), qui la
montre dans la salle. Une touche juste s'éteint. Une touche fausse, ou la fin du temps,
relance la manche avec un nouveau tirage, sans rien afficher d'autre.
"""

import random
from collections.abc import Callable
from datetime import datetime, timedelta

from app.boitier import NB_BOUTONS, NOIR, VERT, Allumer, Couleur
from app.mecaniques.base import Mecanique, Reponse
from app.mecaniques.outils import verifier_entier

TOUCHES = range(1, NB_BOUTONS + 1)


class MecaniqueGenerateurs(Mecanique):
    def __init__(
        self,
        parametres: dict,
        couleurs: dict[str, Couleur],
        horloge: Callable[[], datetime] = datetime.now,
    ) -> None:
        super().__init__(parametres, couleurs, horloge)
        self.teintes: list[str] = parametres["couleurs"]
        self.nb_manches = parametres.get("manches", 4)
        self.duree_manche = timedelta(seconds=parametres.get("duree_manche_s", 8))
        self.duree_min = timedelta(
            seconds=parametres.get("duree_min_s", parametres.get("duree_manche_s", 8))
        )
        self.nb_cibles = parametres.get("cibles", 3)
        self.cibles_max = parametres.get("cibles_max", self.nb_cibles)
        self.inverses = parametres.get("inverses", 0)
        self.inverse = False
        self.hasard = random.Random(parametres.get("graine"))

        self.manche = 0  # manches réussies
        self.cible: str | None = None
        self.disposition: dict[int, str] = {}
        self.restantes: set[int] = set()
        self.fin_manche: datetime | None = None

    @classmethod
    def verifier_parametres(
        cls, parametres: dict, couleurs: dict[str, Couleur]
    ) -> None:
        teintes = parametres.get("couleurs")
        if not isinstance(teintes, list) or len(set(map(str, teintes))) < 2:
            raise ValueError(
                "« couleurs » doit lister au moins 2 couleurs différentes."
            )
        for teinte in teintes:
            if not isinstance(teinte, str) or teinte not in couleurs:
                raise ValueError(
                    f"« couleurs » : couleur « {teinte} » absente de la palette."
                )
        for nom in ("manches", "duree_manche_s", "duree_min_s", "cibles", "cibles_max"):
            verifier_entier(parametres, nom)
        verifier_entier(parametres, "inverses", minimum=0)
        for nom in ("cibles", "cibles_max"):
            if parametres.get(nom, 3) >= NB_BOUTONS:
                raise ValueError(f"« {nom} » doit être inférieur à {NB_BOUTONS}.")

    def demarrer(self) -> list:
        return self._nouvelle_manche(self.horloge())

    def appui_bouton(self, bouton: int) -> Reponse:
        if bouton in self.restantes:
            self.restantes.discard(bouton)
            if self.restantes:
                return Reponse(commandes=[Allumer(bouton, NOIR)])
            self.manche += 1
            if self.manche == self.nb_manches:
                self.cible = None
                self.fin_manche = None
                return Reponse(
                    resolue=True, commandes=[Allumer(b, VERT) for b in TOUCHES]
                )
            return Reponse(commandes=self._nouvelle_manche(self.horloge()))

        if bouton in self.disposition and not self._a_eteindre(
            bouton
        ):  # mauvaise touche
            return Reponse(commandes=self._nouvelle_manche(self.horloge()))
        return Reponse()  # touche déjà éteinte

    def tic(self, maintenant: datetime) -> Reponse:
        if self.fin_manche is not None and maintenant >= self.fin_manche:
            return Reponse(commandes=self._nouvelle_manche(maintenant))
        return Reponse()

    def etat_public(self) -> dict:
        return {
            "manches_reussies": self.manche,
            "nb_manches": self.nb_manches,
            "cible": self.cible,
            "inverse": self.inverse,
            "restantes": len(self.restantes),
            "fin_manche_a": (
                self.fin_manche.isoformat(timespec="milliseconds")
                if self.fin_manche
                else None
            ),
        }

    def _a_eteindre(self, bouton: int) -> bool:
        """Cette touche fait-elle partie de celles à éteindre dans la manche en cours ?"""
        de_la_cible = self.disposition.get(bouton) == self.cible
        return de_la_cible != self.inverse

    def _progression(self) -> float:
        """De 0 (première manche) à 1 (dernière manche)."""
        return self.manche / max(1, self.nb_manches - 1)

    def _nouvelle_manche(self, maintenant: datetime) -> list:
        """Tire une couleur cible et une nouvelle disposition des couleurs sur les touches."""
        self.cible = self.hasard.choice(self.teintes)
        self.inverse = bool(self.inverses) and (self.manche + 1) % self.inverses == 0
        autres = [teinte for teinte in self.teintes if teinte != self.cible]
        ecart = self.cibles_max - self.nb_cibles
        nombre = round(self.nb_cibles + ecart * self._progression())
        choisies = set(self.hasard.sample(list(TOUCHES), nombre))
        # Manche inversée : presque tout est de la couleur cible, sauf les touches à éteindre
        self.disposition = {
            touche: self.cible
            if (touche in choisies) != self.inverse
            else self.hasard.choice(autres)
            for touche in TOUCHES
        }
        self.restantes = choisies
        raccourci = (self.duree_manche - self.duree_min) * self._progression()
        self.fin_manche = maintenant + self.duree_manche - raccourci
        return [Allumer(b, self.couleurs[c]) for b, c in self.disposition.items()]
