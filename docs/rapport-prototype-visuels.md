# Prototype jouable : visuels et salles des étages 0 à 2 (version 3)

Ce document décrit le prototype jouable du rez-de-chaussée, des étages 1 et 2 et du toit : comment il s'organise, comment chaque salle se joue, et **toutes les libertés prises** par rapport au brainstorming, pour que l'équipe puisse les valider ou les changer.

La version 2 répond aux retours sur la première : des salles trop simples et trop courtes, une ambiance de maison plutôt que de complexe abandonné, un bâtiment visible d'un seul coup, et des textes qui donnaient la réponse.

La version 3 corrige les retours sur la version 2 :
- une lampe qui éclaire plus loin, sans trace derrière elle ;
- un écran un peu plus clair : le noir reste au rez-de-chaussée, et les étages ont des lumières basses ;
- des échelles qu'on remarque ;
- des incubateurs plus durs ;
- un tri qui repart de zéro à la moindre erreur.

Tout est toujours dessiné en code, avec des formes simples, en pixel art (480×270 agrandi). Les textes, eux, sont dessinés à part en pleine résolution pour rester lisibles.

---

## 1. Comment jouer

1. `dev.bat` à la racine, puis « Nouvelle partie » dans le menu.
2. Marcher : flèches ou Q / D. Monter et descendre (échelles, escaliers) : flèches haut et bas, ou Z / S. Devant une échelle, la bulle « Échelle » apparaît et E la fait monter ou descendre d'un coup. Interagir : E (ou Entrée). Fermer un document : E ou Échap. Pendant la partie, Échap ouvre un petit panneau pour revenir au menu ; la partie est gardée et « Continuer » la reprend.
3. Le boîtier virtuel est l'icône en haut à droite (Ctrl + Maj + S pour l'afficher ou la cacher). Ses touches se jouent au clic ou avec les chiffres 1 à 0.
4. Dans une salle, il faut explorer à la lampe, lire les documents et trouver les indices. Le terminal allume le boîtier ; E sur le terminal déjà allumé relance l'énigme depuis le début.

### Codes de triche (développement seulement)

La touche **²** (en haut à gauche du clavier) ouvre un menu de triche, puis une lettre choisit l'action :

| Touche | Action |
|---|---|
| R | Résoudre la salle où l'on est |
| O | Ouvrir l'étage du dessus |
| T | Remettre le chrono à zéro |
| L | Couper ou remettre l'obscurité |
| V | Gagner la partie |
| A, B, C, D, F, G, H | Aller directement dans une salle (l'étage s'ouvre tout seul) |
| Y | Aller sur le toit |

Ces codes n'existent qu'avec `dev.bat` : le back n'ouvre ses routes de triche qu'en mode développement, et le menu ne s'affiche que si elles répondent. Ils sont donc impossibles à l'exposition (`lancer.bat`).

### Solutions actuelles (provisoires)

