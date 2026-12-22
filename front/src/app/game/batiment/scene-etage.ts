// Un étage du bâtiment : un long couloir plongé dans le noir, que l'on découvre à la
// lampe. On y trouve les portes des salles, dans l'ordre qu'on veut, et la cage
// d'escalier, verrouillée tant que toutes les salles de l'étage ne sont pas restaurées.
// Quand elles le sont, le courant revient et le couloir se rallume. La sortie est sur le toit.

import Phaser from 'phaser';
import { Subscription } from 'rxjs';
import { EvenementWs, SallePublique } from '../../services/models';
import {
  EtatNeon,
  PLAFOND,
  SOL,
  dessinerCables,
  dessinerFlaque,
  dessinerGravats,
  dessinerMurs,
  dessinerRacinesMurales,
  dessinerTuyau,
  poserNeon,
  poserPanneauSortie,
  poserPlaque,
} from './ambiance';
import { Controles } from './controles';
import { Ecran, preparerEcran } from './ecran';
import { Hud } from './hud';
import { Interactifs } from './interactifs';
import { Joueur } from './joueur';
import { Lecteur } from './lecteur';
import { AMBIANCE, Lumiere, OMBRE, Obscurite } from './obscurite';
import { HAUTEUR, hasardStable, nuance, texte, versMs } from './outils';
import {
  ETAGES,
  ISSUE_TOIT,
  PORTE_ENTREE,
  PlanEtage,
  Position,
  ecrirePosition,
  emplacement,
  planEtage,
} from './plan';
import { dessinerPorte, hauteurPorte } from './portes';
import { Pause } from './pause';
import { Services, messageErreur, services } from './services';
import { Terrain } from './terrain';
import { Triche } from './triche';

const INTRO =
  'Tu explores un complexe de recherche abandonné depuis des années.\n\n' +
  "À peine entré, la porte s'est verrouillée derrière toi. Les ascenseurs sont coupés, " +
  "le courant aussi. Il fait noir, et ta lampe n'éclaire pas bien loin.\n\n" +
  'Il paraît que le toit donne sur un escalier de secours.';
const CLE_INTRO = 'sae5.intro';

type Graphics = Phaser.GameObjects.Graphics;

export class SceneEtage extends Phaser.Scene {
  private s!: Services;
  private plan!: PlanEtage;
  private ecran!: Ecran;
  private obscurite!: Obscurite;
  private controles!: Controles;
  private joueur!: Joueur;
  private terrain!: Terrain;
  private interactifs!: Interactifs;
  private lecteur!: Lecteur;
  private hud!: Hud;
  private triche!: Triche;
  private pause!: Pause;
  private voyants: { salle: string; voyant: Phaser.GameObjects.Rectangle }[] = [];
  private voyantVerrou!: Phaser.GameObjects.Rectangle;
  private neons: Lumiere[] = [];
  private departX = 0;
  private enMouvement = false;
  private courant = false;
  private abonnement?: Subscription;

  constructor() {
    super('Etage');
  }

  init(data: Partial<Position>): void {
    this.plan = planEtage(data.etage ?? 0);
    this.departX = data.x ?? (this.plan.etage === 0 ? PORTE_ENTREE + 50 : this.plan.arrivee);
    this.enMouvement = false;
    this.courant = false;
    this.voyants = [];
    this.neons = [];
  }

