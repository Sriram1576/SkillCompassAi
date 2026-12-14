# Design Assumptions & Data Study Notes

> Required by problem statement: *"Study the data before designing. State any assumptions you make."*

---

## 1. Key Observations from Studying the Problem & Datasets

1. **Inconsistent & Non-Canonical Skill Naming:**
   - Students frequently write shorthand or framework variants (`"Py"`, `"ReactJS"`, `"PGSQL"`, `"k8s"`, `"tf"`, `"sklearn"`, `"Node"`, `"gh actions"`) instead of canonical names (`"Python"`, `"React"`, `"PostgreSQL"`, `"Kubernetes"`, `"Terraform"`, `"Scikit-learn"`, `"Node.js"`, `"GitHub Actions"`).
   - **Design Response:** Build a curated **Canonical Skill Ontology** with aliases, parent-child skill taxonomies (e.g., `FastAPI` -> `REST APIs`, `Python`; `Pandas` -> `Data Analysis`, `Python`), and fuzzy matching (`RapidFuzz` token-set + Levenshtein thresholds).

2. **Implicit Skills Hidden Inside Projects, Education & Certifications:**
   - Many students leave the explicit `skills` column sparse (`"Python"`) while describing real engineering work inside `projects` (`"Built house price predictor with Pandas and Scikit-learn, deployed Flask API"`).
   - **Design Response:** Parse **all** profile fields (`skills`, `projects`, `certifications`, `education`, `career_interests`, `raw_profile_notes`) and tag every extracted skill with **field provenance** and **evidence strength** (e.g., certification + project > project only > listed skill only > coursework mention).

3. **Missing Information != Proof of Lacking a Skill (Core Epistemic Requirement):**
   - A 2nd-year student writing *"B.Tech CSE, built a C calculator"* has **not** stated they lack Docker, SQL, or Git — the profile is simply incomplete.
   - **Design Response:** Model every role requirement under a **Four-State Epistemic Classification**:
     1. `VERIFIED` — Direct mention, certification, or concrete project usage.
     2. `INFERRED_ADJACENT` — Not directly named, but partially supported by adjacent/child skills in the ontology graph (e.g., `PyTorch` project implies foundational `Python` and `Machine Learning` concepts).
     3. `UNVERIFIED_MISSING` — Skill is absent from a sparse/incomplete profile with **no** negative statement. We display `"Not mentioned in profile (insufficient evidence — clarify)"`, avoid harsh negative language, and compute both a **Conservative Evidence Floor** and an **Epistemic Readiness Range** plus **Profile Completeness %**.
     4. `EXPLICIT_GAP` — The student explicitly states lack of experience (`"never worked with Kubernetes"`, `"zero React experience"`) OR reports beginner exposure against an Intermediate/Advanced requirement.

4. **Incomplete or Ambiguous Profiles Require Sensible Degradation:**
   - Profiles like *"Good with Python and data"* or *"Want AI or UI design or cybersecurity"* cannot be responsibly collapsed into one rigid answer.
   - **Design Response:** Compute an **Ambiguity Index** and **Profile Completeness Score**. When completeness is low or role scores are tightly clustered, the engine:
     - Explains the ambiguity transparently,
     - Surfaces multiple plausible exploratory pathways instead of overconfident locking,
     - Generates **high-leverage clarifying questions** targeting the missing skills that would most separate the top candidate roles.

5. **Learning Pathways Must Respect Prerequisites, Role Criticality & Cost:**
   - Suggesting an *Advanced MLOps / Kubernetes* course before *Python* or *Docker* wastes student time.
   - **Design Response:** Represent `learning_resources.csv` and skill prerequisites as a **Directed Acyclic Graph (DAG)** using `NetworkX`, ordering recommendations by topological prerequisite readiness, Required-over-Preferred gap priority, semantic alignment, hours, and optional budget cap (`cost_usd`).

---

## 2. Explicit Operational Assumptions

| # | Assumption | Rationale & Safeguard |
|---|---|---|
| A1 | **Proficiency Scale (`Beginner=1, Intermediate=2, Advanced=3`)** | Standardized 3-tier scale across roles and learning resources; if a profile mentions a skill without level cues, default to `Beginner (1.0)` if listed alone, `Intermediate (2.0)` if backed by a project or certification, and `Advanced (2.8)` if backed by multiple projects/production deployment/publications. |
| A2 | **Minimum Evidence Rule for Role Recommendations** | A role with zero verified/inferred overlap and zero semantic alignment is clearly marked as *Exploratory / Low Evidence*, never presented as a strong match just because a student typed a keyword in `career_interests`. |
| A3 | **Stated Career Interests Act as Soft Tie-Breaker, Not Override** | Career interests gently boost relevance (up to +10% alignment signal) and influence exploration notes, but cannot override strong technical evidence gaps. |
| A4 | **Zero-Cost Local AI First, Optional Generative LLM Refinement** | The application must operate reliably **without requiring paid external API keys** (`$0/request` local hybrid NLP + TF-IDF/LSA + Graph AI). When an API key (`OPENAI_API_KEY` or `GEMINI_API_KEY`) is optionally supplied, a tiered router enriches free-text parsing and narrative coaching while keeping deterministic evidence citations as strict ground truth. |
| A5 | **All Applicable CSV Profiles Must Pass Automated Invariants** | A profile is "applicable" if it has a valid `student_id` and at least one non-empty descriptive field; even ultra-sparse profiles (`STU-003`, `STU-018`) must produce valid non-crashing outputs with non-empty clarifying questions and zero false `"confirmed lack"` penalties on unmentioned skills. |
