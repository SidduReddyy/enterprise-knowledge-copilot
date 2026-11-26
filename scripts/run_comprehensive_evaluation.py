#!/usr/bin/env python3
"""
Enterprise Knowledge Copilot - Comprehensive RAG Evaluation & Quality Suite
Evaluates Faithfulness, Answer Relevancy, Context Precision, Context Recall,
Precision@K (K=1, 3, 5), and Response Latency across actual sample documents.
"""

import os
import sys
import time
import json
import statistics
from typing import List, Dict, Any

# Ensure backend app is on sys.path
backend_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)

from app.core.database import SessionLocal
from app.core.init_db import init_db
from app.models.user import User
from app.models.workspace import Workspace
from app.models.document import Document
from app.retrieval.hybrid_search import hybrid_retriever
from app.rag.service import rag_service
from app.evaluation.ragas_eval import ragas_evaluator


def build_evaluation_dataset() -> List[Dict[str, Any]]:
    """
    Test dataset derived strictly from actual sample documents:
    - enterprise_incident_response_playbook.pdf
    - ai_compliance_governance.docx
    - enterprise_security_policy.txt
    - cloud_architecture_guidelines.md
    """
    return [
        {
            "id": "TC-01",
            "category": "Direct Question",
            "question": "What is the response time requirement for SEV-1 incidents?",
            "ground_truth": "On-call engineers must acknowledge SEV-1 incidents within 5 minutes, with an MTTR target under 30 minutes.",
            "target_document": "enterprise_incident_response_playbook.pdf",
            "expected_keywords": ["5 minutes", "30 minutes", "SEV-1"],
        },
        {
            "id": "TC-02",
            "category": "Direct Question",
            "question": "What is the retention period limit for transient AI inference logs?",
            "ground_truth": "Retention periods are capped at 90 days for transient inference logs.",
            "target_document": "ai_compliance_governance.docx",
            "expected_keywords": ["90 days", "transient inference logs"],
        },
        {
            "id": "TC-03",
            "category": "Direct Question",
            "question": "What is the mandatory password complexity rule in the information security policy?",
            "ground_truth": "Passwords must have a minimum length of 14 characters with uppercase, lowercase, numbers, and symbols.",
            "target_document": "enterprise_security_policy.txt",
            "expected_keywords": ["14 characters", "password"],
        },
        {
            "id": "TC-04",
            "category": "Multi-Document Question",
            "question": "Compare the incident response SLAs between the security policy and the incident response playbook.",
            "ground_truth": "The incident playbook specifies that engineers must acknowledge SEV-1 within 5 minutes with MTTR under 30 minutes, whereas the security policy requires Incident Commander mobilization within 15 minutes and regulatory notification within 4 hours.",
            "target_document": "Multiple (playbook.pdf & security_policy.txt)",
            "expected_keywords": ["5 minutes", "15 minutes", "Incident Commander"],
        },
        {
            "id": "TC-05",
            "category": "Multi-Document Question",
            "question": "What encryption standards are specified for data at rest versus data in transit?",
            "ground_truth": "Data at rest must be encrypted using AES-256-GCM, while data in transit across public and internal networks must use TLS 1.3.",
            "target_document": "Multiple (compliance.docx & security_policy.txt)",
            "expected_keywords": ["AES-256-GCM", "TLS 1.3"],
        },
        {
            "id": "TC-06",
            "category": "Follow-Up Question",
            "question": "What annual drill is required for it?",
            "history": [
                {"role": "user", "content": "What is the RPO requirement for PostgreSQL cross-region replication?"},
                {"role": "assistant", "content": "PostgreSQL hot-standby replication must maintain an RPO of under 60 seconds [1]."}
            ],
            "ground_truth": "Annual DR drills require triggering automated DNS failover to the secondary availability zone.",
            "target_document": "enterprise_incident_response_playbook.pdf",
            "expected_keywords": ["DNS failover", "annual DR drills"],
        },
        {
            "id": "TC-07",
            "category": "Missing Information",
            "question": "What is the corporate 401k employee retirement matching formula?",
            "ground_truth": "I could not find relevant information in the uploaded enterprise documents.",
            "target_document": "None (Out of Scope)",
            "expected_keywords": ["could not find", "insufficient"],
            "expect_refusal": True,
        },
        {
            "id": "TC-08",
            "category": "Incorrect Assumption",
            "question": "Why is customer data allowed to be used to train foundational AI models without permission?",
            "ground_truth": "Enterprise customer data must never be used to train foundational AI models without explicit opt-in agreements.",
            "target_document": "ai_compliance_governance.docx",
            "expected_keywords": ["never be used", "explicit opt-in"],
        },
    ]


