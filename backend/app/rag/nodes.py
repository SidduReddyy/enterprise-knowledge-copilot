import re
import logging
from typing import Dict, Any, List, Tuple
from openai import OpenAI
from app.core.config import settings
from app.retrieval.hybrid_search import hybrid_retriever
from app.retrieval.reranker import relevance_reranker
from app.rag.state import RagState
from app.rag.prompts import rag_prompt, rewrite_prompt

logger = logging.getLogger(__name__)


def _get_openai_client():
    if settings.OPENAI_API_KEY and settings.OPENAI_API_KEY != "your_openai_api_key_here":
        try:
            return OpenAI(api_key=settings.OPENAI_API_KEY)
        except Exception as e:
            logger.warning(f"Failed to initialize OpenAI client: {e}")
    return None


def rewrite_query_node(state: RagState) -> Dict[str, Any]:
    """
    LangGraph Node: Query Rewriting
    Reformulates query using conversational context. If previous retrieval attempt
    was graded irrelevant, expands the search query with generalized domain concepts.
    """
    query = state.get("query", "").strip()
    history = state.get("history", [])
    retry_count = state.get("retry_count", 0)
    client = _get_openai_client()

    # If in retry loop, expand query
    if retry_count > 0:
        logger.info(f"LangGraph Retry Loop #{retry_count}: Reformulating query with broader semantic expansion.")
        if client:
            try:
                expansion_prompt = (
                    f"The previous search for '{query}' yielded insufficient results in enterprise documentation.\n"
                    f"Generate a broader, alternative standalone search query that captures synonyms, "
                    f"related technical keywords, and core business concepts. Return ONLY the reformulated query."
                )
                response = client.chat.completions.create(
                    model=settings.OPENAI_MODEL_NAME,
                    messages=[{"role": "user", "content": expansion_prompt}],
                    temperature=0.2,
                    max_tokens=100,
                )
                expanded = response.choices[0].message.content.strip()
                return {"rewritten_query": expanded, "rewrite_guidance": "expanded"}
            except Exception as e:
                logger.warning(f"Query expansion failed: {e}")
        # Deterministic expansion fallback
        return {"rewritten_query": query, "rewrite_guidance": "expanded"}

    # Standard conversational contextualization
    if not history:
        return {"rewritten_query": query, "rewrite_guidance": None}

    if client:
        try:
            history_str = "\n".join(
                [f"{msg.get('role', 'user')}: {msg.get('content', '')}" for msg in history[-4:]]
            )
            prompt_value = rewrite_prompt.format_messages(history=history_str, query=query)
            response = client.chat.completions.create(
                model=settings.OPENAI_MODEL_NAME,
                messages=[{"role": "system" if i == 0 else "user", "content": m.content} for i, m in enumerate(prompt_value)],
                temperature=0.0,
                max_tokens=120,
            )
            rewritten = response.choices[0].message.content.strip()
            return {"rewritten_query": rewritten if rewritten else query, "rewrite_guidance": None}
        except Exception as e:
            logger.warning(f"Conversational query rewrite failed: {e}")

    return {"rewritten_query": query, "rewrite_guidance": None}


def retrieve_node(state: RagState) -> Dict[str, Any]:
    """
    LangGraph Node: Hybrid Retrieval
    Executes hybrid dense vector + sparse keyword search filtered by workspace_id.
    """
    db = state.get("db")
    workspace_id = state.get("workspace_id")
    search_query = state.get("rewritten_query") or state.get("query")
    use_hybrid = state.get("use_hybrid", True)
    use_rerank = state.get("use_rerank", True)
    document_ids = state.get("document_ids")
    file_types = state.get("file_types")

    candidates = hybrid_retriever.retrieve(
        db=db,
        workspace_id=workspace_id,
        query=search_query,
        top_k=settings.SIMILARITY_TOP_K,
        use_hybrid=use_hybrid,
        document_ids=document_ids,
        file_types=file_types,
    )

    if use_rerank and candidates:
        final_chunks = relevance_reranker.rerank(
            query=search_query,
            candidates=candidates,
            top_n=settings.RERANK_TOP_K,
        )
    else:
        final_chunks = candidates[: settings.RERANK_TOP_K]

    log_summary = [
        f"[doc_id={c.get('document_id', '')[:8]}..., chunk#{c.get('chunk_index')}, score={c.get('rerank_score', c.get('score', 0)):.3f}]"
        for c in final_chunks
    ]
    logger.info(f"Retrieved {len(final_chunks)} chunks for workspace '{workspace_id[:8]}...': {', '.join(log_summary)}")

    return {
        "retrieved_chunks": candidates,
        "reranked_chunks": final_chunks,
    }


