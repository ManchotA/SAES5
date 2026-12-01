"""Logique d'une partie : progression dans les étages, énigmes et timer.

L'état renvoyé par Partie.etat() suit le contrat de docs/contrats.md.
La classe ne fait aucun envoi elle-même : elle note les événements à diffuser aux écrans
et les commandes de LEDs, que le serveur récupère après chaque action
(prendre_evenements, prendre_commandes).
"""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import StrEnum

from app.boitier import Commande, EteindreTout
from app.contenu import Contenu, Salle
from app.mecaniques import MECANIQUES, Mecanique, Reponse

DUREE_PARTIE = timedelta(minutes=45)


class Statut(StrEnum):
    AUCUNE = "aucune"
    EN_COURS = "en_cours"
    GAGNEE = "gagnee"
    PERDUE = "perdue"


@dataclass
class Instantane:
    """Photo d'une partie, pour la sauvegarder et la reprendre (voir app/sauvegarde.py)."""

    statut: str
    debut: datetime | None
    fin_a: datetime | None
    terminee_a: datetime | None
    salles_resolues: list[str]
    tentatives: dict[str, int]
    enigme_en_cours: str | None


class ErreurPartie(Exception):
    """Action refusée. Le message est lisible par un humain."""


class SalleInconnue(ErreurPartie):
    """Aucune salle ne porte cet identifiant (404 côté API)."""


class ActionImpossible(ErreurPartie):
    """L'action n'est pas possible dans l'état actuel de la partie (409 côté API)."""