  create(): void {
    this.ecran = preparerEcran(this);
    this.s = services(this);
    this.s.partie.setSalleCourante(null);
    const { largeur } = this.plan;
    this.ecran.limiter(largeur);
    const toit = this.plan.etage === 4;
    // Noir au rez-de-chaussée ; dans les étages, les lumières de secours restent basses
    const ambiance = toit ? AMBIANCE.toit : this.plan.etage === 0 ? AMBIANCE.noir : AMBIANCE.basse;
    this.obscurite = new Obscurite(this, { largeur, ambiance });

    if (toit) this.dessinerToit();
    else this.dessinerCouloir();
    this.dessinerPortes();
    if (!toit) this.dessinerEscalier();
    if (this.plan.etage === 0) this.dessinerEntree();

    this.terrain = Terrain.plat(toit ? 40 : 24, largeur - 24, SOL);
    this.joueur = new Joueur(this, this.departX, SOL);
    this.ecran.cadrer(this.departX - 240);
    this.controles = new Controles(this);
    this.interactifs = new Interactifs(this);
    this.lecteur = new Lecteur(this, this.ecran);
    this.hud = new Hud(this, this.s, this.ecran);
    this.pause = new Pause(this, this.ecran, this.controles, () => {
      ecrirePosition({ etage: this.plan.etage, x: this.joueur.x });
      this.s.retourMenu();
    });
    this.triche = new Triche(this, this.ecran, this.s, {
      etage: this.plan.etage,
      basculerLumiere: () => this.obscurite.basculer(),
      aller: (salle) => this.allerVers(salle),
    });
    this.creerInteractifs();
    this.majCourant(false);

    this.abonnement = this.s.partie.evenements$.subscribe((ev) => this.surEvenement(ev));
    this.events.once('shutdown', () => this.abonnement?.unsubscribe());
    this.ecran.fondu(true, 350);
    this.afficherIntroSiBesoin();
  }

  override update(_temps: number, dt: number): void {
    this.hud.maj();
    this.majVoyants();
    this.majCourant(true);
    this.obscurite.maj(this.joueur.x + this.joueur.corps.scaleX * 6, this.joueur.lampeY);
    if (this.enMouvement || this.triche.ouvert) return;
    if (this.lecteur.ouvert) {
      if (this.controles.interagir() || this.controles.fermer()) this.lecteur.fermer();
      return;
    }
    if (this.pause.maj()) return;
    const pres = Math.abs(this.joueur.x - this.plan.escalier) < 16;
    const vertical = this.controles.verticalAppuye();
    if (pres && vertical < 0) return this.monter();
    if (pres && vertical > 0) return this.descendre();

    this.joueur.deplacer(this.controles.direction, 0, dt, this.terrain);
    this.ecran.suivre(this.joueur.x, dt);
    this.interactifs.maj(this.joueur.x, this.joueur.y, this.ecran.gauche);
    if (this.controles.interagir()) this.interactifs.activer();
  }

  // --- Interactions ---

  private creerInteractifs(): void {
    for (const salle of this.sallesDeLEtage()) {
      const { x, style } = emplacement(salle, this.s.salles);
      this.interactifs.ajouter({
        x,
        y: SOL - hauteurPorte(style, 2) - 14,
        portee: 18,
        libelle: () => salle.nom,
        action: () => this.entrer(salle),
      });
    }
    if (this.plan.etage === 4) {
      const finale = this.s.salles.find((salle) => salle.etage === 4);
      this.interactifs.ajouter({
        x: this.plan.escalier,
        y: SOL - 64,
        portee: 18,
        libelle: () => 'Escalier',
        action: () => this.descendre(),
      });
      if (finale) {
        this.interactifs.ajouter({
          x: ISSUE_TOIT,
          y: SOL - 64,
          portee: 20,
          libelle: () => 'Issue de secours',
          action: () => this.ouvrirIssue(finale),
        });
      }
      return;
    }
    this.interactifs.ajouter({
      x: this.plan.escalier,
      y: SOL - 72,
      portee: 18,
      libelle: () => (this.escalierOuvert() ? 'Escalier' : 'Escalier · verrouillé'),
      action: () => this.monter(),
    });
    if (this.plan.etage === 0) {
      this.interactifs.ajouter({
        x: PORTE_ENTREE,
        y: SOL - 76,
        portee: 30,
        libelle: () => "Porte d'entrée · verrouillée",
        action: () => undefined,
      });
    }
  }

  private sallesDeLEtage(): SallePublique[] {
    return this.s.salles.filter((salle) => salle.etage === this.plan.etage && salle.etage !== 4);
  }

  private etageAuDessus(): PlanEtage | undefined {
    return ETAGES.find((e) => e.etage > this.plan.etage);
  }

  private etageEnDessous(): PlanEtage | undefined {
    return [...ETAGES].reverse().find((e) => e.etage < this.plan.etage);
  }

