import { Injectable, signal } from '@angular/core';
import { ConsoleUsb } from './boitier-usb';

type Couleur = [number, number, number];

const URL_PROGRAMME = '/api/boitier/app.py';
const DELAI_RECONNEXION_WS = 2000;
// Les lignes sont envoyées par petits blocs : le tampon USB de la console est limité et
// son programme ne le vide qu'une fois toutes les 10 ms (voir boitier/app.py).
const TAILLE_BLOC = 16;
const PAUSE_BLOC_MS = 5;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const hex = (c: Couleur) =>
  c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
    .join('').toUpperCase();

/**
 * La vraie console Keysmet, branchée en USB et pilotée depuis le navigateur (Web Serial).
 *
 * Elle joue le même rôle que le simulateur (simulateur/simulateur.js) : une fois connectée,
 * ce service ouvre le WebSocket /ws/boitier, traduit les messages du back (`leds`,
 * `clignoter`) en lignes envoyées à la console, et renvoie au back un `appui` à chaque
 * touche. Le back ne voit aucune différence avec le simulateur. Le format des lignes est
 * décrit dans docs/contrats.md (§5) et dans boitier/app.py.
 *
 * Les touches reviennent par le clavier : la console est aussi un clavier USB (K1..K9 =
 * touches 1..9, K10 = touche 0). On lit `event.code` (position physique) et non `event.key`,
 * sinon un clavier AZERTY donnerait « & », « é »… à la place des chiffres.
 *
 * Service racine : la connexion survit au passage du menu au jeu. Après un rechargement ou
 * un rebranchement, le navigateur se souvient du port autorisé et on le rouvre tout seul.
 */
@Injectable({ providedIn: 'root' })
export class BoitierService {
  private usb = new ConsoleUsb();
  private ws: WebSocket | null = null;
  private actif = false;                    // WebSocket et clavier branchés
  private couleurs: Couleur[] = [];         // dernier état des LEDs reçu du back
  private file: Promise<void> = Promise.resolve();   // les écritures passent l'une après l'autre
  private attenteOk: ((ok: boolean) => void) | null = null;

  readonly supporte = ConsoleUsb.supporte;
  readonly consoleConnectee = signal(false);
  /** Le programme de la console répond (à la commande `?`). */
  readonly programmeActif = signal(false);
  /** Envoi du programme en cours : la console redémarre, on n'écrit plus dessus. */
  readonly occupe = signal(false);
  readonly erreur = signal('');

  constructor() {
    this.usb.onLigne = (ligne) => this.surLigne(ligne);
    this.usb.onLog = (message) => console.log('[console]', message);
    // Pendant l'envoi du programme, la console redémarre : ce n'est pas un débranchement.
    this.usb.onDeconnexion = () => { if (!this.occupe()) this.arreter(); };

    // TEMPORAIRE, pour essayer à la main depuis la console du navigateur (F12) :
    //   await boitierUsb.ecrire('X\n')
    // À retirer une fois les essais faits.
    (globalThis as any).boitierUsb = this.usb;

    if (!this.supporte) return;

    this.usb.autoConnect()
      .then((ouvert) => { if (ouvert) void this.demarrer(); })
      .catch(() => { /* pas de port déjà autorisé : le bouton suffira */ });

    // Console rebranchée (ou redémarrée par son menu) : on la reprend sans clic.
    // Pendant un envoi du programme, upload() se reconnecte lui-même.
    (navigator as any).serial.addEventListener('connect', () => {
      if (this.usb.connected || this.occupe()) return;
      this.usb.autoConnect()
        .then((ouvert) => { if (ouvert) void this.demarrer(); })
        .catch(() => { /* port pas encore prêt */ });
    });
  }

  // ── Connexion ──────────────────────────────────────────────────────────────

  /** À appeler depuis un clic (le navigateur l'exige pour proposer la liste des ports). */
  async connecter(): Promise<void> {
    this.erreur.set('');
    try {
      await this.usb.connect();
    } catch (e: any) {
      // NotFoundError : la fenêtre de choix a été fermée sans rien choisir, ce n'est pas une erreur
      if (e?.name !== 'NotFoundError') {
        this.erreur.set(`Connexion à la console impossible : ${e?.message ?? e}`);
      }
      return;
    }
    await this.demarrer();
  }

  async deconnecter(): Promise<void> {
    await this.usb.disconnect();
    this.arreter();
  }

  /** Branche ou débranche selon l'état actuel (pour un bouton unique). */
  async basculer(): Promise<void> {
    if (this.consoleConnectee()) await this.deconnecter();
    else await this.connecter();
  }

  private async demarrer(): Promise<void> {
    this.consoleConnectee.set(true);
    this.activer();
    await this.synchroniser();
  }

  private arreter(): void {
    this.consoleConnectee.set(false);
    this.programmeActif.set(false);
    this.desactiver();
  }

