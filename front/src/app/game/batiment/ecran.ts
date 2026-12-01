// Écran du jeu. Le monde est dessiné en pixel art (480×270 visibles à la fois), sur un
// canevas ZOOM fois plus grand, avec trois caméras :
// - « monde » dessine le décor, puis regroupe les pixels par blocs de ZOOM×ZOOM (filtre
//   Blocky) : le rendu reste en pixel art ;
// - « textes » dessine par-dessus les textes posés dans le décor, à la pleine résolution
//   du canevas, pour qu'ils restent lisibles ;
// - « hud » dessine l'interface (chrono, lecteur de documents, menu de triche), qui ne
//   bouge pas quand la caméra suit le joueur.
// Les deux premières suivent le joueur quand le lieu est plus large que l'écran.

import Phaser from 'phaser';
import { HAUTEUR, LARGEUR, ZOOM } from './outils';

type Objet = Phaser.GameObjects.GameObject;
type Camera = Phaser.Cameras.Scene2D.Camera;

function contientTexte(objet: Objet): boolean {
  if (objet instanceof Phaser.GameObjects.Text) return true;
  return objet instanceof Phaser.GameObjects.Container && objet.list.some(contientTexte);
}

export class Ecran {
  readonly monde: Camera;
  readonly textes: Camera;
  readonly hud: Camera;
  private largeur = LARGEUR;
  private vue = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.monde = scene.cameras.main;
    this.monde.setZoom(ZOOM);
    this.monde.filters.internal.addBlocky({ size: ZOOM });
    const nouvelle = () => scene.cameras.add(0, 0, LARGEUR * ZOOM, HAUTEUR * ZOOM).setZoom(ZOOM);
    this.textes = nouvelle();
    this.hud = nouvelle().centerOn(LARGEUR / 2, HAUTEUR / 2);
    this.cadrer(0);

    const ranger = (objet: Objet) =>
      this.reserver(objet, contientTexte(objet) ? this.textes : this.monde);
    scene.children.list.forEach(ranger);
    scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, ranger);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, ranger),
    );
  }

  /** Place des objets dans l'interface : ils ne suivent pas la caméra. */
  versHud(...objets: Objet[]): void {
    for (const objet of objets) {
      this.reserver(objet, this.hud);
      objet.setData('hud', true);
    }
  }

  /** Largeur du lieu, pour que la caméra n'en sorte pas. */
  limiter(largeur: number): void {
    this.largeur = Math.max(LARGEUR, largeur);
  }

  /** Montre le lieu à partir de `gauche` (arrondi au pixel, pour garder le pixel art net). */
  cadrer(gauche: number): void {
    this.vue = Phaser.Math.Clamp(gauche, 0, this.largeur - LARGEUR);
    const x = Math.round(this.vue) + LARGEUR / 2;
    this.monde.centerOn(x, HAUTEUR / 2);
    this.textes.centerOn(x, HAUTEUR / 2);
  }

  /** Centre doucement la caméra sur `x`. */
  suivre(x: number, dt: number): void {
    const cible = x - LARGEUR / 2;
    this.cadrer(this.vue + (cible - this.vue) * (1 - Math.exp(-dt / 140)));
  }

  /** Bord gauche de la partie visible du lieu. */
  get gauche(): number {
    return Math.round(this.vue);
  }

  /** Fondu au noir (`entree` = depuis le noir), sur tout l'écran. */
  fondu(entree: boolean, duree: number, fin?: () => void): void {
    for (const camera of [this.monde, this.textes, this.hud]) {
      if (entree) camera.fadeIn(duree, 0, 0, 0);
      else camera.fadeOut(duree, 0, 0, 0);
    }
    if (fin) this.scene.time.delayedCall(duree + 20, fin);
  }

  /** Réserve un objet (et ses enfants) à une seule caméra. */
  private reserver(objet: Objet, camera: Camera): void {
    const toutes = this.monde.id | this.textes.id | this.hud.id;
    objet.cameraFilter = toutes & ~camera.id;
    if (objet instanceof Phaser.GameObjects.Container) {
      for (const enfant of objet.list) this.reserver(enfant, camera);
    }
  }
}

/** À appeler au début du `create()` de chaque scène. */
export function preparerEcran(scene: Phaser.Scene): Ecran {
  return new Ecran(scene);
}
