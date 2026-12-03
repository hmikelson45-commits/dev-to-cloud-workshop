import asyncio
import json
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.db.mongo import get_db
from app.dependencies import get_current_user
from app.services.gemini_service import GeminiRateLimitError
from app.services.rag_service import (
    answer_question,
    cosine_similarity,
    extract_text,
    index_text,
)

router = APIRouter(prefix="/api/rag", tags=["RAG"])


class ChatInput(BaseModel):
    question: str = Field(min_length=2, max_length=4000)


class SimilarityInput(BaseModel):
    first_text: str = Field(min_length=1, max_length=4000)
    second_text: str = Field(min_length=1, max_length=4000)


@router.post("/index/{document_id}")
async def index_uploaded_document(
    document_id: str,
    current_user: dict = Depends(get_current_user),
):
    if not ObjectId.is_valid(document_id):
        raise HTTPException(status_code=400, detail="Invalid document ID.")

    db = get_db()
    doc = await db.documents.find_one({
        "_id": ObjectId(document_id),
        "owner_id": current_user["id"],
    })

    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    try:
        text = await asyncio.to_thread(
            extract_text,
            doc["storage_key"],
            doc["filename"],
        )

        count = await index_text(
            db,
            current_user["id"],
            str(doc["_id"]),
            doc["filename"],
            text,
        )

        await db.documents.update_one(
            {"_id": doc["_id"], "owner_id": current_user["id"]},
            {"$set": {"status": "indexed"}},
        )

        return {
            "message": "Document indexed successfully.",
            "filename": doc["filename"],
            "chunks_created": count,
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Document indexing failed: {str(exc)[:300]}",
        ) from exc


@router.post("/index-all")
async def index_all_documents(
    current_user: dict = Depends(get_current_user),
):
    db = get_db()
    docs = await db.documents.find({
        "owner_id": current_user["id"],
        "storage_provider": "local_disk",
    }).to_list(length=50)

    results = []

    for doc in docs:
        try:
            text = await asyncio.to_thread(
                extract_text,
                doc["storage_key"],
                doc["filename"],
            )

            count = await index_text(
                db,
                current_user["id"],
                str(doc["_id"]),
                doc["filename"],
                text,
            )

            await db.documents.update_one(
                {"_id": doc["_id"], "owner_id": current_user["id"]},
                {"$set": {"status": "indexed"}},
            )

            results.append({
                "filename": doc["filename"],
                "chunks_created": count,
                "status": "indexed",
            })

        except Exception as exc:
            results.append({
                "filename": doc.get("filename", "unknown"),
                "status": "failed",
                "error": str(exc)[:200],
            })

    return {"results": results}


@router.post("/import-huggingface")
async def import_huggingface_sample(
    current_user: dict = Depends(get_current_user),
):
    # Fixed public dataset endpoint; users cannot supply arbitrary URLs.
    query = urllib.parse.urlencode({
        "dataset": "rag-datasets/rag-mini-wikipedia",
        "config": "text-corpus",
        "split": "passages",
        "offset": "0",
        "length": "25",
    })

    url = f"https://datasets-server.huggingface.co/rows?{query}"

    def download_rows():
        request = urllib.request.Request(
            url,
            headers={"User-Agent": "ExpertAssistant-Day2-Demo/1.0"},
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            if response.status != 200:
                raise ValueError("Hugging Face dataset request failed.")
            raw = response.read(5 * 1024 * 1024 + 1)
            if len(raw) > 5 * 1024 * 1024:
                raise ValueError("Hugging Face response exceeded size limit.")
            return json.loads(raw.decode("utf-8"))

    try:
        payload = await asyncio.to_thread(download_rows)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not retrieve Hugging Face sample: {str(exc)[:200]}",
        ) from exc

    rows = payload.get("rows", [])
    if not rows:
        raise HTTPException(
            status_code=502,
            detail="Hugging Face returned no sample passages.",
        )

    db = get_db()
    imported = 0
    total_chunks = 0

    for number, item in enumerate(rows, start=1):
        row = item.get("row", {})
        passage = row.get("passage") or row.get("text")

        if not isinstance(passage, str) or not passage.strip():
            continue

        doc_id = f"hf-rag-mini-wikipedia-{number}"

        existing = await db.documents.find_one({
            "owner_id": current_user["id"],
            "external_id": doc_id,
        })

        if existing:
            continue

        now = datetime.now(timezone.utc)
        filename = f"HuggingFace_Wikipedia_Sample_{number}.txt"

        result = await db.documents.insert_one({
            "filename": filename,
            "content_type": "text/plain",
            "size_bytes": len(passage.encode("utf-8")),
            "storage_provider": "huggingface",
            "storage_key": doc_id,
            "external_id": doc_id,
            "status": "processing",
            "owner_id": current_user["id"],
            "created_at": now,
        })

        try:
            count = await index_text(
                db,
                current_user["id"],
                str(result.inserted_id),
                filename,
                passage,
                source_type="huggingface",
            )

            await db.documents.update_one(
                {
                    "_id": result.inserted_id,
                    "owner_id": current_user["id"],
                },
                {"$set": {"status": "indexed"}},
            )

            imported += 1
            total_chunks += count

        except Exception as exc:
            await db.documents.update_one(
                {
                    "_id": result.inserted_id,
                    "owner_id": current_user["id"],
                },
                {"$set": {"status": "failed"}},
            )

    return {
        "dataset": "rag-datasets/rag-mini-wikipedia",
        "passages_imported": imported,
        "chunks_created": total_chunks,
        "message": "Hugging Face sample import finished.",
    }


@router.post("/chat")
async def rag_chat(
    payload: ChatInput,
    current_user: dict = Depends(get_current_user),
):
    db = get_db()

    try:
        return await answer_question(
            db,
            current_user["id"],
            payload.question.strip(),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"RAG answer generation failed: {str(exc)[:300]}",
        ) from exc


@router.post("/similarity")
async def compare_similarity(
    payload: SimilarityInput,
    current_user: dict = Depends(get_current_user),
):
    from app.services.gemini_service import embed_document

    try:
        first, second = await asyncio.gather(
            asyncio.to_thread(embed_document, payload.first_text, "First text"),
            asyncio.to_thread(embed_document, payload.second_text, "Second text"),
        )

        score = cosine_similarity(first, second)

        return {
            "cosine_similarity": round(score, 6),
            "interpretation": (
                "Higher values indicate greater semantic similarity. "
                "This score is not a probability."
            ),
        }
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Similarity calculation failed: {str(exc)[:250]}",
        ) from exc


from app.services.agent_service import run_agent
from pydantic import BaseModel, Field


class AgentChatInput(BaseModel):
    question: str = Field(min_length=2, max_length=4000)


@router.post("/agent")
async def rag_agent(
    payload: AgentChatInput,
    current_user: dict = Depends(get_current_user),
):
    try:
        return await run_agent(
            current_user["id"],
            payload.question,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except GeminiRateLimitError as exc:
        raise HTTPException(
            status_code=429,
            detail="Gemini quota limit reached. Please try again after the quota resets.",
        ) from exc
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="AI agent request failed. Check the backend logs.",
        )
