// Connexion Web Serial à la console Keysmet (REPL MicroPython sur USB CDC).
// Repris de SerialConn (main.ts du simulateur Keysmet), sans dépendance au DOM ni à Angular.
//
// Prérequis :
//  - Chrome, Edge ou Opera (Web Serial n'existe pas sur Firefox / Safari)
//  - page servie en https ou en http://localhost (contexte sécurisé)
//  - connect() doit être appelé depuis un clic (geste utilisateur)
//  - un seul programme à la fois peut tenir le port : fermer Thonny, mpremote,
//    un moniteur série, et l'onglet du simulateur Keysmet si son bouton USB est actif.

const BAUD = 115200;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Web Serial n'est pas (encore) dans les types DOM de TypeScript : on passe par any,
// comme le simulateur Keysmet.
const serie = () => (navigator as any).serial;

export class ConsoleUsb {
  /** Appelé pour chaque ligne écrite par la carte (print, traceback…). */
  onLigne?: (ligne: string) => void;
  /** Appelé pour les messages d'état (envoi du code, redémarrage…). */
  onLog?: (message: string) => void;
  /** Appelé si le port se ferme sans qu'on l'ait demandé (débranché, veille…). */
  onDeconnexion?: () => void;

  private port: any = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private rxBuf = '';
  private rxDone = false;
  private pumpRunning = false;
  // Vrai pendant upload() : on n'affiche pas le bavardage du raw REPL.
  private busy = false;
  private echoBuf = '';

  static get supporte(): boolean {
    return typeof navigator !== 'undefined' && 'serial' in navigator;
  }

  get connected(): boolean {
    return !!this.port && this.pumpRunning;
  }

  // ── Connexion ──────────────────────────────────────────────────────────────

  /** À appeler depuis un clic. `filters` : ex. [{ usbVendorId: 0x1234 }] pour ne proposer que la console. */
  async connect(filters?: { usbVendorId?: number; usbProductId?: number }[]): Promise<void> {
    const port = await serie().requestPort(filters ? { filters } : {});
    await this.ouvrir(port);
  }

  /** Rouvre un port déjà autorisé par l'utilisateur, sans clic. Renvoie true si ça a marché. */
  async autoConnect(): Promise<boolean> {
    const ports = await serie().getPorts();
    if (!ports.length) return false;
    try {
      await this.ouvrir(ports[0]);
      return true;
    } catch {
      return false;
    }
  }

  async disconnect(): Promise<void> {
    this.rxDone = true;
    try { await this.reader?.cancel(); } catch { /* déjà fermé */ }
    // laisse la boucle de lecture se terminer avant de relâcher les verrous
    for (let i = 0; i < 100 && this.pumpRunning; i++) await sleep(10);
    try { this.writer?.releaseLock(); } catch { /* déjà relâché */ }
    try { this.reader?.releaseLock(); } catch { /* déjà relâché */ }
    try { await this.port?.close(); } catch { /* déjà fermé */ }
    this.port = null;
    this.writer = null;
    this.reader = null;
  }

  private async ouvrir(port: any): Promise<void> {
    await port.open({ baudRate: BAUD });
    this.port = port;
    this.writer = port.writable.getWriter();
    this.reader = port.readable.getReader();
    this.rxBuf = '';
    this.echoBuf = '';
    this.rxDone = false;
    void this.pump();
  }

