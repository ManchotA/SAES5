// Où le joueur peut marcher : le sol, des passerelles en hauteur, et les échelles qui
// les relient. Une hauteur `y` est toujours celle des pieds.

export interface Plateforme {
  x1: number;
  x2: number;
  y: number;
}

export interface Echelle {
  x: number;
  /** Hauteur des pieds en haut de l'échelle. */
  haut: number;
  /** Hauteur des pieds en bas de l'échelle. */
  bas: number;
}

export class Terrain {
  constructor(
    readonly plateformes: Plateforme[],
    readonly echelles: Echelle[] = [],
  ) {}

  /** Un lieu tout plat : un sol de x1 à x2. */
  static plat(x1: number, x2: number, sol: number): Terrain {
    return new Terrain([{ x1, x2, y: sol }]);
  }

  /** La plateforme où se tient le joueur en (x, y), s'il y en a une. */
  plateforme(x: number, y: number): Plateforme | undefined {
    return this.plateformes.find((p) => Math.abs(p.y - y) < 0.5 && x >= p.x1 - 1 && x <= p.x2 + 1);
  }

  /** Une échelle à prendre depuis (x, y) en montant (sens < 0) ou en descendant (sens > 0). */
  echelle(x: number, y: number, sens: number): Echelle | undefined {
    return this.echelles.find(
      (e) =>
        Math.abs(e.x - x) <= 7 &&
        ((sens < 0 && Math.abs(e.bas - y) < 0.5) || (sens > 0 && Math.abs(e.haut - y) < 0.5)),
    );
  }
}
