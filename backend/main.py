from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from pathlib import Path

# Load .env from backend/ regardless of where uvicorn is launched from
load_dotenv(Path(__file__).parent / ".env", override=True)

from .routers.upload import router as upload_router
from .routers.query import router as query_router

app = FastAPI(
    title="RAG Research Assistant",
    description="Upload PDFs and ask questions — powered by ChromaDB + Groq",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload_router)
app.include_router(query_router)


@app.get("/")
async def root():
    return {"status": "ok", "message": "RAG Research Assistant API is running."}


@app.get("/health")
async def health():
    return {"status": "healthy"}
