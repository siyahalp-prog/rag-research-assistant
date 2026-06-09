from pydantic import BaseModel
from typing import Optional


class QueryRequest(BaseModel):
    question: str
    top_k: int = 5


class Source(BaseModel):
    document_name: str
    page: int
    chunk: str


class QueryResponse(BaseModel):
    answer: str
    sources: list[Source]


class DocumentInfo(BaseModel):
    id: str
    name: str
    chunk_count: int


class UploadResponse(BaseModel):
    message: str
    document_id: str
    chunk_count: int
