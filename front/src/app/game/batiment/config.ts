// Configuration du jeu : 480×270 en pixel art, sur un canevas ZOOM fois plus grand pour que
// les textes restent nets (voir ecran.ts), agrandi à la taille de l'écran.
// Remplace l'ancienne configuration (game.config.ts, gardée telle quelle à côté).

import Phaser from 'phaser';
import { HAUTEUR, LARGEUR, ZOOM } from './outils';
import { SceneDepart } from './scene-depart';
import { SceneEtage } from './scene-etage';
import { SceneFin } from './scene-fin';
import { SceneSalle } from './scene-salle';

export const configJeu: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: LARGEUR * ZOOM,
  height: HAUTEUR * ZOOM,
  pixelArt: true,
  backgroundColor: '#0b0d10',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [SceneDepart, SceneEtage, SceneSalle, SceneFin],
};
