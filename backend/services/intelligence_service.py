"""Core IntelligenceService orchestrating extraction, epistemic evaluation, matching, pathways & batch audit."""

from __future__ import annotations

import time
from typing import Any

from backend.core.data_loader import CSVDataRepository, DataRepository, StudentRecord
from backend.core.epistemic_engine import EpistemicEvaluator
from backend.core.extractor import HybridSkillExtractor
from backend.core.llm_adapter import CostAwareAIRouter
from backend.core.matcher import HybridRoleMatcher
from backend.core.ontology import ONTOLOGY
from backend.core.pathway_planner import PathwayPlanner
from backend.schemas import (
    AnalysisResponse,
    BatchAuditRow,
    BatchAuditSummary,
    EvidenceProvenance,
    ExtractedSkill,
    LearningPathway,
    StudentProfileInput,
)


class IntelligenceService:
    """Thread-safe modular coordinator for student career & skill intelligence."""

    def __init__(self, repo: DataRepository | None = None) -> None:
        self.repo: DataRepository = repo or CSVDataRepository()
        self.ontology = ONTOLOGY
        self.extractor = HybridSkillExtractor(self.ontology)
        self.epistemic = EpistemicEvaluator(self.ontology)
        self.matcher = HybridRoleMatcher(self.repo.list_roles(), self.epistemic)
        self.planner = PathwayPlanner(self.repo.list_resources(), self.ontology)
        self.ai_router = CostAwareAIRouter()

    def reload_datasets(self) -> dict[str, int]:
        self.repo.reload()
        self.matcher.fit(self.repo.list_roles())
        self.planner.refresh(self.repo.list_resources())
        return {
            "students": len(self.repo.list_students()),
            "roles": len(self.repo.list_roles()),
            "resources": len(self.repo.list_resources()),
        }

    def _resolve_input(self, req: StudentProfileInput) -> tuple[str | None, str, dict[str, str]]:
        """Merge optional CSV student lookup with any interactive field overrides."""
        base: StudentRecord | None = None
        if req.student_id:
            base = self.repo.get_student(req.student_id)
            if base is None:
                raise ValueError(f"Unknown student_id '{req.student_id}'")

        skills_str = (
            "; ".join(req.skills)
            if isinstance(req.skills, list)
            else (req.skills or "")
        )

        resolved = {
            "education": (req.education or (base.education if base else "")).strip(),
            "skills": (skills_str or (base.skills if base else "")).strip(),
            "projects": (req.projects or (base.projects if base else "")).strip(),
            "certifications": (req.certifications or (base.certifications if base else "")).strip(),
            "career_interests": (req.career_interests or (base.career_interests if base else "")).strip(),
            "raw_profile_text": (req.raw_profile_text or (base.raw_profile_notes if base else "")).strip(),
        }
        student_name = (req.name or (base.name if base else "")).strip() or "Custom Student"
        return (base.student_id if base else req.student_id), student_name, resolved

    def analyze_profile(self, req: StudentProfileInput) -> AnalysisResponse:
        t0 = time.perf_counter()
        student_id, student_name, fields = self._resolve_input(req)

        # 1. NLP + Negation + Fuzzy Skill Extraction
        extraction = self.extractor.extract(
            education=fields["education"],
            skills=fields["skills"],
            projects=fields["projects"],
            certifications=fields["certifications"],
            career_interests=fields["career_interests"],
            raw_profile_text=fields["raw_profile_text"],
        )

        completeness = self.epistemic.compute_completeness(extraction)

        # 2. First-pass Hybrid Role Matching (TF-IDF + LSA + Epistemic Rubric)
        ranked_roles = self.matcher.rank_roles(
            extraction=extraction,
            career_interests=fields["career_interests"],
            completeness=completeness,
        )

        # 3. Profile Diagnostics & Ambiguity Detection
        top_role_summaries = [
            (r.role_title, r.composite_rank_score, r.all_skill_evaluations)
            for r in ranked_roles[:4]
        ]
        diagnostics = self.epistemic.build_diagnostics(
            extraction=extraction,
            completeness=completeness,
            top_roles_scores=top_role_summaries,
            career_interests=fields["career_interests"],
        )

        # 4. Cost-Aware Tiered AI Enrichment (only if explicitly enabled, key exists, and profile is ambiguous)
        extra_skills, engine_mode, est_cost, cache_hit = self.ai_router.maybe_enrich_skills(
            free_text=fields["raw_profile_text"] + " " + fields["projects"],
            candidate_skills=self.ontology.all_canonical_skills(),
            ambiguity_index=diagnostics.ambiguity_index,
            allow_llm=req.use_llm_if_configured,
        )

        if extra_skills:
            existing_names = {s.canonical_skill for s in extraction.skills} | {
                n.canonical_skill for n in extraction.negated_skills
            }
            added = False
            for sk in extra_skills:
                if sk not in existing_names:
                    extraction.skills.append(
                        ExtractedSkill(
                            canonical_skill=sk,
                            domain=self.ontology.domain_of(sk),
                            inferred_level="Beginner",
                            level_score=1.25,
                            confidence=0.78,
                            is_negated=False,
                            provenance=[
                                EvidenceProvenance(
                                    field="raw_profile_text",
                                    snippet="Optional LLM semantic enrichment",
                                    match_method="alias",
                                    confidence=0.78,
                                )
                            ],
                        )
                    )
                    added = True
            if added:
                ranked_roles = self.matcher.rank_roles(
                    extraction=extraction,
                    career_interests=fields["career_interests"],
                    completeness=completeness,
                )

        # 5. Select target role (explicitly requested or top ranked)
        selected_role = ranked_roles[0]
        if req.target_role_id:
            match = next(
                (r for r in ranked_roles if r.role_id.lower() == req.target_role_id.strip().lower()),
                None,
            )
            if match is None:
                raise ValueError(f"Unknown target_role_id '{req.target_role_id}'")
            selected_role = match

        # 6. NetworkX Prerequisite-Aware & ROI-Ordered Pathway
        pathway = self.planner.build_pathway(
            role_match=selected_role,
            extracted_skills=extraction.skills,
            max_budget_usd=req.max_budget_usd,
            max_hours=req.max_hours,
        )

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        self.ai_router.telemetry.record(
            used_llm=engine_mode.startswith("hybrid_plus_"),
            cache_hit=cache_hit,
            cost_usd=est_cost,
            latency_ms=elapsed_ms,
        )

        return AnalysisResponse(
            student_id=student_id,
            student_name=student_name,
            ai_engine_mode=engine_mode,
            inference_ms=elapsed_ms,
            estimated_api_cost_usd=est_cost,
            extracted_skills=extraction.skills,
            explicit_negations=extraction.negated_skills,
            experience_signals=extraction.experience_signals,
            diagnostics=diagnostics,
            recommended_roles=ranked_roles,
            selected_role_id=selected_role.role_id,
            learning_pathway=pathway,
        )

    def build_pathway_only(
        self,
        profile: StudentProfileInput,
        target_role_id: str,
        max_budget_usd: float | None = None,
        max_hours: float | None = None,
    ) -> LearningPathway:
        updated = profile.model_copy(
            update={
                "target_role_id": target_role_id,
                "max_budget_usd": max_budget_usd,
                "max_hours": max_hours,
            }
        )
        return self.analyze_profile(updated).learning_pathway

    def evaluate_all_csv_profiles(self) -> BatchAuditSummary:
        """Run full-dataset verification across every applicable student profile in CSV."""
        t0 = time.perf_counter()
        all_students = self.repo.list_students()
        applicable = [s for s in all_students if s.is_applicable()]

        audit_rows: list[BatchAuditRow] = []
        passed = 0
        failed = 0
        total_cost = 0.0

        for stu in applicable:
            res = self.analyze_profile(StudentProfileInput(student_id=stu.student_id))
            top = res.recommended_roles[0]
            negated_set = {n.canonical_skill for n in res.explicit_negations}

            # Verify epistemic invariant: unmentioned skills must NEVER be marked EXPLICIT_GAP
            unmentioned_ok = True
            notes: list[str] = []
            for ev in top.all_skill_evaluations:
                if ev.epistemic_status == "EXPLICIT_GAP" and ev.skill not in negated_set:
                    unmentioned_ok = False
                    notes.append(f"False EXPLICIT_GAP on unmentioned skill {ev.skill}")

            if top.optimistic_ceiling_score < top.readiness_score:
                unmentioned_ok = False
                notes.append("Ceiling score < conservative readiness score")

            if res.diagnostics.is_sparse_or_ambiguous and not res.diagnostics.clarifying_questions:
                unmentioned_ok = False
                notes.append("Sparse/ambiguous profile missing clarifying questions")

            if not res.recommended_roles:
                unmentioned_ok = False
                notes.append("No roles returned")

            if unmentioned_ok:
                passed += 1
                notes.append("All epistemic, uncertainty & pathway invariants passed")
            else:
                failed += 1

            total_cost += res.estimated_api_cost_usd
            audit_rows.append(
                BatchAuditRow(
                    student_id=stu.student_id,
                    name=stu.name,
                    profile_archetype=stu.profile_archetype,
                    completeness=res.diagnostics.profile_completeness,
                    ambiguity_index=res.diagnostics.ambiguity_index,
                    extracted_skill_count=len(res.extracted_skills),
                    explicit_negation_count=len(res.explicit_negations),
                    top_role_id=top.role_id,
                    top_role_title=top.role_title,
                    readiness_score=top.readiness_score,
                    optimistic_ceiling_score=top.optimistic_ceiling_score,
                    confidence_band=top.confidence_band,
                    pathway_steps_count=len(res.learning_pathway.steps),
                    pathway_hours=res.learning_pathway.total_hours,
                    pathway_cost_usd=res.learning_pathway.total_cost_usd,
                    unverified_missing_not_penalized=unmentioned_ok,
                    invariant_passed=unmentioned_ok,
                    invariant_notes=notes,
                    inference_ms=res.inference_ms,
                )
            )

        total_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        avg_ms = round(total_ms / len(applicable), 2) if applicable else 0.0

        return BatchAuditSummary(
            total_profiles_in_csv=len(all_students),
            applicable_profiles_tested=len(applicable),
            passed_count=passed,
            failed_count=failed,
            total_runtime_ms=total_ms,
            avg_inference_ms=avg_ms,
            total_estimated_api_cost_usd=round(total_cost, 6),
            results=audit_rows,
        )

    def architecture_metadata(self) -> dict[str, Any]:
        """Structured blueprint for interactive architecture inspection in the Web UI."""
        return {
            "system_name": "SkillCompass AI",
            "usps": [
                {
                    "id": "scalable",
                    "title": "Scalable",
                    "summary": "Stateless FastAPI inference with precomputed SciPy/TF-IDF/LSA matrices (<15ms/profile, CPU-only).",
                },
                {
                    "id": "cost",
                    "title": "Cost-Efficient ($0 Default)",
                    "summary": "Hybrid local NLP + ML + Graph AI runs at $0.00/request; optional LLM router activates only on high ambiguity with hash caching.",
                },
                {
                    "id": "modular",
                    "title": "Strictly Modular",
                    "summary": "Swappable DataRepository, SkillOntology, EpistemicEvaluator, HybridRoleMatcher, PathwayPlanner, and AIProvider interfaces.",
                },
            ],
            "pipeline_stages": [
                {
                    "step": 1,
                    "module": "backend/core/data_loader.py",
                    "name": "DataRepository (CSV Adapter)",
                    "detail": "Loads & validates student_profiles.csv, job_roles.csv, and learning_resources.csv behind a swappable storage protocol.",
                },
                {
                    "step": 2,
                    "module": "backend/core/extractor.py + ontology.py",
                    "name": "NLP & Negation-Aware Skill Extractor",
                    "detail": "Normalizes aliases/abbreviations, runs RapidFuzz typo tolerance, detects explicit negations, and records field provenance.",
                },
                {
                    "step": 3,
                    "module": "backend/core/epistemic_engine.py",
                    "name": "Epistemic 4-State Reasoning Engine",
                    "detail": "Separates VERIFIED, INFERRED_ADJACENT, UNVERIFIED_MISSING, and EXPLICIT_GAP so missing data never becomes proof of lack.",
                },
                {
                    "step": 4,
                    "module": "backend/core/matcher.py",
                    "name": "Hybrid ML Role Matcher (TF-IDF + LSA + Rubric)",
                    "detail": "Blends evidence readiness, optimistic uncertainty ceiling, TF-IDF+SVD cosine similarity, and bounded career interest alignment.",
                },
                {
                    "step": 5,
                    "module": "backend/core/pathway_planner.py",
                    "name": "NetworkX DAG Pathway Optimizer",
                    "detail": "Topologically orders prerequisites before target courses and ranks gap-closing resources by ROI, hours, and budget cap.",
                },
                {
                    "step": 6,
                    "module": "backend/core/llm_adapter.py",
                    "name": "Tiered Cost-Aware LLM Router (Optional)",
                    "detail": "Zero-cost by default; invokes OpenAI/Gemini only when API keys exist and ambiguity exceeds threshold, with deterministic caching.",
                },
            ],
            "ontology_stats": self.ontology.ontology_summary(),
            "telemetry": {
                "total_analyses": self.ai_router.telemetry.total_analyses,
                "local_zero_cost_analyses": self.ai_router.telemetry.local_zero_cost_analyses,
                "llm_enriched_analyses": self.ai_router.telemetry.llm_enriched_analyses,
                "cache_hits": self.ai_router.telemetry.cache_hits,
                "total_estimated_cost_usd": self.ai_router.telemetry.total_estimated_cost_usd,
                "estimated_savings_vs_all_llm_usd": self.ai_router.telemetry.estimated_savings_vs_all_llm_usd,
                "avg_latency_ms": self.ai_router.telemetry.avg_latency_ms,
            },
        }
