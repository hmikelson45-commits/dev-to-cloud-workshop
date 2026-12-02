import asyncio
from app.db.mongo import mongo

async def main():
    db = mongo.db
    if db is None:
        print("MongoDB is not initialized. Please keep the Uvicorn server running.")
        return

    required = ["users", "tasks", "notes", "events", "categories", "preferences", "conversations", "documents"]
    existing = await db.list_collection_names()

    for name in required:
        if name not in existing:
            await db.create_collection(name)
            print("CREATED:", name)
        else:
            print("EXISTS:", name)

    print("\n--- ALL 8 COLLECTIONS ---")
    print(sorted(await db.list_collection_names()))
    print("\nCollection setup check finished.")
    print("RULE: Every user-owned document must use server-verified owner_id.")
    print("Never trust owner_id supplied by the browser.")

asyncio.run(main())
