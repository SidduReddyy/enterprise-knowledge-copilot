# LLM & Generative AI Engineer Technical Interview Guide

This guide is tailored for demonstrating and defending the **Enterprise Knowledge Copilot** in technical interviews for **LLM Engineer**, **Generative AI Engineer**, and **AI Software Architect** roles.

---

## 🎯 High-Frequency Interview Questions & Master Answers

### Q1: "Why did you choose PostgreSQL + pgvector instead of standalone vector databases like Pinecone, Weaviate, or Qdrant?"
**Answer**:
> "In an enterprise environment, vector embeddings do not live in isolation; they are tightly coupled with relational metadata: user credentials, multi-tenant workspace memberships, access control lists (RBAC), and transactional document lifecycles.
>
> Using a dedicated vector database introduces dual-write anomalies, synchronization lag, and cross-system consistency hazards. With PostgreSQL and `pgvector`, we achieve:
> 1. **ACID Transactions**: Document deletion cascades immediately to all vector chunks within a single atomic database transaction.
> 2. **Native Hybrid Search**: We query pgvector cosine similarity alongside PostgreSQL `tsvector` full-text search in the same database engine without orchestrating multiple external services.
> 3. **Enterprise Compliance**: Reuses existing enterprise PostgreSQL backup (WAL), encryption-at-rest, and security certification pipelines."

---

### Q2: "How do you mitigate hallucinations in your RAG pipeline?"
**Answer**:
> "We implement defense-in-depth against hallucinations across three distinct layers:
> 1. **LangGraph Relevance Grading**: Before generation, a grading node evaluates the retrieval confidence score against a strict threshold (0.35). If no chunk passes, the graph conditionally branches to a structured refusal node (`fallback_no_answer`) rather than attempting generation.
> 2. **Strict System Prompt Constraints**: The LLM prompt explicitly commands: *'Answer ONLY using facts from the provided context. If evidence is insufficient, state that you cannot find the answer. Do NOT extrapolate.'*
> 3. **Deterministic Inline Source Citations**: We mandate bracketed citation markers `[1]`, `[2]` linking directly to extracted chunks, and extract structured metadata (document filename, page number, excerpt) sent to the frontend for transparent human verification."

---

### Q3: "What chunking strategy did you select and why?"
**Answer**:
> "We implemented a **Recursive Character Chunker** with a target chunk size of 1,000 characters and a 200-character overlap (20%).
> 
> Pure fixed-size character chunking splits sentences midway through critical clauses, destroying semantic context. Our recursive splitter attempts splits hierarchically:
> 1. Double newlines (paragraphs)
> 2. Single newlines (lines / bullet points)
> 3. Sentence terminators (`. `, `? `, `! `)
> 4. Word boundaries
> 
> The 200-character overlap ensures that semantic concepts spanning boundary transitions remain intact across adjacent chunks."

---

### Q4: "Explain how your Hybrid Search and Reranking work."
**Answer**:
> "Dense vector search using `text-embedding-3-small` captures semantic similarity well, but struggles with exact alphanumeric identifiers, version numbers (e.g. 'TLS 1.3' vs 'TLS 1.2'), and specialized technical acronyms.
>
> We solve this via a hybrid retrieval pipeline:
> 1. **Dense Retrieval**: Cosine similarity via pgvector `<=>` operator retrieving top-$2K$ candidates.
> 2. **Sparse Retrieval**: PostgreSQL `tsvector` with `ts_rank_cd` matching exact keywords.
> 3. **Reciprocal Rank Fusion (RRF)**: Merges ranked lists using $RRF(d) = \sum \frac{w_i}{k + \text{rank}_i(d)}$, balancing vector nuance with exact keyword precision.
> 4. **Reranker Node**: Computes token overlap density and phrase alignment to filter down to the top-$N$ most authoritative context chunks."

---

### Q5: "How does your LangGraph workflow handle conversational follow-up questions?"
**Answer**:
> "Follow-up questions often contain anaphoric references, such as: *'What are the SLAs for it?'* where 'it' refers to a critical breach discussed in previous messages.
> 
> If we pass 'What are the SLAs for it?' directly to vector search, retrieval fails because the query lacks the core noun.
> 
> Our LangGraph entry node is a **Query Rewriter**. It inspects the conversational buffer memory and reformulates the prompt into a standalone query: *'What are the incident response SLAs for a Severity 1 security incident?'* prior to executing hybrid retrieval."

---

### Q6: "How do you evaluate and monitor RAG quality?"
**Answer**:
> "We evaluate our pipeline using **RAGAS** (Retrieval Augmented Generation Assessment) measuring four foundational metrics:
> 1. **Faithfulness**: Proportion of claims in the generated response that can be directly inferred from the retrieved context (grounding).
> 2. **Answer Relevance**: Semantic alignment between the user's question and the generated answer.
> 3. **Context Precision**: Signal-to-noise ratio of retrieved chunks (did relevant chunks rank at the top?).
> 4. **Context Recall**: Whether all ground truth information necessary to answer was successfully retrieved.
>
> In our automated benchmark suite (`scripts/run_evaluations.py`), we target Faithfulness $\ge 0.85$ and Context Recall $\ge 0.85$."
