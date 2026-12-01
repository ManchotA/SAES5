"""Mécaniques d'énigme disponibles, rangées par nom (champ « mecanique » de content/salles.json).

Pour ajouter une mécanique : créer une sous-classe de Mecanique dans ce dossier,
puis l'enregistrer dans MECANIQUES.
"""

from app.mecaniques.base import Mecanique, Reponse
from app.mecaniques.factice import MecaniqueFactice
from app.mecaniques.generateurs import MecaniqueGenerateurs
from app.mecaniques.lumiere import MecaniqueLumiere
from app.mecaniques.sequence import MecaniqueSequence
from app.mecaniques.simon import MecaniqueSimon
from app.mecaniques.tri import MecaniqueTri

MECANIQUES: dict[str, type[Mecanique]] = {
    "factice": MecaniqueFactice,
    "sequence": MecaniqueSequence,
    "lumiere": MecaniqueLumiere,
    "simon": MecaniqueSimon,
    "generateurs": MecaniqueGenerateurs,
    "tri": MecaniqueTri,
}

__all__ = ["MECANIQUES", "Mecanique", "Reponse"]
