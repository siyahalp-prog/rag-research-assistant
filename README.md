# RAG Research Assistant

AI-powered research assistant that answers questions from your PDFs with source citations.

## Stack

| Layer | Technology |
|-------|-----------|
| LLM | Groq (llama3-8b-8192) |
| Vector DB | ChromaDB (local, persistent) |
| Embeddings | sentence-transformers (all-MiniLM-L6-v2) |
| PDF parsing | PyMuPDF |
| Backend | FastAPI + Uvicorn |
| Frontend | React + Vite + TypeScript |

## Architecture

```
PDF Upload → PyMuPDF (text extraction) → Chunk (800 chars, 100 overlap)
          → sentence-transformers (embed) → ChromaDB (store)

Query → sentence-transformers (embed question) → ChromaDB (cosine similarity)
      → Top-K chunks → Groq LLaMA3 → Answer + Sources
```

## Setup

### Backend

```bash
cd backend

python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # Mac/Linux

pip install -r requirements.txt

cp .env.example .env
# Add your GROQ_API_KEY to .env

uvicorn backend.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

## Usage

1. Click **+ Upload PDF** and select a file
2. Wait for indexing (shown in chat)
3. Ask any question about your documents
4. View answers with page-level source citations

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/upload` | Upload and index a PDF |
| POST | `/api/query` | Ask a question |
| GET | `/api/documents` | List indexed documents |
| DELETE | `/api/documents/:id` | Remove a document |
| GET | `/health` | Health check |

## Project Structure

```
rag-research-assistant/
├── backend/
│   ├── main.py                  # FastAPI app + CORS
│   ├── requirements.txt
│   ├── .env
│   ├── models/
│   │   └── schemas.py           # Pydantic models
│   ├── services/
│   │   ├── pdf_processor.py     # PDF → chunks
│   │   ├── vector_store.py      # ChromaDB operations
│   │   └── rag_service.py       # Groq LLM + retrieval
│   └── routers/
│       ├── upload.py            # /upload, /documents
│       └── query.py             # /query
└── frontend/
    ├── src/
    │   ├── App.tsx              # Main UI
    │   ├── api.ts               # API client
    │   └── types.ts             # TypeScript interfaces
    ├── package.json
    └── vite.config.ts           # Proxy /api → backend:8000
```