  private escalierOuvert(): boolean {
    const dessus = this.etageAuDessus();
    return !!dessus && (this.s.partie.partie()?.etages_ouverts ?? []).includes(dessus.etage);
  }

  private entrer(salle: SallePublique): void {
    ecrirePosition({ etage: this.plan.etage, x: this.joueur.x });
    this.partir(() => this.scene.start('Salle', { salleId: salle.id }));
  }

  private monter(): void {
    const dessus = this.etageAuDessus();
    if (!dessus || this.plan.etage === 4) return;
    if (!this.escalierOuvert()) {
      this.tweens.add({
        targets: this.voyantVerrou,
        alpha: 0.2,
        yoyo: true,
        repeat: 3,
        duration: 90,
      });
      return;
    }
    this.changerDEtage(dessus);
  }

  private descendre(): void {
    const dessous = this.etageEnDessous();
    if (dessous) this.changerDEtage(dessous);
  }

  private changerDEtage(cible: PlanEtage): void {
    ecrirePosition({ etage: cible.etage, x: cible.arrivee });
    this.partir(() => this.scene.start('Etage', { etage: cible.etage, x: cible.arrivee }));
  }

  /** Code de triche : aller directement dans une salle, ou sur le toit. */
  private allerVers(salle: SallePublique | null): void {
    if (salle) {
      const { x } = emplacement(salle, this.s.salles);
      ecrirePosition({ etage: salle.etage, x });
      this.partir(() => this.scene.start('Salle', { salleId: salle.id }));
    } else {
      this.changerDEtage(planEtage(4));
    }
  }

  private partir(suite: () => void): void {
    if (this.enMouvement) return;
    this.enMouvement = true;
    this.interactifs.cacher();
    this.ecran.fondu(false, 300, suite);
  }

  private ouvrirIssue(finale: SallePublique): void {
    if (this.s.partie.partie()?.enigme_en_cours === finale.id) return;
    this.s.partie
      .lancerEnigme(finale.id)
      .catch((erreur: unknown) => this.hud.dire(messageErreur(erreur)));
  }

  private surEvenement(ev: EvenementWs): void {
    if (ev.type !== 'partie_terminee') return;
    ecrirePosition(null);
    this.scene.start('Fin', {
      statut: ev.partie.statut,
      restant: (versMs(ev.partie.fin_a) ?? Date.now()) - Date.now(),
    });
  }

  private afficherIntroSiBesoin(): void {
    const partie = this.s.partie.partie();
    if (!partie || partie.statut !== 'en_cours' || partie.salles_resolues.length) return;
    if (this.plan.etage !== 0) return;
    try {
      if (sessionStorage.getItem(CLE_INTRO) === partie.fin_a) return;
      sessionStorage.setItem(CLE_INTRO, partie.fin_a ?? '');
    } catch {
      /* stockage indisponible : l'introduction s'affiche à chaque fois */
    }
    this.lecteur.ouvrir('Le Complexe', INTRO);
  }

  // --- Ce qui change avec la partie : voyants des portes, courant de l'étage ---

  private majVoyants(): void {
    const resolues = this.s.partie.partie()?.salles_resolues ?? [];
    for (const { salle, voyant } of this.voyants) {
      voyant.setFillStyle(resolues.includes(salle) ? 0x3ddc84 : 0xd32f2f);
    }
    this.voyantVerrou?.setFillStyle(this.escalierOuvert() ? 0x3ddc84 : 0xd32f2f);
  }

  /** Toutes les salles de l'étage restaurées : le courant revient dans le couloir. */
  private majCourant(anime: boolean): void {
    if (this.courant || this.plan.etage === 4) return;
    const resolues = this.s.partie.partie()?.salles_resolues ?? [];
    const salles = this.sallesDeLEtage();
    if (!salles.length || !salles.every((salle) => resolues.includes(salle.id))) return;
    this.courant = true;
    for (const neon of this.neons) {
      neon.force = 1;
      neon.clignote = false;
    }
    if (anime) this.obscurite.allumer(AMBIANCE.couloirRestaure, 2200);
    else this.obscurite.ambiance = AMBIANCE.couloirRestaure;
  }

  // --- Dessin ---

