from datetime import datetime, timedelta

import pytest

from app.boitier import Clignoter, EteindreTout
from app.mecaniques.outils import Programme, attenuer, verifier_entier

T0 = datetime(2026, 10, 25, 15, 0, 0)


def test_le_programme_rend_les_commandes_echues_dans_l_ordre():
    programme = Programme()
    programme.prevoir(T0 + timedelta(seconds=2), Clignoter(2, (0, 0, 0), 100))
    programme.prevoir(T0 + timedelta(seconds=1), Clignoter(1, (0, 0, 0), 100))
    programme.prevoir(T0 + timedelta(seconds=5), Clignoter(5, (0, 0, 0), 100))

    assert programme.echues(T0) == []
    assert [c.bouton for c in programme.echues(T0 + timedelta(seconds=3))] == [1, 2]
    assert [c.bouton for c in programme.echues(T0 + timedelta(seconds=10))] == [5]
    assert programme.echues(T0 + timedelta(seconds=20)) == []


def test_le_programme_garde_l_ordre_des_commandes_prevues_a_la_meme_heure():
    programme = Programme()
    programme.prevoir(T0, EteindreTout())
    programme.prevoir(T0, Clignoter(3, (0, 0, 0), 100))
    assert programme.echues(T0) == [EteindreTout(), Clignoter(3, (0, 0, 0), 100)]


def test_vider_le_programme():
    programme = Programme()
    programme.prevoir(T0, EteindreTout())
    programme.vider()
    assert programme.echues(T0) == []


def test_attenuer_une_couleur():
    assert attenuer((200, 100, 0), 0.25) == (50, 25, 0)


@pytest.mark.parametrize("valeur", [0, -3, 2.5, "3", True])
def test_un_entier_invalide_est_refuse(valeur):
    with pytest.raises(ValueError):
        verifier_entier({"manches": valeur}, "manches")


def test_un_entier_absent_est_accepte():
    verifier_entier({}, "manches")
