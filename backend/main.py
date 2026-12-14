"""FastAPI Application Entrypoint for SkillCompass AI."""

from __future__ import annotations

from dataclasses import asdict

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles

from backend.config import CONFIG
from backend.schemas import (
    AddStudentRequest,
    AnalysisResponse,
    BatchAuditSummary,
    CSVUploadRequest,
    LearningPathway,
    PathwayRequest,
    StudentProfileInput,
)
from backend.services.intelligence_service import IntelligenceService

app = FastAPI(
    title=CONFIG.app_name,
    version=CONFIG.version,
    description=(
        "Hybrid AI Student Skill & Career Intelligence API featuring Epistemic 4-State Reasoning, "
        "TF-IDF+LSA Role Matching, NetworkX Prerequisite Pathways, and $0-default Cost-Aware AI."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def disable_static_cache(request: Request, call_next):
    response = await call_next(request)
    if request.url.path == "/" or request.url.path.startswith("/static/"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
    return response

service = IntelligenceService()


@app.get("/api/health")
def health() -> dict:
    tel = service.ai_router.telemetry
    return {
        "status": "ok",
        "app": CONFIG.app_name,
        "version": CONFIG.version,
        "ai_default_mode": CONFIG.ai_mode,
        "llm_key_configured": service.ai_router.has_configured_llm(),
        "datasets": {
            "students": len(service.repo.list_students()),
            "roles": len(service.repo.list_roles()),
            "resources": len(service.repo.list_resources()),
        },
        "ontology": service.ontology.ontology_summary(),
        "telemetry": {
            "total_analyses": tel.total_analyses,
            "local_zero_cost_analyses": tel.local_zero_cost_analyses,
            "llm_enriched_analyses": tel.llm_enriched_analyses,
            "cache_hits": tel.cache_hits,
            "total_estimated_cost_usd": tel.total_estimated_cost_usd,
            "estimated_savings_vs_all_llm_usd": tel.estimated_savings_vs_all_llm_usd,
            "avg_latency_ms": tel.avg_latency_ms,
        },
    }


@app.get("/api/datasets")
def list_datasets() -> dict:
    return {
        "students": [asdict(s) for s in service.repo.list_students()],
        "roles": [
            {
                "role_id": r.role_id,
                "role_title": r.role_title,
                "domain": r.domain,
                "experience_level": r.experience_level,
                "description": r.description,
                "required_skills": [asdict(sk) for sk in r.required_skills],
                "preferred_skills": [asdict(sk) for sk in r.preferred_skills],
                "key_responsibilities": r.key_responsibilities,
            }
            for r in service.repo.list_roles()
        ],
        "resources": [asdict(res) for res in service.repo.list_resources()],
        "canonical_skills": service.ontology.all_canonical_skills(),
    }


@app.post("/api/analyze", response_model=AnalysisResponse)
def analyze_student(payload: StudentProfileInput) -> AnalysisResponse:
    try:
        return service.analyze_profile(payload)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/pathway", response_model=LearningPathway)
def compute_pathway(payload: PathwayRequest) -> LearningPathway:
    try:
        return service.build_pathway_only(
            profile=payload.profile,
            target_role_id=payload.target_role_id,
            max_budget_usd=payload.max_budget_usd,
            max_hours=payload.max_hours,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/evaluate-all", response_model=BatchAuditSummary)
def evaluate_all_profiles() -> BatchAuditSummary:
    return service.evaluate_all_csv_profiles()


@app.get("/api/architecture")
def architecture() -> dict:
    return service.architecture_metadata()


@app.post("/api/reload")
def reload_data() -> dict:
    counts = service.reload_datasets()
    return {"status": "reloaded", "counts": counts}


@app.post("/api/datasets/upload")
def upload_csv_dataset(payload: CSVUploadRequest) -> dict:
    try:
        rows_processed = service.repo.ingest_csv(
            dataset_type=payload.dataset_type,
            csv_content=payload.csv_content,
            mode=payload.mode,
        )
        counts = service.reload_datasets()
        return {
            "status": "uploaded",
            "dataset_type": payload.dataset_type,
            "mode": payload.mode,
            "rows_processed": rows_processed,
            "counts": counts,
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/datasets/template/{dataset_type}", response_class=PlainTextResponse)
def download_csv_template(dataset_type: str) -> PlainTextResponse:
    try:
        tpl = service.repo.get_csv_template(dataset_type)
        return PlainTextResponse(
            content=tpl,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{dataset_type}_template.csv"'},
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/students")
def add_student(payload: AddStudentRequest) -> dict:
    try:
        created = service.repo.append_student(
            student_id=payload.student_id,
            name=payload.name,
            education=payload.education,
            skills=payload.skills,
            projects=payload.projects,
            certifications=payload.certifications,
            career_interests=payload.career_interests,
            raw_profile_notes=payload.raw_profile_notes,
            profile_archetype=payload.profile_archetype,
        )
        counts = service.reload_datasets()
        return {"status": "created", "student": asdict(created), "counts": counts}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# Serve Web Frontend SPA
if CONFIG.frontend_dir.exists():
    app.mount("/static", StaticFiles(directory=str(CONFIG.frontend_dir)), name="static")

    @app.get("/")
    def serve_index() -> FileResponse:
        return FileResponse(CONFIG.frontend_dir / "index.html")
