import pytest

from app.boitier import VERT, Allumer, Clignoter
from app.mecaniques.simon import MecaniqueSimon

PALETTE = {"rouge": (200, 0, 0), "vert": (0, 200, 0), "bleu": (0, 0, 200)}


def simon(horloge, **autres) -> MecaniqueSimon:
    parametres = {"boutons": {"1": "rouge", "2": "vert", "3": "bleu"}, "graine": 7}
    mecanique = MecaniqueSimon({**parametres, **autres}, PALETTE, horloge)
    mecanique.demarrer()
    return mecanique


def regarder_la_demonstration(mecanique, horloge) -> list[int]:
    """Fait avancer le temps jusqu'à la fin de la démonstration ; renvoie les touches montrées."""
    montrees = []
    while mecanique.phase == "demonstration":
        horloge.avancer(milliseconds=50)
        montrees += [commande.bouton for commande in mecanique.tic(horloge()).commandes]
    return montrees


def reproduire(mecanique, touches):
    for touche in touches:
        reponse = mecanique.appui_bouton(touche)
    return reponse


# --- Démonstration ---


def test_au_lancement_les_touches_sont_attenuees_et_la_demonstration_commence(horloge):
    mecanique = MecaniqueSimon(
        {"boutons": {"1": "rouge", "2": "vert"}, "graine": 1}, PALETTE, horloge
    )
    assert mecanique.demarrer() == [Allumer(1, (50, 0, 0)), Allumer(2, (0, 50, 0))]
    assert mecanique.etat_public()["phase"] == "demonstration"


def test_la_demonstration_montre_le_debut_de_la_suite_puis_laisse_jouer(horloge):
    mecanique = simon(horloge, longueur_depart=3)

    montrees = regarder_la_demonstration(mecanique, horloge)

    assert montrees == mecanique.suite[:3]
    assert mecanique.etat_public()["phase"] == "saisie"


def test_la_demonstration_fait_briller_chaque_touche_dans_sa_couleur(horloge):
    mecanique = simon(horloge, duree_flash_ms=400)
    horloge.avancer(seconds=1)  # délai avant la démonstration, puis la 1re touche
    premiere = mecanique.tic(horloge()).commandes[0]
    couleur = PALETTE[mecanique.boutons[premiere.bouton]]
    assert premiere == Clignoter(premiere.bouton, couleur, 400)


def test_les_appuis_sont_ignores_pendant_la_demonstration(horloge):
    mecanique = simon(horloge)
    reponse = mecanique.appui_bouton(mecanique.suite[0])
    assert reponse.commandes == [] and not reponse.resolue


# --- Manches ---


def test_reproduire_la_suite_passe_a_la_manche_suivante(horloge):
    mecanique = simon(horloge, longueur_depart=2)
    regarder_la_demonstration(mecanique, horloge)

    reproduire(mecanique, mecanique.suite[:2])

    assert mecanique.etat_public() == {
        "phase": "demonstration",
        "manches_reussies": 1,
        "nb_manches": 5,
        "longueur": 3,
    }
    assert regarder_la_demonstration(mecanique, horloge) == mecanique.suite[:3]


def test_reussir_toutes_les_manches_resout_l_enigme(horloge):
    mecanique = simon(horloge, manches=2, longueur_depart=2)
    regarder_la_demonstration(mecanique, horloge)
    reproduire(mecanique, mecanique.suite[:2])
    regarder_la_demonstration(mecanique, horloge)

    reponse = reproduire(mecanique, mecanique.suite[:3])

    assert reponse.resolue
    assert reponse.commandes == [Allumer(b, VERT) for b in (1, 2, 3)]


def test_chaque_appui_fait_briller_la_touche_juste_ou_fausse(horloge):
    mecanique = simon(horloge)
    regarder_la_demonstration(mecanique, horloge)
    juste = mecanique.suite[0]
    fausse = next(b for b in (1, 2, 3) if b != juste)

    assert mecanique.appui_bouton(juste).commandes[0].bouton == juste
    regarder_la_demonstration(mecanique, horloge)
    assert mecanique.appui_bouton(fausse).commandes[0].bouton == fausse


# --- Erreurs ---


def test_une_erreur_rejoue_la_demonstration_de_la_meme_manche(horloge):
    mecanique = simon(horloge, longueur_depart=2)
    regarder_la_demonstration(mecanique, horloge)
    reproduire(mecanique, mecanique.suite[:2])
    regarder_la_demonstration(mecanique, horloge)

    fausse = next(b for b in (1, 2, 3) if b != mecanique.suite[0])
    mecanique.appui_bouton(fausse)

    assert mecanique.etat_public()["phase"] == "demonstration"
    assert mecanique.etat_public()["manches_reussies"] == 1
    assert regarder_la_demonstration(mecanique, horloge) == mecanique.suite[:3]


def test_une_erreur_peut_faire_recommencer_toutes_les_manches(horloge):
    mecanique = simon(horloge, longueur_depart=2, erreur={"recommencer": "tout"})
    regarder_la_demonstration(mecanique, horloge)
    reproduire(mecanique, mecanique.suite[:2])
    regarder_la_demonstration(mecanique, horloge)

    mecanique.appui_bouton(next(b for b in (1, 2, 3) if b != mecanique.suite[0]))

    assert mecanique.etat_public()["manches_reussies"] == 0


# --- Tirage et paramètres ---


def test_une_meme_graine_donne_la_meme_suite(horloge):
    assert simon(horloge, graine=42).suite == simon(horloge, graine=42).suite


def test_la_suite_est_assez_longue_pour_toutes_les_manches(horloge):
    mecanique = simon(horloge, manches=4, longueur_depart=3)
    assert len(mecanique.suite) == 6


@pytest.mark.parametrize(
    "modif",
    [
        {"boutons": {}},
        {"manches": 0},
        {"longueur_depart": "3"},
        {"erreur": {"recommencer": "etape"}},
        {"erreur": {"retour": "tout"}},
    ],
)
def test_des_parametres_invalides_sont_refuses(modif):
    parametres = {"boutons": {"1": "rouge"}, **modif}
    with pytest.raises((TypeError, ValueError)):
        MecaniqueSimon.verifier_parametres(parametres, PALETTE)