  // ── Programme de la console ────────────────────────────────────────────────

  /** Récupère boitier/app.py auprès du back, l'installe sur la console (qui redémarre), puis renvoie les LEDs. */
  async envoyerProgramme(): Promise<void> {
    if (!this.consoleConnectee() || this.occupe()) return;
    this.erreur.set('');
    this.occupe.set(true);
    this.programmeActif.set(false);
    try {
      const reponse = await fetch(URL_PROGRAMME);
      if (!reponse.ok) throw new Error(`le back a répondu ${reponse.status}`);
      await this.usb.upload(await reponse.text());
    } catch (e: any) {
      this.erreur.set(`Envoi du programme impossible : ${e?.message ?? e}`);
      if (!this.usb.connected) this.arreter();
      return;
    } finally {
      this.occupe.set(false);
    }
    await this.synchroniser();
  }

  /** Demande « ok » au programme de la console (jusqu'à 4 s), puis lui renvoie l'état des LEDs. */
  private async synchroniser(): Promise<void> {
    this.programmeActif.set(false);
    for (let i = 0; i < 10 && this.usb.connected && !this.occupe(); i++) {
      void this.envoyer('?\n');
      if (await this.attendreOk(400)) {
        await this.envoyerLeds();
        return;
      }
    }
  }

  private attendreOk(ms: number): Promise<boolean> {
    return new Promise((resolve) => {
      const minuterie = setTimeout(() => { this.attenteOk = null; resolve(false); }, ms);
      this.attenteOk = (ok) => { clearTimeout(minuterie); this.attenteOk = null; resolve(ok); };
    });
  }

  private surLigne(ligne: string): void {
    if (ligne === 'ok') {
      this.programmeActif.set(true);
      this.attenteOk?.(true);
      return;
    }
    if (ligne.startsWith('err:')) console.warn('[console]', ligne);
    else console.log('[console]', ligne);
  }

  // ── Back -> console (LEDs) ─────────────────────────────────────────────────

  private surMessageBack(message: any): void {
    switch (message?.type) {
      case 'leds':
        this.couleurs = message.couleurs;
        void this.envoyerLeds();
        break;
      case 'clignoter':
        if (this.programmeActif()) {
          void this.envoyer(`F ${message.bouton} ${hex(message.couleur)} ${Math.round(message.duree)}\n`);
        }
        break;
      case 'erreur':
        console.warn('[boitier] refusé par le back :', message.message);
        break;
    }
  }

  private async envoyerLeds(): Promise<void> {
    if (!this.programmeActif() || this.couleurs.length !== 10) return;
    await this.envoyer(`L ${this.couleurs.map(hex).join(' ')}\n`);
  }

  // Une seule ligne à la fois : deux envois ne doivent jamais mélanger leurs blocs.
  private envoyer(ligne: string): Promise<void> {
    this.file = this.file.then(() => this.ecrireLigne(ligne));
    return this.file;
  }

  private async ecrireLigne(ligne: string): Promise<void> {
    if (!this.usb.connected || this.occupe()) return;
    console.log('[boitier] vers la console :', ligne.trim());
    try {
      for (let i = 0; i < ligne.length; i += TAILLE_BLOC) {
        await this.usb.ecrire(ligne.slice(i, i + TAILLE_BLOC));
        if (i + TAILLE_BLOC < ligne.length) await sleep(PAUSE_BLOC_MS);
      }
    } catch (e) {
      console.warn('[boitier] écriture impossible :', e);
    }
  }

  // ── Lien avec le back et touches ───────────────────────────────────────────

  private activer(): void {
    if (this.actif) return;
    this.actif = true;
    this.ouvrirWs();
    window.addEventListener('keydown', this.surClavier);
  }

  private desactiver(): void {
    if (!this.actif) return;
    this.actif = false;
    window.removeEventListener('keydown', this.surClavier);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  // Le lien reste ouvert pendant l'envoi du programme (la console redémarre) : le back
  // ne doit pas annoncer un boîtier déconnecté.
  private ouvrirWs(): void {
    if (!this.actif || this.ws) return;
    const protocole = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${protocole}://${location.host}/ws/boitier`);
    this.ws = ws;
    ws.onmessage = (m) => {
      try { this.surMessageBack(JSON.parse(m.data)); }
      catch { /* message illisible : ignoré */ }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (this.actif) setTimeout(() => this.ouvrirWs(), DELAI_RECONNEXION_WS);
    };
  }

  private surClavier = (e: KeyboardEvent): void => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    const chiffre = /^Digit(\d)$/.exec(e.code);
    if (!chiffre || this.ws?.readyState !== WebSocket.OPEN) return;
    const n = Number(chiffre[1]);
    this.ws.send(JSON.stringify({ type: 'appui', bouton: n === 0 ? 10 : n }));
  };
}