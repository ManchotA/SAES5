// Une salle, vue de côté : son décor et ses indices, le terminal qui lance l'énigme sur
// le boîtier, les documents à lire, et la porte pour revenir au couloir. Une salle peut
// être plus large que l'écran (la caméra suit le joueur) et avoir des passerelles.
// Tant qu'elle n'est pas restaurée, elle est sale et plongée dans le noir ; une fois
// restaurée, la saleté s'efface et la lumière revient.

import Phaser from 'phaser';
import { Subscription } from 'rxjs';
import { EvenementWs, SallePublique } from '../../services/models';
import { Controles } from './controles';
import { Ecran, preparerEcran } from './ecran';
import { Hud } from './hud';
import { Interactifs } from './interactifs';
import { Joueur } from './joueur';
import { Lecteur } from './lecteur';
import { AMBIANCE, Lumiere, Obscurite } from './obscurite';
import { LARGEUR, versMs } from './outils';
import { ecrirePosition, emplacement, lirePosition } from './plan';
import { Pause } from './pause';
import { dessinerPorte } from './portes';
import { decorDe } from './salles';
import {
  SOL,
  creerPollution,
  dessinerPiece,
  dessinerSupport,
  dessinerTerminal,
} from './salles/piece';
import { ContexteSalle, Decor } from './salles/types';
import { Services, messageErreur, services } from './services';
import { Terrain } from './terrain';
import { Triche } from './triche';

