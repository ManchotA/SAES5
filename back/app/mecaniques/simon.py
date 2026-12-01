"""Mécanique « simon » (salle des serveurs, étage 2) : le boîtier montre une suite de
couleurs, le joueur la reproduit. À chaque manche réussie, la suite s'allonge d'une couleur.

Paramètres :
- boutons : bouton -> nom de couleur, ex. {"1": "rouge", "2": "vert", "3": "bleu"} ;
- manches : nombre de manches à réussir (5 par défaut) ;
- longueur_depart : longueur de la suite à la première manche (3 par défaut) ;
- duree_flash_ms (500 par défaut) et pause_ms (250 par défaut) : rythme de la démonstration ;
- graine (facultatif) : fixe le tirage de la suite, pour la rejouer à l'identique ;
- erreur (facultatif) :
  - recommencer : "manche" (la manche est rejouée, par défaut) ou "tout" (retour à la
    première manche).

Pendant la démonstration, les appuis sont ignorés. Une erreur ne s'affiche pas : la
démonstration est simplement rejouée. Chaque appui fait briller la touche pressée,
qu'il soit juste ou faux.
"""

import random
from collections.abc import Callable
from datetime import datetime, timedelta

from app.boitier import VERT, Allumer, Clignoter, Couleur
from app.mecaniques.base import Mecanique, Reponse
from app.mecaniques.outils import Programme, attenuer, verifier_boutons, verifier_entier

RECOMMENCER = ("manche", "tout")
ATTENUATION = 0.25
DELAI_AVANT_DEMONSTRATION = timedelta(milliseconds=800)
DUREE_APPUI = 200


class MecaniqueSimon(Mecanique):
    def __init__(
        self,
        parametres: dict,
        couleurs: dict[str, Couleur],
        horloge: Callable[[], datetime] = datetime.now,
    ) -> None:
        super().__init__(parametres, couleurs, horloge)
        self.boutons = {int(b): c for b, c in parametres["boutons"].items()}
        self.nb_manches = parametres.get("manches", 5)
        self.longueur_depart = parametres.get("longueur_depart", 3)
        self.duree_flash = parametres.get("duree_flash_ms", 500)
        self.pause = parametres.get("pause_ms", 250)
        self.recommencer = parametres.get("erreur", {}).get("recommencer", "manche")
        hasard = random.Random(parametres.get("graine"))
        longueur_max = self.longueur_depart + self.nb_manches - 1
        self.suite = [hasard.choice(list(self.boutons)) for _ in range(longueur_max)]

        self.manche = 0  # manches réussies
        self.position = 0
        self.phase = "demonstration"
        self.fin_demonstration = datetime.min
        self.programme = Programme()

    @classmethod
    def verifier_parametres(
        cls, parametres: dict, couleurs: dict[str, Couleur]
    ) -> None:
        verifier_boutons(parametres.get("boutons"), couleurs, "boutons")
        for nom in ("manches", "longueur_depart", "duree_flash_ms", "pause_ms"):
            verifier_entier(parametres, nom)
        erreur = parametres.get("erreur", {})
        if not isinstance(erreur, dict):
            raise TypeError("« erreur » doit être un objet.")
        inconnus = set(erreur) - {"recommencer"}
        if inconnus:
            raise ValueError(
                f"réglage d'erreur inconnu : {', '.join(sorted(inconnus))}."
            )
        if erreur.get("recommencer", "manche") not in RECOMMENCER:
            raise ValueError(
                f"« erreur.recommencer » doit valoir {' ou '.join(RECOMMENCER)}."
            )

    @property
    def longueur(self) -> int:
        """Longueur de la suite à reproduire pendant la manche en cours."""
        return self.longueur_depart + self.manche

    def demarrer(self) -> list:
        self._preparer_demonstration(self.horloge())
        return [
            Allumer(bouton, attenuer(self.couleurs[couleur], ATTENUATION))
            for bouton, couleur in self.boutons.items()
        ]

    def tic(self, maintenant: datetime) -> Reponse:
        commandes = self.programme.echues(maintenant)
        if self.phase == "demonstration" and maintenant >= self.fin_demonstration:
            self.phase = "saisie"
        return Reponse(commandes=commandes)

    def appui_bouton(self, bouton: int) -> Reponse:
        if self.phase != "saisie" or bouton not in self.boutons:
            return Reponse()
        couleur = self.couleurs[self.boutons[bouton]]
        retour = [Clignoter(bouton, couleur, DUREE_APPUI)]

        if bouton != self.suite[self.position]:
            if self.recommencer == "tout":
                self.manche = 0
            self._preparer_demonstration(self.horloge())
            return Reponse(commandes=retour)

        self.position += 1
        if self.position < self.longueur:
            return Reponse(commandes=retour)

        self.manche += 1
        if self.manche == self.nb_manches:
            self.phase = "terminee"
            return Reponse(
                resolue=True, commandes=[Allumer(b, VERT) for b in self.boutons]
            )
        self._preparer_demonstration(self.horloge())
        return Reponse(commandes=retour)

    def etat_public(self) -> dict:
        return {
            "phase": self.phase,
            "manches_reussies": self.manche,
            "nb_manches": self.nb_manches,
            "longueur": self.longueur,
        }

    def _preparer_demonstration(self, maintenant: datetime) -> None:
        """Prévoit la démonstration de la suite, touche par touche, après un court délai."""
        self.phase = "demonstration"
        self.position = 0
        self.programme.vider()
        debut = maintenant + DELAI_AVANT_DEMONSTRATION
        pas = timedelta(milliseconds=self.duree_flash + self.pause)
        for i, bouton in enumerate(self.suite[: self.longueur]):
            couleur = self.couleurs[self.boutons[bouton]]
            self.programme.prevoir(
                debut + i * pas, Clignoter(bouton, couleur, self.duree_flash)
            )
        self.fin_demonstration = debut + self.longueur * pas
