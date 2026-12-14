# System Architecture & AI Design — SkillCompass AI

> **Problem:** *AI Student Skill and Career Intelligence*  
> **Core USPs:** **Scalable** (Stateless + Vectorized ML) · **Cost-Efficient** ($0 Local Hybrid AI + Tiered LLM Cache) · **Modular** (Protocol-Driven Pipeline + Plugin Ready)

---

## 1. High-Level Architecture Diagram

```
+-----------------------------------------------------------------------------------+
|                         PRESENTATION LAYER (frontend/)                            |
|   Single-Page Intelligence Workbench (HTML5 + Modern CSS + Vanilla ES6 + SVG)     |
|  [Profile Studio]  [Role Match & Evidence]  [Pathway DAG]  [Architecture]  [Audit]|
+-----------------------------------------+-----------------------------------------+
                                          | REST / JSON (OpenAPI 3.1)
                                          v
+-----------------------------------------------------------------------------------+
|                           API & ORCHESTRATION LAYER                               |
|        FastAPI (`backend/main.py`) + IntelligenceService (`services/`)            |
|  - /api/analyze   - /api/pathway   - /api/evaluate-all   - /api/datasets          |
|  - /api/health    - /api/architecture   - /api/reload    - Cost & Latency Telemetry|
+-----------------------------------------+-----------------------------------------+
                                          |
          +-------------------------------+-------------------------------+
          |                               |                               |
          v                               v                               v
+-------------------+         +-----------------------+         +-------------------+
|  DATA & ONTOLOGY  |         |   HYBRID AI ENGINE    |         |  OPTIONAL TIERED  |
|  (Modular Store)  |         |   (backend/core/)     |         |   LLM ADAPTER     |
|                   |         |                       |         |  (llm_adapter.py) |
| - DataRepository  |         | 1. NLP & Negation     |         |                   |
|   (CSV Adapter)   |-------->|    Extractor          |<- - - ->| - Off by default  |
| - student_profiles|         |    (Regex + RapidFuzz)|  (Only  |   ($0 inference)  |
| - job_roles       |         | 2. Epistemic 4-State  |   when  | - Triggered only  |
| - learning_res.   |         |    Reasoning Engine   |  key +  |   on high-ambiguity|
| - Skill Ontology  |         | 3. TF-IDF + SVD (LSA) |  ambig.)|   with hash cache |
|   & NetworkX DAG  |         |    Semantic Matcher   |         +-------------------+
|                   |         | 4. DAG Pathway        |
+-------------------+         |    Optimizer (ROI)    |
                              +-----------------------+
```

---

## 2. Mermaid Architecture & AI Flow Diagrams

### 2.1 Component & Modular Layer Architecture

```mermaid
flowchart TD
    UI["Web Dashboard (Profile Studio, Evidence View, Pathway, Batch Audit)"]
    API["FastAPI Gateway & OpenAPI Router"]
    SVC["IntelligenceService Orchestrator"]

    subgraph DATA["Data & Knowledge Layer (Swappable)"]
        CSV["CSV DataRepository (Students, Roles, Resources)"]
        ONT["Canonical Skill Ontology & NetworkX Graph"]
    end

    subgraph AI["Hybrid AI Engine ($0 Default Cost)"]
        EXT["1. NLP & Negation-Aware Extractor (Aliases + RapidFuzz)"]
        EPI["2. Epistemic 4-State Evaluator (Verified / Inferred / Unverified / Explicit Gap)"]
        MAT["3. Hybrid Role Matcher (TF-IDF + TruncatedSVD LSA + Evidence Rubric)"]
        DAG["4. DAG Pathway Optimizer (Topological Prereqs + Gap ROI / Hour / Cost)"]
    end

    subgraph OPT["Cost-Aware AI Tier Router"]
        CACHE["Exact-Hash Response Cache"]
        LLM["Optional OpenAI / Gemini / Compatible Adapter"]
    end

    UI -->|JSON HTTP| API --> SVC
    CSV --> SVC
    ONT --> EXT & EPI & DAG
    SVC --> EXT --> EPI --> MAT --> DAG
    EXT -.->|Optional if API key & high ambiguity| CACHE --> LLM
    MAT --> SVC --> API --> UI
```

### 2.2 Epistemic Reasoning & Evidence Sequence

```mermaid
sequenceDiagram
    participant U as Student / Batch Evaluator
    participant E as NLP Extractor
    participant G as Ontology & Epistemic Engine
    participant M as Hybrid Matcher (ML + Rubric)
    participant P as NetworkX Pathway Planner

    U->>E: Structured Profile OR Free-Text Bio
    E->>E: Sentence split, negation detection ("never used X"), alias + RapidFuzz match
    E->>G: Extracted Skills + Field Provenance + Profile Completeness
    G->>G: Classify each role skill: VERIFIED / INFERRED_ADJACENT / UNVERIFIED_MISSING / EXPLICIT_GAP
    Note over G: Missing info is NEVER marked as confirmed lack of skill!
    G->>M: Epistemic Skill Matrix + Ambiguity Index
    M->>M: Combine Evidence Coverage + TF-IDF/LSA Semantic Similarity + Confidence Range
    M->>P: Ranked Roles + Prioritized Gaps + Clarifying Questions
    P->>P: Topological sort of prerequisites + ROI score (Criticality / Hours / Cost)
    P-->>U: Explainable Role Matches, Evidence Citations, Questions & Learning Roadmap
```

---

## 3. How the Solution Delivers the 3 Key USPs

### 1. Scalable Architecture
- **Stateless Request Handling:** All profile analyses are stateless, enabling effortless horizontal scaling behind any load balancer.
- **Precomputed Vector Indices:** On startup/reload, `JobRole` and `LearningResource` corpora are vectorized once into compressed SciPy/NumPy TF-IDF + `TruncatedSVD` LSA embeddings. Per-profile inference takes **<15 ms** in pure CPU memory—no GPU cluster required.
- **Batch-Ready Pipeline:** Vectorized matrix similarity supports evaluating hundreds or thousands of student profiles via `/api/evaluate-all` in under a second.

### 2. Cost-Efficient AI ($0 Marginal Inference Cost)
- **Zero-Token Default Engine:** Combines classical NLP (negation/hedging awareness + RapidFuzz ontology matching), ML semantic embeddings (character + word n-gram TF-IDF + LSA), and Graph AI (`NetworkX` prerequisite & skill-transfer DAG) to deliver full intelligence at **$0.00 API cost**.
- **Tiered Cost-Aware LLM Routing (Optional):** When a team supplies an `OPENAI_API_KEY` or `GEMINI_API_KEY`, the `CostAwareAIRouter` activates **only** for ambiguous/unstructured free-text profiles exceeding an ambiguity threshold, fronted by an in-memory deterministic hash cache, and tracks estimated token savings live in `/api/health`.

### 3. Strictly Modular Engineering
- **Clean Interfaces:** Every stage lives in its own module under `backend/core/` with typed Pydantic contracts in `backend/schemas.py`.
- **Hot-Swappable Layers:**
  - Replace CSVs with PostgreSQL/MongoDB by implementing `DataRepository` in `backend/core/data_loader.py`.
  - Swap TF-IDF/LSA for Sentence-Transformers (`all-MiniLM-L6-v2`) inside `backend/core/matcher.py` without touching the API, UI, or pathway planner.
  - Add new AI providers or UI extensions in `extensions/` without modifying core routes.
