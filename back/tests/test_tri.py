import pytest

from app.boitier import VERT, Allumer
from app.mecaniques.tri import MecaniqueTri

PALETTE = {"jaune": (200, 200, 0), "vert": (0, 200, 0), "bleu": (0, 0, 200)}
BOUTONS = {"1": "jaune", "2": "vert", "3": "bleu"}
DECHETS = {"plastique": "jaune", "verre": "vert", "papier": "bleu"}


def tri(horloge, **autres) -> MecaniqueTri:
    parametres = {"boutons": BOUTONS, "dechets": DECHETS, "graine": 5, **autres}
    mecanique = MecaniqueTri(parametres, PALETTE, horloge)
    mecanique.demarrer()
    return mecanique


def attendre_un_dechet(mecanique, horloge) -> str:
    while mecanique.dechet is None:
        horloge.avancer(milliseconds=100)
        mecanique.tic(horloge())
    return mecanique.dechet


def bonne_touche(mecanique) -> int:
    couleur = DECHETS[mecanique.dechet]
    return next(int(b) for b, c in BOUTONS.items() if c == couleur)


def mauvaise_touche(mecanique) -> int:
    return next(b for b in (1, 2, 3) if b != bonne_touche(mecanique))


def test_au_lancement_les_poubelles_s_allument_et_un_dechet_arrive(horloge):
    mecanique = MecaniqueTri({"boutons": BOUTONS, "dechets": DECHETS}, PALETTE, horloge)
    assert mecanique.demarrer() == [
        Allumer(1, (200, 200, 0)),
        Allumer(2, (0, 200, 0)),
        Allumer(3, (0, 0, 200)),
    ]
    assert mecanique.dechet is None
    assert attendre_un_dechet(mecanique, horloge) in DECHETS


def test_un_bon_tri_compte(horloge):
    mecanique = tri(horloge)
    attendre_un_dechet(mecanique, horloge)

    mecanique.appui_bouton(bonne_touche(mecanique))

    assert mecanique.etat_public()["tries"] == 1
    assert mecanique.dechet is None


def test_un_mauvais_tri_perd_le_dechet(horloge):
    mecanique = tri(horloge)
    attendre_un_dechet(mecanique, horloge)

    mecanique.appui_bouton(mauvaise_touche(mecanique))

    assert mecanique.etat_public()["tries"] == 0
    assert mecanique.etat_public()["rates"] == 1
    assert mecanique.dechet is None


def test_un_dechet_qui_passe_est_perdu(horloge):
    mecanique = tri(horloge, delai_ms=2000)
    attendre_un_dechet(mecanique, horloge)

    horloge.avancer(seconds=2)
    mecanique.tic(horloge())

    assert mecanique.etat_public()["rates"] == 1
    assert mecanique.dechet is None


def test_le_dechet_suivant_arrive_apres_la_pause(horloge):
    mecanique = tri(horloge, pause_ms=500)
    attendre_un_dechet(mecanique, horloge)
    mecanique.appui_bouton(bonne_touche(mecanique))

    horloge.avancer(milliseconds=400)
    mecanique.tic(horloge())
    assert mecanique.dechet is None

    horloge.avancer(milliseconds=100)
    mecanique.tic(horloge())
    assert mecanique.etat_public()["dechet"]["numero"] == 2


def test_atteindre_l_objectif_resout_l_enigme(horloge):
    mecanique = tri(horloge, objectif=3)
    for _ in range(3):
        attendre_un_dechet(mecanique, horloge)
        reponse = mecanique.appui_bouton(bonne_touche(mecanique))

    assert reponse.resolue
    assert reponse.commandes == [Allumer(b, VERT) for b in (1, 2, 3)]


def test_un_appui_sans_dechet_est_ignore(horloge):
    mecanique = tri(horloge)
    reponse = mecanique.appui_bouton(1)
    assert not reponse.resolue
    assert mecanique.etat_public()["rates"] == 0


def test_l_avancement_visible_donne_le_dechet_et_son_heure_de_passage(horloge):
    mecanique = tri(horloge, delai_ms=3000, pause_ms=1000)
    horloge.avancer(seconds=1)
    mecanique.tic(horloge())

    etat = mecanique.etat_public()

    assert etat["dechet"] == {"numero": 1, "type": mecanique.dechet}
    assert etat["fin_dechet_a"] == "2026-10-25T15:00:04.000"
    assert etat["objectif"] == 8


@pytest.mark.parametrize(
    "parametres",
    [
        {"dechets": DECHETS},
        {"boutons": BOUTONS},
        {"boutons": BOUTONS, "dechets": {}},
        {"boutons": BOUTONS, "dechets": {"metal": "rouge"}},
        {"boutons": BOUTONS, "dechets": DECHETS, "objectif": 0},
    ],
)
def test_des_parametres_invalides_sont_refuses(parametres):
    with pytest.raises(ValueError):
        MecaniqueTri.verifier_parametres(parametres, PALETTE)


def test_le_tapis_accelere_a_mesure_que_le_compteur_monte(horloge):
    mecanique = tri(horloge, objectif=5, delai_ms=3000, delai_min_ms=1000)
    attendre_un_dechet(mecanique, horloge)
    premier = mecanique.fin_dechet - horloge()

    for _ in range(4):
        mecanique.appui_bouton(bonne_touche(mecanique))
        attendre_un_dechet(mecanique, horloge)

    dernier = mecanique.fin_dechet - horloge()
    assert premier.total_seconds() == pytest.approx(3, abs=0.11)
    assert dernier.total_seconds() == pytest.approx(1, abs=0.11)


def test_une_erreur_coute_la_penalite(horloge):
    mecanique = tri(horloge, penalite=1)
    for _ in range(2):
        attendre_un_dechet(mecanique, horloge)
        mecanique.appui_bouton(bonne_touche(mecanique))
    attendre_un_dechet(mecanique, horloge)

    mecanique.appui_bouton(mauvaise_touche(mecanique))

    assert mecanique.etat_public()["tries"] == 1


def test_la_penalite_ne_rend_pas_le_compteur_negatif(horloge):
    mecanique = tri(horloge, penalite=2)
    attendre_un_dechet(mecanique, horloge)
    horloge.avancer(seconds=4)
    mecanique.tic(horloge())  # déchet raté
    assert mecanique.etat_public()["tries"] == 0
