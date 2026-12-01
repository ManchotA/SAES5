"""Outils partagés par les mécaniques : vérification des paramètres, couleurs atténuées,
et animations de LEDs programmées dans le temps."""

from datetime import datetime

from app.boitier import NB_BOUTONS, Commande, Couleur


def verifier_boutons(boutons: object, couleurs: dict[str, Couleur], nom: str) -> None:
    """Vérifie un paramètre de la forme {"1": "rouge", ...} (bouton -> couleur de la palette)."""
    if not isinstance(boutons, dict) or not boutons:
        raise ValueError(f"« {nom} » doit associer au moins un bouton à une couleur.")
    for bouton, couleur in boutons.items():
        if not bouton.isdigit() or not 1 <= int(bouton) <= NB_BOUTONS:
            raise ValueError(
                f"« {nom} » : bouton « {bouton} » invalide, de 1 à {NB_BOUTONS}."
            )
        if not isinstance(couleur, str) or couleur not in couleurs:
            raise ValueError(
                f"« {nom} » : couleur « {couleur} » absente de la palette."
            )


def verifier_entier(parametres: dict, nom: str, minimum: int = 1) -> None:
    """Vérifie un paramètre entier facultatif."""
    if nom in parametres:
        valeur = parametres[nom]
        if not isinstance(valeur, int) or isinstance(valeur, bool) or valeur < minimum:
            raise ValueError(
                f"« {nom} » doit être un nombre entier d'au moins {minimum}."
            )


def attenuer(couleur: Couleur, facteur: float) -> Couleur:
    """Version plus sombre d'une couleur (facteur entre 0 et 1)."""
    return tuple(round(composante * facteur) for composante in couleur)


class Programme:
    """Commandes de LEDs prévues à des heures précises (ex. démonstration du Simon).

    La mécanique prévoit les commandes, puis les récupère à chaque tic quand leur heure
    est passée.
    """

    def __init__(self) -> None:
        self._prevues: list[tuple[datetime, int, Commande]] = []
        self._compteur = 0  # garde l'ordre des commandes prévues à la même heure

    def prevoir(self, quand: datetime, commande: Commande) -> None:
        self._prevues.append((quand, self._compteur, commande))
        self._compteur += 1

    def echues(self, maintenant: datetime) -> list[Commande]:
        """Retire et renvoie, dans l'ordre, les commandes dont l'heure est passée."""
        self._prevues.sort(key=lambda prevue: prevue[:2])
        echues = [
            commande for quand, _, commande in self._prevues if quand <= maintenant
        ]
        self._prevues = [prevue for prevue in self._prevues if prevue[0] > maintenant]
        return echues

    def vider(self) -> None:
        self._prevues.clear()