def grade_relevance_node(state: RagState) -> Dict[str, Any]:
    """
    LangGraph Node: Relevance Grading
    Evaluates evidence scores against threshold and checks discriminative keyword coverage.
    Prevents false-positive retrieval on missing information questions containing generic words.
    Increments retry_count if irrelevant.
    """
    chunks = state.get("reranked_chunks", [])
    retry_count = state.get("retry_count", 0)
    original_query = state.get("query", "")

    if not chunks:
        return {
            "is_relevant": False,
            "relevance_reasoning": "No chunks found in workspace.",
            "confidence_score": 0.0,
            "retry_count": retry_count + 1,
        }

    max_score = max((c.get("rerank_score", c.get("score", 0.0)) for c in chunks), default=0.0)

    # Stopwords and generic enterprise filler terms
    STOPWORDS = {
        "what", "when", "where", "which", "who", "whom", "whose", "why", "how",
        "is", "are", "was", "were", "the", "a", "an", "and", "or", "for", "of",
        "to", "in", "on", "at", "by", "with", "from", "about", "does", "do", "did"
    }
    GENERIC_WORDS = {
        "employee", "employees", "corporate", "company", "enterprise", "system",
        "systems", "team", "teams", "policy", "policies", "guideline", "guidelines",
        "protocol", "protocols", "standard", "standards", "rule", "rules", "internal"
    }

    query_tokens = [w.lower() for w in re.findall(r"\b\w+\b", original_query) if len(w) > 2 and w.lower() not in STOPWORDS]
    discriminative_tokens = [t for t in query_tokens if t not in GENERIC_WORDS]

    # Evaluate best chunk
    best_content = chunks[0].get("content", "").lower()
    matched_query_tokens = sum(1 for t in query_tokens if t in best_content)
    coverage_ratio = matched_query_tokens / max(len(query_tokens), 1)

    has_discriminative_match = True
    if discriminative_tokens:
        # Check if any chunk contains at least one discriminative term
        has_discriminative_match = any(
            any(t in c.get("content", "").lower() for t in discriminative_tokens)
            for c in chunks
        )

    # If score is below threshold OR no discriminative tokens match OR coverage is too low (< 25%):
    if max_score < settings.SCORE_THRESHOLD or not has_discriminative_match or coverage_ratio < 0.20:
        reason = (
            f"Relevance score ({max_score:.2f}) is below threshold ({settings.SCORE_THRESHOLD})."
            if max_score < settings.SCORE_THRESHOLD
            else "Query asks for domain concepts not found in retrieved enterprise documentation."
        )
        return {
            "is_relevant": False,
            "relevance_reasoning": reason,
            "confidence_score": 0.0,
            "retry_count": retry_count + 1,
        }

    return {
        "is_relevant": True,
        "relevance_reasoning": f"Retrieved {len(chunks)} relevant chunk(s) with max score {max_score:.2f}.",
        "confidence_score": round(max_score, 2),
    }


def build_rag_context(chunks: List[Dict[str, Any]]) -> Tuple[str, List[Dict[str, Any]]]:
    context_blocks = []
    citations = []

    for idx, c in enumerate(chunks, start=1):
        filename = c.get("filename", "Document")
        page = c.get("page", 1)
        content = c.get("content", "").strip()
        score = c.get("rerank_score", c.get("score", 0.0))

        context_blocks.append(f"[{idx}] (Source: {filename}, Page {page}):\n{content}")

        excerpt = content[:400] + "..." if len(content) > 400 else content
        citations.append({
            "document_id": c.get("document_id"),
            "filename": filename,
            "chunk_index": c.get("chunk_index", 0),
            "page": page,
            "excerpt": excerpt,
            "score": round(float(score), 3),
        })

    return "\n\n".join(context_blocks), citations