class Partie:
    """La partie en cours. Il n'y en a qu'une à la fois.

    `horloge` renvoie l'heure actuelle : les tests en passent une fausse pour simuler
    le temps qui passe. Chaque action revérifie d'abord l'heure, pour qu'aucune action
    ne soit acceptée après la fin du timer.
    """

    def __init__(
        self,
        contenu: Contenu,
        horloge: Callable[[], datetime] = datetime.now,
        duree: timedelta = DUREE_PARTIE,
    ) -> None:
        self.salles = contenu.salles
        self.couleurs = contenu.couleurs
        self.horloge = horloge
        self.duree = duree
        self.statut = Statut.AUCUNE
        self.debut: datetime | None = None
        self.fin_a: datetime | None = None
        self.terminee_a: datetime | None = None
        self.salles_resolues: list[str] = []
        self.tentatives: dict[str, int] = {}  # nombre de lancements de chaque énigme
        self.enigme_en_cours: str | None = None
        self.generation = 0  # augmente à chaque nouvelle partie (sert à la sauvegarde)
        self._mecanique: Mecanique | None = None
        self._evenements: list[dict] = []
        self._commandes: list[Commande] = []

    # --- Actions du joueur ---

    def nouvelle(self) -> None:
        """Démarre une nouvelle partie, en effaçant celle en cours s'il y en a une."""
        self.debut = self.horloge().replace(microsecond=0)
        self.statut = Statut.EN_COURS
        self.fin_a = self.debut + self.duree
        self.terminee_a = None
        self.salles_resolues = []
        self.tentatives = {}
        self.generation += 1
        self._arreter_enigme()
        self._commandes.append(EteindreTout())

    def lancer_enigme(self, salle_id: str) -> None:
        """Le joueur active le panneau d'une salle : son énigme devient l'énigme en cours.

        Une autre énigme en cours est remplacée, et relancer la même la redémarre.
        """
        self.verifier_temps()
        salle = self._salle(salle_id)
        if self.statut != Statut.EN_COURS:
            raise ActionImpossible("Aucune partie en cours.")
        if salle.etage not in self.etages_ouverts():
            raise ActionImpossible(f"L'étage {salle.etage} n'est pas encore ouvert.")
        if salle_id in self.salles_resolues:
            raise ActionImpossible(f"La salle {salle_id} est déjà résolue.")
        self.tentatives[salle_id] = self.tentatives.get(salle_id, 0) + 1
        self._demarrer_enigme(salle)

    def annuler_enigme(self, salle_id: str) -> None:
        """Le joueur quitte la salle sans résoudre l'énigme. Sans effet si elle n'est pas en cours."""
        self.verifier_temps()
        self._salle(salle_id)
        if self.enigme_en_cours == salle_id:
            self._arreter_enigme()
            self._commandes.append(EteindreTout())

    def appui_bouton(self, bouton: int) -> str | None:
        """Transmet un appui du boîtier à l'énigme en cours.

        Renvoie l'id de la salle si cet appui la résout, sinon None.
        L'appui est ignoré s'il n'y a pas d'énigme en cours.
        """
        self.verifier_temps()
        if self._mecanique is None:
            return None
        return self._traiter(lambda mecanique: mecanique.appui_bouton(bouton))

    # --- Temps ---

    def tic(self) -> None:
        """Appelée régulièrement par le serveur : fin du timer et énigmes liées au temps."""
        self.verifier_temps()
        if self._mecanique is not None:
            self._traiter(lambda mecanique: mecanique.tic(self.horloge()))

    def verifier_temps(self) -> None:
        """Déclare la défaite si l'heure de fin est atteinte."""
        if self.statut == Statut.EN_COURS and self.horloge() >= self.fin_a:
            self._commandes.append(EteindreTout())
            self._terminer(Statut.PERDUE)

    # --- Outils de test, utilisés par le simulateur ---

    def resoudre_enigme_en_cours(self) -> None:
        """Résout l'énigme en cours sans la jouer."""
        self.verifier_temps()
        if self.enigme_en_cours is None:
            raise ActionImpossible("Aucune énigme en cours.")
        self._resoudre(self.enigme_en_cours)

    def declarer_defaite(self) -> None:
        """Termine la partie comme si le temps était écoulé."""
        self.verifier_temps()
        if self.statut != Statut.EN_COURS:
            raise ActionImpossible("Aucune partie en cours.")
        self._commandes.append(EteindreTout())
        self._terminer(Statut.PERDUE)

    # --- Codes de triche, en développement seulement (routes /api/triche) ---

    def tricher_resoudre(self, salle_id: str) -> None:
        """Résout une salle sans la jouer, même si son étage n'est pas encore ouvert."""
        self.verifier_temps()
        self._salle(salle_id)
        self._exiger_partie_en_cours()
        if salle_id in self.salles_resolues:
            return
        if self.enigme_en_cours is not None:
            self._commandes.append(EteindreTout())
        self._resoudre(salle_id)

    def tricher_ouvrir(self, etage: int) -> None:
        """Ouvre un étage en résolvant toutes les salles des étages du dessous."""
        self.verifier_temps()
        self._exiger_partie_en_cours()
        for salle in self.salles.values():
            if salle.etage < etage and salle.id not in self.salles_resolues:
                self.tricher_resoudre(salle.id)

    def tricher_temps(self) -> None:
        """Remet le chrono au temps de départ."""
        self.verifier_temps()
        self._exiger_partie_en_cours()
        self.fin_a = self.horloge().replace(microsecond=0) + self.duree

    def _exiger_partie_en_cours(self) -> None:
        if self.statut != Statut.EN_COURS:
            raise ActionImpossible("Aucune partie en cours.")

    # --- Lecture de l'état ---

    def etages_ouverts(self) -> list[int]:
        """Un étage est ouvert quand toutes les salles des étages du dessous sont résolues."""
        if self.statut == Statut.AUCUNE:
            return []
        etages = sorted({salle.etage for salle in self.salles.values()})
        return [
            etage
            for etage in etages
            if all(
                salle.id in self.salles_resolues
                for salle in self.salles.values()
                if salle.etage < etage
            )
        ]

    def etat(self) -> dict:
        """État de la partie au format du contrat."""
        self.verifier_temps()
        return {
            "statut": self.statut.value,
            "fin_a": self.fin_a.isoformat() if self.fin_a else None,
            "etages_ouverts": self.etages_ouverts(),
            "salles_resolues": list(self.salles_resolues),
            "enigme_en_cours": self.enigme_en_cours,
            "enigme_etat": self._mecanique.etat_public() if self._mecanique else None,
        }

    def prendre_evenements(self) -> list[dict]:
        """Événements survenus depuis le dernier appel, à diffuser aux écrans."""
        evenements, self._evenements = self._evenements, []
        return evenements

    def prendre_commandes(self) -> list[Commande]:
        """Commandes de LEDs survenues depuis le dernier appel, à envoyer au boîtier."""
        commandes, self._commandes = self._commandes, []
        return commandes

    # --- Sauvegarde ---

    def instantane(self) -> Instantane:
        """Ce qu'il faut garder pour reprendre la partie après un redémarrage du back."""
        return Instantane(
            statut=self.statut.value,
            debut=self.debut,
            fin_a=self.fin_a,
            terminee_a=self.terminee_a,
            salles_resolues=list(self.salles_resolues),
            tentatives=dict(self.tentatives),
            enigme_en_cours=self.enigme_en_cours,
        )

    def restaurer(self, instantane: Instantane) -> None:
        """Reprend une partie sauvegardée. L'énigme en cours repart du début.

        Les salles qui n'existent plus dans le contenu sont ignorées.
        """
        self.statut = Statut(instantane.statut)
        self.debut = instantane.debut
        self.fin_a = instantane.fin_a
        self.terminee_a = instantane.terminee_a
        self.salles_resolues = [
            s for s in instantane.salles_resolues if s in self.salles
        ]
        self.tentatives = {
            s: n for s, n in instantane.tentatives.items() if s in self.salles
        }
        self.generation += 1
        self._arreter_enigme()
        self._commandes.append(EteindreTout())
        salle_id = instantane.enigme_en_cours
        if (
            self.statut == Statut.EN_COURS
            and salle_id in self.salles
            and salle_id not in self.salles_resolues
        ):
            self._demarrer_enigme(self.salles[salle_id])

    # --- Interne ---

    def _demarrer_enigme(self, salle: Salle) -> None:
        self.enigme_en_cours = salle.id
        self._mecanique = MECANIQUES[salle.mecanique](
            salle.parametres, self.couleurs, self.horloge
        )
        self._commandes.append(EteindreTout())
        self._commandes.extend(self._mecanique.demarrer())

    def _traiter(self, evenement: Callable[[Mecanique], Reponse]) -> str | None:
        mecanique = self._mecanique
        salle_id = self.enigme_en_cours
        avant = mecanique.etat_public()
        reponse = evenement(mecanique)
        self._commandes.extend(reponse.commandes)
        if reponse.resolue:
            self._resoudre(salle_id)
            return salle_id
        if mecanique.etat_public() != avant:
            self._evenements.append({"type": "enigme_progression", "salle": salle_id})
        return None

    def _resoudre(self, salle_id: str) -> None:
        self.salles_resolues.append(salle_id)
        self._arreter_enigme()
        self._evenements.append({"type": "enigme_resolue", "salle": salle_id})
        if self.salles[salle_id].est_finale:
            self._terminer(Statut.GAGNEE)

    def _terminer(self, statut: Statut) -> None:
        self.statut = statut
        self.terminee_a = self.horloge()
        self._arreter_enigme()
        self._evenements.append({"type": "partie_terminee"})

    def _salle(self, salle_id: str) -> Salle:
        try:
            return self.salles[salle_id]
        except KeyError:
            raise SalleInconnue(f"Salle inconnue : {salle_id}") from None

    def _arreter_enigme(self) -> None:
        self.enigme_en_cours = None
        self._mecanique = None
