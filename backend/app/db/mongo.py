import certifi
from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import settings


class MongoManager:
    """Holds the active PyMongo async client and database references."""

    client: AsyncMongoClient | None = None
    db: AsyncDatabase | None = None


mongo = MongoManager()


async def connect_to_mongo() -> None:
    """Initialize the AsyncMongoClient connection and verify connectivity."""
    uri = settings.MONGODB_URI
    uses_tls = (
        uri.startswith("mongodb+srv://")
        or "tls=true" in uri.lower()
        or "ssl=true" in uri.lower()
    )
    client_kwargs = {"tlsCAFile": certifi.where()} if uses_tls else {}

    mongo.client = AsyncMongoClient(uri, **client_kwargs)
    mongo.db = mongo.client[settings.MONGODB_DB_NAME]
    await mongo.db.command("ping")


async def close_mongo_connection() -> None:
    """Close the active MongoDB client connection if open."""
    if mongo.client is not None:
        await mongo.client.close()
        mongo.client = None
        mongo.db = None


def get_db() -> AsyncDatabase:
    """Return the active MongoDB database instance."""
    if mongo.db is None:
        raise RuntimeError("MongoDB connection is not initialized.")
    return mongo.db
