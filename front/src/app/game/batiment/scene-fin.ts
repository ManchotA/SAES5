// Fin de partie : le ciel bleu (encore un peu voilé) et les crédits en cas de victoire,
// le bâtiment dans la brume en cas de défaite.

import Phaser from 'phaser';
import { preparerEcran } from './ecran';
import { Joueur } from './joueur';
import { HAUTEUR, LARGEUR, minutes, texte } from './outils';
import { ecrirePosition } from './plan';
import { services } from './services';

const EQUIPE = "Abel Chauwin · Mo'ad Bendjeddou · Romann Greco · Saul Boucherot · Nicolas Chanez";

export class SceneFin extends Phaser.Scene {
  private statut = 'perdue';
  private restant = 0;

  constructor() {
    super('Fin');
  }

  init(data: { statut?: string; restant?: number }): void {
    this.statut = data.statut ?? 'perdue';
    this.restant = data.restant ?? 0;
  }

  create(): void {
    preparerEcran(this);
    const s = services(this);
    s.partie.setSalleCourante(null);
    ecrirePosition(null);

    if (this.statut === 'gagnee') this.victoire();
    else this.defaite();

    texte(this, LARGEUR / 2, HAUTEUR - 8, 'E : retour au menu', {
      taille: 8,
      couleur: '#ffffff',
      origine: [0.5, 1],
      fond: '#00000088',
    }).setDepth(10);
    let parti = false;
    const retour = () => {
      if (parti) return;
      parti = true;
      s.retourMenu();
    };
    this.input.keyboard?.on('keydown-E', retour);
    this.input.keyboard?.on('keydown-ENTER', retour);
    this.input.on('pointerdown', retour);
  }

  private victoire(): void {
    const g = this.add.graphics();
    [0x5aa9e6, 0x6db3e8, 0x82bfe9, 0x98c9e6, 0xaecfdc].forEach((teinte, i) =>
      g.fillStyle(teinte).fillRect(0, i * 42, LARGEUR, 42),
    );
    g.fillStyle(0xfff59d, 0.35).fillCircle(400, 46, 26);
    g.fillStyle(0xfff176).fillCircle(400, 46, 15);
    g.fillStyle(0xffffff, 0.9);
    for (const [x, y] of [
      [80, 40],
      [180, 70],
      [300, 30],
    ]) {
      g.fillEllipse(x, y, 46, 12).fillEllipse(x + 14, y - 5, 26, 12);
    }
    g.lineStyle(1, 0x37474f);
    for (const [x, y] of [
      [330, 62],
      [344, 56],
      [60, 70],
    ]) {
      g.lineBetween(x - 3, y - 2, x, y).lineBetween(x, y, x + 3, y - 2);
    }

    // Le toit, qui reverdit
    g.fillStyle(0x5f6368).fillRect(0, 214, LARGEUR, HAUTEUR - 214);
    g.fillStyle(0x4a4f57).fillRect(0, 210, LARGEUR, 4);
    g.fillStyle(0x66bb6a);
    for (let x = 6; x < LARGEUR; x += 22) g.fillEllipse(x, 211, 14, 6);
    new Joueur(this, 240, 210, 2);

    texte(this, LARGEUR / 2, 96, 'Tu as rejoint le toit !', {
      taille: 18,
      couleur: '#ffffff',
      origine: [0.5, 0.5],
      contour: '#1b3a57',
    });
    texte(
      this,
      LARGEUR / 2,
      120,
      'Le ciel est encore un peu voilé… mais la nature reprend ses droits.',
      {
        taille: 8,
        couleur: '#0d2b45',
        origine: [0.5, 0.5],
        fond: '#ffffffaa',
      },
    );
    if (this.restant > 0) {
      texte(this, LARGEUR / 2, 136, `Temps restant : ${minutes(this.restant)}`, {
        taille: 8,
        couleur: '#0d2b45',
        origine: [0.5, 0.5],
        fond: '#ffffffaa',
      });
    }
    texte(this, LARGEUR / 2, 166, `Une SAE de BUT informatique, 3e année\n${EQUIPE}`, {
      taille: 7,
      couleur: '#0d2b45',
      origine: [0.5, 0.5],
      aligne: 'center',
      fond: '#ffffffaa',
    });
  }

  private defaite(): void {
    const g = this.add.graphics();
    [0x3b3a36, 0x45433d, 0x4f4c44, 0x585448].forEach((teinte, i) =>
      g.fillStyle(teinte).fillRect(0, i * 68, LARGEUR, 68),
    );
    g.fillStyle(0x2b2d30).fillRect(150, 70, 180, 200);
    g.fillStyle(0x1f2124);
    for (let y = 84; y < 250; y += 22) for (let x = 164; x < 320; x += 26) g.fillRect(x, y, 12, 10);
    g.fillStyle(0x8d8a7d, 0.35).fillRect(0, 150, LARGEUR, 120);

    texte(this, LARGEUR / 2, 40, 'Temps écoulé…', {
      taille: 18,
      couleur: '#e0d9c5',
      origine: [0.5, 0.5],
      contour: '#000000',
    });
    texte(this, LARGEUR / 2, 62, 'Le Complexe garde ses secrets. Retente ta chance !', {
      taille: 8,
      couleur: '#e0d9c5',
      origine: [0.5, 0.5],
    });
  }
}
