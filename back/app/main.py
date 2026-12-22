"""Serveur du jeu : routes REST, WebSockets et tâche du timer (voir docs/contrats.md).

Lancement, depuis back/ (dev.bat et lancer.bat à la racine le font pour toi) :
    .venv\\Scripts\\python -m uvicorn app.main:creer_app --factory --port 8000

Variables d'environnement :
- ESCAPE_DUREE_MINUTES : durée d'une partie (45 par défaut) ;
- ESCAPE_DEV=1 (mis par dev.bat) : mode développement, où l'icône du boîtier virtuel est
  visible par défaut et où les raccourcis de test du simulateur sont acceptés ;
- ESCAPE_BASE : fichier de la base de sauvegarde (back/data/escape.db par défaut).
"""

import asyncio
import json
import os
from contextlib import asynccontextmanager
from datetime import timedelta
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.responses import (
    FileResponse,
    JSONResponse,
    PlainTextResponse,
    RedirectResponse,
)
from fastapi.staticfiles import StaticFiles

from app.boitier import Boitier
from app.contenu import charger_contenu
from app.jeu import Jeu
from app.partie import DUREE_PARTIE, ErreurPartie, Partie, SalleInconnue
from app.sauvegarde import CHEMIN_BASE, Sauvegarde

RACINE = Path(__file__).resolve().parents[2]
DOSSIER_SIMULATEUR = RACINE / "simulateur"
DOSSIER_FRONT = RACINE / "front" / "dist" / "front" / "browser"
DOSSIER_BOITIER = RACINE / "boitier"  # programme de la vraie console
INTERVALLE_TIMER = 0.05  # secondes entre deux vérifications du temps


def duree_configuree() -> timedelta:
    minutes = os.environ.get("ESCAPE_DUREE_MINUTES")
    return timedelta(minutes=float(minutes)) if minutes else DUREE_PARTIE


