import pytest

from app.boitier import Allumer
from app.mecaniques.lumiere import MecaniqueLumiere

PALETTE = {"rouge": (200, 0, 0), "vert": (0, 200, 0), "bleu": (0, 0, 200)}


def parametres(**autres) -> dict:
    return {
        "boutons": {"1": "rouge", "2": "vert"},
        "etapes": [["rouge", "vert"]],
        "lumieres": {"9": "bleu", "10": "rouge"},
        **autres,
    }


def test_au_lancement_les_touches_de_lumiere_sont_attenuees():
    commandes = MecaniqueLumiere(parametres(), PALETTE).demarrer()
    assert commandes[-2:] == [Allumer(9, (0, 0, 50)), Allumer(10, (50, 0, 0))]


def test_la_lumiere_de_depart_brille():
    mecanique = MecaniqueLumiere(parametres(lumiere_depart="bleu"), PALETTE)
    assert Allumer(9, (0, 0, 200)) in mecanique.demarrer()
    assert mecanique.etat_public()["lumiere"] == "bleu"


def test_une_touche_de_lumiere_change_la_lumiere():
    mecanique = MecaniqueLumiere(parametres(), PALETTE)
    assert mecanique.etat_public()["lumiere"] is None

    reponse = mecanique.appui_bouton(10)

    assert mecanique.etat_public()["lumiere"] == "rouge"
    assert reponse.commandes == [Allumer(9, (0, 0, 50)), Allumer(10, (200, 0, 0))]


def test_les_touches_de_lumiere_ne_comptent_pas_dans_la_sequence():
    mecanique = MecaniqueLumiere(parametres(), PALETTE)
    mecanique.appui_bouton(1)
    mecanique.appui_bouton(9)  # change la lumière, sans casser la séquence
    assert mecanique.appui_bouton(2).resolue


def test_l_avancement_visible_garde_celui_de_la_sequence():
    etat = MecaniqueLumiere(parametres(), PALETTE).etat_public()
    assert etat == {
        "etapes_reussies": 0,
        "nb_etapes": 1,
        "longueur_etape": 2,
        "lumiere": None,
        "composantes": [],
    }


@pytest.mark.parametrize(
    "modif",
    [
        {"lumieres": {}},
        {"lumieres": {"9": "violet"}},
        {"lumieres": {"1": "bleu"}},  # touche déjà dans la séquence
        {"lumiere_depart": "vert"},  # pas une couleur de lumière
        {"melange": "oui"},
    ],
)
def test_des_parametres_invalides_sont_refuses(modif):
    with pytest.raises((ValueError, TypeError)):
        MecaniqueLumiere.verifier_parametres(parametres(**modif), PALETTE)


def test_des_parametres_valides_sont_acceptes():
    MecaniqueLumiere.verifier_parametres(parametres(lumiere_depart="rouge"), PALETTE)


# --- Mélange des lumières (synthèse additive) ---


def melange() -> MecaniqueLumiere:
    return MecaniqueLumiere(
        {
            "boutons": {"1": "rouge"},
            "etapes": [["rouge"]],
            "lumieres": {"6": "rouge", "7": "vert", "8": "bleu"},
            "melange": True,
        },
        PALETTE,
    )


def test_avec_melange_la_salle_commence_en_lumiere_blanche():
    mecanique = melange()
    assert mecanique.etat_public()["lumiere"] == "blanc"
    assert mecanique.etat_public()["composantes"] == ["rouge", "vert", "bleu"]
    assert Allumer(8, (0, 0, 200)) in mecanique.demarrer()


def test_eteindre_le_bleu_donne_du_jaune():
    mecanique = melange()
    reponse = mecanique.appui_bouton(8)

    assert mecanique.etat_public()["lumiere"] == "jaune"
    assert mecanique.etat_public()["composantes"] == ["rouge", "vert"]
    assert Allumer(8, (0, 0, 50)) in reponse.commandes


def test_rallumer_une_couleur():
    mecanique = melange()
    mecanique.appui_bouton(7)
    mecanique.appui_bouton(7)
    assert mecanique.etat_public()["lumiere"] == "blanc"


def test_il_reste_toujours_une_couleur_allumee():
    mecanique = melange()
    mecanique.appui_bouton(6)
    mecanique.appui_bouton(7)
    mecanique.appui_bouton(8)  # dernière couleur : elle reste allumée
    assert mecanique.etat_public()["lumiere"] == "bleu"
    assert mecanique.etat_public()["composantes"] == ["bleu"]


def test_avec_melange_les_touches_de_lumiere_ne_comptent_pas_dans_la_sequence():
    mecanique = melange()
    mecanique.appui_bouton(8)
    assert mecanique.appui_bouton(1).resolue
