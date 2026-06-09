import os
from groq import Groq
from .vector_store import query_similar
from ..models.schemas import Source, QueryResponse

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.1-8b-instant")

_client: Groq | None = None


def _get_client() -> Groq:
    global _client
    if _client is None:
        _client = Groq(api_key=GROQ_API_KEY)
    return _client


SYSTEM_PROMPT = """You are a research assistant. Answer the user's question using ONLY the provided context chunks.
If the answer is not in the context, say "I couldn't find relevant information in the uploaded documents."
Be concise and cite the source pages when possible."""


def answer_question(question: str, top_k: int = 5) -> QueryResponse:
    """
    1. Retrieve top_k relevant chunks from ChromaDB.
    2. Build a prompt with those chunks as context.
    3. Call Groq LLM and return answer + sources.
    """
    chunks = query_similar(question, top_k=top_k)

    if not chunks:
        return QueryResponse(
            answer="No documents have been uploaded yet. Please upload a PDF first.",
            sources=[],
        )

    # Build context block
    context_parts = []
    for i, chunk in enumerate(chunks, 1):
        context_parts.append(
            f"[Source {i} — {chunk['document_name']}, page {chunk['page']}]\n{chunk['text']}"
        )
    context = "\n\n".join(context_parts)

    user_message = f"""Context:
{context}

Question: {question}

Answer based on the context above:"""

    client = _get_client()
    completion = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_message},
        ],
        temperature=0.2,
        max_tokens=1024,
    )

    answer = completion.choices[0].message.content or "No answer generated."

    sources = [
        Source(
            document_name=chunk["document_name"],
            page=chunk["page"],
            chunk=chunk["text"][:300] + ("..." if len(chunk["text"]) > 300 else ""),
        )
        for chunk in chunks
    ]

    return QueryResponse(answer=answer, sources=sources)
