"""Mécanique « tri » (salle de tri, étage 2) : des déchets arrivent un par un sur le tapis,
et le joueur appuie sur la touche de la bonne couleur avant que le déchet ne passe.

Paramètres :
- boutons : bouton -> nom de couleur, ex. {"1": "jaune", "2": "vert", "3": "bleu"} ;
- dechets : type de déchet -> nom de couleur de sa poubelle,
  ex. {"plastique": "jaune", "verre": "vert", "papier": "bleu"} ;
- objectif : nombre de déchets à bien trier (8 par défaut) ;
- delai_ms : temps pour trier chaque déchet, en millisecondes (3000 par défaut) ;
- delai_min_ms (facultatif) : temps pour trier le dernier déchet. Le tapis accélère
  peu à peu, de delai_ms à delai_min_ms, à mesure que le compteur monte ;
- pause_ms : temps entre deux déchets (800 par défaut) ;
- penalite (facultatif, 0 par défaut) : bons tris retirés au compteur pour chaque
  mauvais tri ou déchet raté ;
- graine (facultatif) : fixe la suite des déchets, pour rejouer la salle à l'identique.

Le front affiche le déchet en cours (enigme_etat.dechet) et le fait avancer jusqu'à
enigme_etat.fin_dechet_a. Un mauvais tri ou un déchet raté est perdu, et coûte la pénalité.
"""

import random
from collections.abc import Callable
from datetime import datetime, timedelta

from app.boitier import VERT, Allumer, Couleur
from app.mecaniques.base import Mecanique, Reponse
from app.mecaniques.outils import verifier_boutons, verifier_entier


class MecaniqueTri(Mecanique):
    def __init__(
        self,
        parametres: dict,
        couleurs: dict[str, Couleur],
        horloge: Callable[[], datetime] = datetime.now,
    ) -> None:
        super().__init__(parametres, couleurs, horloge)
        self.boutons = {int(b): c for b, c in parametres["boutons"].items()}
        self.dechets: dict[str, str] = parametres["dechets"]
        self.objectif = parametres.get("objectif", 8)
        self.delai = timedelta(milliseconds=parametres.get("delai_ms", 3000))
        self.delai_min = timedelta(
            milliseconds=parametres.get(
                "delai_min_ms", parametres.get("delai_ms", 3000)
            )
        )
        self.pause = timedelta(milliseconds=parametres.get("pause_ms", 800))
        self.penalite = parametres.get("penalite", 0)
        self.hasard = random.Random(parametres.get("graine"))

        self.dechet: str | None = None
        self.numero = 0
        self.fin_dechet: datetime | None = None
        self.prochain: datetime | None = None
        self.tries = 0
        self.rates = 0

    @classmethod
    def verifier_parametres(
        cls, parametres: dict, couleurs: dict[str, Couleur]
    ) -> None:
        boutons = parametres.get("boutons")
        verifier_boutons(boutons, couleurs, "boutons")
        dechets = parametres.get("dechets")
        if not isinstance(dechets, dict) or not dechets:
            raise ValueError(
                "« dechets » doit associer au moins un déchet à une couleur."
            )
        for dechet, couleur in dechets.items():
            if couleur not in boutons.values():
                raise ValueError(
                    f"« dechets » : la couleur du déchet « {dechet} » n'est sur aucun bouton."
                )
        for nom in ("objectif", "delai_ms", "delai_min_ms", "pause_ms"):
            verifier_entier(parametres, nom)
        verifier_entier(parametres, "penalite", minimum=0)

    def demarrer(self) -> list:
        self.prochain = self.horloge() + self.pause
        return [Allumer(b, self.couleurs[c]) for b, c in self.boutons.items()]

    def tic(self, maintenant: datetime) -> Reponse:
        if self.dechet is not None and maintenant >= self.fin_dechet:
            self._rater()
            self._retirer_dechet(maintenant)
        elif self.dechet is None and self.prochain and maintenant >= self.prochain:
            self.numero += 1
            self.dechet = self.hasard.choice(list(self.dechets))
            self.fin_dechet = maintenant + self._delai_actuel()
        return Reponse()

    def appui_bouton(self, bouton: int) -> Reponse:
        if self.dechet is None or bouton not in self.boutons:
            return Reponse()
        if self.boutons[bouton] == self.dechets[self.dechet]:
            self.tries += 1
            if self.tries == self.objectif:
                self.dechet = None
                self.fin_dechet = None
                self.prochain = None
                return Reponse(
                    resolue=True, commandes=[Allumer(b, VERT) for b in self.boutons]
                )
        else:
            self._rater()
        self._retirer_dechet(self.horloge())
        return Reponse()

    def etat_public(self) -> dict:
        return {
            "dechet": (
                {"numero": self.numero, "type": self.dechet} if self.dechet else None
            ),
            "fin_dechet_a": (
                self.fin_dechet.isoformat(timespec="milliseconds")
                if self.fin_dechet
                else None
            ),
            "tries": self.tries,
            "objectif": self.objectif,
            "rates": self.rates,
        }

    def _delai_actuel(self) -> timedelta:
        """Le tapis accélère à mesure que le compteur monte."""
        avancee = min(1.0, self.tries / max(1, self.objectif - 1))
        return self.delai - (self.delai - self.delai_min) * avancee

    def _rater(self) -> None:
        self.rates += 1
        self.tries = max(0, self.tries - self.penalite)

    def _retirer_dechet(self, maintenant: datetime) -> None:
        self.dechet = None
        self.fin_dechet = None
        self.prochain = maintenant + self.pause
