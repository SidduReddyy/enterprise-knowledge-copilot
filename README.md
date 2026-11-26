# Enterprise Knowledge Copilot

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%20%2B%20pgvector-336791.svg?style=flat&logo=postgresql)](https://github.com/pgvector/pgvector)
[![LangChain](https://img.shields.io/badge/Orchestration-LangChain%20%26%20LangGraph-1C3C3C.svg?style=flat)](https://langchain-ai.github.io/langgraph/)
[![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-61DAFB.svg?style=flat&logo=react)](https://react.dev)
[![Docker](https://img.shields.io/badge/Deployment-Docker%20Compose-2496ED.svg?style=flat&logo=docker)](https://docker.com)

A production-grade, enterprise document intelligence platform powered by **FastAPI**, **PostgreSQL + pgvector**, **LangChain**, **LangGraph**, and **React**. Enables teams to upload proprietary documents (PDF, DOCX, TXT) and ask natural language questions with source-grounded answers, inline citations, relevance grading, and tenant-isolated security.

---

## 🏛️ High-Level Architecture & LangGraph State Machine

```mermaid
flowchart TD
    subgraph Client["Frontend (React 18 + Vite + Tailwind CSS)"]
        UI["Enterprise SaaS UI\n(Dashboard, Doc Manager, Copilot Chat)"]
    end

    subgraph API["FastAPI Gateway"]
        Auth["JWT Auth & Workspace RBAC\n(Tenant Isolation)"]
        IngestAPI["Document Ingestion API\n(PDF / DOCX / TXT)"]
        ChatAPI["Conversational RAG API"]
    end

    subgraph Storage["PostgreSQL 16 + pgvector"]
        VectorDB[("pgvector Chunks (1536-dim)\n+ tsvector Full-Text GIN Index")]
        RelDB[("Users, Workspaces,\nDocuments, Chats")]
    end

    subgraph Workflow["Advanced LangGraph State Machine (Phase 5)"]
        StartNode(["START"])
        Rewrite["rewrite_query\n(Contextual follow-up + semantic expansion)"]
        Retrieve["retrieve\n(Hybrid pgvector + tsvector)"]
        Grade["grade_relevance\n(Confidence >= 0.35 threshold)"]
        Route{"conditional_routing\n(Is Relevant?)"}
        Generate["generate\n(Strict Grounded Synthesis)"]
        ValidateCit["validate_citations\n(Verify [N] tags vs Chunks)"]
        FinalResp["final_response\n(Package Answer & Citations)"]
        Fallback["fallback_no_answer\n(Zero-Hallucination Refusal)"]
        EndNode(["END"])

        StartNode --> Rewrite
        Rewrite --> Retrieve
        Retrieve --> Grade
        Grade --> Route
        
        Route -- "Relevant (Score >= 0.35)" --> Generate
        Route -- "Irrelevant & Retry < Max" -->|Loop Retry| Rewrite
        Route -- "Irrelevant & Retries Exhausted" --> Fallback

        Generate --> ValidateCit
        ValidateCit --> FinalResp
        Fallback --> FinalResp
        FinalResp --> EndNode
    end

    UI -->|REST / Bearer JWT| Auth
    Auth --> IngestAPI
    Auth --> ChatAPI
    ChatAPI --> StartNode
    Retrieve <-->|Hybrid Cosine & FTS| VectorDB
    FinalResp --> ChatAPI
    ChatAPI --> RelDB
    ChatAPI -->|Stream / Grounded Answer + Citations| UI
```

---

## ✨ Key Enterprise Capabilities

1. **Multi-Tenant Workspace Isolation**:
   - Every document, vector chunk, and conversation session is strictly bound to a `workspace_id`.
   - Cross-tenant queries are blocked at both the database query layer and the API dependency layer.

2. **Hybrid Search (Dense + Sparse Fusion)**:
   - Fuses **pgvector cosine distance** (`<=>`) with **PostgreSQL full-text search** (`tsvector` & `tsquery`).
   - Implements **Reciprocal Rank Fusion (RRF)** with customizable alpha weighting ($0.6$ vector, $0.4$ keyword).

3. **Multi-Stage LangGraph State Machine**:
   - **Query Rewriting**: Contextualizes follow-up questions using multi-turn conversation memory.
   - **Relevance Grading**: Verifies evidence confidence prior to generation.
   - **Hallucination Control**: Explicit refusal path when retrieved chunks do not meet the confidence threshold.

4. **Source Grounding & Inline Citations**:
   - Responses include structured citation metadata (Document name, page number, excerpt, match percentage).
   - Interactive UI popovers let users review the exact underlying source passage.

5. **RAGAS Evaluation Framework**:
   - Automated evaluation measuring **Faithfulness**, **Answer Relevance**, **Context Precision**, and **Context Recall**.

---

## 🚀 Quickstart Guide

### Option 1: Docker Compose (Recommended)

1. Clone repository:
   ```bash
   git clone https://github.com/your-username/enterprise-knowledge-copilot.git
   cd enterprise-knowledge-copilot
   ```

2. Copy environment configuration:
   ```bash
   cp .env.example .env
   # Edit .env and supply your OPENAI_API_KEY
   ```

3. Spin up full stack (PostgreSQL + pgvector, Backend, Frontend):
   ```bash
   docker compose up --build -d
   ```

4. Access services:
   - **Frontend UI**: [http://localhost:5173](http://localhost:5173)
   - **FastAPI OpenAPI Swagger**: [http://localhost:8000/docs](http://localhost:8000/docs)
   - **Health Check**: [http://localhost:8000/api/v1/health](http://localhost:8000/api/v1/health)

---

### Option 2: Local Development Setup

#### 1. Backend Setup:
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

#### 2. Frontend Setup:
```bash
cd frontend
npm install
npm run dev
```

---

## 🧪 Testing & Evaluation

### Run Automated Backend Tests:
```bash
cd backend
pytest -v
```

### Run RAGAS & Retrieval Benchmark Suite:
```bash
python scripts/run_evaluations.py
```

---

## 🔐 Default Credentials (Local Seed)
- **Email**: `admin@enterprise.ai`
- **Password**: `AdminPass123!`
- **Default Workspace**: `General Knowledge`