def creer_app(
    partie: Partie | None = None,
    intervalle_timer: float = INTERVALLE_TIMER,
    mode_dev: bool | None = None,
    sauvegarde: Sauvegarde | None = None,
    dossier_front: Path = DOSSIER_FRONT,
    dossier_boitier: Path = DOSSIER_BOITIER,
) -> FastAPI:
    """Construit le serveur.

    Sans argument (lancement réel), il charge content/salles.json et branche la sauvegarde,
    en reprenant la dernière partie en cours s'il y en a une. Les tests passent leur propre
    partie (fausse horloge…) et, s'ils en veulent une, leur propre sauvegarde.
    """
    if partie is None:
        partie = Partie(charger_contenu(), duree=duree_configuree())
        if sauvegarde is None:
            sauvegarde = Sauvegarde(Path(os.environ.get("ESCAPE_BASE", CHEMIN_BASE)))
    if mode_dev is None:
        mode_dev = os.environ.get("ESCAPE_DEV") == "1"
    if sauvegarde is not None:
        sauvegarde.synchroniser_salles(partie.salles)
        sauvegarde.restaurer(partie)
    jeu = Jeu(partie, Boitier(), outils_de_test=mode_dev, sauvegarde=sauvegarde)

    @asynccontextmanager
    async def cycle_de_vie(app: FastAPI):
        tache = asyncio.create_task(jeu.surveiller_temps(intervalle_timer))
        yield
        tache.cancel()

    app = FastAPI(title="Escape game", lifespan=cycle_de_vie)
    app.state.jeu = jeu

    @app.exception_handler(ErreurPartie)
    async def erreur_partie(request: Request, erreur: ErreurPartie) -> JSONResponse:
        code = 404 if isinstance(erreur, SalleInconnue) else 409
        return JSONResponse(status_code=code, content={"erreur": str(erreur)})

    # --- Routes REST (contrat §2) ---

    @app.get("/api/sante")
    async def sante() -> dict:
        return {"statut": "ok"}

    @app.get("/api/salles")
    async def salles() -> list[dict]:
        return [salle.partie_publique() for salle in partie.salles.values()]

    @app.get("/api/couleurs")
    async def couleurs() -> dict:
        """Palette du contenu, pour que l'écran affiche les mêmes teintes que le boîtier."""
        return {nom: list(rvb) for nom, rvb in partie.couleurs.items()}

    @app.get("/api/partie")
    async def lire_partie() -> dict:
        return await jeu.executer(lambda: None)

    @app.post("/api/partie")
    async def nouvelle_partie() -> dict:
        return await jeu.executer(partie.nouvelle)

    @app.post("/api/partie/salles/{salle_id}/enigme")
    async def lancer_enigme(salle_id: str) -> dict:
        return await jeu.executer(lambda: partie.lancer_enigme(salle_id))

    @app.delete("/api/partie/salles/{salle_id}/enigme")
    async def annuler_enigme(salle_id: str) -> dict:
        return await jeu.executer(lambda: partie.annuler_enigme(salle_id))

    @app.get("/api/boitier/app.py", response_class=PlainTextResponse)
    async def programme_boitier():
        """Programme MicroPython à installer sur la vraie console (le front l'envoie par USB)."""
        fichier = dossier_boitier / "app.py"
        if not fichier.is_file():
            return JSONResponse(
                status_code=404,
                content={"erreur": "Programme du boîtier introuvable."},
            )
        return fichier.read_text(encoding="utf-8")

    # --- Codes de triche (contrat §2), seulement en développement ---

    if mode_dev:

        @app.get("/api/triche")
        async def triche_disponible() -> dict:
            return {"actif": True}

        @app.post("/api/triche/resoudre/{salle_id}")
        async def triche_resoudre(salle_id: str) -> dict:
            return await jeu.executer(lambda: partie.tricher_resoudre(salle_id))

        @app.post("/api/triche/ouvrir/{etage}")
        async def triche_ouvrir(etage: int) -> dict:
            return await jeu.executer(lambda: partie.tricher_ouvrir(etage))

        @app.post("/api/triche/temps")
        async def triche_temps() -> dict:
            return await jeu.executer(partie.tricher_temps)

    # --- WebSockets (contrat §3 et §5) ---

    @app.websocket("/ws")
    async def ws_ecran(lien: WebSocket) -> None:
        await lien.accept()
        jeu.ecrans.add(lien)
        try:
            # Le front n'envoie rien : on attend seulement sa déconnexion
            while True:
                await lien.receive_text()
        except WebSocketDisconnect:
            jeu.ecrans.discard(lien)

    @app.websocket("/ws/boitier")
    async def ws_boitier(lien: WebSocket) -> None:
        await lien.accept()
        await jeu.connecter_boitier(lien)
        try:
            while True:
                texte = await lien.receive_text()
                try:
                    message = json.loads(texte)
                except ValueError:
                    continue
                try:
                    await jeu.message_boitier(message)
                except ErreurPartie as erreur:
                    await lien.send_json({"type": "erreur", "message": str(erreur)})
        except WebSocketDisconnect:
            await jeu.deconnecter_boitier(lien)

    # --- Simulateur du boîtier (page seule et icône dans le jeu) ---

    @app.get("/simulateur/reglages.json")
    async def reglages_simulateur() -> dict:
        return {"visible_par_defaut": mode_dev, "outils_de_test": mode_dev}

    if DOSSIER_SIMULATEUR.is_dir():
        app.mount(
            "/simulateur",
            StaticFiles(directory=DOSSIER_SIMULATEUR, html=True),
            name="simulateur",
        )

    # --- Jeu compilé, pour l'exposition (lancer.bat) ---

    @app.get("/{chemin:path}", include_in_schema=False, response_model=None)
    async def front(chemin: str) -> FileResponse | RedirectResponse:
        """Sert le front compilé (npm run build dans front/).

        Une adresse qui n'est pas un fichier renvoie la page du jeu : c'est le routeur
        d'Angular qui s'en occupe (ex. /jeu).
        """
        premier = chemin.split("/", 1)[0]
        if premier in ("api", "ws"):
            raise HTTPException(status_code=404)
        if chemin == "simulateur":
            return RedirectResponse("/simulateur/")
        racine = dossier_front.resolve()
        fichier = (racine / chemin).resolve()
        if chemin and fichier.is_file() and fichier.is_relative_to(racine):
            return FileResponse(fichier)
        if not (racine / "index.html").is_file():
            raise HTTPException(
                status_code=404,
                detail="Le front n'est pas compilé : lance lancer.bat, "
                "ou npm run build dans front/.",
            )
        return FileResponse(racine / "index.html")

    return app
