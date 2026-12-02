from datetime import datetime, timezone
from pathlib import Path
import os
import re
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from app.db.mongo import get_db
from app.dependencies import get_current_user

router = APIRouter(prefix="/api/documents", tags=["Documents"])

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".md"}
ALLOWED_CONTENT_TYPES = {
    "application/pdf",
    "text/plain",
    "text/markdown",
}
MAX_FILE_BYTES = 5 * 1024 * 1024

UPLOAD_ROOT = Path(
    os.getenv("UPLOAD_DIR", str(Path(__file__).resolve().parents[2] / "uploads"))
).resolve()


def sanitize_filename(raw_name: str) -> str:
    base = Path(raw_name).name
    return re.sub(r"[^A-Za-z0-9._-]", "_", base)[:100] or "document"


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    current_user: dict = Depends(get_current_user),
):
    safe_name = sanitize_filename(file.filename or "upload.txt")
    ext = Path(safe_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS or file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Allowed: PDF, TXT, and Markdown.",
        )

    raw_bytes = await file.read()

    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(raw_bytes) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds 5 MB size limit.")

    owner_dir = UPLOAD_ROOT / current_user["id"]
    owner_dir.mkdir(parents=True, exist_ok=True)

    storage_key = f"{uuid.uuid4().hex}_{safe_name}"
    target_path = owner_dir / storage_key
    target_path.write_bytes(raw_bytes)

    db = get_db()
    now = datetime.now(timezone.utc)

    doc = {
        "filename": safe_name,
        "content_type": file.content_type,
        "size_bytes": len(raw_bytes),
        "storage_provider": "local_disk",
        "storage_key": str(target_path),
        "status": "uploaded",
        "owner_id": current_user["id"],
        "created_at": now,
    }

    result = await db.documents.insert_one(doc)

    return {
        "id": str(result.inserted_id),
        "filename": doc["filename"],
        "content_type": doc["content_type"],
        "size_bytes": doc["size_bytes"],
        "status": doc["status"],
        "owner_id": doc["owner_id"],
        "created_at": doc["created_at"],
    }


@router.get("")
async def list_documents(
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    cursor = db.documents.find(
        {"owner_id": current_user["id"]}
    ).sort("created_at", -1)

    docs = await cursor.to_list(length=100)

    return [
        {
            "id": str(doc["_id"]),
            "filename": doc["filename"],
            "content_type": doc["content_type"],
            "size_bytes": doc["size_bytes"],
            "status": doc["status"],
            "owner_id": doc["owner_id"],
            "created_at": doc["created_at"],
        }
        for doc in docs
    ]
