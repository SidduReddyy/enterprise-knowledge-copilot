# Cloud Architecture & RAG Pipeline Guidelines
Document ID: ARCH-2026-V2
Author: Principal Cloud & AI Architect
Status: Approved

## 1. System Overview
The Enterprise Knowledge Copilot is engineered on a resilient, microservices-oriented distributed architecture designed for low-latency Retrieval-Augmented Generation (RAG).

```
[React Vite Frontend]
       |
  (HTTPS / REST)
       v
[FastAPI Gateway]
   |--> Authentication & Workspace RBAC
   |--> Ingestion Pipeline (PyPDF, python-docx, Chunker)
   |--> LangGraph State Machine
           |--> Query Rewriter (LLM)
           |--> Hybrid Search Engine
                   |--> PostgreSQL pgvector (Dense Cosine Similarity)
                   |--> PostgreSQL tsvector (Sparse BM25 / FTS)
           |--> Relevance Grader & Reranker
           |--> Context-Grounded Generator (OpenAI GPT-4o-mini)
```

## 2. PostgreSQL + pgvector Clustering
All dense embeddings are generated via OpenAI's `text-embedding-3-small` model with 1,536 dimensions.

### Vector Storage Specifications:
- Database: PostgreSQL 16 with official pgvector extension.
- Indexing Strategy:
  - HNSW (Hierarchical Navigable Small World) index configured with `m = 16` and `ef_construction = 64` for datasets exceeding 50,000 vectors.
  - Cosine distance metric operator (`<=>`) applied for semantic similarity ranking.
- Full-Text Search Indexing:
  - GIN index on `to_tsvector('english', content)` enables sub-millisecond sparse keyword matching.

## 3. High Availability & Disaster Recovery
- Primary-Replica Topology: One read-write primary node with two asynchronous streaming read replicas deployed across distinct availability zones.
- Recovery Point Objective (RPO): Less than 5 minutes via continuous WAL archiving.
- Recovery Time Objective (RTO): Automated failover within 30 seconds orchestrated by Patroni / Cloud SQL HA.

## 4. API Rate Limits & Concurrency Controls
- Public Endpoints: 60 requests per minute per IP address.
- Authenticated Chat & RAG Endpoints:
  - Standard Tier: 120 queries per minute per workspace.
  - Enterprise Dedicated Tier: 600 queries per minute with dedicated OpenAI TPM quota pools.
- Document Ingestion: Concurrency throttled to 5 parallel background worker tasks per tenant to protect database connection pool limits.
