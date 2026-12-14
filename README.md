# SkillCompass AI — Student Skill & Career Intelligence

An explainable, modular, **$0-marginal-cost Hybrid AI** web application that analyzes student profiles in structured form or natural language, separates **unverified missing information** from **confirmed skill gaps**, ranks career pathways with explicit uncertainty bounds, and synthesizes prerequisite-ordered learning roadmaps.

---

## Core USPs

| USP | How SkillCompass AI Delivers It |
|---|---|
| **Scalable** | Stateless FastAPI backend with pre-indexed SciPy `TfidfVectorizer` + `TruncatedSVD` (LSA) matrices running on CPU in **<10 ms per profile** (18 profiles audited in ~134 ms). |
| **Cost-Efficient ($0 Default)** | Local Hybrid NLP + ML + NetworkX Graph AI costs **$0.00 per analysis**. An optional **Tiered LLM Router** activates only when an API key is configured *and* profile ambiguity is high, guarded by a SHA-256 response cache. |
| **Strictly Modular** | Every pipeline stage sits behind typed Pydantic contracts and swappable interfaces (`DataRepository`, `SkillOntology`, `HybridSkillExtractor`, `EpistemicEvaluator`, `HybridRoleMatcher`, `PathwayPlanner`, `CostAwareAIRouter`). |

---

## System Architecture

```mermaid
flowchart TD
    UI["React 19 + TypeScript + Motion UI (frontend-src -> frontend/)"]
    API["FastAPI Gateway & OpenAPI Router (backend/main.py)"]
    SVC["IntelligenceService Orchestrator"]

    subgraph DATA["Data & Knowledge Layer (Swappable)"]
        CSV["CSV DataRepository (Students, Roles, Resources)"]
        ONT["Canonical Skill Ontology & NetworkX Graph (58 skills, 266 aliases)"]
    end

    subgraph AI["Hybrid AI Engine ($0 Default Cost)"]
        EXT["1. NLP & Negation-Aware Extractor (Alias + RapidFuzz + Aspiration Guard)"]
        EPI["2. Epistemic 4-State Evaluator (Verified / Inferred / Unverified / Explicit Gap)"]
        MAT["3. Hybrid Role Matcher (TF-IDF + TruncatedSVD LSA + Evidence Rubric)"]
        DAG["4. NetworkX DAG Pathway Optimizer (Topological Prereqs + ROI / Budget / Hours)"]
    end

    subgraph OPT["Optional Cost-Aware LLM Router"]
        CACHE["SHA-256 Exact-Hash Cache"]
        LLM["Optional OpenAI-Compatible Enrichment"]
    end

    UI -->|JSON HTTP| API --> SVC
    CSV --> SVC
    ONT --> EXT & EPI & DAG
    SVC --> EXT --> EPI --> MAT --> DAG
    EXT -.->|Only when key + high ambiguity| CACHE --> LLM
    MAT --> SVC --> API --> UI
```

See [`ARCHITECTURE.md`](ARCHITECTURE.md) and [`ASSUMPTIONS.md`](ASSUMPTIONS.md) for deep-dive diagrams and design assumptions.

---

## Key Capabilities

- **Structured + Natural-Language Input:** Accepts CSV profiles, structured forms, or free-text bios, plus live **CSV upload** (`Append / Update` or `Replace`) and **Save / Add Student** persistence.
- **Evidence-Cited Skill Extraction:** Normalizes messy abbreviations (`Py`, `k8s`, `PGSQL`, `gh actions`, `sklearn`) and uncovers implicit skills hidden inside projects and certifications.
- **Missing Info != Proof of Lack:** Classifies every role requirement into **Verified**, **Inferred (Adjacent)**, **Unverified (Not Mentioned)**, or **Explicit Gap** (`"never worked with Kubernetes"`). Unmentioned skills widen the upper **Epistemic Ceiling** and trigger targeted clarifying questions rather than penalizing sparse profiles.
- **Prerequisite-Ordered Learning Roadmaps:** Uses a `NetworkX` Directed Acyclic Graph (`55` prerequisite edges across `70` learning resources) to ensure foundational skills unlock advanced courses while honoring optional `$ USD` budget and study-hour caps.
- **Batch Audit Across Every Applicable Profile:** One-click verification across all `18` synthetic/edge-case profiles in `data/student_profiles.csv`.

---

## Tech Stack

- **Backend & AI:** Python 3.14, FastAPI, Uvicorn, Pydantic v2, scikit-learn (`TfidfVectorizer`, `TruncatedSVD`), NumPy, SciPy, RapidFuzz, NetworkX
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Phosphor Icons *(pre-built into `frontend/` for zero-build quickstart; full source in `frontend-src/`)*
- **Data:** Three structured CSV datasets under `data/` (`student_profiles.csv`, `job_roles.csv`, `learning_resources.csv`)

---

## Quickstart

### 1. Install Python Dependencies
```powershell
pip install -r requirements.txt
```

### 2. Run the Application (Serves API + Prebuilt Web UI)
```powershell
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
Open **http://127.0.0.1:8000** in your browser (interactive Swagger API docs at **http://127.0.0.1:8000/docs**).

### Optional: Rebuild Frontend From Source
```powershell
cd frontend-src
npm install
npm run build
```

---

## API Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | `GET` | Health status, dataset counts, and live latency/cost telemetry |
| `/api/datasets` | `GET` | Loaded students, job roles, learning resources, and canonical skills |
| `/api/analyze` | `POST` | Extract skills, evaluate epistemic states, rank roles, and build pathway |
| `/api/pathway` | `POST` | Recompute prioritized pathway for a selected role, budget, or hour cap |
| `/api/evaluate-all` | `POST` | Audit every applicable student profile in `data/student_profiles.csv` |
| `/api/datasets/upload` | `POST` | Upload UTF-8 CSV (`append` or `replace`) for students, roles, or resources |
| `/api/students` | `POST` | Append a new student record directly into `data/student_profiles.csv` |
| `/api/datasets/template/{kind}` | `GET` | Download template CSV for `students`, `roles`, or `resources` |
| `/api/architecture` | `GET` | Module pipeline metadata and telemetry |
| `/api/reload` | `POST` | Hot-reload CSVs and refit vector/graph indices |

---

## Verification & Tests

Run the full automated test suite (data integrity, ontology DAG, epistemic invariants, full 18-profile CSV audit, CSV upload/append validation, and live HTTP E2E):

```powershell
python -m unittest discover -s tests -v
```

---

## Repository Structure

```text
├── data/
│   ├── student_profiles.csv      # 18 diverse & edge-case student profiles
│   ├── job_roles.csv             # 12 job roles (required & preferred skills)
│   └── learning_resources.csv    # 70 prerequisite-mapped learning resources
├── backend/
│   ├── config.py                 # App & cost-aware AI configuration
│   ├── schemas.py                # Typed Pydantic API & epistemic models
│   ├── main.py                   # FastAPI entrypoint & static UI serving
│   ├── core/                     # Ontology, CSV loader, NLP, Epistemic, ML Matcher, DAG Planner, LLM Router
│   └── services/                 # IntelligenceService orchestrator & batch auditor
├── frontend-src/                 # React 19 + TypeScript + Tailwind v4 + Motion source
├── frontend/                     # Prebuilt production static UI served at /
├── tests/                        # Unit, epistemic-invariant, and live HTTP E2E tests
├── ARCHITECTURE.md               # Architecture diagrams & USP breakdown
├── ASSUMPTIONS.md                # Data study notes & epistemic assumptions
└── COORDINATION.md               # Workspace module & CSV schema contracts
```