  private dessinerCouloir(): void {
    const { largeur, palette, etage } = this.plan;
    const g = this.add.graphics().setDepth(0);
    dessinerMurs(g, largeur, palette, etage + 3);
    const details = this.add.graphics().setDepth(2);

    // Néons : la plupart ne s'allumeront qu'avec le courant
    const etats: EtatNeon[] = ['eteint', 'fatigue', 'eteint', 'casse', 'eteint', 'eteint', 'casse'];
    for (let x = 150, i = 0; x < largeur - 60; x += 170, i++) {
      const lumiere = poserNeon(
        this,
        this.obscurite,
        x,
        etats[(i + etage) % etats.length],
        i + etage,
      );
      if (lumiere) this.neons.push(lumiere);
    }

    if (etage === 0) this.decorerHall(details);
    if (etage === 1) this.decorerSerres(details);
    if (etage === 2) this.decorerTechnique(details);
  }

  private decorerHall(g: Graphics): void {
    // Portiques d'accès et banque d'accueil
    for (const x of [176, 200, 224]) {
      g.fillStyle(0x6b7178).fillRect(x - 3, SOL - 30, 6, 30);
      g.fillStyle(0x9aa0a6).fillRect(x - 4, SOL - 31, 8, 2);
      g.lineStyle(2, 0x8a9096).lineBetween(x + 3, SOL - 22, x + 14, SOL - 20);
    }
    g.fillStyle(0x5b4a3c).fillRect(272, SOL - 34, 96, 34);
    g.fillStyle(0x6e5b4b).fillRect(268, SOL - 38, 104, 5);
    g.fillStyle(0x2a2d31).fillRect(300, SOL - 54, 22, 16);
    g.fillStyle(0x1c2a33).fillRect(302, SOL - 52, 18, 12);
    texte(this, 320, SOL - 70, 'ACCUEIL', { taille: 7, couleur: '#9aa4ad', origine: [0.5, 0.5] });
    // Plante morte et banc
    g.fillStyle(0x4e3b2c).fillRect(410, SOL - 14, 14, 14);
    g.lineStyle(1, 0x5a4a32)
      .lineBetween(417, SOL - 14, 410, SOL - 40)
      .lineBetween(417, SOL - 14, 426, SOL - 34);
    g.fillStyle(0x50565c)
      .fillRect(440, SOL - 14, 50, 4)
      .fillRect(444, SOL - 10, 3, 10)
      .fillRect(483, SOL - 10, 3, 10);
    // Ascenseurs hors service
    for (const x of [760, 830]) {
      g.fillStyle(0x6c737a).fillRect(x - 24, SOL - 70, 48, 70);
      g.fillStyle(0x8d959c)
        .fillRect(x - 22, SOL - 68, 21, 68)
        .fillRect(x + 1, SOL - 68, 21, 68);
      g.fillStyle(0x2b2f33).fillRect(x - 1, SOL - 68, 2, 68);
      g.fillStyle(0x1f2226).fillRect(x + 28, SOL - 40, 5, 9);
    }
    g.fillStyle(0xe8e2c8).fillRect(780, SOL - 48, 30, 14);
    texte(this, 795, SOL - 41, 'HORS\nSERVICE', {
      taille: 5,
      couleur: '#7a2e2e',
      origine: [0.5, 0.5],
      aligne: 'center',
    });
    // Distributeur en panne, dont l'écran clignote encore
    g.fillStyle(0x7a1f24).fillRect(930, SOL - 64, 34, 64);
    g.fillStyle(0x1b1b1b).fillRect(934, SOL - 58, 20, 36);
    this.add.rectangle(959, SOL - 52, 4, 6, 0x6fd3ff).setDepth(OMBRE + 1);
    this.obscurite.ajouterLumiere({ x: 947, y: SOL - 40, rayon: 30, force: 0.35, clignote: true });
    dessinerGravats(g, 600, 50, 4);
    dessinerFlaque(g, 690, 40);
  }

