from sqlmodel import Session, select

from app.boitier import EteindreTout
from app.contenu import Contenu, Salle
from app.partie import Partie
from app.sauvegarde import EtatSalle, PartieEnBase, SalleEnBase, Sauvegarde

SALLES = [
    Salle(id="e1_a", etage=1, nom="A", mecanique="factice"),
    Salle(id="e1_b", etage=1, nom="B", mecanique="factice"),
    Salle(id="finale", etage=4, nom="Finale", mecanique="factice"),
]


def nouvelle_partie(horloge, salles=SALLES) -> Partie:
    return Partie(Contenu(couleurs={}, salles={s.id: s for s in salles}), horloge)


def resoudre(partie: Partie, salle_id: str) -> None:
    partie.lancer_enigme(salle_id)
    partie.appui_bouton(1)


def redemarrer(chemin, horloge, salles=SALLES) -> tuple[Partie, bool]:
    """Simule un redémarrage du back : nouvelle partie vide, puis reprise depuis la base."""
    partie = nouvelle_partie(horloge, salles)
    sauvegarde = Sauvegarde(chemin)
    sauvegarde.synchroniser_salles(partie.salles)
    return partie, sauvegarde.restaurer(partie)


def test_une_partie_en_cours_est_reprise_apres_un_redemarrage(tmp_path, horloge):
    chemin = tmp_path / "escape.db"
    sauvegarde = Sauvegarde(chemin)
    partie = nouvelle_partie(horloge)
    partie.nouvelle()
    resoudre(partie, "e1_b")
    partie.lancer_enigme("e1_a")
    partie.lancer_enigme("e1_a")
    sauvegarde.enregistrer(partie)
    avant = partie.etat()

    reprise, restauree = redemarrer(chemin, horloge)

    assert restauree
    assert reprise.etat() == avant
    assert reprise.tentatives == {"e1_a": 2, "e1_b": 1}


def test_l_enigme_en_cours_repart_du_debut_et_rallume_ses_leds(tmp_path, horloge):
    chemin = tmp_path / "escape.db"
    sauvegarde = Sauvegarde(chemin)
    partie = nouvelle_partie(horloge)
    partie.nouvelle()
    partie.lancer_enigme("e1_a")
    sauvegarde.enregistrer(partie)

    reprise, _ = redemarrer(chemin, horloge)

    assert reprise.enigme_en_cours == "e1_a"
    assert EteindreTout() in reprise.prendre_commandes()
    assert reprise.appui_bouton(1) == "e1_a"


def test_sans_partie_en_cours_rien_n_est_repris(tmp_path, horloge):
    reprise, restauree = redemarrer(tmp_path / "escape.db", horloge)
    assert not restauree
    assert reprise.etat()["statut"] == "aucune"


def test_une_partie_terminee_n_est_pas_reprise(tmp_path, horloge):
    chemin = tmp_path / "escape.db"
    sauvegarde = Sauvegarde(chemin)
    partie = nouvelle_partie(horloge)
    partie.nouvelle()
    partie.declarer_defaite()
    sauvegarde.enregistrer(partie)

    _, restauree = redemarrer(chemin, horloge)

    assert not restauree


def test_le_temps_continue_pendant_que_le_back_est_arrete(tmp_path, horloge):
    chemin = tmp_path / "escape.db"
    sauvegarde = Sauvegarde(chemin)
    partie = nouvelle_partie(horloge)
    partie.nouvelle()
    sauvegarde.enregistrer(partie)

    horloge.avancer(minutes=50)
    reprise, _ = redemarrer(chemin, horloge)

    assert reprise.etat()["statut"] == "perdue"


def test_une_nouvelle_partie_abandonne_l_ancienne(tmp_path, horloge):
    chemin = tmp_path / "escape.db"
    sauvegarde = Sauvegarde(chemin)
    partie = nouvelle_partie(horloge)
    partie.nouvelle()
    sauvegarde.enregistrer(partie)
    partie.nouvelle()
    sauvegarde.enregistrer(partie)

    with Session(sauvegarde.moteur) as session:
        statuts = [p.statut for p in session.exec(select(PartieEnBase)).all()]
    assert statuts == ["abandonnee", "en_cours"]


def test_la_base_garde_les_salles_et_l_historique(tmp_path, horloge):
    chemin = tmp_path / "escape.db"
    sauvegarde = Sauvegarde(chemin)
    sauvegarde.synchroniser_salles({s.id: s for s in SALLES})
    partie = nouvelle_partie(horloge)
    partie.nouvelle()
    horloge.avancer(minutes=3)
    resoudre(partie, "e1_a")
    sauvegarde.enregistrer(partie)

    with Session(sauvegarde.moteur) as session:
        salles = session.exec(select(SalleEnBase)).all()
        etat = session.exec(select(EtatSalle)).one()
    assert {s.id for s in salles} == {"e1_a", "e1_b", "finale"}
    assert (etat.salle_id, etat.resolue, etat.tentatives) == ("e1_a", True, 1)
    assert etat.resolue_a == partie.debut.replace(minute=3)


def test_une_salle_retiree_du_contenu_est_ignoree_a_la_reprise(tmp_path, horloge):
    chemin = tmp_path / "escape.db"
    sauvegarde = Sauvegarde(chemin)
    partie = nouvelle_partie(horloge)
    partie.nouvelle()
    resoudre(partie, "e1_b")
    sauvegarde.enregistrer(partie)

    reprise, _ = redemarrer(chemin, horloge, salles=[SALLES[0], SALLES[2]])

    assert reprise.etat()["salles_resolues"] == []
