import fitz  # PyMuPDF
from dataclasses import dataclass


@dataclass
class Chunk:
    text: str
    page: int
    chunk_index: int


def extract_chunks(file_bytes: bytes, chunk_size: int = 800, overlap: int = 100) -> list[Chunk]:
    """
    Extract text from a PDF and split into overlapping chunks.

    Args:
        file_bytes: Raw PDF bytes.
        chunk_size: Target character count per chunk.
        overlap: Character overlap between consecutive chunks.

    Returns:
        List of Chunk objects with text, page number, and index.
    """
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    chunks: list[Chunk] = []
    chunk_index = 0

    for page_num in range(len(doc)):
        page = doc[page_num]
        text = page.get_text("text").strip()

        if not text:
            continue

        # Split page text into overlapping chunks
        start = 0
        while start < len(text):
            end = min(start + chunk_size, len(text))
            chunk_text = text[start:end].strip()

            if chunk_text:
                chunks.append(
                    Chunk(
                        text=chunk_text,
                        page=page_num + 1,  # 1-indexed
                        chunk_index=chunk_index,
                    )
                )
                chunk_index += 1

            if end == len(text):
                break
            start += chunk_size - overlap

    doc.close()
    return chunks
