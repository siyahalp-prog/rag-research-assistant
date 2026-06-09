import uuid
from fastapi import APIRouter, UploadFile, File, HTTPException
from ..services.pdf_processor import extract_chunks
from ..services.vector_store import add_document, delete_document, list_documents
from ..models.schemas import UploadResponse, DocumentInfo

router = APIRouter(prefix="/api", tags=["upload"])

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB


@router.post("/upload", response_model=UploadResponse)
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    file_bytes = await file.read()
    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File too large. Max 20 MB.")
    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty file.")

    chunks = extract_chunks(file_bytes)
    if not chunks:
        raise HTTPException(status_code=422, detail="Could not extract text from PDF.")

    document_id = str(uuid.uuid4())
    chunk_count = add_document(document_id, file.filename, chunks)

    return UploadResponse(
        message=f"'{file.filename}' processed successfully.",
        document_id=document_id,
        chunk_count=chunk_count,
    )


@router.get("/documents", response_model=list[DocumentInfo])
async def get_documents():
    return list_documents()


@router.delete("/documents/{document_id}")
async def remove_document(document_id: str):
    delete_document(document_id)
    return {"message": "Document deleted."}