  // Après machine.reset() le port disparaît puis revient : on réessaie jusqu'au timeout.
  private async reconnecter(timeout = 6000): Promise<void> {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      await sleep(500);
      const ports = await serie().getPorts();
      if (!ports.length) continue;
      try {
        await this.ouvrir(ports[0]);
        return;
      } catch { /* port pas encore disponible */ }
    }
    throw new Error('reconnexion impossible — débranche et reconnecte la console');
  }

  // ── Lecture ────────────────────────────────────────────────────────────────

  private async pump(): Promise<void> {
    this.pumpRunning = true;
    const reader = this.reader!;
    const dec = new TextDecoder();
    try {
      while (!this.rxDone) {
        const { value, done } = await reader.read();
        if (done) break;
        const texte = dec.decode(value, { stream: true });
        this.rxBuf += texte;
        // On ne garde que la fin : attendre() n'a besoin que des marqueurs récents
        if (this.rxBuf.length > 8192) this.rxBuf = this.rxBuf.slice(-4096);
        this.echo(texte);
      }
    } catch { /* port fermé ou débranché */ }
    this.pumpRunning = false;
    if (!this.rxDone) {
      this.port = null;
      this.writer = null;
      this.reader = null;
      this.onDeconnexion?.();
    }
  }

  // Transmet les lignes complètes de la carte à onLigne (sauf pendant un upload).
  private echo(texte: string): void {
    if (this.busy) return;
    this.echoBuf += texte;
    const lignes = this.echoBuf.split(/\r\n|\n|\r/);
    this.echoBuf = lignes.pop()!;
    // Une longue ligne sans retour à la ligne est quand même de la vraie sortie : on la vide
    if (this.echoBuf.length > 512) { lignes.push(this.echoBuf); this.echoBuf = ''; }
    for (const ligne of lignes) {
      if (ligne === '>>> ' || ligne === '') continue;
      this.onLigne?.(ligne);
    }
  }

  // ── Écriture ───────────────────────────────────────────────────────────────

  /** Écrit du texte brut sur le port (dans le REPL : ajoute '\r\n' pour valider une ligne). */
  async ecrire(texte: string): Promise<void> {
    if (!this.writer) throw new Error('console non connectée');
    await this.writer.write(new TextEncoder().encode(texte));
  }

  private async attendre(marqueur: string, timeout = 5000): Promise<string> {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const idx = this.rxBuf.indexOf(marqueur);
      if (idx >= 0) {
        const avant = this.rxBuf.slice(0, idx);
        this.rxBuf = this.rxBuf.slice(idx + marqueur.length);
        return avant;
      }
      await sleep(20);
    }
    const fin = JSON.stringify(this.rxBuf.slice(-300));
    throw new Error(`timeout en attendant ${JSON.stringify(marqueur)} — buffer : ${fin}`);
  }

  // Exécute une instruction en raw REPL. Envoi par blocs de 256 caractères espacés de
  // 10 ms pour ne pas saturer le FIFO CDC du nRF. Lève une erreur si la carte renvoie
  // une exception Python.
  private async execRaw(code: string): Promise<void> {
    await this.attendre('>');
    for (let i = 0; i < code.length; i += 256) {
      await this.ecrire(code.slice(i, i + 256));
      await sleep(10);
    }
    await this.ecrire('\x04');
    await this.attendre('OK');
    await this.attendre('\x04');                  // fin de stdout
    const stderr = await this.attendre('\x04');   // fin de stderr
    if (stderr.trim()) throw new Error(`erreur sur la carte : ${stderr.trim()}`);
  }

  // ── Envoi de code (2e temps) ───────────────────────────────────────────────

  /**
   * Remplace /eeprom/app.py par `contenu` puis redémarre la carte (machine.reset),
   * attend que la console revienne et se reconnecte. Compter plusieurs secondes.
   */
  async upload(contenu: string, chemin = '/eeprom/app.py'): Promise<void> {
    this.busy = true;
    this.echoBuf = '';
    this.onLog?.('envoi du code…');
    try {
      await this.ecrire('\r\x03');
      await sleep(100);
      // \x02 sort du raw REPL si un envoi précédent a échoué en route (sans effet sinon)
      await this.ecrire('\x02\r\x03');
      await this.attendre('>>> ', 4000);
      this.rxBuf = '';
      // Désarme le watchdog : script arrêté, plus personne n'appelle tick(),
      // la carte redémarrerait sinon sur le MENU pendant l'envoi.
      await this.ecrire('import ksm; ksm.disarmWatchdog()\r\n');
      await this.attendre('>>> ', 2000);
      this.rxBuf = '';
      await this.ecrire('\r\x01');
      await this.attendre('raw REPL; CTRL-B to exit\r\n');

      await this.execRaw(`f = open(${JSON.stringify(chemin)}, 'wb')`);
      const octets = new TextEncoder().encode(contenu);
      for (let i = 0; i < octets.length; i += 128) {
        const hex = Array.from(octets.slice(i, i + 128))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
        await this.execRaw(`f.write(bytes.fromhex('${hex}'))`);
      }
      await this.execRaw('f.close()');
      await this.attendre('>');
      await this.ecrire('\x02');
      await this.attendre('>>> ', 3000);
      this.rxBuf = '';
      // machine.reset (matériel) plutôt que soft reset : remet à zéro l'I2C, qui peut
      // rester bloqué si Ctrl+C est tombé en pleine transaction.
      await this.ecrire('import machine; machine.reset()\r\n');
      // La carte va couper l'USB d'elle-même : la fin de la lecture est voulue. Sans ça,
      // pump() la prendrait pour un débranchement et appellerait onDeconnexion alors
      // qu'upload() est en train de reconnecter.
      this.rxDone = true;
      await sleep(200);
      this.onLog?.('redémarrage de la carte…');
      await this.disconnect();
      this.busy = false;
      await this.reconnecter();
      this.onLog?.('code envoyé, script relancé');
    } catch (e) {
      // Toujours sortir du raw REPL pour que le prochain essai retrouve '>>> '
      try { await this.ecrire('\x02'); } catch { /* port perdu */ }
      this.busy = false;
      throw e;
    }
  }
}
