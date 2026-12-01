"""Sauvegarde de la partie dans une base SQLite (back/data/escape.db), pour la reprendre si
le back s'arrête en pleine partie (plantage, fenêtre fermée par erreur…).

La base garde l'état, jamais le contenu (qui reste dans content/salles.json) :
- partie : début, heure de fin prévue, statut, heure de fin réelle, énigme en cours ;
- salle : étage et mécanique de chaque salle, recopiés du contenu au démarrage ;
- etat_salle : pour chaque partie et chaque salle, résolue ou non, quand, et nombre de
  tentatives (lancements de l'énigme).

Ces données peuvent aussi servir de statistiques (durée des parties, salles qui bloquent).
"""

import logging
from datetime import datetime
from pathlib import Path

from pydantic import NaiveDatetime
from sqlalchemy import update
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Field, Session, SQLModel, create_engine, select

from app.contenu import Salle
from app.partie import Instantane, Partie, Statut

CHEMIN_BASE = Path(__file__).resolve().parents[1] / "data" / "escape.db"
# Statut propre à la base : partie remplacée par une nouvelle avant sa fin
ABANDONNEE = "abandonnee"

journal = logging.getLogger(__name__)

# Les heures sont en heure locale du PC, sans fuseau, comme dans tout le jeu


class PartieEnBase(SQLModel, table=True):
    __tablename__ = "partie"

    id: int | None = Field(default=None, primary_key=True)
    debut: NaiveDatetime
    fin_a: NaiveDatetime
    statut: str
    terminee_a: NaiveDatetime | None = None
    enigme_en_cours: str | None = None


class SalleEnBase(SQLModel, table=True):
    __tablename__ = "salle"

    id: str = Field(primary_key=True)
    etage: int
    mecanique: str


class EtatSalle(SQLModel, table=True):
    __tablename__ = "etat_salle"

    partie_id: int = Field(foreign_key="partie.id", primary_key=True)
    salle_id: str = Field(foreign_key="salle.id", primary_key=True)
    resolue: bool = False
    resolue_a: NaiveDatetime | None = None
    tentatives: int = 0


class Sauvegarde:
    def __init__(self, chemin: Path = CHEMIN_BASE) -> None:
        chemin.parent.mkdir(parents=True, exist_ok=True)
        self.moteur = create_engine(f"sqlite:///{chemin}")
        SQLModel.metadata.create_all(self.moteur)
        self._partie_id: int | None = None
        self._generation: int | None = None
        self._derniere: Instantane | None = None

    def synchroniser_salles(self, salles: dict[str, Salle]) -> None:
        """Recopie dans la base l'étage et la mécanique de chaque salle du contenu."""
        with Session(self.moteur) as session:
            for salle in salles.values():
                session.merge(
                    SalleEnBase(
                        id=salle.id, etage=salle.etage, mecanique=salle.mecanique
                    )
                )
            session.commit()

    def restaurer(self, partie: Partie) -> bool:
        """Reprend dans `partie` la dernière partie en cours, s'il y en a une."""
        with Session(self.moteur) as session:
            ligne = session.exec(
                select(PartieEnBase)
                .where(PartieEnBase.statut == Statut.EN_COURS.value)
                .order_by(PartieEnBase.id.desc())
            ).first()
            if ligne is None:
                return False
            etats = session.exec(
                select(EtatSalle).where(EtatSalle.partie_id == ligne.id)
            ).all()
            resolues = sorted(
                (etat for etat in etats if etat.resolue),
                key=lambda etat: etat.resolue_a or datetime.min,
            )
            instantane = Instantane(
                statut=ligne.statut,
                debut=ligne.debut,
                fin_a=ligne.fin_a,
                terminee_a=ligne.terminee_a,
                salles_resolues=[etat.salle_id for etat in resolues],
                tentatives={
                    etat.salle_id: etat.tentatives for etat in etats if etat.tentatives
                },
                enigme_en_cours=ligne.enigme_en_cours,
            )
            partie_id = ligne.id
        partie.restaurer(instantane)
        self._partie_id = partie_id
        self._generation = partie.generation
        self._derniere = partie.instantane()
        journal.info("Partie %s reprise après un redémarrage.", partie_id)
        return True

    def enregistrer(self, partie: Partie) -> None:
        """Enregistre la partie si elle a changé depuis le dernier enregistrement.

        Une erreur d'écriture est signalée dans le journal, sans jamais bloquer le jeu.
        """
        if partie.statut == Statut.AUCUNE:
            return
        instantane = partie.instantane()
        if partie.generation == self._generation and instantane == self._derniere:
            return
        try:
            self._ecrire(partie, instantane)
        except (SQLAlchemyError, OSError):
            journal.exception("Impossible d'enregistrer la partie.")

    def _ecrire(self, partie: Partie, instantane: Instantane) -> None:
        with Session(self.moteur) as session:
            if partie.generation != self._generation:
                # Nouvelle partie : celles restées « en cours » sont abandonnées
                session.execute(
                    update(PartieEnBase)
                    .where(PartieEnBase.statut == Statut.EN_COURS.value)
                    .values(statut=ABANDONNEE)
                )
                ligne = PartieEnBase(
                    debut=instantane.debut,
                    fin_a=instantane.fin_a,
                    statut=instantane.statut,
                )
                session.add(ligne)
                session.flush()
                self._partie_id = ligne.id
                self._generation = partie.generation
                self._derniere = None
            else:
                ligne = session.get(PartieEnBase, self._partie_id)

            ligne.statut = instantane.statut
            ligne.terminee_a = instantane.terminee_a
            ligne.enigme_en_cours = instantane.enigme_en_cours
            session.add(ligne)

            deja_resolues = (
                set(self._derniere.salles_resolues) if self._derniere else set()
            )
            for salle_id in set(instantane.salles_resolues) | set(
                instantane.tentatives
            ):
                etat = session.get(EtatSalle, (self._partie_id, salle_id)) or EtatSalle(
                    partie_id=self._partie_id, salle_id=salle_id
                )
                etat.resolue = salle_id in instantane.salles_resolues
                etat.tentatives = instantane.tentatives.get(salle_id, 0)
                if (
                    etat.resolue
                    and salle_id not in deja_resolues
                    and etat.resolue_a is None
                ):
                    etat.resolue_a = partie.horloge()
                session.add(etat)
            session.commit()
        self._derniere = instantane
