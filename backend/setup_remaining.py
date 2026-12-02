from pathlib import Path

base = Path("app")
(base / "services").mkdir(exist_ok=True)
(base / "routers").mkdir(exist_ok=True)
(base / "schemas").mkdir(exist_ok=True)

# Shared CRUD implementation
(base / "services" / "crud.py").write_text(r'''
from bson import ObjectId
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Any, Dict

class ItemInput(BaseModel):
    data: Dict[str, Any]

def serialize(doc):
    if doc is None:
        return None
    doc["_id"] = str(doc["_id"])
    return doc

def make_router(collection_name: str):
    router = APIRouter()

    def collection():
        from app.dependencies import get_db
        return get_db()[collection_name]

    @router.post("/")
    async def create_item(item: ItemInput):
        result = await collection().insert_one(item.data)
        doc = await collection().find_one({"_id": result.inserted_id})
        return serialize(doc)

    @router.get("/")
    async def list_items():
        docs = await collection().find().to_list(length=100)
        return [serialize(doc) for doc in docs]

    @router.get("/{item_id}")
    async def get_item(item_id: str):
        if not ObjectId.is_valid(item_id):
            raise HTTPException(status_code=400, detail="Invalid ID")
        doc = await collection().find_one({"_id": ObjectId(item_id)})
        if doc is None:
            raise HTTPException(status_code=404, detail="Item not found")
        return serialize(doc)

    @router.put("/{item_id}")
    async def update_item(item_id: str, item: ItemInput):
        if not ObjectId.is_valid(item_id):
            raise HTTPException(status_code=400, detail="Invalid ID")
        result = await collection().update_one(
            {"_id": ObjectId(item_id)}, {"$set": item.data}
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Item not found")
        doc = await collection().find_one({"_id": ObjectId(item_id)})
        return serialize(doc)

    @router.delete("/{item_id}")
    async def delete_item(item_id: str):
        if not ObjectId.is_valid(item_id):
            raise HTTPException(status_code=400, detail="Invalid ID")
        result = await collection().delete_one({"_id": ObjectId(item_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Item not found")
        return {"message": "Deleted successfully"}

    return router
''', encoding="utf-8")

# Create five routers
router_names = ["tasks", "notes", "events", "categories", "preferences"]
for name in router_names:
    (base / "routers" / f"{name}.py").write_text(
        f'from app.services.crud import make_router\nrouter = make_router("{name}")\n',
        encoding="utf-8"
    )

# Create a shared schema file
(base / "schemas" / "crud.py").write_text(r'''
from pydantic import BaseModel
from typing import Any, Dict

class ItemInput(BaseModel):
    data: Dict[str, Any]
''', encoding="utf-8")

# Mount routers in main.py without replacing existing code
main_path = base / "main.py"
main = main_path.read_text(encoding="utf-8")

mounts = {
    "tasks": "/api/tasks",
    "notes": "/api/notes",
    "events": "/api/events",
    "categories": "/api/categories",
    "preferences": "/api/preferences",
}

for name, prefix in mounts.items():
    import_line = f"from app.routers.{name} import router as {name}_router"
    mount_line = f'app.include_router({name}_router, prefix="{prefix}", tags=["{name.capitalize()}"])'

    if import_line not in main:
        main += "\n" + import_line
    if mount_line not in main:
        main += "\n" + mount_line

main_path.write_text(main, encoding="utf-8")
print("Created CRUD files and registered routers.")