  private decorerSerres(g: Graphics): void {
    const { largeur } = this.plan;
    dessinerRacinesMurales(g, 0, largeur, 5);
    // Fond du couloir effondré, envahi par la végétation
    dessinerGravats(g, 30, 110, 9);
    g.fillStyle(0x2f2a22).fillRect(24, PLAFOND, 70, 40);
    // Bacs de culture renversés
    for (const x of [470, 740, 1000]) {
      g.fillStyle(0x5a4636).fillRect(x, SOL - 16, 40, 16);
      g.fillStyle(0x3b2d22).fillRect(x + 2, SOL - 18, 36, 4);
      g.fillStyle(0x4f7a3a).fillEllipse(x + 12, SOL - 20, 18, 8);
    }
    dessinerFlaque(g, 560, 60);
    dessinerFlaque(g, 940, 30);
  }

  private decorerTechnique(g: Graphics): void {
    const { largeur } = this.plan;
    dessinerTuyau(g, 0, largeur, PLAFOND + 10, 0x5d6b73, 6);
    dessinerTuyau(g, 0, largeur, PLAFOND + 22, 0x7a5a3a, 4);
    dessinerCables(g, 0, largeur, PLAFOND + 32, 7);
    // Armoires électriques
    for (const x of [120, 400, 700, 960]) {
      g.fillStyle(0x4b5560).fillRect(x, SOL - 60, 30, 60);
      g.fillStyle(0x3a424b).fillRect(x + 2, SOL - 58, 26, 56);
      g.fillStyle(0xf2c94c).fillTriangle(x + 15, SOL - 50, x + 10, SOL - 41, x + 20, SOL - 41);
    }
    // Bandes de sécurité au sol
    for (let x = 200; x < 340; x += 8) {
      g.fillStyle(Math.floor(x / 8) % 2 ? 0xc9a227 : 0x1f1f1f).fillRect(x, SOL, 8, 3);
    }
    dessinerFlaque(g, 650, 70);
    dessinerGravats(g, 1150, 60, 12);
  }

  private dessinerPortes(): void {
    const g = this.add.graphics().setDepth(3);
    for (const salle of this.sallesDeLEtage()) {
      const { x, style } = emplacement(salle, this.s.salles);
      const hauteur = dessinerPorte(g, style, x, SOL, 2);
      poserPlaque(this, x, SOL - hauteur - 16, salle.nom);
      const voyant = this.add.rectangle(x, SOL - hauteur - 6, 6, 3, 0xd32f2f).setDepth(OMBRE + 1);
      this.voyants.push({ salle: salle.id, voyant });
    }
  }

  private dessinerEscalier(): void {
    const x = this.plan.escalier;
    const g = this.add.graphics().setDepth(3);
    // Porte coupe-feu de la cage d'escalier
    g.fillStyle(0x2b2f33).fillRect(x - 20, SOL - 66, 40, 66);
    g.fillStyle(0x7d8a7f).fillRect(x - 18, SOL - 64, 36, 64);
    g.fillStyle(0x6a776c).fillRect(x - 15, SOL - 60, 30, 26);
    g.fillStyle(0xa9b4c0, 0.5).fillRect(x - 6, SOL - 56, 12, 16);
    g.fillStyle(0x202326).fillRect(x - 16, SOL - 30, 32, 3);
    texte(this, x, SOL - 74, 'ESCALIER B', { taille: 6, couleur: '#c9d1d9', origine: [0.5, 0.5] });
    // Boîtier de verrouillage, avec un voyant par salle de l'étage
    g.fillStyle(0x1b1d20).fillRect(x + 24, SOL - 44, 10, 14);
    this.voyantVerrou = this.add.rectangle(x + 29, SOL - 40, 4, 3, 0xd32f2f).setDepth(OMBRE + 1);
    this.sallesDeLEtage().forEach((salle, i) => {
      const voyant = this.add.rectangle(x + 27 + i * 3, SOL - 34, 2, 2, 0xd32f2f);
      this.voyants.push({ salle: salle.id, voyant: voyant.setDepth(OMBRE + 1) });
    });
    poserPanneauSortie(this, this.obscurite, x, SOL - 86, 'haut');
  }

