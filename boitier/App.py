# app.py : programme de la console Keysmet pour le jeu.
# Copié sur la console dans /eeprom/app.py (envoyé par le site, voir boitier-usb.ts).
#
# Console -> PC : chaque touche est renvoyée comme la touche du clavier correspondante
#   K1..K9 -> touches 1..9, K10 -> touche 0 (rangée de chiffres). MENU n'est pas envoyé.
#
# PC -> console : le site écrit des lignes de texte (ASCII, terminées par \n) :
#   L <c1> <c2> ... <c10>     état des 10 LEDs, couleurs en hexadécimal RRGGBB
#                             ex. L FF0000 00C800 000000 000000 000000 000000 000000 000000 000000 000000
#   F <bouton> <couleur> <ms> la LED du bouton brille dans cette couleur, puis revient à son état
#                             ex. F 3 FF0000 400
#   X                         éteint toutes les LEDs
#   ?                         la console répond "ok" (sert au site à savoir que le programme tourne)
# Une ligne invalide est ignorée et signalée par "err: ..." (visible côté site).
# Ne jamais envoyer de caractère de contrôle (Ctrl+C = \x03 arrête le programme).

import sys
import ksm
import keyboard as kb

# Lecture de l'entrée USB sans bloquer : tick() doit être appelé sans arrêt,
# sinon le watchdog redémarre la carte.
try:
    import select
    _poll = select.poll()
    _poll.register(sys.stdin, select.POLLIN)
except (ImportError, AttributeError, OSError):
    _poll = None

_MAX_CAR_PAR_TOUR = 128     # on rend la main à tick() même si beaucoup de texte arrive
_MAX_LIGNE = 100
_buf = ""


# ── Console -> PC : touches ────────────────────────────────────────────────────
# down()/up() et non press() : press() appelle wait(), donc tick(), alors que ces
# fonctions sont déjà appelées depuis tick() (scan des touches).

def _touche(k):
    return kb.N0 if k == 10 else kb.N1 + k - 1       # N1..N9 se suivent (30..38)

def onPress(k):
    kb.down(_touche(k))

def onRelease(k):
    kb.up(_touche(k))


# ── PC -> console : LEDs ───────────────────────────────────────────────────────

def _bouton(texte):
    k = int(texte)
    if not 1 <= k <= 10:
        raise ValueError("bouton " + texte)
    return k

def _commande(ligne):
    mots = ligne.split()
    if not mots:
        return
    cmd = mots[0]
    if cmd == "L":
        couleurs = [int(c, 16) for c in mots[1:]]
        if len(couleurs) != 10:
            raise ValueError("L attend 10 couleurs")
        for k in range(10):                          # tout est lu avant d'appliquer
            ksm.setColor(k + 1, couleurs[k])
    elif cmd == "F":
        ksm.flashColor(_bouton(mots[1]), int(mots[2], 16), int(mots[3]))
    elif cmd == "X":
        for k in range(1, 11):
            ksm.setColor(k, 0)
    elif cmd == "?":
        print("ok")
    else:
        raise ValueError("commande " + cmd)

def _lire():
    global _buf
    n = 0
    while n < _MAX_CAR_PAR_TOUR and _poll.poll(0):
        c = sys.stdin.read(1)
        if not c:
            break
        n += 1
        if c == "\n":
            ligne = _buf
            _buf = ""
            try:
                _commande(ligne)
            except Exception as e:
                print("err:", e)
        elif c != "\r" and len(_buf) < _MAX_LIGNE:
            _buf += c


# ── Cycle de vie (appelés par main.py) ─────────────────────────────────────────

def setup():
    for k in range(1, 11):
        ksm.setColor(k, 0)
    if _poll is None:
        print("err: select indisponible, LEDs non pilotables")

def loop():
    if _poll:
        _lire()