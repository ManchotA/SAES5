"""Mécanique « lumiere » (salle de la lumière, étage 1) : une séquence de couleurs, plus des
touches qui changent la couleur de la lumière de la salle.

Le front colore la salle selon la lumière choisie (champs « lumiere » et « composantes »
de enigme_etat). La solution reste une séquence, comme pour la mécanique « sequence ».

Paramètres : ceux de « sequence » (boutons, etapes, erreur), plus :
- lumieres : bouton -> nom de couleur, ex. {"6": "rouge", "7": "vert", "8": "bleu"}. Ces
  touches changent la lumière et ne comptent pas dans la séquence ;
- melange (facultatif, false par défaut) : si true, chaque touche allume ou éteint sa
  couleur, et les couleurs allumées se mélangent comme des lumières (synthèse additive :
  rouge + vert = jaune…). Il reste toujours au moins une couleur allumée ; au départ,
  elles le sont toutes (lumière blanche). Sinon, une touche remplace la lumière par la
  sienne ;
- lumiere_depart (facultatif, sans mélange) : couleur de départ, parmi celles de
  « lumieres ». Sans elle, la salle commence sans lumière colorée.

Les touches des couleurs allumées brillent, les autres restent atténuées.
"""

from collections.abc import Callable
from datetime import datetime

from app.boitier import Allumer, Couleur
from app.mecaniques.base import Reponse
from app.mecaniques.outils import attenuer, verifier_boutons
from app.mecaniques.sequence import MecaniqueSequence

ATTENUATION = 0.25

# Nom de chaque mélange de lumières rouge, verte et bleue (synthèse additive)
MELANGES = {
    frozenset({"rouge"}): "rouge",
    frozenset({"vert"}): "vert",
    frozenset({"bleu"}): "bleu",
    frozenset({"rouge", "vert"}): "jaune",
    frozenset({"rouge", "bleu"}): "magenta",
    frozenset({"vert", "bleu"}): "cyan",
    frozenset({"rouge", "vert", "bleu"}): "blanc",
}


class MecaniqueLumiere(MecaniqueSequence):
    def __init__(
        self,
        parametres: dict,
        couleurs: dict[str, Couleur],
        horloge: Callable[[], datetime] = datetime.now,
    ) -> None:
        super().__init__(parametres, couleurs, horloge)
        self.lumieres = {int(b): c for b, c in parametres["lumieres"].items()}
        self.melange = bool(parametres.get("melange", False))
        if self.melange:
            self.allumees = set(self.lumieres.values())
        else:
            depart = parametres.get("lumiere_depart")
            self.allumees = {depart} if depart else set()

    @classmethod
    def verifier_parametres(
        cls, parametres: dict, couleurs: dict[str, Couleur]
    ) -> None:
        super().verifier_parametres(parametres, couleurs)
        lumieres = parametres.get("lumieres")
        verifier_boutons(lumieres, couleurs, "lumieres")
        if set(lumieres) & set(parametres["boutons"]):
            raise ValueError(
                "une touche ne peut pas servir à la fois à la séquence et à la lumière."
            )
        if not isinstance(parametres.get("melange", False), bool):
            raise TypeError("« melange » doit valoir true ou false.")
        depart = parametres.get("lumiere_depart")
        if depart is not None and depart not in lumieres.values():
            raise ValueError(
                f"« lumiere_depart » doit être une des couleurs de « lumieres », pas {depart!r}."
            )

    @property
    def lumiere(self) -> str | None:
        """Nom de la lumière de la salle (un mélange si plusieurs couleurs sont allumées)."""
        if not self.allumees:
            return None
        if len(self.allumees) == 1:
            return next(iter(self.allumees))
        return MELANGES.get(frozenset(self.allumees), "melange")

    def demarrer(self) -> list:
        return super().demarrer() + self._leds_lumiere()

    def appui_bouton(self, bouton: int) -> Reponse:
        if bouton not in self.lumieres:
            return super().appui_bouton(bouton)
        couleur = self.lumieres[bouton]
        if not self.melange:
            self.allumees = {couleur}
        elif couleur not in self.allumees:
            self.allumees.add(couleur)
        elif len(self.allumees) > 1:
            self.allumees.remove(couleur)
        return Reponse(commandes=self._leds_lumiere())

    def etat_public(self) -> dict:
        ordre = list(dict.fromkeys(self.lumieres.values()))
        return {
            **super().etat_public(),
            "lumiere": self.lumiere,
            "composantes": [c for c in ordre if c in self.allumees],
        }

    def _leds_lumiere(self) -> list:
        return [
            Allumer(
                bouton,
                self.couleurs[couleur]
                if couleur in self.allumees
                else attenuer(self.couleurs[couleur], ATTENUATION),
            )
            for bouton, couleur in self.lumieres.items()
        ]
