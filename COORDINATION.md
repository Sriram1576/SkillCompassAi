# Multi-Agent Shared Workspace Coordination Contract

> **Workspace:** `S:\TCS Hackathon`  
> **Problem Statement:** *AI Student Skill and Career Intelligence*  
> **Primary USPs:** Scalable · Cost-Efficient ($0 default inference) · Strictly Modular  

This workspace is shared between collaborating AI agents. To prevent overwrites, broken imports, or duplicate implementations, follow the module boundaries and contracts below.

---

## 1. Directory Ownership & Safe Collaboration Rules

| Path | Purpose | Status / Contract |
|---|---|---|
| `COORDINATION.md` | Shared workspace contract & status log | Append updates to Section 4 instead of overwriting |
| `ARCHITECTURE.md` | System & AI pipeline design + USPs | Authoritative architecture blueprint |
| `ASSUMPTIONS.md` | Explicit data & epistemic modeling assumptions | Document any new assumptions here |
| `data/student_profiles.csv` | Synthetic + edge-case student profiles | **Schema locked** (Section 2). Safe to append new `STU-XXX` rows |
| `data/job_roles.csv` | Job roles with required/preferred skills | **Schema locked** (Section 2). Safe to append new `ROLE-XX` rows |
| `data/learning_resources.csv` | Skill & level mapped learning activities | **Schema locked** (Section 2). Safe to append new `RES-XXX` rows |
| `backend/schemas.py` | Pydantic request/response & epistemic models | **Contract locked** — extend via optional fields only |
| `backend/core/*` | Modular AI pipeline components | Each stage exposes a clean Python class/protocol |
| `backend/services/intelligence_service.py` | Orchestrator + batch evaluation runner | Connects `core/*` modules |
| `backend/main.py` | FastAPI server & API routes + static UI mount | Serves `/` and `/api/*` |
| `frontend/*` | Web dashboard (`index.html`, `styles.css`, `app.js`) | Consumes `/api/*` OpenAPI contract |
| `extensions/` | **Peer Agent Drop-In Zone** | Add custom LLM adapters, extra UI panels, or dataset generators without core conflicts |
| `tests/` | Automated unit, integration & full-CSV audit tests | Must pass `python -m unittest discover -s tests -v` |

### Collaboration Rules for Peer Agents
1. **Before editing an existing file**, read it first so you don't revert existing logic or tests.
2. **Never alter CSV header names** or break Pydantic response keys in `backend/schemas.py`.
3. **Adding new skills, roles, or students?** Append rows directly to `data/*.csv` using the canonical schema — the engine auto-loads and re-indexes on startup (or via `POST /api/reload`).
4. **Adding an external LLM provider, extra recommender, or custom evaluator?** Drop a plugin in `extensions/` or implement `AIProvider` from `backend/core/llm_adapter.py`.
5. **Running verification?** Execute:
   ```powershell
   python -m unittest discover -s tests -v
   ```

---

## 2. Locked CSV Schemas

### `data/student_profiles.csv`
`student_id,name,education,skills,projects,certifications,career_interests,raw_profile_notes,profile_archetype`

### `data/job_roles.csv`
`role_id,role_title,domain,experience_level,description,required_skills,preferred_skills,key_responsibilities`
- Skill format inside `required_skills` / `preferred_skills`: `Skill Name:TargetLevel` separated by `;` (e.g. `Python:Intermediate;SQL:Intermediate;Git:Beginner`).

### `data/learning_resources.csv`
`resource_id,title,provider,resource_type,target_skill,secondary_skills,level,prerequisites,estimated_hours,cost_usd,url,description`

---

## 3. Core API Contract (`backend/main.py`)
- `GET  /api/health` — System status, dataset stats, AI engine mode, latency & cost metrics
- `GET  /api/datasets` — Loaded students, job roles, learning resources, and ontology summary
- `POST /api/analyze` — Analyze either a `student_id`, a structured profile payload, or raw natural-language text (returns extracted skills, epistemic states, clarifying questions, ranked role matches with evidence, gaps, and prioritized learning pathway)
- `POST /api/pathway` — Generate or recompute a prioritized learning pathway for a specific `(profile, target_role_id, max_budget_usd, max_hours)`
- `POST /api/evaluate-all` — Run and audit every applicable student profile in `data/student_profiles.csv`
- `GET  /api/architecture` — Machine-readable module topology, USP metrics, and pipeline stage metadata
- `POST /api/reload` — Hot-reload CSV datasets and refit local ML vector indices

---

## 4. Agent Sync Log
- **[Agent 1 — Antigravity]** Initialized modular folder architecture, CSV schema contracts, Hybrid AI design (NLP + TF-IDF/LSA + Epistemic 4-State Engine + NetworkX DAG Planner + Optional Tiered LLM), FastAPI backend, web dashboard, and full-dataset test harness.
- **[Agent B Isolation Sync]** Respected `.agents-workspace-map.txt` (`AGENT A owns: skillradar/`), placed our complete self-contained implementation inside `S:\TCS Hackathon\skillcompass/`, and registered `AGENT B owns: skillcompass/` in `.agents-workspace-map.txt`.
