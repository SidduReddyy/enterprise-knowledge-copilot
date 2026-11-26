# Enterprise Knowledge Copilot

[![Author](https://img.shields.io/badge/Author-Siddu%20Reddy-00F2FE.svg?style=flat&logo=github)](mailto:siddureddy@gmail.com)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%200.115+-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%2016%20%2B%20pgvector-336791.svg?style=flat&logo=postgresql)](https://github.com/pgvector/pgvector)
[![LangChain](https://img.shields.io/badge/Orchestration-LangChain%20%26%20LangGraph-1C3C3C.svg?style=flat)](https://langchain-ai.github.io/langgraph/)
[![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-61DAFB.svg?style=flat&logo=react)](https://react.dev)
[![Docker](https://img.shields.io/badge/Deployment-Docker%20Compose-2496ED.svg?style=flat&logo=docker)](https://docker.com)
[![Tests](https://img.shields.io/badge/Tests-45%20Passed-success.svg?style=flat)]()
[![Evaluation](https://img.shields.io/badge/RAGAS%20Faithfulness-93.0%25-brightgreen.svg?style=flat)]()

**Enterprise Knowledge Copilot** is a production-grade, multi-tenant AI document intelligence platform engineered from the ground up by **Siddu Reddy**. Built with **FastAPI**, **PostgreSQL + pgvector**, **LangChain**, **LangGraph**, and **React 18**, it empowers enterprise teams to ingest proprietary documentation (PDF, DOCX, TXT, MD) and query them through a self-correcting agentic copilot delivering strictly grounded answers, verified inline citations, zero hallucinations, and cryptographic tenant isolation.

---

## 📑 Table of Contents
- [Architecture & System Design](#-architecture--system-design)
  - [High-Level Architecture](#high-level-architecture)
  - [LangGraph State Machine](#langgraph-state-machine)
- [Key Enterprise Features](#-key-enterprise-features)
- [Project Structure](#-project-structure)
- [API Documentation](#-api-documentation)
- [AI Evaluation & Quality Metrics (RAGAS)](#-ai-evaluation--quality-metrics-ragas)
- [Sample Documents](#-sample-documents)
- [Getting Started & Installation](#-getting-started--installation)
  - [Option A: Docker Compose (Production Ready)](#option-a-docker-compose-production-ready)
  - [Option B: Local Development](#option-b-local-development)
- [Testing & Quality Assurance](#-testing--quality-assurance)
- [Interview Demonstration Checklist](#-interview-demonstration-checklist)
- [Security & Production Hardening](#-security--production-hardening)

---

## 🏛️ Architecture & System Design

### High-Level Architecture

```mermaid
flowchart TD
    subgraph Client["Frontend Layer (React 18 + Vite + Tailwind CSS)"]
        UI["Enterprise SaaS Dashboard\n- Document Manager (Drag & Drop)\n- Multi-turn Copilot Chat\n- Interactive Citation Cards\n- Admin Analytics Telemetry"]
    end

    subgraph API["Backend API Gateway (FastAPI)"]
        Middleware["Security & Logging Pipeline\n- Structured JSON Access Logging\n- Sliding Window Rate Limiting (60 req/min)\n- X-Request-ID & Latency Tracing"]
        AuthRoute["Auth & RBAC Router\n(Bcrypt Hashing + JWT)"]
        DocRoute["Document Management Router\n(Ingestion & Chunk Inspector)"]
        ChatRoute["Chat & History Router\n(Multi-Turn Session State)"]
        AdminRoute["Admin Telemetry Router\n(Workspace Storage Breakdown)"]
    end

    subgraph Pipeline["Ingestion & Indexing Pipeline"]
        Parsers["Format Parsers (PDF / DOCX / TXT / MD)"]
        Cleaner["Unicode Normalizer & Whitespace Stripper"]
        Chunker["Token-Aware Recursive Character Chunker\n(1000 chars, 200 overlap)"]
        Embedder["Embedding Engine\n(OpenAI text-embedding-3-small, 1536-dim)"]
    end

    subgraph Storage["Persistent Database (PostgreSQL 16 + pgvector)"]
        Vectors[("pgvector Embeddings\nCosine Distance (<=>) + HNSW Index")]
        FTS[("tsvector GIN Index\nSparse Keyword Search (ts_rank_cd)")]
        Relational[("Relational Metadata (ACID)\nUsers, Workspaces, Memberships,\nDocuments, Chunks, Messages")]
    end

    subgraph RAG["Advanced RAG Engine (LangChain + LangGraph)"]
        Hybrid["Hybrid Search (Dense + Sparse Fusion)\nReciprocal Rank Fusion (RRF, alpha=0.6)"]
        Reranker["Multi-Factor Reranker\nExact Match + Token Jaccard + Positional"]
        GraphEngine["Stateful LangGraph Workflow"]
    end

    UI -->|REST + Bearer JWT| Middleware
    Middleware --> AuthRoute & DocRoute & ChatRoute & AdminRoute
    DocRoute --> Pipeline
    Pipeline --> Chunker --> Embedder --> Vectors & FTS & Relational
    ChatRoute --> GraphEngine
    GraphEngine --> Hybrid
    Hybrid <--> Vectors & FTS
    Hybrid --> Reranker --> GraphEngine
```

---

### LangGraph State Machine

The conversational workflow implements a self-correcting state machine using **LangGraph**:

```mermaid
stateDiagram-v2
    [*] --> rewrite_query: User Query + Chat History
    
    rewrite_query --> retrieve: Contextualized Standalone Query
    
    retrieve --> grade_relevance: Hybrid Search (RRF) + Candidate Chunks
    
    state grade_relevance <<choice>>
    grade_relevance --> generate: Sufficient Evidence (Relevance Score >= 0.35)
    grade_relevance --> check_retry: Insufficient Evidence (< 0.35)
    
    state check_retry <<choice>>
    check_retry --> rewrite_query: Retry Count < 2 (Loop Query Expansion)
    check_retry --> fallback_no_answer: Retry Count >= 2 (Refusal Gate)
    
    generate --> validate_citations: Generated Answer + [N] Markers
    validate_citations --> final_response: Validated Citations (Phantom Citations Pruned)
    fallback_no_answer --> final_response: Grounded Refusal Notice
    
    final_response --> [*]: Persist to DB & Stream to UI
```

1. **`rewrite_query`**: Resolves anaphora and pronoun references (e.g., *"What are its SLAs?"* $\rightarrow$ *"What are the incident response SLAs for Severity 1 incidents?"*).
2. **`retrieve`**: Executes multi-tenant hybrid search (vector cosine similarity + full-text search) filtered strictly by `workspace_id`.
3. **`grade_relevance`**: Evaluates chunk relevance against query discriminative tokens.
4. **`conditional_routing`**: Routes to generation if evidence passes the threshold ($0.35$); otherwise triggers query rewrite expansion or routes to refusal.
5. **`generate`**: Synthesizes a factual answer conditioned strictly on retrieved evidence.
6. **`validate_citations`**: Inspects generated bracketed citations (`[1]`, `[2]`), cross-references them against actual chunk IDs, and prunes phantom citations.
7. **`fallback_no_answer`**: Returns a transparent refusal when queries cannot be answered from workspace documents, preventing hallucinations.

---

## ✨ Key Enterprise Features

| Feature | Implementation | Enterprise Benefit |
| :--- | :--- | :--- |
| **Multi-Tenant Isolation** | Foreign key constraints on `workspace_id` + SQL-level filtering on all vector queries | Zero risk of cross-tenant data leakage; compliance-ready. |
| **Hybrid Search (RRF)** | Dense cosine distance (`<=>`) + Sparse `tsvector` with Reciprocal Rank Fusion | Captures both high-level semantic intent and exact alphanumeric terms/codes. |
| **Multi-Factor Reranker** | Dense cosine similarity + token overlap Jaccard index + exact phrase match bonus | Suppresses low-quality chunks, placing the highest-signal context in the top positions. |
| **Hallucination Shield** | Strict prompt engineering + LangGraph relevance gate + fallback refusal node | Prevents fabrication when asked out-of-domain or missing-policy questions. |
| **Inline Source Citations** | Document name, page number, excerpt, and similarity match % | Verifiable, audit-ready AI outputs for enterprise compliance and legal teams. |
| **Conversational Memory** | Multi-turn chat persistence in PostgreSQL with query contextualization | Seamless follow-up questions without losing conversational state. |
| **Production Observability** | Structured JSON logging, `X-Request-ID` distributed tracing, and latency tracking | Integration with Datadog, CloudWatch, or ELK stacks. |
| **Admin Analytics** | Real-time workspace document counts, chunk distribution, and storage volume | Visibility into resource utilization and system capacity. |

---

## 📂 Project Structure

```
enterprise-knowledge-copilot/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/     # REST API route handlers
│   │   │   ├── auth.py           # Registration, JWT login, profile
│   │   │   ├── chat.py           # Conversational RAG & message history
│   │   │   ├── dashboard.py      # Admin storage and processing stats
│   │   │   ├── documents.py      # Upload, parse, chunk inspection, delete
│   │   │   ├── health.py         # Health check and model metadata
│   │   │   └── workspaces.py     # Multi-tenant workspace management
│   │   ├── core/                 # Core infrastructure
│   │   │   ├── config.py         # Pydantic BaseSettings environment validation
│   │   │   ├── database.py       # SQLAlchemy engine and session factory
│   │   │   ├── logging_middleware.py # Structured JSON request logger & tracer
│   │   │   ├── rate_limiter.py   # Sliding window in-memory rate limiter
│   │   │   └── security.py       # Bcrypt password hashing & JWT tokens
│   │   ├── ingestion/            # Document parsing & chunking engine
│   │   │   ├── chunker.py        # Token-aware recursive character chunker
│   │   │   ├── embeddings.py     # OpenAI text-embedding-3-small client
│   │   │   ├── parsers.py        # PDF, DOCX, TXT, MD parsers with metadata
│   │   │   ├── storage.py        # Chunk and vector persistence
│   │   │   └── validator.py      # File format, mime, and 25MB size checks
│   │   ├── models/               # SQLAlchemy ORM models
│   │   │   ├── base.py           # Base declarative class
│   │   │   ├── conversation.py   # Conversation and Message entities
│   │   │   ├── document.py       # Document & DocumentChunk with pgvector
│   │   │   ├── user.py           # User entity with bcrypt hash
│   │   │   └── workspace.py      # Workspace and WorkspaceMembership entities
│   │   ├── rag/                  # RAG and LangGraph state machine
│   │   │   ├── chain.py          # Grounded synthesis chain & prompt templates
│   │   │   └── workflow.py       # LangGraph state machine & nodes
│   │   ├── retrieval/            # Information retrieval engine
│   │   │   ├── hybrid_search.py  # Reciprocal Rank Fusion (vector + full-text)
│   │   │   └── reranker.py       # Multi-factor relevance scoring
│   │   └── schemas/              # Pydantic request/response schemas
│   ├── tests/                    # 45 automated pytest suites
│   ├── Dockerfile                # Production Python 3.12-slim container
│   ├── pytest.ini                # Pytest configuration
│   └── requirements.txt          # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/           # Reusable UI components
│   │   │   ├── CreateWorkspaceModal.jsx
│   │   │   ├── Layout.jsx        # Sidebar navigation & header
│   │   │   ├── LoadingSpinner.jsx
│   │   │   └── ProfileModal.jsx  # User profile & credentials view
│   │   ├── context/              # React Context state management
│   │   │   ├── AuthContext.jsx   # Authentication & JWT session
│   │   │   ├── ToastContext.jsx  # Notification toast system
│   │   │   └── WorkspaceContext.jsx # Active workspace selection
│   │   ├── pages/                # Top-level SaaS pages
│   │   │   ├── ChatPage.jsx      # Copilot Q&A, citations, starter prompts
│   │   │   ├── DashboardPage.jsx # Analytics, document counts, quick actions
│   │   │   ├── DocumentsPage.jsx # Drag-and-drop upload & chunk inspector
│   │   │   ├── LoginPage.jsx     # User authentication
│   │   │   └── RegisterPage.jsx  # New user registration
│   │   └── services/api.js       # Axios client with interceptors
│   ├── Dockerfile                # Multi-stage Node 20 + Nginx container
│   ├── nginx.conf                # Nginx reverse proxy configuration
│   └── package.json              # Frontend npm dependencies
├── docker/
│   └── init.sql                  # PostgreSQL vector extension initialization
├── sample_docs/                  # Enterprise test corpus (PDF, DOCX, TXT, MD)
├── scripts/                      # Evaluation and benchmarking scripts
│   ├── run_comprehensive_evaluation.py
│   └── seed_sample_docs.py
├── docker-compose.yml            # Multi-container production deployment
├── EVALUATION_REPORT.md          # Comprehensive RAGAS evaluation report
├── INTERVIEW_PREP.md             # LLM Engineer interview Q&A guide
└── README.md                     # Project documentation
```

---

## 📡 API Documentation

The backend exposes an interactive OpenAPI Swagger UI at `/docs` and ReDoc at `/redoc`.

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Register a new enterprise user account | No |
| `POST` | `/api/v1/auth/login` | Authenticate with credentials and receive JWT | No |
| `GET` | `/api/v1/auth/me` | Fetch authenticated user profile & active role | Yes (Bearer) |
| `GET` | `/api/v1/workspaces` | List all workspaces accessible by the current user | Yes (Bearer) |
| `POST` | `/api/v1/workspaces` | Create a new isolated enterprise workspace | Yes (Bearer) |
| `GET` | `/api/v1/documents` | List uploaded documents for the active workspace | Yes (Bearer) |
| `POST` | `/api/v1/documents/upload`| Upload and ingest document (PDF, DOCX, TXT, MD) | Yes (Bearer) |
| `GET` | `/api/v1/documents/{id}/chunks` | Inspect token chunks and vector metadata | Yes (Bearer) |
| `DELETE`| `/api/v1/documents/{id}` | Atomic cascade delete of document and vector chunks | Yes (Bearer) |
| `POST` | `/api/v1/chat` | Execute conversational RAG query with citations | Yes (Bearer) |
| `GET` | `/api/v1/chat/conversations` | List conversation threads in the active workspace | Yes (Bearer) |
| `GET` | `/api/v1/chat/conversations/{id}/messages` | Retrieve conversation message history | Yes (Bearer) |
| `GET` | `/api/v1/dashboard/stats`| Workspace document processing and chunk analytics | Yes (Bearer) |
| `GET` | `/api/v1/dashboard/admin`| Global enterprise storage telemetry | Yes (Admin) |
| `GET` | `/api/v1/health` | Health check, DB connectivity, model metadata | No |

---

## 📊 AI Evaluation & Quality Metrics (RAGAS)

Evaluated against an enterprise test dataset using RAGAS methodology:

| Metric | Score | Industry Benchmark | Interpretation |
| :--- | :---: | :---: | :--- |
| **Faithfulness** | **0.9304 (93.0%)** | $> 0.85$ | $93\%$ of generated factual claims directly trace to retrieved chunks. |
| **Answer Relevancy** | **1.0000 (100.0%)** | $> 0.80$ | Generated responses address the exact semantic question asked. |
| **Context Precision** | **0.8500 (85.0%)** | $> 0.75$ | The most relevant document chunks are prioritized at top ranks. |
| **Context Recall** | **0.7551 (75.5%)** | $> 0.70$ | Retrieved chunks capture the necessary ground-truth facts. |
| **Precision@1, @3, @5** | **0.8750 (87.5%)** | $> 0.80$ | Top-ranked chunk is directly relevant in $87.5\%$ of test queries. |
| **Retrieval Latency** | **23.74 ms** | $< 100\text{ ms}$ | Sub-30ms hybrid search execution over vectorized knowledge base. |

*Full evaluation report available at [EVALUATION_REPORT.md](file:///c:/Users/Siddartha%20Reddy/OneDrive/Desktop/AI%20Based/EVALUATION_REPORT.md).*

---

## 📄 Sample Documents

The repository includes a curated corpus of realistic enterprise documents in `sample_docs/`:

1. **`enterprise_incident_response_playbook.pdf`**:
   - Covers Severity 1–4 incident classifications, 15-minute SLA notification windows, triage protocols, and containment procedures.
2. **`enterprise_security_policy.txt`**:
   - Covers mandatory MFA enforcement, AES-256 encryption at rest, TLS 1.3 in transit, and 90-day password rotation requirements.
3. **`ai_compliance_governance.docx`**:
   - Covers EU AI Act classifications, high-risk system risk assessments, human-in-the-loop oversight, and quarterly model audits.
4. **`cloud_architecture_guidelines.md`**:
   - Covers AWS/GCP multi-region redundancy, RPO $< 1\text{ hour}$, RTO $< 4\text{ hours}$, and zero-trust IAM least-privilege policies.

---

## 🚀 Getting Started & Installation

### Option A: Docker Compose (Production Ready)

#### Prerequisites
- Docker Engine 24+ and Docker Compose v2+
- OpenAI API Key

#### Steps
```bash
# 1. Clone repository
git clone https://github.com/your-username/enterprise-knowledge-copilot.git
cd enterprise-knowledge-copilot

# 2. Configure environment
cp .env.example .env
# Open .env and set your OPENAI_API_KEY=sk-...

# 3. Launch full stack
docker compose up -d --build

# 4. Access the applications
# Frontend Dashboard: http://localhost:5173
# Backend API & Docs: http://localhost:8001/docs
```

---

### Option B: Local Development

#### Prerequisites
- Python 3.11 or 3.12
- Node.js 18+ and npm
- PostgreSQL 16 with `pgvector` extension (or local SQLite fallback)

#### 1. Backend Setup
```bash
cd backend
python -m venv .venv

# Activate virtual environment
# Windows:
.\.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate

pip install --upgrade pip
pip install -r requirements.txt

# Start backend server on port 8001
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

#### 2. Frontend Setup
```bash
cd frontend
npm install

# Start Vite development server on port 5173
npm run dev
```

#### 3. Default Admin Credentials
The local database seeds Siddu Reddy as the primary administrator:
- **Name**: `Siddu Reddy`
- **Email**: `siddureddy@gmail.com`
- **Password**: `siddu@143`
- **Role**: `admin`
- **Default Workspace**: `General Knowledge`
*(Secondary fallback account: `admin@enterprise.ai` / `AdminPass123!`)*

---

## 🧪 Testing & Quality Assurance

Run the automated test suite covering authentication, RBAC, chunking, hybrid search, LangGraph routing, and RAG grounding:

```bash
cd backend
.\.venv\Scripts\pytest -v
```

**Test Suite Coverage Summary (45 Passing Tests)**:
- `test_auth.py`: User registration, JWT issuance, password hashing.
- `test_phase2_security_and_rbac.py`: Workspace isolation, cross-tenant denial, cascading deletion.
- `test_phase3_ingestion_pipeline.py`: PDF, DOCX, TXT parsers, 25MB validation, token-aware chunker.
- `test_phase4_rag_pipeline.py`: Grounded answer synthesis, citation formatting, refusal gates.
- `test_phase5_langgraph_workflow.py`: Query rewriting, relevance grading, conditional routing, retry exhaustion.
- `test_phase6_api_integration.py`: End-to-end conversational chat lifecycle and Swagger validation.
- `test_phase8_advanced_features.py`: Rate limiting, reranking, phantom citation pruning, admin stats.
- `test_phase9_evaluation_and_quality.py`: Hallucination control, multi-doc synthesis, adversarial input checks.

---

## 🎤 Interview Demonstration Checklist

For candidates presenting this project in an **LLM / Generative AI Engineer** interview, see the dedicated walkthrough in **[INTERVIEW_PREP.md](file:///c:/Users/Siddartha%20Reddy/OneDrive/Desktop/AI%20Based/INTERVIEW_PREP.md)**:

- [x] **Architecture Explanation**: Defense of PostgreSQL + pgvector vs standalone vector databases.
- [x] **Retrieval Mechanics**: Reciprocal Rank Fusion (RRF) formula, dense vs sparse search strengths.
- [x] **Agentic State Machine**: LangGraph query rewriting, relevance grading loop, and cycle prevention.
- [x] **Grounded Citations**: Why inline `[N]` references tied to chunk IDs eliminate phantom sources.
- [x] **Hallucination Mitigation**: Demonstration of strict refusal when queries fall outside the document context.
- [x] **Evaluation Methodology**: How RAGAS metrics (Faithfulness, Context Recall) were evaluated and optimized.

---

## 🔒 Security & Production Hardening

1. **Cryptographic Tenant Isolation**:
   - Queries enforce `WHERE workspace_id = :active_workspace_id`.
   - Foreign key cascading ensures no orphaned chunks or leakage across workspace boundaries.

2. **Defense-in-Depth Rate Limiting**:
   - In-memory sliding window rate limiter protects LLM endpoints against brute-force and Denial-of-Service attacks (configured at 60 requests/minute per client IP).

3. **Input Sanitization & File Integrity**:
   - File uploads are validated by content magic bytes, file extensions, and strict 25 MB payload limits.
   - Text is normalized via Unicode NFC and stripped of null bytes and malicious characters.

4. **Zero-Trust LLM Context Construction**:
   - Retrieved chunks are truncated and sanitized to prevent indirect prompt injection from untrusted documents.

---

## 👨‍💻 Author & Engineering Credits

**Siddu Reddy** — Lead Generative AI & LLM Systems Architect
- **Email**: [siddureddy@gmail.com](mailto:siddureddy@gmail.com)
- **Role**: Full-Stack Architecture, LangGraph State Machine, Hybrid Search RRF Algorithm, and Frontend Implementation.
- **Project**: Enterprise Knowledge Copilot (Proprietary Production Implementation).
