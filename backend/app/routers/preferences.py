from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException

from app.dependencies import get_current_user

router = APIRouter()


def collection():
    from app.db.mongo import get_db
    return get_db()["preferences"]


@router.get("/")
async def get_preferences(
    current_user: dict = Depends(get_current_user),
):
    doc = await collection().find_one({
        "owner_id": current_user["id"]
    })

    if doc is None:
        return {}

    doc["_id"] = str(doc["_id"])
    return doc


@router.patch("/")
async def update_preferences(
    data: Dict[str, Any],
    current_user: dict = Depends(get_current_user),
):
    updates = dict(data)
    updates.pop("_id", None)
    updates.pop("owner_id", None)

    if not updates:
        raise HTTPException(status_code=400, detail="No update data provided")

    await collection().update_one(
        {"owner_id": current_user["id"]},
        {"$set": updates},
        upsert=True,
    )

    doc = await collection().find_one({
        "owner_id": current_user["id"]
    })

    doc["_id"] = str(doc["_id"])
    return doc
