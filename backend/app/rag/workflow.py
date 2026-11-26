import logging
from langgraph.graph import StateGraph, END
from app.rag.state import RagState
from app.rag.nodes import (
    rewrite_query_node,
    retrieve_node,
    grade_relevance_node,
    generate_node,
    validate_citations_node,
    fallback_no_answer_node,
    final_response_node,
)

logger = logging.getLogger(__name__)


def decide_conditional_route(state: RagState) -> str:
    """
    Conditional edge router:
    1. If retrieved chunks pass relevance check: route to 'generate'.
    2. If irrelevant but retry limit has not been reached: loop back to 'rewrite_query' for query expansion.
    3. If irrelevant and retry attempts are exhausted: route to 'fallback_no_answer' to prevent hallucinations.
    """
    is_relevant = state.get("is_relevant", False)
    retry_count = state.get("retry_count", 0)
    max_retries = state.get("max_retries", 2)

    if is_relevant:
        return "generate"

    if retry_count < max_retries:
        logger.info(
            f"Retrieval irrelevant (retry {retry_count}/{max_retries}). Routing to 'rewrite_query' for semantic retry."
        )
        return "retry_rewrite"

    logger.info(
        f"Retrieval irrelevant and max retries ({max_retries}) exhausted. Routing to 'fallback_no_answer'."
    )
    return "fallback_no_answer"


def create_rag_graph():
    """
    Constructs and compiles the advanced stateful LangGraph RAG workflow.
    
    Graph Topology:
        START -> rewrite_query -> retrieve -> grade_relevance
                     ▲                              │
                     │ (retry loop if irrelevant)   │
                     └─── [conditional_routing] ◄───┘
                                /          \
                            (PASS)    (FAIL: Max retries)
                              /              \
                             ▼                ▼
                         generate     fallback_no_answer
                             │                │
                             ▼                │
                     validate_citations       │
                             │                │
                             ▼                ▼
                             [final_response]
                                    │
                                    ▼
                                  [END]
    """
    workflow = StateGraph(RagState)

    # 1. Add Processing Nodes
    workflow.add_node("rewrite_query", rewrite_query_node)
    workflow.add_node("retrieve", retrieve_node)
    workflow.add_node("grade_relevance", grade_relevance_node)
    workflow.add_node("generate", generate_node)
    workflow.add_node("validate_citations", validate_citations_node)
    workflow.add_node("fallback_no_answer", fallback_no_answer_node)
    workflow.add_node("final_response", final_response_node)

    # 2. Set Entry Point
    workflow.set_entry_point("rewrite_query")

    # 3. Directed Pipeline Edges
    workflow.add_edge("rewrite_query", "retrieve")
    workflow.add_edge("retrieve", "grade_relevance")

    # 4. Conditional Edge with Retry Loop
    workflow.add_conditional_edges(
        "grade_relevance",
        decide_conditional_route,
        {
            "generate": "generate",
            "retry_rewrite": "rewrite_query",
            "fallback_no_answer": "fallback_no_answer",
        },
    )

    # 5. Post-Generation Validation & Response Assembly
    workflow.add_edge("generate", "validate_citations")
    workflow.add_edge("validate_citations", "final_response")
    workflow.add_edge("fallback_no_answer", "final_response")
    workflow.add_edge("final_response", END)

    return workflow.compile()


# Pre-compiled workflow graph singleton
rag_graph = create_rag_graph()
