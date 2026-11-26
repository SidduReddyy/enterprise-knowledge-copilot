import logging
import math
import hashlib
from typing import List, Optional
from openai import OpenAI
from app.core.config import settings

logger = logging.getLogger(__name__)


class EmbeddingService:
    """
    Embedding generation service leveraging OpenAI text-embedding-3-small (1536 dim).
    Includes deterministic fallback vector generation for offline or testing mode
    when OPENAI_API_KEY is not configured or in tests.
    """

    def __init__(self, api_key: Optional[str] = None, model: Optional[str] = None):
        self.api_key = api_key or settings.OPENAI_API_KEY
        self.model = model or settings.OPENAI_EMBEDDING_MODEL
        self.dimension = settings.EMBEDDING_DIMENSION
        
        self.client = None
        if self.api_key and self.api_key != "your_openai_api_key_here":
            try:
                self.client = OpenAI(api_key=self.api_key)
            except Exception as e:
                logger.warning(f"Could not initialize OpenAI client: {e}")

    def _generate_deterministic_embedding(self, text: str) -> List[float]:
        """
        Generates a normalized 1536-dimensional unit vector deterministically from text.
        Used when OpenAI key is absent (e.g. CI/CD, offline development, or testing).
        Ensures identical text gets identical vector representations.
        """
        h = hashlib.sha256(text.encode("utf-8")).digest()
        vector = []
        for i in range(self.dimension):
            byte_val = h[i % len(h)]
            # Spread into sinusoidal float component
            val = math.sin((i + 1) * (byte_val + 1))
            vector.append(val)
        
        # Normalize to unit length
        norm = math.sqrt(sum(x * x for x in vector))
        if norm > 0:
            vector = [x / norm for x in vector]
        return vector

    def get_embeddings(self, texts: List[str], batch_size: int = 100) -> List[List[float]]:
        """
        Generate dense vector embeddings for a list of text strings with batching.
        """
        if not texts:
            return []

        # If live OpenAI client is available
        if self.client:
            all_embeddings = []
            for i in range(0, len(texts), batch_size):
                batch = texts[i: i + batch_size]
                # Replace newlines as recommended by OpenAI documentation
                cleaned_batch = [t.replace("\n", " ") for t in batch]
                try:
                    response = self.client.embeddings.create(
                        input=cleaned_batch,
                        model=self.model,
                    )
                    batch_embeddings = [data.embedding for data in response.data]
                    all_embeddings.extend(batch_embeddings)
                except Exception as e:
                    logger.error(f"OpenAI embedding call failed: {e}. Falling back to deterministic embeddings.")
                    return [self._generate_deterministic_embedding(t) for t in texts]
            return all_embeddings

        # Fallback mode for local dev without active key
        logger.info("Using deterministic embedding generator (OpenAI API key not configured).")
        return [self._generate_deterministic_embedding(t) for t in texts]

    def get_query_embedding(self, query: str) -> List[float]:
        """Generate embedding for a single search query."""
        results = self.get_embeddings([query])
        return results[0] if results else [0.0] * self.dimension


embedding_service = EmbeddingService()
