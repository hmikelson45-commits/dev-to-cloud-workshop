from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.mongo import close_mongo_connection, connect_to_mongo, get_db
from app.routers import categories, events, notes, preferences, tasks


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Manage startup and shutdown lifecycle events for the API."""
    await connect_to_mongo()
    try:
        yield
    finally:
        await close_mongo_connection()


app = FastAPI(
    title=settings.APP_NAME,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    """Verify API availability and live MongoDB connectivity."""
    try:
        db = get_db()
        await db.command("ping")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database ping failed",
        ) from exc

    return {"status": "ok", "database": "connected"}



from app.routers.tasks import router as tasks_router
app.include_router(tasks_router, prefix="/api/tasks", tags=["Tasks"])
from app.routers.notes import router as notes_router
app.include_router(notes_router, prefix="/api/notes", tags=["Notes"])
from app.routers.events import router as events_router
app.include_router(events_router, prefix="/api/events", tags=["Events"])
from app.routers.categories import router as categories_router
app.include_router(categories_router, prefix="/api/categories", tags=["Categories"])
from app.routers.preferences import router as preferences_router
app.include_router(preferences_router, prefix="/api/preferences", tags=["Preferences"])

from app.routers.auth import router as auth_router
app.include_router(auth_router)

from app.routers.documents import router as documents_router
app.include_router(documents_router)


from app.routers import rag
app.include_router(rag.router)