| Salle | Solution |
|---|---|
| Poste de sécurité | 1, 2, 3 (donnée par la note) |
| Serre racinaire | 3, 4, 1, 4, 2 (bleu, jaune, rouge, jaune, vert), quel que soit l'enchevêtrement tiré |
| Laboratoire des pigments | 8 (lumière jaune), puis 1, 2, 4, 4, 1 (rouge, vert, jaune, jaune, rouge) |
| Salle des incubateurs | 1 4 · 3 3 · 4 3 · 4 1 · 3 4 · puis 1 4 3 2 1 (dans l'ordre des numéros N°1 à N°5) |
| Salle de tri | 12 bons tris d'affilée, la touche de la poubelle de chaque déchet (1 jaune, 2 vert, 3 bleu, 4 rouge) |
| Salle des générateurs | 6 manches : éteindre les touches de la couleur du voyant (ou toutes les autres s'il clignote) |
| Salle des serveurs | Reproduire la suite montrée par le boîtier, 5 manches (inchangée) |
| Toit | 1 (la touche verte) |

---

## 2. Organisation du jeu

### Des étages à découvrir en marchant

Le bâtiment n'est plus vu en coupe. **Chaque étage est un long couloir** de deux à trois écrans de large, que la caméra suit. On y entre dans les salles par leurs portes, et on change d'étage par la cage d'escalier.

- **Le rez-de-chaussée est dans le noir.** On y voit bien dans le grand halo de la lampe du joueur, et près des quelques lumières encore allumées : un néon qui grésille, un panneau de sortie de secours, un distributeur en panne, la lueur de la rue derrière la porte d'entrée. Ailleurs, on devine seulement les formes.
- **Dans les étages, les lumières de secours restent basses** : tout l'écran est visible, mais sombre, et la lampe éclaire nettement autour du joueur. La serre racinaire reste plus sombre, pour que les racines se suivent à la lampe.
- On reprend le principe de découverte de jeux comme *Home* (2012), sans en reprendre le style ni l'histoire. La trace que la lampe laissait derrière elle en version 2 a été retirée.
- **Les portes** changent toujours de place et de forme d'un étage à l'autre. Chacune a une plaque avec le nom de la salle, et un voyant rouge qui passe au vert quand la salle est restaurée.
- **La cage d'escalier est verrouillée** tant que toutes les salles de l'étage ne sont pas restaurées. Son boîtier de verrouillage a un petit voyant par salle. Aucun texte ne l'explique : la bulle indique seulement « Escalier · verrouillé ».
- **Quand toutes les salles d'un étage sont restaurées, le courant revient** : les néons du couloir se rallument et l'escalier s'ouvre.
- **Le toit** est dehors, de nuit, avec la ville au loin et l'issue de secours.

### Les salles

Les salles sont elles aussi plus grandes que l'écran pour la plupart, sombres, et parfois sur deux niveaux (passerelle et échelle). **Tant qu'une salle n'est pas restaurée, elle est sale et plongée dans le noir.** Une fois l'énigme résolue, la lumière revient progressivement, la saleté s'efface et la salle « guérit ».

### Plus aucun texte qui parle au joueur

- Plus de messages du type « à toi de jouer », « observe le boîtier », « couleur requise », « salle restaurée ! ».
- La bulle « E » ne donne plus que le nom de l'objet (« Terminal », « Couloir », « Carnet du jardinier »), sans dire quoi faire.
- Le nom du lieu en haut à gauche a disparu : il est sur la plaque de chaque porte.
- Les écrans des machines n'affichent que des états de machine (« HORS LIGNE », « EN LIGNE », un compteur, une jauge).
- Les documents ne donnent plus la règle d'un coup : il faut recouper ce qu'on lit avec ce qu'on voit, et certains documents sont des fausses pistes.

---

## 3. Salle par salle

### Rez-de-chaussée — Poste de sécurité (tuto)

- **Inchangée sur le fond** : la note de la sécurité donne le code (rouge, vert, bleu), puisque c'est la salle qui apprend le boîtier. Elle est maintenant dans le noir, ce qui fait découvrir la lampe.
- **Libertés** (déjà là en version 1) : le ton agacé de la note vient du brainstorming, son texte est inventé ; le registre (fuite de produits chimiques, évacuation, confinement) est inventé, dates arbitraires.

### Étage 1 — Serre racinaire

- **À l'écran** : une serre souterraine de **trois écrans de large**. Cinq grosses racines partent du bac d'origine (étiquettes I à V, à gauche) et traversent toute la salle **à l'horizontale en se croisant sans arrêt**, jusqu'à l'étagère des bacs à fleurs, au fond. Des **rejets sans issue** partent des racines pour brouiller la piste.
- **Énigme** : suivre chaque racine, de I à V, jusqu'à sa fleur, et taper les couleurs des fleurs dans cet ordre au terminal d'irrigation.
- **L'algorithme** : à chaque partie, le jeu tire une suite de 15 à 25 croisements entre racines voisines (aucune racine ne finit à sa hauteur de départ). Les fleurs sont ensuite placées au bout de chaque racine. **La réponse reste donc celle du contenu, quel que soit le tirage**, et l'enchevêtrement reste le même pendant toute la partie.
- **Difficulté** : la salle est plus sombre que le reste de l'étage, et la lampe ne montre qu'une partie de l'enchevêtrement. Il faut marcher le long de la racine pour la suivre. 5 racines et 4 couleurs qui peuvent se répéter : 1 024 combinaisons, impossible à deviner.
- **Indices** (`salles.json`) : `"racines"`, la couleur de la fleur de chaque racine, de I à V.
- **Libertés prises** :
  - 5 racines au lieu de 4, et des couleurs qui se répètent.
  - Le carnet du jardinier (inventé) donne le principe par petites touches. Le **planning d'arrosage** est une **fausse piste** : il cite des couleurs qui n'ont rien à voir avec le code.

### Étage 1 — Laboratoire des pigments (salle de la lumière)

C'est la proposition combinée, avec le mélange des lumières. En version 3, la salle n'est plus dans le noir complet : la mezzanine se voit, et l'échelle a sa bulle « Échelle » (E pour monter). Elle se résout de bout en bout : E au terminal, 8 sur le boîtier, puis 1, 2, 4, 4, 1.

- **À l'écran** : un laboratoire de deux écrans de large, avec une **mezzanine accessible par une échelle**. En bas : une **roue des couleurs** (synthèse additive, comme en cours de physique), un **nuancier** de cinq couleurs, des paillasses et le terminal. Sur la mezzanine : une étagère de **cinq pots de pigments numérotés** et le protocole de relevé.
- **La lampe** : une fois le terminal allumé, le boîtier commande les trois diodes de la lampe du joueur (rouge, verte, bleue, touches 6, 7 et 8). Chaque touche allume ou éteint sa diode, il en reste toujours une, et **les couleurs se mélangent comme des lumières** : rouge + vert = jaune, rouge + bleu = magenta, vert + bleu = cyan, les trois = blanc.
- **La physique** : ce qu'éclaire la lampe prend sa couleur, calculée comme en vrai. Un objet vert éclairé en rouge paraît noir, un pot magenta éclairé en jaune paraît rouge, etc. Le reste de la salle garde une lumière neutre : si toute la salle était jaune, l'œil corrigerait l'éclairage et un pot jaune paraîtrait blanc.
- **Énigme** :
  1. Trouver le protocole, en haut de l'échelle, sur un pupitre à côté des pots (une étiquette « RELEVÉ : LUMIÈRE JAUNE » est aussi collée au-dessus de l'étagère).
  2. Comprendre avec la roue des couleurs que le jaune, c'est rouge + vert : il faut éteindre le bleu (touche 8).
  3. Monter voir les pots sous lumière jaune et taper leurs couleurs, du 1 au 5.
- **Fausses pistes** : sous lumière blanche, les pots montrent leur « vraie » couleur (magenta, cyan, blanc…), qui ne donne pas le code. Le nuancier de l'entrée n'a rien à voir avec le relevé.
- **Indices** : `"echantillons"`, les couleurs de lumière que renvoie chaque pot (ex. `["rouge", "bleu"]` pour un pigment magenta), et `"nuancier"`, les couleurs du nuancier.
- **Libertés prises** : toute l'interprétation. Le brainstorming disait seulement que des indices s'affichent ou se cachent selon la lumière. La salle s'appelle maintenant « Laboratoire des pigments ». La **note de service** donne un vrai fait écologique (peindre les toits en blanc pour moins climatiser).

### Étage 1 — Salle des incubateurs

- **À l'écran** : une serre de deux écrans de large avec une mezzanine. Les cinq incubateurs sont **répartis dans la salle** (trois en bas, deux en haut de l'échelle) et **numérotés dans le désordre** (petites plaques N°1 à N°5 sur les socles).
- **Énigme** : réveiller les graines **dans l'ordre de leur numéro**, deux couleurs chacune, puis taper la couleur des cinq fleurs, de la N°1 à la N°5. Rien n'indique quel incubateur attend son tour.
- **La fiche est coupée en deux** :
  - la page 1, près de l'entrée, donne la première couleur ;
  - la page 2, en haut de l'échelle, donne la deuxième couleur, avec une **exception** (les graines vertes réclament du bleu), l'ordre par numéro et le code final.
