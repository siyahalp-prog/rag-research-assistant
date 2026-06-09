import chromadb
from chromadb.config import Settings
from chromadb.api import ClientAPI
from sentence_transformers import SentenceTransformer
from .pdf_processor import Chunk
from typing import Optional
import os

CHROMA_PATH = os.getenv("CHROMA_PATH", "./chroma_db")
EMBED_MODEL = os.getenv("EMBED_MODEL", "all-MiniLM-L6-v2")

# Singletons — loaded once on first use
_client: Optional[ClientAPI] = None
_collection: Optional[chromadb.Collection] = None
_embedder: Optional[SentenceTransformer] = None


def _get_client() -> chromadb.Client:
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(
            path=CHROMA_PATH,
            settings=Settings(anonymized_telemetry=False),
        )
    return _client


def _get_collection() -> chromadb.Collection:
    global _collection
    if _collection is None:
        _collection = _get_client().get_or_create_collection(
            name="documents",
            metadata={"hnsw:space": "cosine"},
        )
    return _collection


def _get_embedder() -> SentenceTransformer:
    global _embedder
    if _embedder is None:
        _embedder = SentenceTransformer(EMBED_MODEL)
    return _embedder


def add_document(document_id: str, document_name: str, chunks: list[Chunk]) -> int:
    """Embed chunks and upsert into ChromaDB. Returns number of chunks stored."""
    if not chunks:
        return 0

    collection = _get_collection()
    embedder = _get_embedder()

    texts = [c.text for c in chunks]
    embeddings = embedder.encode(texts, show_progress_bar=False).tolist()

    ids = [f"{document_id}_chunk_{c.chunk_index}" for c in chunks]
    metadatas = [
        {"document_id": document_id, "document_name": document_name, "page": c.page}
        for c in chunks
    ]

    collection.upsert(
        ids=ids,
        embeddings=embeddings,
        documents=texts,
        metadatas=metadatas,
    )
    return len(chunks)


def query_similar(question: str, top_k: int = 5) -> list[dict]:
    """
    Return the top_k most similar chunks for the question.

    Each result dict has: text, document_name, page, distance.
    """
    collection = _get_collection()
    count = collection.count()
    if count == 0:
        return []

    embedder = _get_embedder()
    query_embedding = embedder.encode([question], show_progress_bar=False).tolist()

    results = collection.query(
        query_embeddings=query_embedding,
        n_results=min(top_k, count),
        include=["documents", "metadatas", "distances"],
    )

    output = []
    for text, meta, dist in zip(
        results["documents"][0],
        results["metadatas"][0],
        results["distances"][0],
    ):
        output.append(
            {
                "text": text,
                "document_name": meta.get("document_name", "Unknown"),
                "page": meta.get("page", 0),
                "distance": dist,
            }
        )
    return output


def delete_document(document_id: str) -> None:
    """Remove all chunks for a given document_id."""
    collection = _get_collection()
    results = collection.get(where={"document_id": document_id})
    if results["ids"]:
        collection.delete(ids=results["ids"])


def list_documents() -> list[dict]:
    """Return unique documents with chunk counts."""
    collection = _get_collection()
    results = collection.get(include=["metadatas"])

    seen: dict[str, dict] = {}
    for meta in results["metadatas"]:
        doc_id = meta.get("document_id", "")
        if doc_id not in seen:
            seen[doc_id] = {"id": doc_id, "name": meta.get("document_name", ""), "chunk_count": 0}
        seen[doc_id]["chunk_count"] += 1

    return list(seen.values())