  private dessinerEntree(): void {
    const x = PORTE_ENTREE;
    const g = this.add.graphics().setDepth(3);
    // Grande porte vitrée : dehors, la lumière blafarde d'un réverbère
    g.fillStyle(0x3d4349).fillRect(x - 40, SOL - 92, 80, 92);
    g.fillStyle(0x2a3a48)
      .fillRect(x - 36, SOL - 88, 35, 88)
      .fillRect(x + 1, SOL - 88, 35, 88);
    g.fillStyle(0x8fb3c9, 0.25)
      .fillRect(x - 30, SOL - 84, 6, 70)
      .fillRect(x + 8, SOL - 84, 6, 70);
    g.fillStyle(0x1b1f24).fillRect(x - 2, SOL - 88, 4, 88);
    g.lineStyle(2, 0x8a9096)
      .lineBetween(x - 8, SOL - 46, x - 3, SOL - 46)
      .lineBetween(x + 3, SOL - 46, x + 8, SOL - 46);
    this.add.rectangle(x, SOL - 48, 4, 4, 0xd32f2f).setDepth(OMBRE + 1);
    this.obscurite.ajouterLumiere({ x, y: SOL - 60, rayon: 110, force: 0.45 });
  }

  private dessinerToit(): void {
    const { largeur } = this.plan;
    const g = this.add.graphics().setDepth(0);
    // Ciel de fin de nuit, voilé par la pollution
    const bandes = [0x0e1420, 0x141b28, 0x1b2230, 0x252a33, 0x302f33, 0x3a3532];
    bandes.forEach((teinte, i) => g.fillStyle(teinte).fillRect(0, i * 26, largeur, 26));
    g.fillStyle(0x3a3532).fillRect(0, 156, largeur, 40);
    // Ville au loin, quelques fenêtres encore allumées
    for (let x = 0, i = 0; x < largeur; x += 26 + hasardStable(i) * 30, i++) {
      const h = 30 + hasardStable(i + 40) * 60;
      g.fillStyle(0x111318).fillRect(x, 196 - h, 24, h);
      for (let fy = 200 - h; fy < 190; fy += 8) {
        if (hasardStable(x + fy) > 0.88) g.fillStyle(0xd9b45a).fillRect(x + 4, fy, 3, 3);
      }
    }
    // Toit, parapet
    g.fillStyle(0x45484c).fillRect(0, 196, largeur, SOL - 196);
    g.fillStyle(0x55595e).fillRect(0, 194, largeur, 3);
    g.fillStyle(0x3a3d41).fillRect(0, SOL, largeur, HAUTEUR - SOL);
    g.fillStyle(nuance(0x3a3d41, 1.3)).fillRect(0, SOL, largeur, 1);
    // Cabanon de l'escalier
    const x = this.plan.escalier;
    g.fillStyle(0x50555a).fillRect(x - 50, SOL - 84, 100, 84);
    g.fillStyle(0x3d4146).fillRect(x - 54, SOL - 88, 108, 6);
    g.fillStyle(0x7d8a7f).fillRect(x - 16, SOL - 62, 32, 62);
    // Château d'eau et antenne au clignotant rouge
    g.fillStyle(0x4a4038).fillRect(330, SOL - 110, 70, 50);
    g.fillStyle(0x3b332d)
      .fillRect(338, SOL - 60, 4, 60)
      .fillRect(388, SOL - 60, 4, 60);
    g.lineStyle(2, 0x2f3236).lineBetween(470, SOL, 470, SOL - 150);
    const balise = this.add.rectangle(470, SOL - 152, 4, 4, 0xff3b30).setDepth(OMBRE + 1);
    const lumiere = this.obscurite.ajouterLumiere({ x: 470, y: SOL - 150, rayon: 40, force: 0.6 });
    this.time.addEvent({
      delay: 900,
      loop: true,
      callback: () => {
        const allumee = !balise.visible;
        balise.setVisible(allumee);
        lumiere.force = allumee ? 0.6 : 0;
      },
    });
    // Issue de secours : la passerelle de l'escalier extérieur
    const d = this.add.graphics().setDepth(3);
    d.fillStyle(0x2f3337).fillRect(ISSUE_TOIT - 34, SOL - 76, 68, 76);
    dessinerPorte(d, 'secours', ISSUE_TOIT, SOL, 2);
    poserPanneauSortie(this, this.obscurite, ISSUE_TOIT, SOL - 64, 'droite');
  }
}
