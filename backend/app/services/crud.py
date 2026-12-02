from typing import Any, Dict

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Response

from app.dependencies import get_current_user


def serialize(doc):
    if doc is None:
        return None
    doc["_id"] = str(doc["_id"])
    return doc


def make_router(collection_name: str):
    router = APIRouter()

    def collection():
        from app.db.mongo import get_db
        return get_db()[collection_name]

    @router.post("/", status_code=201)
    async def create_item(
        item: Dict[str, Any],
        current_user: dict = Depends(get_current_user),
    ):
        user_id = current_user["id"]
        data = dict(item)
        data.pop("owner_id", None)
        data.pop("_id", None)
        data["owner_id"] = user_id

        result = await collection().insert_one(data)
        doc = await collection().find_one({
            "_id": result.inserted_id,
            "owner_id": user_id,
        })
        return serialize(doc)

    @router.get("/")
    async def list_items(
        current_user: dict = Depends(get_current_user),
    ):
        docs = await collection().find({
            "owner_id": current_user["id"]
        }).to_list(length=100)

        return [serialize(doc) for doc in docs]

    @router.get("/{item_id}")
    async def get_item(
        item_id: str,
        current_user: dict = Depends(get_current_user),
    ):
        if not ObjectId.is_valid(item_id):
            raise HTTPException(status_code=400, detail="Invalid ID")

        doc = await collection().find_one({
            "_id": ObjectId(item_id),
            "owner_id": current_user["id"],
        })

        if doc is None:
            raise HTTPException(status_code=404, detail="Item not found")

        return serialize(doc)

    @router.patch("/{item_id}")
    async def update_item(
        item_id: str,
        item: Dict[str, Any],
        current_user: dict = Depends(get_current_user),
    ):
        if not ObjectId.is_valid(item_id):
            raise HTTPException(status_code=400, detail="Invalid ID")

        data = dict(item)
        data.pop("owner_id", None)
        data.pop("_id", None)

        if not data:
            raise HTTPException(status_code=400, detail="No update data provided")

        result = await collection().update_one(
            {
                "_id": ObjectId(item_id),
                "owner_id": current_user["id"],
            },
            {"$set": data},
        )

        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Item not found")

        doc = await collection().find_one({
            "_id": ObjectId(item_id),
            "owner_id": current_user["id"],
        })

        return serialize(doc)

    @router.delete("/{item_id}", status_code=204)
    async def delete_item(
        item_id: str,
        current_user: dict = Depends(get_current_user),
    ):
        if not ObjectId.is_valid(item_id):
            raise HTTPException(status_code=400, detail="Invalid ID")

        result = await collection().delete_one({
            "_id": ObjectId(item_id),
            "owner_id": current_user["id"],
        })

        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Item not found")

        return Response(status_code=204)

    return router

