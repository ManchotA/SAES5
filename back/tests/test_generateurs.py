import pytest

from app.boitier import NOIR, VERT, Allumer
from app.mecaniques.generateurs import MecaniqueGenerateurs

PALETTE = {"rouge": (200, 0, 0), "vert": (0, 200, 0), "bleu": (0, 0, 200)}


def generateurs(horloge, **autres) -> MecaniqueGenerateurs:
    parametres = {"couleurs": ["rouge", "vert", "bleu"], "graine": 3, **autres}
    mecanique = MecaniqueGenerateurs(parametres, PALETTE, horloge)
    mecanique.demarrer()
    return mecanique


def une_touche_fausse(mecanique) -> int:
    return next(t for t, c in mecanique.disposition.items() if c != mecanique.cible)


def reussir_la_manche(mecanique):
    for touche in sorted(mecanique.restantes):
        reponse = mecanique.appui_bouton(touche)
    return reponse


def test_au_lancement_les_10_touches_s_allument_avec_les_cibles(horloge):
    mecanique = MecaniqueGenerateurs(
        {"couleurs": ["rouge", "vert"], "cibles": 4, "graine": 1}, PALETTE, horloge
    )
    commandes = mecanique.demarrer()

    assert [c.bouton for c in commandes] == list(range(1, 11))
    cibles = [t for t, c in mecanique.disposition.items() if c == mecanique.cible]
    assert len(cibles) == 4
    assert set(cibles) == mecanique.restantes


def test_une_touche_juste_s_eteint(horloge):
    mecanique = generateurs(horloge)
    touche = min(mecanique.restantes)

    reponse = mecanique.appui_bouton(touche)

    assert reponse.commandes == [Allumer(touche, NOIR)]
    assert mecanique.etat_public()["restantes"] == 2


def test_eteindre_toutes_les_cibles_passe_a_la_manche_suivante(horloge):
    mecanique = generateurs(horloge)

    reponse = reussir_la_manche(mecanique)

    assert len(reponse.commandes) == 10  # nouveau tirage
    assert mecanique.etat_public()["manches_reussies"] == 1
    assert mecanique.etat_public()["restantes"] == 3


def test_reussir_toutes_les_manches_resout_l_enigme(horloge):
    mecanique = generateurs(horloge, manches=2)
    reussir_la_manche(mecanique)

    reponse = reussir_la_manche(mecanique)

    assert reponse.resolue
    assert reponse.commandes == [Allumer(t, VERT) for t in range(1, 11)]


def test_une_touche_fausse_relance_la_manche(horloge):
    mecanique = generateurs(horloge)
    mecanique.appui_bouton(min(mecanique.restantes))

    reponse = mecanique.appui_bouton(une_touche_fausse(mecanique))

    assert len(reponse.commandes) == 10
    assert mecanique.etat_public()["manches_reussies"] == 0
    assert mecanique.etat_public()["restantes"] == 3


def test_une_touche_deja_eteinte_est_ignoree(horloge):
    mecanique = generateurs(horloge)
    touche = min(mecanique.restantes)
    mecanique.appui_bouton(touche)

    assert mecanique.appui_bouton(touche).commandes == []
    assert mecanique.etat_public()["restantes"] == 2


def test_la_fin_du_temps_relance_la_manche(horloge):
    mecanique = generateurs(horloge, duree_manche_s=5)
    mecanique.appui_bouton(min(mecanique.restantes))

    horloge.avancer(seconds=4)
    assert mecanique.tic(horloge()).commandes == []

    horloge.avancer(seconds=1)
    assert len(mecanique.tic(horloge()).commandes) == 10
    assert mecanique.etat_public()["restantes"] == 3


def test_l_avancement_visible_donne_la_cible_et_la_fin_de_manche(horloge):
    mecanique = generateurs(horloge, duree_manche_s=8)
    etat = mecanique.etat_public()
    assert etat["cible"] in ("rouge", "vert", "bleu")
    assert etat["fin_manche_a"] == "2026-10-25T15:00:08.000"


@pytest.mark.parametrize(
    "parametres",
    [
        {},
        {"couleurs": ["rouge"]},
        {"couleurs": ["rouge", "rouge"]},
        {"couleurs": ["rouge", "violet"]},
        {"couleurs": ["rouge", "vert"], "cibles": 10},
        {"couleurs": ["rouge", "vert"], "manches": 0},
    ],
)
def test_des_parametres_invalides_sont_refuses(parametres):
    with pytest.raises(ValueError):
        MecaniqueGenerateurs.verifier_parametres(parametres, PALETTE)


def test_le_temps_diminue_et_les_touches_augmentent_d_une_manche_a_l_autre(horloge):
    mecanique = generateurs(
        horloge, manches=3, duree_manche_s=8, duree_min_s=4, cibles=2, cibles_max=4
    )
    debut = horloge()
    assert len(mecanique.restantes) == 2
    assert (mecanique.fin_manche - debut).total_seconds() == 8

    reussir_la_manche(mecanique)
    assert len(mecanique.restantes) == 3
    assert (mecanique.fin_manche - debut).total_seconds() == 6

    reussir_la_manche(mecanique)
    assert len(mecanique.restantes) == 4
    assert (mecanique.fin_manche - debut).total_seconds() == 4


def test_une_manche_inversee_fait_eteindre_les_autres_couleurs(horloge):
    mecanique = generateurs(horloge, manches=3, inverses=2, cibles=3)
    assert not mecanique.etat_public()["inverse"]
    reussir_la_manche(mecanique)

    etat = mecanique.etat_public()
    assert etat["inverse"]
    autres = {t for t, c in mecanique.disposition.items() if c != mecanique.cible}
    assert autres == mecanique.restantes
    assert len(autres) == 3


def test_dans_une_manche_inversee_la_couleur_cible_est_une_erreur(horloge):
    mecanique = generateurs(horloge, manches=3, inverses=1)
    touche = next(t for t, c in mecanique.disposition.items() if c == mecanique.cible)
    avant = dict(mecanique.disposition)

    mecanique.appui_bouton(touche)  # relance la manche avec un nouveau tirage

    assert mecanique.manche == 0
    assert mecanique.disposition != avant
