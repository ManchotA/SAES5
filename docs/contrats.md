# Contrats entre le back, le front et le boîtier

Ce document fixe ce que chaque partie du projet peut attendre des autres. Le contenu peut s'enrichir : **ajouter un champ ne casse rien, en retirer ou en renommer un oblige à prévenir tout le monde.**

---

## 1. Contenu des salles

Un seul fichier : `content/salles.json`.

```json
{
  "couleurs": {
    "rouge": [255, 0, 0],
    "vert": [0, 200, 0]
  },
  "salles": [
    {
      "id": "e1_racines",
      "etage": 1,
      "nom": "Salle des racines",
      "mecanique": "sequence",
      "parametres": {
        "boutons": { "1": "rouge", "2": "vert" },
        "etapes": [["vert", "rouge", "vert"]]
      },
      "documents": [
        { "id": "rapport", "titre": "Rapport de maintenance", "texte": "..." }
      ]
    }
  ]
}
```

| Champ | Rôle |
|---|---|
| `couleurs` | Palette de couleurs nommées, en `[rouge, vert, bleu]` de 0 à 255. Les mécaniques désignent les couleurs par leur nom. |
| `id` | Identifiant unique de la salle. Sert de lien avec les scènes et les visuels côté front. |
| `etage` | Étage de la salle (1 à 3). La salle tuto, facultative, est à l'étage 0. La salle finale est seule à l'étage 4. |
| `nom` | Nom affiché. |
| `mecanique` | Type d'énigme : `sequence`, `lumiere`, `simon`, `generateurs`, `tri` (voir ci-dessous), ou `factice` pour une salle provisoire (le bouton 1 la résout). |
| `parametres` | Réglages propres à la mécanique (voir ci-dessous). |
| `documents` | Textes que le joueur peut lire dans la salle. |
| `indices` | Facultatif, public : ce que le front dessine dans la salle pour que le joueur trouve la solution (où mènent les racines, l'aspect des graines…). Son contenu est propre à chaque salle et décrit en tête de son fichier de décor (`front/src/app/game/batiment/salles/`). Il est écrit à côté de la solution, pour que les deux restent cohérents. |

Les images et textures ne sont pas dans ce fichier : le front les associe lui-même à chaque `id`.

Le back vérifie tout le fichier au démarrage et refuse de démarrer en cas d'erreur, en indiquant la salle en cause.

### Paramètres de la mécanique `sequence`

Le joueur reproduit une ou plusieurs suites de couleurs sur le boîtier. Au lancement, chaque bouton utilisé s'allume dans sa couleur.

Seule une étape réussie se voit : les boutons clignotent en vert, et restent verts une fois l'énigme résolue. Un appui, juste ou faux, ne donne aucun retour, sinon on pourrait trouver la solution en essayant les touches une par une.

| Paramètre | Rôle |
|---|---|
| `boutons` | Bouton (`"1"` à `"10"`) → nom de couleur de la palette. |
| `etapes` | Une ou plusieurs suites de couleurs, à réussir dans l'ordre (ex. une étape par graine, puis le code final). |
| `erreur.recommencer` | Après une erreur : `"etape"` (l'étape en cours repart du début, par défaut) ou `"tout"`. |

`enigme_etat` : `{ "etapes_reussies": 1, "nb_etapes": 4, "longueur_etape": 2 }`.

### Paramètres de la mécanique `lumiere` (salle de la lumière)

Une `sequence`, plus des touches qui changent la couleur de la lumière de la salle. Le front colore la salle selon la lumière choisie. Les touches des couleurs allumées brillent, les autres touches de lumière restent atténuées.

| Paramètre | Rôle |
|---|---|
| `boutons`, `etapes`, `erreur` | Comme pour `sequence`. |
| `lumieres` | Bouton → couleur de lumière. Ces touches ne comptent pas dans la séquence. |
| `melange` | Facultatif (`false` par défaut). Si `true`, chaque touche allume ou éteint sa couleur, et les couleurs allumées se mélangent comme des lumières (synthèse additive : rouge + vert = jaune, rouge + bleu = magenta, vert + bleu = cyan, les trois = blanc). Il reste toujours au moins une couleur allumée ; au départ, elles le sont toutes. Sinon, une touche remplace la lumière par la sienne. |
| `lumiere_depart` | Facultatif, sans mélange : couleur de départ, parmi celles de `lumieres`. Sans elle, pas de lumière colorée au départ. |

`enigme_etat` : celui de `sequence`, plus `"lumiere": "jaune"` (nom de la lumière, ou `null`) et `"composantes": ["rouge", "vert"]` (couleurs allumées).

### Paramètres de la mécanique `simon` (salle des serveurs)

Le boîtier montre une suite en faisant briller les touches une à une (démonstration), puis le joueur la reproduit. À chaque manche réussie, la suite s'allonge d'une couleur. Pendant la démonstration, les appuis sont ignorés. Une erreur ne s'affiche pas : la démonstration est rejouée.

| Paramètre | Rôle |
|---|---|
| `boutons` | Bouton → couleur. |
| `manches` | Manches à réussir (5 par défaut). |
| `longueur_depart` | Longueur de la suite à la première manche (3 par défaut). |
| `duree_flash_ms`, `pause_ms` | Rythme de la démonstration (500 et 250 par défaut). |
| `graine` | Facultatif : fixe le tirage de la suite, pour la rejouer à l'identique. |
| `erreur.recommencer` | `"manche"` (la manche est rejouée, par défaut) ou `"tout"` (retour à la première manche). |

`enigme_etat` : `{ "phase": "demonstration", "manches_reussies": 1, "nb_manches": 5, "longueur": 4 }`. `phase` vaut `demonstration`, `saisie` ou `terminee`.

### Paramètres de la mécanique `generateurs` (salle des générateurs)

Les 10 touches s'allument de couleurs au hasard. Le joueur doit éteindre vite toutes les touches de la couleur cible, sans toucher les autres, avant la fin du temps. Dans une manche **inversée**, il doit au contraire éteindre toutes les touches qui ne sont pas de la couleur cible. Une touche juste s'éteint. Une touche fausse, ou la fin du temps, relance la manche avec un nouveau tirage.

| Paramètre | Rôle |
|---|---|
| `couleurs` | Couleurs utilisées, au moins 2. |
| `manches` | Manches à réussir (4 par défaut). |
| `duree_manche_s` | Temps de la première manche, en secondes (8 par défaut). |
| `duree_min_s` | Facultatif : temps de la dernière manche. Le temps diminue d'une manche à l'autre. |
| `cibles` | Nombre de touches à éteindre à la première manche (3 par défaut). |
| `cibles_max` | Facultatif : nombre de touches à éteindre à la dernière manche. Il augmente d'une manche à l'autre. |
| `inverses` | Facultatif (0 par défaut) : une manche sur `inverses` est inversée. |
| `graine` | Facultatif : fixe les tirages. |

`enigme_etat` : `{ "manches_reussies": 1, "nb_manches": 6, "cible": "rouge", "inverse": false, "restantes": 2, "fin_manche_a": "2026-10-25T15:00:08.000" }`. **Le front montre la couleur cible** (et si la manche est inversée) et peut montrer le temps restant de la manche.

### Paramètres de la mécanique `tri` (salle de tri)

Des déchets arrivent un par un sur le tapis, de plus en plus vite. Le joueur appuie sur la touche de la bonne couleur avant que le déchet ne passe. Un mauvais tri ou un déchet raté est perdu, et peut faire reculer le compteur.

| Paramètre | Rôle |
|---|---|
| `boutons` | Bouton → couleur de poubelle. |
| `dechets` | Type de déchet → couleur de sa poubelle, ex. `{ "plastique": "jaune", "verre": "vert" }`. |
| `objectif` | Déchets à bien trier (8 par défaut). |
| `delai_ms` | Temps pour trier chaque déchet (3000 par défaut). |
| `delai_min_ms` | Facultatif : temps pour trier le dernier déchet. Le tapis accélère à mesure que le compteur monte. |
| `pause_ms` | Temps entre deux déchets (800 par défaut). |
| `penalite` | Facultatif (0 par défaut) : bons tris retirés au compteur à chaque mauvais tri ou déchet raté. Une valeur au moins égale à `objectif` remet le compteur à zéro à la moindre erreur. |
| `graine` | Facultatif : fixe la suite des déchets. |

`enigme_etat` : `{ "dechet": { "numero": 3, "type": "verre" }, "fin_dechet_a": "2026-10-25T15:00:04.000", "tries": 2, "objectif": 8, "rates": 1 }`. **Le front affiche le déchet** (`dechet` vaut `null` entre deux déchets) et le fait avancer sur le tapis jusqu'à `fin_dechet_a`.

---

## 2. Routes REST

Le front appelle le back seulement si l'action **change l'état de la partie** ou **a besoin du boîtier**. Lire un document, monter une échelle ou afficher une image se fait dans le front seul.

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/sante` | Vérifie que le back tourne : `{ "statut": "ok" }`. |
| GET | `/api/salles` | Liste (tableau JSON) des salles, **partie publique seulement** : `id`, `etage`, `nom`, `documents`, `indices`. Jamais `mecanique` ni `parametres`. |
| GET | `/api/couleurs` | Palette du contenu (`{ "rouge": [255, 0, 0], ... }`), pour que l'écran affiche les mêmes teintes que le boîtier. |
| POST | `/api/partie` | Lance une nouvelle partie : remise à zéro, LEDs éteintes, timer démarré. |
| GET | `/api/partie` | État de la partie en cours. |
| POST | `/api/partie/salles/{id}/enigme` | Le joueur appuie sur E devant le panneau : le back lance l'énigme et allume les LEDs. Si une autre énigme était en cours, elle est remplacée ; si c'était la même, elle repart du début. |
| DELETE | `/api/partie/salles/{id}/enigme` | Le joueur quitte la salle sans avoir résolu l'énigme : le back l'annule et éteint les LEDs. |
| GET | `/api/boitier/app.py` | Programme MicroPython de la vraie console, en texte brut (`boitier/app.py`). Le front l'envoie sur la console par USB. `404` s'il manque. |

**Codes de triche** (seulement en mode développement, `ESCAPE_DEV=1` mis par `dev.bat` ; ces routes n'existent pas à l'exposition) :

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/triche` | `{ "actif": true }` si les codes de triche sont disponibles (le front n'affiche son menu qu'à cette condition). |
| POST | `/api/triche/resoudre/{id}` | Résout une salle sans la jouer, même d'un étage fermé. Résoudre la finale gagne la partie. |
| POST | `/api/triche/ouvrir/{etage}` | Ouvre un étage en résolvant toutes les salles des étages du dessous. |
| POST | `/api/triche/temps` | Remet le chrono au temps de départ. |

Il n'y a qu'une partie à la fois (un seul PC, un seul joueur), d'où `partie` au singulier et sans identifiant.

Une route renvoie toujours la ressource entière en un seul appel : les routes de `partie` renvoient l'état de la partie. Le front charge `/api/salles` une fois au démarrage et garde le résultat en mémoire.

En cas d'erreur, le back renvoie un code HTTP adapté (`404` salle inconnue, `409` action impossible dans l'état actuel, par exemple une salle d'un étage encore fermé) avec un corps `{ "erreur": "..." }`.

### État de la partie

Renvoyé par les routes de `partie` et dans chaque message WebSocket.

```json
{
  "statut": "en_cours",
  "fin_a": "2026-10-25T15:44:00",
  "etages_ouverts": [0, 1],
  "salles_resolues": ["e0_tuto"],
  "enigme_en_cours": "e1_racines",
  "enigme_etat": {
    "etapes_reussies": 1,
    "nb_etapes": 4,
    "longueur_etape": 2
  }
}
```

| Champ | Valeurs |
|---|---|
| `statut` | `aucune`, `en_cours`, `gagnee`, `perdue` |
| `fin_a` | Heure de fin de la partie (heure locale du PC), ou `null` |
| `etages_ouverts` | Étages accessibles |
| `salles_resolues` | `id` des salles résolues |
| `enigme_en_cours` | `id` de la salle dont l'énigme est active, ou `null` |
| `enigme_etat` | Avancement de l'énigme en cours, propre à sa mécanique (voir chaque mécanique au §1), ou `null`. Jamais la solution, ni rien qui permette de la deviner. |

---

## 3. WebSocket

Adresse : `/ws`. Le back y envoie les événements qui ne viennent pas du front (boîtier, timer).

Chaque message a la même forme, avec l'état complet de la partie :

```json
{ "type": "enigme_resolue", "salle": "e1_racines", "partie": { ... } }
```

| Type | Quand |
|---|---|
| `enigme_progression` | L'avancement visible de l'énigme en cours a changé (pour `sequence` : une étape réussie). Le détail est dans `partie.enigme_etat`. |
| `enigme_resolue` | Le joueur a donné la bonne réponse sur le boîtier. Le front ouvre la porte. |
| `partie_terminee` | Victoire (salle finale résolue) ou défaite (temps écoulé). Le résultat est dans `partie.statut`. |
| `boitier_deconnecte` | Le lien avec le boîtier est perdu. |
| `boitier_reconnecte` | Le lien est rétabli. |

Comme chaque message porte l'état complet, le front n'a rien à déduire : par exemple, l'ouverture d'un nouvel étage se lit directement dans `partie.etages_ouverts`.

---

## 4. Timer

- Le back note l'heure de début et fixe l'heure de fin (`fin_a`).
- Le front fait le décompte lui-même pour l'affichage, en recalculant `fin_a − heure actuelle` à chaque image. Un lag ne crée donc aucun décalage, et un rafraîchissement de la page reprend au bon endroit.
- Le front affiche le temps sous la forme qu'il veut (chiffres, jauge…).
- **C'est le back qui décide de la fin** : une tâche en fond déclare la défaite à l'échéance et envoie `partie_terminee`.
- La durée (45 minutes) se règle avec la variable d'environnement `ESCAPE_DUREE_MINUTES`, pratique pour tester.

---

## 5. Boîtier

- Le back parle au boîtier en termes d'**intentions** (« allumer la LED 3 en rouge », « le bouton 5 a été pressé »), jamais en messages bruts.
- Le boîtier est **simulé** par le dossier `simulateur/`, servi par le back sur `/simulateur`. La **vraie console** USB parle au back de la même façon (voir « Vraie console » plus bas), donc le back ne voit aucune différence.
- Le simulateur existe sous deux formes, avec le même code :
  - une **page seule**, `/simulateur` ;
  - un **boîtier virtuel dans le jeu** : `front/src/index.html` charge `/simulateur/widget.js`, qui ajoute une icône en haut à droite. Un clic déplie le boîtier par-dessus le jeu. Il sert aussi de **secours à l'exposition** si le vrai boîtier tombe en panne.
- **Ctrl + Maj + S** affiche ou cache l'icône du boîtier virtuel, sans toucher au code. Cachée, elle est éteinte : pas de connexion au back, et les chiffres du clavier ne font rien.
- `/simulateur/reglages.json` donne les réglages par défaut : `{ "visible_par_defaut": ..., "outils_de_test": ... }`. Les deux valent `true` en développement (variable d'environnement `ESCAPE_DEV=1`, mise par `dev.bat`) et `false` sinon. Hors développement, le back ignore aussi les messages `test`.
- Le boîtier se connecte au WebSocket `/ws/boitier`. Sa connexion et sa déconnexion déclenchent `boitier_reconnecte` et `boitier_deconnecte` côté écrans.

Messages du back vers le boîtier :

| Message | Rôle |
|---|---|
| `{ "type": "leds", "couleurs": [[r, v, b], ...] }` | État complet des 10 LEDs, du bouton 1 au bouton 10. Envoyé à la connexion et à chaque changement. |
| `{ "type": "clignoter", "bouton": 3, "couleur": [r, v, b], "duree": 400 }` | La LED brille un instant (en millisecondes) dans cette couleur, puis revient à son état. |
| `{ "type": "erreur", "message": "..." }` | Une demande du boîtier a été refusée. |

Messages du boîtier vers le back :

| Message | Rôle |
|---|---|
| `{ "type": "appui", "bouton": 5 }` | Le bouton 5 a été pressé. |
| `{ "type": "test", "action": "resoudre" }` | Outil de test : résout l'énigme en cours sans la jouer. |
| `{ "type": "test", "action": "perdre" }` | Outil de test : termine la partie comme si le temps était écoulé. |

### Vraie console (USB)

- La console se branche en USB et se pilote depuis le navigateur (Web Serial : Chrome ou Edge, page en `https` ou sur `localhost`). Le service du front `BoitierService` joue le même rôle que le simulateur : il se connecte à `/ws/boitier`, reçoit `leds` et `clignoter`, envoie `appui`.
- Son programme est `boitier/app.py`. Le back le sert sur `GET /api/boitier/app.py` ; le front l'envoie sur la console (bouton dans les paramètres du menu), qui redémarre dessus. Pendant ce redémarrage, le lien avec le back reste ouvert (pas de `boitier_deconnecte`), et le front renvoie ensuite l'état des LEDs.
- Le front écrit sur le port série des lignes de texte ASCII, terminées par `\n`. Les couleurs sont en hexadécimal `RRGGBB`.

| Ligne | Rôle |
|---|---|
| `L c1 c2 … c10` | État complet des 10 LEDs (message `leds`). |
| `F bouton couleur ms` | La LED brille dans cette couleur puis revient à son état (message `clignoter`). |
| `X` | Éteint toutes les LEDs. |
| `?` | La console répond `ok` : le programme tourne. |

Une ligne invalide est ignorée et signalée par `err: ...` sur le port série.

- La console se comporte aussi en **clavier USB** : K1 à K9 envoient les touches 1 à 9, K10 la touche 0 (le bouton MENU n'envoie rien). Le front lit la position physique de la touche (`event.code`, de `Digit1` à `Digit0`, pour que ça marche aussi sur un clavier AZERTY), ignore la répétition automatique, et envoie `appui` au back.

---

## 6. Règles internes du back

- Les tâches en fond (timer, écoute du boîtier) sont séparées, pour qu'une lecture en attente ne bloque jamais le timer.
- Toute action qui modifie la partie (validation, annulation, fin du timer) prend un **verrou** : les autres attendent leur tour.
- Celui qui obtient le verrou **revérifie l'état avant d'agir** : une validation qui arrive après la fin du timer est refusée, une annulation sur une énigme déjà résolue ne fait rien.
- Les opérations lentes (écriture vers le boîtier) ont leur propre délai maximum, pour que le verrou soit toujours libéré.
- La tâche du timer tourne toutes les 50 ms : elle déclare la fin de partie et fait avancer les énigmes qui dépendent du temps (démonstration du Simon, tapis du tri, manches des générateurs).

---

## 7. Sauvegarde

- La partie est enregistrée après chaque changement dans une base SQLite, `back/data/escape.db` (non versionnée, réglable avec `ESCAPE_BASE`).
- Si le back s'arrête en pleine partie (plantage, fenêtre fermée), il **reprend la dernière partie en cours** à son redémarrage : mêmes salles résolues, même heure de fin. Le temps a continué de tourner pendant la coupure. L'énigme en cours repart du début.
- La base garde l'état, jamais le contenu : tables `partie` (début, heure de fin prévue, statut, heure de fin réelle), `salle` (étage, mécanique) et `etat_salle` (résolue, quand, nombre de tentatives). Elle peut servir de statistiques.

---

## 8. Lancement

| Script | Usage |
|---|---|
| `installer.bat` | Une fois, puis après un pull qui change les dépendances. |
| `dev.bat` | Développement : back (port 8000, relancé à chaque modification) et front (port 4200), boîtier virtuel visible. |
| `lancer.bat` | Exposition : compile le front, démarre le back qui sert lui-même le jeu sur http://localhost:8000, puis ouvre le navigateur en plein écran verrouillé (Chrome, sinon Edge). Boîtier virtuel caché, raccourcis de test refusés. Relancé après un plantage, la partie reprend. |

Le back se lance avec `uvicorn app.main:creer_app --factory --port 8000`, depuis `back/`.

---

## À définir plus tard

- Les mécaniques de l'étage 3 et de la salle finale (dépend du GD).
