// Le personnage : un explorateur urbain en sweat à capuche, avec son sac à dos et sa
// lampe. Il marche sur le terrain du lieu et monte aux échelles.

import Phaser from 'phaser';
import { Echelle, Terrain } from './terrain';

const ECHELLE = 2;

export class Joueur {
  readonly corps: Phaser.GameObjects.Container;
  private readonly vitesse = 62 * ECHELLE;
  private readonly vitesseEchelle = 38 * ECHELLE;
  private pas = 0;
  private readonly jambes: Phaser.GameObjects.Rectangle[];
  private readonly sac: Phaser.GameObjects.Rectangle;
  private echelle: Echelle | null = null;

  /** Posé au sol en (x, sol). */
  constructor(scene: Phaser.Scene, x: number, sol: number, echelle = ECHELLE) {
    const e = echelle;
    this.jambes = [
      scene.add.rectangle(-1.5 * e, -2.5 * e, 2 * e, 5 * e, 0x2b2d42),
      scene.add.rectangle(1.5 * e, -2.5 * e, 2 * e, 5 * e, 0x2b2d42),
    ];
    this.sac = scene.add.rectangle(-3.5 * e, -9 * e, 3 * e, 6 * e, 0x6d5a4f);
    const buste = scene.add.rectangle(0, -9 * e, 6 * e, 9 * e, 0x34495e);
    const tete = scene.add.circle(0.5 * e, -15.5 * e, 2.6 * e, 0xe0b48a);
    const capuche = scene.add.rectangle(-0.8 * e, -17 * e, 4.5 * e, 2.2 * e, 0x263848);
    const lampe = scene.add.rectangle(3.6 * e, -9.5 * e, 1.6 * e, 1.6 * e, 0xfff3c4);
    this.corps = scene.add.container(x, sol, [
      ...this.jambes,
      this.sac,
      buste,
      tete,
      capuche,
      lampe,
    ]);
    this.corps.setDepth(20);
  }

  get x(): number {
    return this.corps.x;
  }

  get y(): number {
    return this.corps.y;
  }

  /** Hauteur de la lampe, d'où part le halo. */
  get lampeY(): number {
    return this.corps.y - 19;
  }

  get surEchelle(): boolean {
    return this.echelle !== null;
  }

  placer(x: number, y: number): void {
    this.echelle = null;
    this.corps.setPosition(x, y);
  }

  /**
   * Avance pendant `dt` millisecondes. `dx` : -1 gauche, 1 droite ; `dy` : -1 monter,
   * 1 descendre (seulement sur une échelle).
   */
  deplacer(dx: number, dy: number, dt: number, terrain: Terrain): void {
    const corps = this.corps;
    if (this.echelle) {
      const e = this.echelle;
      const enBout = corps.y <= e.haut + 0.5 || corps.y >= e.bas - 0.5;
      if (dx && enBout && terrain.plateforme(corps.x + dx, Math.round(corps.y))) {
        corps.y = Math.round(corps.y);
        this.echelle = null;
      } else {
        if (dy) {
          corps.y = Phaser.Math.Clamp(
            corps.y + (dy * this.vitesseEchelle * dt) / 1000,
            e.haut,
            e.bas,
          );
          this.animer(dt, true);
        }
        return;
      }
    }

    if (dy) {
      const echelle = terrain.echelle(corps.x, corps.y, dy);
      if (echelle) {
        this.echelle = echelle;
        corps.x = echelle.x;
        corps.scaleX = 1;
        return;
      }
    }
    if (!dx) {
      this.jambes.forEach((jambe) => jambe.setScale(1, 1));
      return;
    }
    const sol = terrain.plateforme(corps.x, corps.y);
    const [min, max] = sol ? [sol.x1, sol.x2] : [corps.x, corps.x];
    corps.x = Phaser.Math.Clamp(corps.x + (dx * this.vitesse * dt) / 1000, min, max);
    corps.scaleX = dx;
    this.animer(dt, false);
  }

  private animer(dt: number, grimpe: boolean): void {
    this.pas += dt;
    const balancier = Math.sin(this.pas / (grimpe ? 110 : 70)) > 0;
    this.jambes[0].setScale(1, balancier ? 1 : 0.7);
    this.jambes[1].setScale(1, balancier ? 0.7 : 1);
    this.sac.setVisible(!grimpe);
  }
}
