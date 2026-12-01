// Portes du bâtiment et des salles : une forme différente par salle, pour que chaque
// entrée ait sa personnalité. Toutes sont posées au sol en (x, sol).

import Phaser from 'phaser';

export type StylePorte =
  | 'entree'
  | 'vitree'
  | 'arche'
  | 'double'
  | 'hublot'
  | 'coulissante'
  | 'danger'
  | 'blindee'
  | 'secours';

type Graphics = Phaser.GameObjects.Graphics;

const TAILLES: Record<StylePorte, [number, number]> = {
  entree: [28, 30],
  vitree: [14, 23],
  arche: [17, 26],
  double: [24, 24],
  hublot: [18, 22],
  coulissante: [22, 22],
  danger: [13, 27],
  blindee: [20, 23],
  secours: [15, 24],
};

/** Hauteur d'une porte, à l'échelle donnée. */
export function hauteurPorte(style: StylePorte, echelle = 1): number {
  return TAILLES[style][1] * echelle;
}

/** Dessine une porte posée au sol en (x, sol). Renvoie sa hauteur. */
export function dessinerPorte(
  g: Graphics,
  style: StylePorte,
  x: number,
  sol: number,
  echelle = 1,
): number {
  const e = echelle;
  const [l, h] = TAILLES[style].map((v) => v * e) as [number, number];
  const gauche = x - l / 2;
  const haut = sol - h;

  switch (style) {
    case 'entree': {
      // Grande porte vitrée à deux battants, verrouillée
      g.fillStyle(0x5f6b78).fillRect(gauche - 2 * e, haut - 3 * e, l + 4 * e, h + 3 * e);
      g.fillStyle(0x9ecae1, 0.55).fillRect(gauche, haut, l / 2 - e, h);
      g.fillStyle(0x9ecae1, 0.55).fillRect(x + e, haut, l / 2 - e, h);
      g.fillStyle(0xffffff, 0.35).fillRect(gauche + 2 * e, haut + 2 * e, 2 * e, h - 6 * e);
      g.fillStyle(0xe53935).fillRect(x - 1.5 * e, sol - h / 2, 3 * e, 3 * e);
      break;
    }
    case 'vitree': {
      // Porte de bureau avec une vitre en haut
      g.fillStyle(0x4b5563).fillRect(gauche - e, haut - e, l + 2 * e, h + e);
      g.fillStyle(0x8a94a6).fillRect(gauche, haut, l, h);
      g.fillStyle(0xbfe3f2, 0.8).fillRect(gauche + 2 * e, haut + 2 * e, l - 4 * e, h * 0.4);
      g.fillStyle(0x2d3340).fillRect(x + l / 2 - 4 * e, sol - h / 2, 2 * e, e);
      break;
    }
    case 'arche': {
      // Porte en bois arrondie, cerclée de fer
      const rayon = l / 2;
      g.fillStyle(0x3e2a1a).fillCircle(x, haut + rayon, rayon + e);
      g.fillStyle(0x3e2a1a).fillRect(gauche - e, haut + rayon, l + 2 * e, h - rayon);
      g.fillStyle(0x7a5232).fillCircle(x, haut + rayon, rayon);
      g.fillStyle(0x7a5232).fillRect(gauche, haut + rayon, l, h - rayon);
      g.fillStyle(0x5c3d24);
      for (let i = 1; i < 4; i++)
        g.fillRect(gauche + (i * l) / 4, haut + 2 * e, e * 0.6, h - 2 * e);
      g.lineStyle(e, 0x2a2a2a).strokeCircle(x + l / 4, sol - h / 2, 1.5 * e);
      break;
    }
    case 'double': {
      // Double porte avec deux hublots ronds
      g.fillStyle(0x37474f).fillRect(gauche - e, haut - e, l + 2 * e, h + e);
      for (const cote of [-1, 1]) {
        const cx = x + (cote * l) / 4;
        g.fillStyle(0xa1887f).fillRect(cote < 0 ? gauche : x + e * 0.5, haut, l / 2 - e * 0.5, h);
        g.fillStyle(0x263238).fillCircle(cx, haut + h * 0.33, 3 * e);
        g.fillStyle(0xfff3b0, 0.7).fillCircle(cx, haut + h * 0.33, 2.2 * e);
      }
      break;
    }
    case 'hublot': {
      // Porte de serre arrondie avec un grand hublot
      g.fillStyle(0x2e7d32).fillRoundedRect(gauche - e, haut - e, l + 2 * e, h + e, 4 * e);
      g.fillStyle(0x66bb6a).fillRoundedRect(gauche, haut, l, h, 3 * e);
      g.fillStyle(0x1b5e20).fillCircle(x, haut + h * 0.38, 5.5 * e);
      g.fillStyle(0xc8e6c9, 0.85).fillCircle(x, haut + h * 0.38, 4.2 * e);
      g.fillStyle(0x81c784).fillCircle(x - 1.5 * e, haut + h * 0.35, 1.5 * e);
      break;
    }
    case 'coulissante': {
      // Porte métallique coulissante, bande de sécurité en bas
      g.fillStyle(0x546e7a).fillRect(gauche - e, haut - 2 * e, l + 2 * e, h + 2 * e);
      g.fillStyle(0x90a4ae).fillRect(gauche, haut, l, h);
      g.fillStyle(0x78909c);
      for (let y = haut + 3 * e; y < sol - 5 * e; y += 3 * e)
        g.fillRect(gauche + e, y, l - 2 * e, e * 0.6);
      for (let i = 0; i < l; i += 4 * e) {
        g.fillStyle(i % (8 * e) === 0 ? 0xfbc02d : 0x212121).fillRect(
          gauche + i,
          sol - 4 * e,
          4 * e,
          4 * e,
        );
      }
      g.fillStyle(0x263238).fillRect(x - 0.5 * e, haut, e, h - 4 * e);
      break;
    }
    case 'danger': {
      // Porte étroite encadrée de rayures jaunes et noires
      for (let y = haut - 3 * e; y < sol; y += 3 * e) {
        const pair = Math.round((y - haut) / (3 * e)) % 2 === 0;
        g.fillStyle(pair ? 0xfbc02d : 0x212121);
        g.fillRect(gauche - 3 * e, y, 3 * e, 3 * e);
        g.fillRect(gauche + l, y, 3 * e, 3 * e);
      }
      g.fillStyle(0xfbc02d).fillRect(gauche - 3 * e, haut - 3 * e, l + 6 * e, 3 * e);
      g.fillStyle(0x6d4c41).fillRect(gauche, haut, l, h);
      g.fillStyle(0xfbc02d).fillTriangle(
        x,
        haut + 4 * e,
        x - 4 * e,
        haut + 11 * e,
        x + 4 * e,
        haut + 11 * e,
      );
      g.fillStyle(0x212121).fillRect(x - 0.5 * e, haut + 6 * e, e, 3 * e);
      break;
    }
    case 'blindee': {
      // Porte blindée à volant, avec un digicode
      g.fillStyle(0x263238).fillRect(gauche - 2 * e, haut - 2 * e, l + 4 * e, h + 2 * e);
      g.fillStyle(0x78909c).fillRect(gauche, haut, l, h);
      g.lineStyle(e, 0x37474f).strokeCircle(x, sol - h / 2, 5 * e);
      g.lineBetween(x - 5 * e, sol - h / 2, x + 5 * e, sol - h / 2);
      g.lineBetween(x, sol - h / 2 - 5 * e, x, sol - h / 2 + 5 * e);
      g.fillStyle(0x111111).fillRect(gauche + l + 3 * e, sol - h * 0.65, 3 * e, 5 * e);
      g.fillStyle(0x4caf50).fillRect(gauche + l + 3.5 * e, sol - h * 0.65 + e, 2 * e, e);
      break;
    }
    case 'secours': {
      // Issue de secours verte, avec son panneau lumineux
      g.fillStyle(0x1b5e20).fillRect(gauche - e, haut - e, l + 2 * e, h + e);
      g.fillStyle(0x2e7d32).fillRect(gauche, haut, l, h);
      g.fillStyle(0xcfd8dc).fillRect(gauche + 2 * e, sol - h * 0.55, l - 4 * e, e);
      g.fillStyle(0x00c853).fillRect(x - 6 * e, haut - 6 * e, 12 * e, 4 * e);
      g.fillStyle(0xffffff).fillRect(x - 4 * e, haut - 5 * e, 8 * e, e);
      break;
    }
  }
  return h;
}

/** Petit voyant au-dessus d'une porte : vert si la salle est restaurée, ambre sinon. */
export function dessinerVoyant(
  g: Graphics,
  x: number,
  hautPorte: number,
  restauree: boolean,
  echelle = 1,
): void {
  g.fillStyle(0x111111).fillRect(
    x - 3 * echelle,
    hautPorte - 5 * echelle,
    6 * echelle,
    3 * echelle,
  );
  g.fillStyle(restauree ? 0x4caf50 : 0xffb300).fillRect(
    x - 2 * echelle,
    hautPorte - 4.5 * echelle,
    4 * echelle,
    2 * echelle,
  );
}