- **Bon de livraison** : il rappelle que les numéros ont été échangés. C'est de l'ambiance, mais il confirme que l'ordre n'est pas celui des places.
- **Indices** : `"graines"`, dans l'ordre des numéros, avec la couleur, la tige, les taches, la fleur et l'emplacement (`place`) de chaque graine.
- **Libertés prises** : la répartition, les numéros mélangés, la fiche en deux pages et l'exception des graines vertes sont inventés. La règle de départ reste celle du brainstorming, généralisée.

### Étage 2 — Salle de tri

- **Plus rapide** : 12 déchets à trier **d'affilée**. Le tapis **accélère** de 2 s à 1 s par déchet, et **la moindre erreur remet le compteur à zéro** (le tapis reprend sa vitesse de départ). Rallumer le terminal relance aussi tout depuis le début.
- **9 déchets différents**, dont certains se ressemblent : bouteille en plastique et bouteille en verre, journal et carton…
- **Les poubelles n'ont plus d'étiquette.** Les consignes sont sur une affiche à l'autre bout de la salle, dans le noir. À plusieurs, un joueur peut lire l'affiche pendant qu'un autre trie.
- Le compteur du tapis n'affiche plus que le nombre de déchets triés.
- **Indices** : `"consignes"`, le bac de chaque type de déchet.
- **Libertés prises** :
  - Les consignes du Complexe : jaune = emballages en plastique et en métal, bleu = papiers et cartons, vert = verre, rouge = déchets dangereux (piles, ampoules). Le rouge reste inventé. **À vérifier** avec les vraies consignes, qui varient selon les villes.
  - L'**affiche de sensibilisation** donne de vrais faits (aluminium recyclable sans fin, piles polluantes).

