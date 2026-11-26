import re
import logging
from typing import List, Dict, Any, Optional
from app.core.config import settings

logger = logging.getLogger(__name__)

# Attempt to load OpenAI's official tokenizer for text-embedding-3-small
try:
    import tiktoken
    tokenizer = tiktoken.get_encoding("cl100k_base")
except Exception:
    tokenizer = None


def count_tokens(text: str) -> int:
    """Accurately count tokens using cl100k_base or fast character heuristic."""
    if tokenizer:
        try:
            return len(tokenizer.encode(text))
        except Exception:
            pass
    return max(1, len(text) // 4)


class TextChunk:
    """Represents a discrete semantic chunk of a document with preserved metadata."""

    def __init__(
        self,
        content: str,
        chunk_index: int,
        page: Optional[int] = 1,
        char_start: int = 0,
        char_end: int = 0,
        token_count: int = 0,
        metadata: Optional[Dict[str, Any]] = None,
    ):
        self.content = content
        self.chunk_index = chunk_index
        self.page = page
        self.char_start = char_start
        self.char_end = char_end
        self.token_count = token_count
        self.metadata = metadata or {}

    def to_dict(self) -> Dict[str, Any]:
        return {
            "chunk_index": self.chunk_index,
            "content": self.content,
            "page": self.page,
            "char_start": self.char_start,
            "char_end": self.char_end,
            "token_count": self.token_count,
            "metadata": self.metadata,
        }


class TokenAwareRecursiveChunker:
    """
    Token-aware and semantic recursive text chunker.
    Splits along hierarchical delimiters (paragraphs, lines, sentences, phrases)
    while enforcing token limits and overlap to preserve semantic context.
    """

    def __init__(
        self,
        chunk_size: int = settings.CHUNK_SIZE,         # Target characters (~250-300 tokens)
        chunk_overlap: int = settings.CHUNK_OVERLAP,   # Overlap characters (~50 tokens)
        separators: Optional[List[str]] = None,
    ):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap
        self.separators = separators or ["\n\n", "\n", ". ", "; ", ", ", " "]

    def _split_text(self, text: str, separators: List[str]) -> List[str]:
        final_chunks = []
        separator = separators[-1]
        new_separators = []

        for i, sep in enumerate(separators):
            if sep == "":
                separator = ""
                break
            if re.search(re.escape(sep), text):
                separator = sep
                new_separators = separators[i + 1:]
                break

        splits = text.split(separator) if separator else list(text)
        good_splits = []

        for s in splits:
            if not s.strip():
                continue
            if len(s) < self.chunk_size:
                good_splits.append(s)
            else:
                if new_separators:
                    deeper_splits = self._split_text(s, new_separators)
                    good_splits.extend(deeper_splits)
                else:
                    step = max(1, self.chunk_size - self.chunk_overlap)
                    for j in range(0, len(s), step):
                        good_splits.append(s[j: j + self.chunk_size])

        # Merge splits up to chunk_size with chunk_overlap
        current_chunk = []
        current_len = 0

        for piece in good_splits:
            piece_len = len(piece) + (len(separator) if current_chunk else 0)
            if current_len + piece_len <= self.chunk_size:
                current_chunk.append(piece)
                current_len += piece_len
            else:
                if current_chunk:
                    merged = separator.join(current_chunk)
                    final_chunks.append(merged)

                    overlap_chunk = []
                    overlap_len = 0
                    for prev_piece in reversed(current_chunk):
                        if overlap_len + len(prev_piece) <= self.chunk_overlap:
                            overlap_chunk.insert(0, prev_piece)
                            overlap_len += len(prev_piece) + len(separator)
                        else:
                            break
                    current_chunk = overlap_chunk + [piece]
                    current_len = sum(len(p) for p in current_chunk) + len(separator) * (len(current_chunk) - 1)
                else:
                    final_chunks.append(piece)

        if current_chunk:
            final_chunks.append(separator.join(current_chunk))

        return final_chunks

    def chunk_document_pages(
        self,
        pages: List[Dict[str, Any]],
        document_id: Optional[str] = None,
        workspace_id: Optional[str] = None,
        filename: Optional[str] = None,
        base_metadata: Optional[Dict[str, Any]] = None,
    ) -> List[TextChunk]:
        """
        Chunks multi-page extracts while preserving full document and page metadata.
        Supports both direct document descriptors and generic base_metadata dicts.
        """
        chunks: List[TextChunk] = []
        chunk_idx = 0
        base_meta = base_metadata.copy() if base_metadata else {}

        if document_id:
            base_meta["document_id"] = document_id
        if workspace_id:
            base_meta["workspace_id"] = workspace_id
        if filename:
            base_meta["filename"] = filename

        for page_data in pages:
            raw_text = page_data.get("text", "")
            page_num = page_data.get("page", 1)
            if not raw_text.strip():
                continue

            splits = self._split_text(raw_text, self.separators)
            char_pos = 0

            for split in splits:
                content = split.strip()
                if len(content) < 15:  # Skip trivial fragments
                    continue

                tok_count = count_tokens(content)
                meta = {
                    **base_meta,
                    "page": page_num,
                    "chunk_index": chunk_idx,
                    "token_count": tok_count,
                    "char_length": len(content),
                }

                chunks.append(
                    TextChunk(
                        content=content,
                        chunk_index=chunk_idx,
                        page=page_num,
                        char_start=char_pos,
                        char_end=char_pos + len(content),
                        token_count=tok_count,
                        metadata=meta,
                    )
                )
                chunk_idx += 1
                char_pos += len(content)

        return chunks


# Alias for backward compatibility
RecursiveCharacterChunker = TokenAwareRecursiveChunker
