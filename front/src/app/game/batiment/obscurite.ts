// L'obscurité : on voit bien dans le halo de la lampe du joueur et près des lumières
// encore allumées ; ailleurs, seulement la lumière d'ambiance (très faible au
// rez-de-chaussée, des lumières basses dans les étages). Quand une salle est restaurée,
// sa lumière revient.
//
// Le noir est une texture de la taille du lieu, redessinée à chaque image : on la remplit
// de noir, puis on y efface les halos. Les objets lumineux (écrans, voyants,
// panneaux de sortie) sont dessinés au-dessus, à une profondeur plus grande que OMBRE.
// Les textes du décor, eux, sont dessinés par une autre caméra : on règle leur opacité
// selon la lumière qu'ils reçoivent.

import Phaser from 'phaser';
import { HAUTEUR } from './outils';

/** Profondeur du noir. Au-dessus : ce qui brille dans le noir. */
export const OMBRE = 60;

/** Texture du halo (dégradé blanc en anneaux), et son rayon en pixels. */
export const HALO = 'halo';
export const RAYON_TEXTURE = 64;
const NOIR = 0x04060a;
/** Rayon du halo de la lampe du joueur. */
const RAYON_LAMPE = 125;
/** Lumière d'ambiance : noir du rez-de-chaussée, lumières basses des étages, salle restaurée. */
export const AMBIANCE = {
  noir: 0.12,
  basse: 0.32,
  toit: 0.4,
  couloirRestaure: 0.6,
  salleRestauree: 0.75,
};

export interface Lumiere {
  x: number;
  y: number;
  rayon: number;
  /** De 0 (éteinte) à 1. */
  force: number;
  /** Néon fatigué qui grésille. */
  clignote?: boolean;
  /** Étire le halo en hauteur (cône d'un plafonnier). 1 par défaut. */
  etirement?: number;
}

export interface ReglagesObscurite {
  largeur: number;
  /** Lumière d'ambiance, de 0 (noir complet) à 1 (tout est éclairé). */
  ambiance?: number;
  /** Rayon de la lampe du joueur. */
  rayonLampe?: number;
}

/** Halo en anneaux, pour garder un dégradé « pixel art ». */
function creerHalo(scene: Phaser.Scene): void {
  if (scene.textures.exists(HALO)) return;
  const taille = RAYON_TEXTURE * 2;
  const toile = scene.textures.createCanvas(HALO, taille, taille);
  if (!toile) return;
  const contexte = toile.getContext();
  const image = contexte.createImageData(taille, taille);
  for (let y = 0; y < taille; y++) {
    for (let x = 0; x < taille; x++) {
      const d = Math.hypot(x + 0.5 - RAYON_TEXTURE, y + 0.5 - RAYON_TEXTURE) / RAYON_TEXTURE;
      const force = Math.min(1, Math.max(0, (1 - d) * 1.6));
      const i = (y * taille + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
      image.data[i + 3] = Math.round((Math.ceil(force * 8) / 8) * 255);
    }
  }
  contexte.putImageData(image, 0, 0);
  toile.refresh();
}

export class Obscurite {
  /** Lumière d'ambiance actuelle (voir `allumer`). */
  ambiance: number;
  rayonLampe: number;
  private readonly noir: Phaser.GameObjects.RenderTexture;
  private readonly lumieres: Lumiere[] = [];
  private desactivee = false;
  private lampe = { x: 0, y: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    reglages: ReglagesObscurite,
  ) {
    creerHalo(scene);
    this.ambiance = reglages.ambiance ?? 0.12;
    this.rayonLampe = reglages.rayonLampe ?? RAYON_LAMPE;
    this.noir = scene.add.renderTexture(0, 0, reglages.largeur, HAUTEUR).setOrigin(0);
    this.noir.setDepth(OMBRE);
  }

  ajouterLumiere(lumiere: Lumiere): Lumiere {
    this.lumieres.push(lumiere);
    return lumiere;
  }

  /** Allume (ou éteint) la lumière d'ambiance progressivement, comme des néons qui démarrent. */
  allumer(cible: number, duree = 1800): void {
    this.scene.tweens.add({ targets: this, ambiance: cible, duration: duree, ease: 'Stepped' });
  }

  /** Code de triche : tout voir, ou revenir au noir. */
  basculer(): void {
    this.desactivee = !this.desactivee;
    this.noir.setVisible(!this.desactivee);
  }

  /** À chaque image, avec la position de la lampe du joueur. */
  maj(lampeX: number, lampeY: number): void {
    this.lampe = { x: lampeX, y: lampeY };
    const echelle = (rayon: number) => rayon / RAYON_TEXTURE;
    const effacer = { blendMode: Phaser.BlendModes.ERASE };
    this.noir.clear();
    this.noir.fill(NOIR, 1 - this.ambiance);
    for (const lumiere of this.lumieres) {
      const force = this.intensite(lumiere);
      if (force <= 0) continue;
      this.noir.stamp(HALO, undefined, lumiere.x, lumiere.y, {
        ...effacer,
        alpha: force,
        scaleX: echelle(lumiere.rayon),
        scaleY: echelle(lumiere.rayon * (lumiere.etirement ?? 1)),
      });
    }
    this.noir.stamp(HALO, undefined, lampeX, lampeY, {
      ...effacer,
      scale: echelle(this.rayonLampe),
    });
    this.noir.render();
    this.eclairerTextes();
  }

  /** Lumière reçue en (x, y), de 0 à 1. */
  luminosite(x: number, y: number): number {
    if (this.desactivee) return 1;
    const halo = (cx: number, cy: number, rayon: number, etirement = 1) =>
      Math.min(1, Math.max(0, (1 - Math.hypot(x - cx, (y - cy) / etirement) / rayon) * 1.6));
    let lumiere = this.ambiance;
    lumiere = Math.max(lumiere, halo(this.lampe.x, this.lampe.y, this.rayonLampe));
    for (const source of this.lumieres) {
      const recue = halo(source.x, source.y, source.rayon, source.etirement);
      lumiere = Math.max(lumiere, recue * this.intensite(source));
    }
    return lumiere;
  }

  /** Force d'une lumière à cet instant (un néon fatigué grésille). */
  intensite(lumiere: Lumiere): number {
    if (!lumiere.clignote) return lumiere.force;
    const t = this.scene.time.now;
    const panne = Math.sin(t / 97) + Math.sin(t / 263) + Math.sin(t / 41) > 1.6;
    return panne ? lumiere.force * 0.15 : lumiere.force;
  }

  /** Les textes du décor (hors interface) prennent la lumière de leur emplacement. */
  private eclairerTextes(): void {
    for (const objet of this.scene.children.list) {
      if (!(objet instanceof Phaser.GameObjects.Text)) continue;
      if (objet.getData('emissif') || objet.getData('hud')) continue;
      const centre = objet.getCenter();
      const lumiere = this.luminosite(centre.x, centre.y);
      objet.setAlpha(lumiere < 0.12 ? 0 : lumiere);
    }
  }
}