/** Nombre tiré d'un texte (hachage FNV-1a). */
function graineDe(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class SceneSalle extends Phaser.Scene {
  private salleId = '';
  private pret = false;
  private s!: Services;
  private salle!: SallePublique;
  private decor!: Decor;
  private ctx!: ContexteSalle;
  private ecran!: Ecran;
  private obscurite!: Obscurite;
  private terrain!: Terrain;
  private controles!: Controles;
  private joueur!: Joueur;
  private interactifs!: Interactifs;
  private lecteur!: Lecteur;
  private hud!: Hud;
  private triche!: Triche;
  private pause!: Pause;
  private ecranTerminal!: Phaser.GameObjects.Rectangle;
  private lumiereTerminal!: Lumiere;
  private pollution!: Phaser.GameObjects.Graphics;
  private restauree = false;
  private enMouvement = false;
  private abonnement?: Subscription;

  constructor() {
    super('Salle');
  }

  init(data: { salleId?: string }): void {
    this.salleId = data.salleId ?? '';
    this.pret = false;
    this.restauree = false;
    this.enMouvement = false;
  }

  create(): void {
    this.ecran = preparerEcran(this);
    this.s = services(this);
    const salle = this.s.salles.find((x) => x.id === this.salleId);
    if (!salle) {
      this.scene.start('Etage', lirePosition());
      return;
    }
    this.salle = salle;
    this.decor = decorDe(salle.id);
    this.s.partie.setSalleCourante(salle.id);
    const largeur = this.decor.largeur ?? LARGEUR;
    this.ecran.limiter(largeur);
    // Noir au rez-de-chaussée ; dans les étages, les lumières de secours restent basses
    const ambiance = salle.etage === 0 ? AMBIANCE.noir : AMBIANCE.basse;
    this.obscurite = new Obscurite(this, { largeur, ambiance, ...this.decor.obscurite });
    this.terrain = this.decor.terrain?.(largeur) ?? Terrain.plat(16, largeur - 16, SOL);
    const { x: sortie, style } = this.decor.sortie;
    const entree = sortie + (sortie < largeur / 2 ? 34 : -34);
    this.joueur = new Joueur(this, entree, SOL);
    this.ctx = {
      scene: this,
      salle,
      couleurs: this.s.couleurs,
      sol: SOL,
      largeur,
      obscurite: this.obscurite,
      joueur: this.joueur,
      graine: graineDe(`${this.s.partie.partie()?.fin_a ?? ''}/${salle.id}`),
      resolue: () => this.estResolue(),
    };

    dessinerPiece(this, this.decor.theme, largeur, salle.id.length);
    this.decor.dessiner(this.ctx);
    this.ecranTerminal = dessinerTerminal(this, this.decor.terminal);
    this.lumiereTerminal = this.obscurite.ajouterLumiere({
      x: this.decor.terminal,
      y: SOL - 42,
      rayon: 26,
      force: 0.2,
    });
    const porte = this.add.graphics().setDepth(3);
    const hauteur = dessinerPorte(porte, style, sortie, SOL, 2);
    this.pollution = creerPollution(this, this.decor.theme.pollution, largeur);

    this.controles = new Controles(this);
    this.interactifs = new Interactifs(this);
    this.lecteur = new Lecteur(this, this.ecran);
    this.hud = new Hud(this, this.s, this.ecran);
    this.pause = new Pause(this, this.ecran, this.controles, () => {
      // Comme en sortant de la salle : l'énigme en cours s'arrête et le boîtier s'éteint
      if (this.enigmeActive()) {
        this.s.partie.annulerEnigme(this.salleId).catch(() => undefined);
      }
      this.s.retourMenu();
    });
    this.triche = new Triche(this, this.ecran, this.s, {
      salle: salle.id,
      etage: salle.etage,
      basculerLumiere: () => this.obscurite.basculer(),
      aller: (cible) => this.allerVers(cible),
    });
    this.ecran.cadrer(entree - LARGEUR / 2);

    this.interactifs.ajouter({
      x: sortie,
      y: SOL - hauteur - 14,
      portee: 24,
      libelle: () => 'Couloir',
      action: () => this.sortir(),
    });
    this.interactifs.ajouter({
      x: this.decor.terminal,
      y: SOL - 64,
      portee: 22,
      libelle: () => 'Terminal',
      action: () => this.utiliserTerminal(),
    });
    for (const emplacementDoc of this.decor.documents ?? []) {
      const document = salle.documents.find((d) => d.id === emplacementDoc.id);
      if (!document) continue;
      const sol = emplacementDoc.sol ?? SOL;
      const haut = dessinerSupport(this, emplacementDoc.support, emplacementDoc.x, sol);
      this.interactifs.ajouter({
        x: emplacementDoc.x,
        y: haut,
        sol,
        portee: 18,
        libelle: () => document.titre,
        action: () => this.lecteur.ouvrir(document.titre, document.texte),
      });
    }
    // Échelles : E pour monter ou descendre d'un coup (les flèches haut et bas marchent aussi)
    for (const echelle of this.terrain.echelles) {
      for (const [depart, arrivee] of [
        [echelle.bas, echelle.haut],
        [echelle.haut, echelle.bas],
      ]) {
        this.interactifs.ajouter({
          x: echelle.x,
          y: depart - 46,
          sol: depart,
          portee: 12,
          libelle: () => 'Échelle',
          action: () => this.grimper(echelle.x, arrivee),
        });
      }
    }

    if (this.estResolue()) this.restaurer(false);
    this.abonnement = this.s.partie.evenements$.subscribe((ev) => this.surEvenement(ev));
    this.events.once('shutdown', () => this.abonnement?.unsubscribe());
    this.ecran.fondu(true, 350);
    this.pret = true;
  }

  override update(_temps: number, dt: number): void {
    if (!this.pret) return;
    const partie = this.s.partie.partie();
    const active = partie?.enigme_en_cours === this.salle.id;
    this.decor.maj?.(this.ctx, active ? (partie?.enigme_etat ?? {}) : null);
    this.ecranTerminal.setFillStyle(
      this.restauree ? 0x3ddc84 : active ? this.decor.theme.accent : 0x1c262b,
    );
    this.lumiereTerminal.force = this.restauree || active ? 0.55 : 0.12;
    this.hud.maj();
    this.obscurite.maj(this.joueur.x + this.joueur.corps.scaleX * 6, this.joueur.lampeY);

    if (this.enMouvement || this.triche.ouvert) return;
    if (this.lecteur.ouvert) {
      if (this.controles.interagir() || this.controles.fermer()) this.lecteur.fermer();
      return;
    }
    if (this.pause.maj()) return;
    this.joueur.deplacer(this.controles.direction, this.controles.vertical, dt, this.terrain);
    this.ecran.suivre(this.joueur.x, dt);
    this.interactifs.maj(this.joueur.x, this.joueur.y, this.ecran.gauche);
    if (this.controles.interagir()) this.interactifs.activer();
  }

  private estResolue(): boolean {
    return this.s.partie.partie()?.salles_resolues.includes(this.salleId) ?? false;
  }

  private enigmeActive(): boolean {
    return this.s.partie.partie()?.enigme_en_cours === this.salleId;
  }

  /** Monte ou descend une échelle jusqu'au bout. */
  private grimper(x: number, y: number): void {
    this.enMouvement = true;
    this.interactifs.cacher();
    this.joueur.placer(x, this.joueur.y);
    this.tweens.add({
      targets: this.joueur.corps,
      y,
      duration: Math.abs(y - this.joueur.y) * 9,
      onComplete: () => {
        this.joueur.placer(x, y);
        this.enMouvement = false;
      },
    });
  }

  /** Allume le terminal ; s'il l'est déjà, relance l'énigme depuis le début. */
  private utiliserTerminal(): void {
    if (this.restauree) return;
    this.s.partie
      .lancerEnigme(this.salleId)
      .catch((erreur: unknown) => this.hud.dire(messageErreur(erreur)));
  }

  /** La salle redevient propre et la lumière revient ; `anime` quand le joueur vient de la restaurer. */
  private restaurer(anime: boolean): void {
    if (this.restauree) return;
    this.restauree = true;
    this.decor.restaurer?.(this.ctx);
    if (!anime) {
      this.pollution.setAlpha(0);
      this.obscurite.ambiance = AMBIANCE.salleRestauree;
      return;
    }
    this.tweens.add({ targets: this.pollution, alpha: 0, duration: 1800 });
    this.obscurite.allumer(AMBIANCE.salleRestauree, 2200);
  }

  private sortir(): void {
    if (this.enMouvement) return;
    if (this.enigmeActive()) {
      this.s.partie.annulerEnigme(this.salleId).catch(() => undefined);
    }
    const { x } = emplacement(this.salle, this.s.salles);
    this.partir(this.salle.etage, x);
  }

  /** Code de triche : aller directement dans une autre salle, ou sur le toit. */
  private allerVers(cible: SallePublique | null): void {
    if (this.enigmeActive()) this.s.partie.annulerEnigme(this.salleId).catch(() => undefined);
    this.enMouvement = true;
    this.ecran.fondu(false, 300, () => {
      if (cible) {
        ecrirePosition({ etage: cible.etage, x: emplacement(cible, this.s.salles).x });
        this.scene.start('Salle', { salleId: cible.id });
      } else {
        this.s.partie.setSalleCourante(null);
        this.scene.start('Etage', { etage: 4 });
      }
    });
  }

  private partir(etage: number, x: number): void {
    this.enMouvement = true;
    this.interactifs.cacher();
    ecrirePosition({ etage, x });
    this.s.partie.setSalleCourante(null);
    this.ecran.fondu(false, 300, () => this.scene.start('Etage', { etage, x }));
  }

  private surEvenement(ev: EvenementWs): void {
    if (ev.type === 'enigme_resolue' && ev.salle === this.salleId) this.restaurer(true);
    if (ev.type === 'partie_terminee') {
      ecrirePosition(null);
      this.scene.start('Fin', {
        statut: ev.partie.statut,
        restant: (versMs(ev.partie.fin_a) ?? Date.now()) - Date.now(),
      });
    }
  }
}