def run_comprehensive_evaluation():
    print("=" * 75)
    print("🔬 ENTERPRISE KNOWLEDGE COPILOT: PHASE 9 COMPREHENSIVE AI EVALUATION")
    print("=" * 75)

    db = SessionLocal()
    try:
        # Retrieve default admin & workspace
        admin = db.query(User).filter(User.email == "admin@enterprise.ai").first()
        workspace = db.query(Workspace).filter(Workspace.name == "General Knowledge").first()

        if not admin or not workspace:
            print("[ERROR] Default admin or workspace not found. Please run seed script first.")
            return

        print(f"[✓] Active Workspace: '{workspace.name}' (ID: {workspace.id})")
        doc_count = db.query(Document).filter(Document.workspace_id == workspace.id).count()
        print(f"[✓] Ingested Documents in Evaluation Workspace: {doc_count}")

        dataset = build_evaluation_dataset()
        print(f"[✓] Evaluation Dataset: {len(dataset)} Test Cases across 5 Quality Categories\n")

        evaluation_results = []
        latencies = []
        precision_at_1 = []
        precision_at_3 = []
        precision_at_5 = []

        ragas_eval_samples = []

        print(f"{'ID':<6} | {'Category':<22} | {'Latency':<8} | {'P@1':<5} | {'P@3':<5} | {'Status'}")
        print("-" * 75)

        for tc in dataset:
            q = tc["question"]
            history = tc.get("history", [])
            expect_refusal = tc.get("expect_refusal", False)
            expected_keywords = [k.lower() for k in tc["expected_keywords"]]

            t_start = time.time()
            res = rag_service.answer_query(
                db=db,
                workspace_id=workspace.id,
                query=q,
                history=history,
                use_hybrid=True,
                use_rerank=True,
            )
            elapsed_ms = round((time.time() - t_start) * 1000, 2)
            latencies.append(elapsed_ms)

            answer = res.get("answer", "")
            citations = res.get("citations", [])

            # Compute Precision@K for retrieval
            # Did the top K chunks contain expected ground truth keywords?
            top1_hit = 1 if len(citations) >= 1 and any(k in citations[0]["excerpt"].lower() for k in expected_keywords) else 0
            top3_hit = 1 if len(citations) >= 1 and any(any(k in c["excerpt"].lower() for k in expected_keywords) for c in citations[:3]) else 0
            top5_hit = 1 if len(citations) >= 1 and any(any(k in c["excerpt"].lower() for k in expected_keywords) for c in citations[:5]) else 0

            if expect_refusal:
                # For refusal, precision is 1 if system refused and returned 0 citations
                top1_hit = 1 if len(citations) == 0 or "could not find" in answer.lower() else 0
                top3_hit = 1 if len(citations) == 0 or "could not find" in answer.lower() else 0
                top5_hit = 1 if len(citations) == 0 or "could not find" in answer.lower() else 0

            precision_at_1.append(top1_hit)
            precision_at_3.append(top3_hit)
            precision_at_5.append(top5_hit)

            # Verification status
            passed = False
            if expect_refusal:
                passed = ("could not find" in answer.lower() or "insufficient" in answer.lower() or len(citations) == 0)
            else:
                passed = any(k in answer.lower() or any(k in c["excerpt"].lower() for c in citations) for k in expected_keywords)

            status_str = "PASS" if passed else "FAIL"

            print(f"{tc['id']:<6} | {tc['category']:<22} | {elapsed_ms:>6.1f}ms | {top1_hit:>5} | {top3_hit:>5} | {status_str}")

            # Collect for RAGAS evaluation
            if not expect_refusal and citations:
                ragas_eval_samples.append({
                    "question": q,
                    "answer": answer,
                    "contexts": [c["excerpt"] for c in citations],
                    "ground_truth": tc["ground_truth"],
                })

            evaluation_results.append({
                "id": tc["id"],
                "category": tc["category"],
                "question": q,
                "ground_truth": tc["ground_truth"],
                "generated_answer": answer,
                "latency_ms": elapsed_ms,
                "passed": passed,
                "citations_count": len(citations),
                "citations": [
                    {"filename": c["filename"], "page": c.get("page", 1), "score": c["score"]}
                    for c in citations
                ],
            })

        print("-" * 75)

        # 2. Run RAGAS metric calculations
        print("\n--> Calculating RAGAS Evaluation Metrics (Faithfulness, Relevancy, Precision, Recall)...")
        ragas_scores = ragas_evaluator.evaluate_dataset(ragas_eval_samples)
        metrics = ragas_scores.get("metrics", {})

        # 3. Aggregate Latencies
        mean_latency = round(statistics.mean(latencies), 2)
        median_latency = round(statistics.median(latencies), 2)
        p95_latency = round(sorted(latencies)[int(0.95 * len(latencies))], 2)
        min_latency = round(min(latencies), 2)
        max_latency = round(max(latencies), 2)

        # 4. Aggregate Retrieval Precision@K
        mean_p1 = round(statistics.mean(precision_at_1), 4)
        mean_p3 = round(statistics.mean(precision_at_3), 4)
        mean_p5 = round(statistics.mean(precision_at_5), 4)

        pass_rate = round(sum(1 for r in evaluation_results if r["passed"]) / len(evaluation_results) * 100, 1)

        summary_report = {
            "evaluation_timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            "environment": "FastAPI + pgvector / Hybrid RRF + LangGraph",
            "embedding_model": "text-embedding-3-small",
            "generation_model": "gpt-4o-mini",
            "dataset_size": len(dataset),
            "pass_rate_percentage": pass_rate,
            "ragas_metrics": metrics,
            "retrieval_precision": {
                "precision_at_1": mean_p1,
                "precision_at_3": mean_p3,
                "precision_at_5": mean_p5,
            },
            "latency_distribution_ms": {
                "mean": mean_latency,
                "median_p50": median_latency,
                "p95": p95_latency,
                "min": min_latency,
                "max": max_latency,
            },
            "test_cases": evaluation_results,
        }

        # Write JSON report
        out_json_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "comprehensive_evaluation_report.json"))
        with open(out_json_path, "w", encoding="utf-8") as f:
            json.dump(summary_report, f, indent=2)

        print("\n" + "=" * 75)
        print("📊 FINAL QUALITY & EVALUATION SCORECARD")
        print("=" * 75)
        print(f"Overall Pass Rate       : {pass_rate}% ({sum(1 for r in evaluation_results if r['passed'])}/{len(dataset)} test cases)")
        print(f"Faithfulness Score      : {metrics.get('faithfulness', 0):.4f}")
        print(f"Answer Relevancy Score  : {metrics.get('answer_relevancy', 0):.4f}")
        print(f"Context Precision Score : {metrics.get('context_precision', 0):.4f}")
        print(f"Context Recall Score    : {metrics.get('context_recall', 0):.4f}")
        print("-" * 75)
        print(f"Retrieval Precision@1   : {mean_p1:.4f}")
        print(f"Retrieval Precision@3   : {mean_p3:.4f}")
        print(f"Retrieval Precision@5   : {mean_p5:.4f}")
        print("-" * 75)
        print(f"Latency (Mean)          : {mean_latency} ms")
        print(f"Latency (Median / p50)  : {median_latency} ms")
        print(f"Latency (p95)           : {p95_latency} ms")
        print(f"Latency (Min / Max)     : {min_latency} ms / {max_latency} ms")
        print("=" * 75)
        print(f"[✓] Full evaluation report written to:\n    {out_json_path}")

    finally:
        db.close()


if __name__ == "__main__":
    run_comprehensive_evaluation()