### Étage 2 — Salle des générateurs

- **Plus dure** : 6 générateurs au lieu de 4. Le temps par manche passe de 7 s à 4 s, et le nombre de touches à éteindre de 3 à 5.
- **Une manche sur trois est inversée** : il faut éteindre toutes les touches qui ne sont **pas** de la couleur.
- **Plus d'écran « COULEUR REQUISE »** : c'est le **voyant du générateur à relancer** qui donne la couleur. Fixe, on éteint cette couleur ; clignotant, toutes les autres. Une jauge au-dessus du terminal montre le temps.
- **Libertés prises** : les manches inversées et le voyant clignotant sont inventés. Le rapport de panne les explique.

### Étage 2 — Salle des serveurs

- **Inchangée** sur le fond (le Simon), comme demandé. L'écran n'affiche plus « À TOI » ni « OBSERVE LE BOÎTIER », mais un signal qui défile pendant la démonstration, puis des cases vides.

### Toit

- Dehors, de nuit : la ville au loin, un château d'eau, une antenne avec une balise rouge, et l'issue de secours lumineuse.
- **Finale provisoire** inchangée (une touche verte). L'étage 3 et la vraie salle finale restent à faire.

---

## 4. Ce qui a changé dans le projet

### Front (`front/src/app/game/batiment/`)

- **Nouveaux fichiers** :
  - `scene-etage.ts` : les étages en couloirs. Il remplace l'ancienne vue en coupe, `scene-batiment.ts`, qui est supprimée.
  - `obscurite.ts` : le noir, la lampe et les lumières.
  - `terrain.ts` : les passerelles et les échelles.
  - `ambiance.ts` : murs de béton, tuyaux, câbles, néons, gravats, flaques, racines, plaques de porte.
  - `triche.ts` : le menu de triche.
- **Fichiers réécrits** :
  - `ecran.ts` : trois caméras (décor en pixel art, textes du décor, interface fixe) qui suivent le joueur.
  - `plan.ts` : le plan des couloirs.
  - `salles/racines.ts`, `salles/lumiere.ts`, `salles/tri.ts`, `salles/generateurs.ts`.
- **Fichiers retouchés** : le joueur (échelles, lampe), les commandes (haut et bas), les bulles, le chrono, les autres salles (plus de textes qui parlent au joueur).
- Les fichiers d'Abel restent intacts.

### Back

- **Mécanique `lumiere`** : nouveau paramètre `melange` (mélange additif des lumières, il reste toujours une couleur), et champ `composantes` dans l'avancement.
- **Mécanique `tri`** : `delai_min_ms` (accélération) et `penalite` (le compteur recule).
- **Mécanique `generateurs`** : `duree_min_s`, `cibles_max` et `inverses` (manches inversées), et champ `inverse` dans l'avancement.
- **Codes de triche** : routes `/api/triche`, en développement seulement.
- 210 tests automatiques (198 avant). Le contrat (`docs/contrats.md`) est à jour.

### Contenu (`content/salles.json`)

Les racines, la lumière, le tri et les générateurs ont de nouveaux paramètres, indices et documents. Toutes les solutions restent dans ce fichier, à côté de leurs indices.

---

## 5. Ce qui reste à faire

- **Un test chronométré par quelqu'un qui ne connaît pas le jeu.** L'objectif est d'environ 30 minutes pour les étages 0 à 2 ; les réglages (vitesses, nombre de manches) sont dans `salles.json`.
- **Les serveurs** à rendre plus amusants, comme convenu, plus tard.
- **Des textes d'ambiance dans les couloirs** (notes, affiches, fausses pistes), pour donner envie d'explorer entre les salles.
- **Le poste de sécurité** à agrandir.
- **L'étage 3 et la vraie salle finale.**
- **Les sons et la musique**, qui comptent beaucoup pour l'ambiance dans le noir.
- **L'accessibilité** : presque tout repose sur les couleurs (les daltoniens auront du mal, surtout dans le laboratoire des pigments).

## 6. Points à faire valider par l'équipe

1. Les étages en couloirs dans le noir, et le courant qui revient quand un étage est fini.
2. Le laboratoire des pigments : la lumière jaune, le mélange des diodes, les fausses pistes.
3. La difficulté du tri (vitesse, recul du compteur) et des générateurs (manches inversées).
4. Les consignes de tri du Complexe, en particulier le rouge pour les déchets dangereux.
5. Les textes inventés : carnet du jardinier, planning d'arrosage, protocole, note de service, affiche de sensibilisation, rapport de panne.
