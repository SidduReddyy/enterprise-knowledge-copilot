# System Architecture & Technical Specifications

## 1. Architectural Philosophy
The Enterprise Knowledge Copilot is architected to address the four fundamental challenges of enterprise Generative AI systems:
1. **Hallucination Prevention**: Ensuring answers are 100% grounded in source text.
2. **Data Isolation & Compliance**: Guaranteeing strict tenant boundary controls.
3. **Retrieval Precision**: Overcoming semantic-only blind spots using hybrid dense + sparse retrieval.
4. **Latency & Scalability**: Minimizing inference time with pre-filtering, vector index tuning, and modular microservices.

---

## 2. Component Architecture

### A. Ingestion & Pre-processing Subsystem
```
Raw File (PDF / DOCX / TXT)
           |
   [Document Validator] (Extension, MIME type, max 25MB)
           |
   [Document Parser]
       ├── PDF: pypdf (page-indexed text extraction)
       ├── DOCX: python-docx (paragraphs + tables)
       └── TXT/MD: UTF-8 / Latin-1 multi-codec parser
           |
   [Recursive Character Chunker]
       ├── Chunk Size: 1,000 characters
       ├── Chunk Overlap: 200 characters
       └── Delimiters: ["\n\n", "\n", ". ", "; ", ", ", " "]
           |
   [Embedding Generator]
       └── OpenAI text-embedding-3-small (1,536 dimensions, unit normalized)
           |
   [Persistence Layer]
       ├── PostgreSQL pgvector: VECTOR(1536) column
       └── PostgreSQL FTS: TSVECTOR generated via to_tsvector('english', content)
```

---

### B. Hybrid Retrieval & Reranking Subsystem
Vector search excels at capturing conceptual nuance ("financial growth") but fails on specific alphanumeric identifiers, codes, or domain abbreviations ("SOC-2", "TLS 1.3").
Conversely, keyword search excels at exact matches but fails on synonyms.

**Our Hybrid Retrieval Solution**:
1. **Dense Vector Search**:
   $$\text{Sim}_{\text{cosine}}(q, d) = 1 - (q \cdot d)$$
   Calculated in PostgreSQL using the pgvector `<=>` cosine distance operator.

2. **Sparse Full-Text Search**:
   Calculated using PostgreSQL `ts_rank_cd(to_tsvector('english', content), plainto_tsquery('english', query))`.

3. **Reciprocal Rank Fusion (RRF)**:
   $$RRF(d) = \alpha \cdot \frac{1}{k + \text{rank}_v(d)} + (1 - \alpha) \cdot \frac{1}{k + \text{rank}_k(d)}$$
   Where $k = 60$ and $\alpha = 0.6$.

4. **Multi-Factor Reranker**:
   Top candidates are reranked using query token density, exact phrase bonuses, and length normalization.

---

### C. LangGraph Workflow Topology
```
           [START]
              │
              ▼
       [rewrite_query]   ◄── Contextualizes question from conversation history
              │
              ▼
          [retrieve]     ◄── Executes hybrid search filtered by workspace_id
              │
              ▼
      [grade_relevance]  ◄── Evaluates evidence confidence threshold (>= 0.35)
              │
         Is Relevant?
        /            \
     (Yes)           (No)
      /                \
     ▼                  ▼
 [generate]     [fallback_no_answer]  ◄── Eliminates hallucinations
     │                  │
     └─────────┬────────┘
               ▼
             [END]
```

---

## 3. Database Schema Design

### Entities:
- **`users`**: User identities, bcrypt hashed passwords, roles (`admin`, `member`, `viewer`).
- **`workspaces`**: Tenancy boundaries, names, slugs, owners.
- **`workspace_members`**: Join table mapping users to workspaces with RBAC permissions.
- **`documents`**: Ingested file metadata, storage paths, status (`PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`), chunk counts.
- **`document_chunks`**:
  - `id`: UUID primary key
  - `workspace_id`: Foreign key enforcing multi-tenant isolation
  - `document_id`: Foreign key cascading on delete
  - `content`: Text body of chunk
  - `embedding`: `VECTOR(1536)` indexed with HNSW / Cosine
  - `tsv_content`: `TSVECTOR` indexed with GIN
  - `metadata_json`: Page numbers, character offsets, section tags
- **`conversations`**: Chat thread sessions linked to workspace and user.
- **`messages`**: Multi-turn dialogue, latency telemetry, and structured JSON citations.