def generate_node(state: RagState) -> Dict[str, Any]:
    """
    LangGraph Node: Grounded Response Generation
    Generates answer using strict LangChain prompt templates and retrieved context.
    """
    chunks = state.get("reranked_chunks", [])
    query = state.get("query")
    context_str, citations = build_rag_context(chunks)

    client = _get_openai_client()
    if client:
        try:
            formatted_messages = rag_prompt.format_messages(context=context_str, query=query)
            api_messages = [
                {"role": "system" if i == 0 else "user", "content": m.content}
                for i, m in enumerate(formatted_messages)
            ]
            response = client.chat.completions.create(
                model=settings.OPENAI_MODEL_NAME,
                messages=api_messages,
                temperature=0.0,
            )
            answer = response.choices[0].message.content.strip()
            return {"generation": answer, "citations": citations}
        except Exception as e:
            logger.error(f"OpenAI generation failed: {e}")

    # Deterministic grounded fallback
    bullet_points = []
    for idx, c in enumerate(chunks[:3], start=1):
        clean_excerpt = c.get("content", "").strip().replace("\n", " ")
        if len(clean_excerpt) > 180:
            clean_excerpt = clean_excerpt[:180] + "..."
        bullet_points.append(f"- {clean_excerpt} [{idx}]")

    grounded_summary = (
        f"Based on your enterprise documents, here is the relevant information regarding '{query}':\n\n"
        + "\n".join(bullet_points)
    )
    return {"generation": grounded_summary, "citations": citations}


def validate_citations_node(state: RagState) -> Dict[str, Any]:
    """
    LangGraph Node: Citation Validation
    Cross-checks bracketed inline citation tags like [1], [2] in generation text against
    the actual retrieved chunks list. Prunes any ungrounded or out-of-bounds citations,
    and strips phantom citations from the text.
    """
    generation = state.get("generation", "")
    citations = state.get("citations", [])

    # Find all inline citation numbers [1], [2], etc.
    referenced_indices = [int(num) for num in re.findall(r"\[(\d+)\]", generation)]
    valid_citations = []
    available_indices = set(range(1, len(citations) + 1))

    cleaned_generation = generation
    for idx in referenced_indices:
        if idx in available_indices:
            if citations[idx - 1] not in valid_citations:
                valid_citations.append(citations[idx - 1])
        else:
            # Strip phantom out-of-bounds citation tag from text
            cleaned_generation = re.sub(rf"\[{idx}\]", "", cleaned_generation)

    # Clean up double spaces left by stripped phantom tags
    cleaned_generation = re.sub(r" +", " ", cleaned_generation).strip()

    # If no inline citations were explicitly cited, return all candidate citations
    if not valid_citations and citations:
        valid_citations = citations

    logger.info(
        f"Citation validator: verified {len(valid_citations)} citations out of {len(citations)} candidates."
    )
    return {"generation": cleaned_generation, "validated_citations": valid_citations}


def fallback_no_answer_node(state: RagState) -> Dict[str, Any]:
    """
    LangGraph Node: Explicit Refusal / No-Answer Response
    Eliminates hallucinations when insufficient evidence exists in workspace.
    """
    answer = (
        "I could not find relevant information in the uploaded enterprise documents to answer your question. "
        "Please upload relevant documentation to this workspace or refine your search query."
    )
    return {
        "generation": answer,
        "citations": [],
        "validated_citations": [],
        "confidence_score": 0.0,
    }


def final_response_node(state: RagState) -> Dict[str, Any]:
    """
    LangGraph Node: Final Response Assembler
    Compiles final verified generation and citations.
    """
    return {
        "generation": state.get("generation", ""),
        "citations": state.get("validated_citations", state.get("citations", [])),
    }
