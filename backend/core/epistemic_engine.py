"""Epistemic 4-State Reasoning Engine.

Core guarantee: Missing information in a student profile is NEVER treated as proof
that the student lacks a skill. Unmentioned skills are separated into
`UNVERIFIED_MISSING` (with epistemic uncertainty upside) vs `EXPLICIT_GAP`
(explicitly negated or confirmed beginner exposure below target).
"""

from __future__ import annotations

from dataclasses import dataclass

from backend.core.data_loader import JobRoleRecord, SkillRequirement
from backend.core.extractor import ExtractionResult
from backend.core.ontology import ONTOLOGY, SkillOntology
from backend.schemas import (
    EvidenceProvenance,
    ExtractedSkill,
    ProfileDiagnostics,
    SkillLevel,
    SkillRequirementEvaluation,
)

LEVEL_VALUE: dict[SkillLevel, float] = {
    "Beginner": 1.0,
    "Intermediate": 2.0,
    "Advanced": 3.0,
}


@dataclass
class RoleEpistemicAssessment:
    evaluations: list[SkillRequirementEvaluation]
    readiness_score: float
    optimistic_ceiling_score: float
    required_verified_count: int
    required_inferred_count: int
    required_unverified_missing_count: int
    required_explicit_gap_count: int
    total_required: int
    strengths_summary: list[str]


class EpistemicEvaluator:
    """Evaluates extracted student evidence against role requirements without missing-info bias."""

    def __init__(self, ontology: SkillOntology = ONTOLOGY) -> None:
        self.ontology = ontology

    def compute_completeness(self, extraction: ExtractionResult) -> float:
        """Estimate evidence richness (0..100) prioritizing concrete skills, projects & certs."""
        wc = extraction.field_word_counts
        score = 0.0
        if wc.get("education", 0) >= 2:
            score += 12.0
        if wc.get("skills", 0) >= 1:
            score += min(16.0, 5.0 + len([s for s in extraction.skills if any(p.field == "skills" for p in s.provenance)]) * 2.5)
        project_skills = [s for s in extraction.skills if any(p.field == "projects" for p in s.provenance)]
        if wc.get("projects", 0) >= 4:
            proj_base = 8.0 if project_skills else 4.0
            score += min(28.0, proj_base + len(project_skills) * 4.5 + min(8.0, wc["projects"] * 0.3))
        if wc.get("certifications", 0) >= 2:
            score += 12.0
        # Weighted skill evidence depth
        skill_depth_pts = sum(min(5.0, s.level_score * 2.2) for s in extraction.skills)
        score += min(32.0, skill_depth_pts)
        return round(min(100.0, score), 1)

    def evaluate_role(
        self,
        extraction: ExtractionResult,
        role: JobRoleRecord,
        profile_completeness: float,
    ) -> RoleEpistemicAssessment:
        positive_by_skill: dict[str, ExtractedSkill] = {
            s.canonical_skill: s for s in extraction.skills
        }
        negated_by_skill: dict[str, ExtractedSkill] = {
            s.canonical_skill: s for s in extraction.negated_skills
        }

        all_reqs: list[SkillRequirement] = list(role.required_skills) + list(role.preferred_skills)
        evaluations: list[SkillRequirementEvaluation] = []
        strengths: list[str] = []

        weighted_observed = 0.0
        weighted_upside = 0.0
        total_weight = 0.0

        req_verified = 0
        req_inferred = 0
        req_unverified = 0
        req_explicit_gap = 0

        # Lower completeness -> larger epistemic uncertainty upside on unmentioned skills
        sparsity_factor = max(0.22, min(0.60, 0.62 - (profile_completeness / 100.0) * 0.40))

        for req in all_reqs:
            weight = 2.0 if req.importance == "required" else 1.0
            total_weight += weight
            target_val = LEVEL_VALUE[req.target_level]

            # Case 1: Explicit Negation detected in student text
            if req.skill in negated_by_skill:
                neg = negated_by_skill[req.skill]
                if req.importance == "required":
                    req_explicit_gap += 1
                evaluations.append(
                    SkillRequirementEvaluation(
                        skill=req.skill,
                        importance=req.importance,  # type: ignore[arg-type]
                        target_level=req.target_level,
                        epistemic_status="EXPLICIT_GAP",
                        student_level=None,
                        coverage_score=0.0,
                        uncertainty_upside=0.0,
                        explanation=(
                            f"Confirmed gap: student explicitly indicated no prior experience with {req.skill}."
                        ),
                        evidence_citations=neg.provenance,
                    )
                )
                continue

            # Case 2: Direct Verified Evidence
            if req.skill in positive_by_skill:
                match = positive_by_skill[req.skill]
                ratio = min(1.0, match.level_score / target_val)
                # Weak beginner signal on Intermediate/Advanced target gets partial credit + level-up note
                if match.level_score < 1.15 and target_val >= 2.0:
                    coverage = round(max(0.32, ratio * 0.85), 2)
                    status_note = (
                        f"Early/Beginner exposure detected ({match.inferred_level} vs target {req.target_level}); "
                        f"needs deeper applied practice."
                    )
                else:
                    coverage = round(max(0.55, ratio), 2)
                    status_note = (
                        f"Verified evidence at {match.inferred_level} level (target: {req.target_level})."
                    )

                if req.importance == "required":
                    req_verified += 1
                if coverage >= 0.7:
                    sources = ", ".join(sorted({p.field for p in match.provenance}))
                    strengths.append(f"{req.skill} ({match.inferred_level}, via {sources})")

                weighted_observed += weight * coverage
                evaluations.append(
                    SkillRequirementEvaluation(
                        skill=req.skill,
                        importance=req.importance,  # type: ignore[arg-type]
                        target_level=req.target_level,
                        epistemic_status="VERIFIED",
                        student_level=match.inferred_level,
                        coverage_score=coverage,
                        uncertainty_upside=round(max(0.0, 1.0 - coverage) * 0.25, 2),
                        explanation=status_note,
                        evidence_citations=match.provenance,
                    )
                )
                continue

            # Case 3: Adjacent Skill Transfer in Ontology Graph (INFERRED_ADJACENT)
            supporters = self.ontology.transfer_supporters_for(req.skill)
            best_transfer: tuple[ExtractedSkill, float] | None = None
            for supporter_name, t_weight in supporters:
                if supporter_name in positive_by_skill:
                    candidate = positive_by_skill[supporter_name]
                    if best_transfer is None or (t_weight * candidate.level_score) > (
                        best_transfer[1] * best_transfer[0].level_score
                    ):
                        best_transfer = (candidate, t_weight)

            if best_transfer is not None:
                supporter_skill, t_weight = best_transfer
                inferred_cov = round(min(0.75, t_weight * min(1.0, supporter_skill.level_score / target_val) * 0.85), 2)
                upside = round(max(0.15, 0.85 - inferred_cov), 2)
                if req.importance == "required":
                    req_inferred += 1
                strengths.append(
                    f"{req.skill} (inferred via {supporter_skill.canonical_skill})"
                )
                citation = EvidenceProvenance(
                    field="ontology_transfer",
                    snippet=f"Demonstrated {supporter_skill.canonical_skill} implies working familiarity with {req.skill}",
                    match_method="inferred_from_adjacent",
                    confidence=round(t_weight * 0.85, 2),
                )
                weighted_observed += weight * inferred_cov
                weighted_upside += weight * upside
                evaluations.append(
                    SkillRequirementEvaluation(
                        skill=req.skill,
                        importance=req.importance,  # type: ignore[arg-type]
                        target_level=req.target_level,
                        epistemic_status="INFERRED_ADJACENT",
                        student_level="Beginner" if inferred_cov < 0.6 else "Intermediate",
                        coverage_score=inferred_cov,
                        uncertainty_upside=upside,
                        explanation=(
                            f"Not named directly, but partially supported by adjacent evidence in "
                            f"{supporter_skill.canonical_skill}; verify standalone depth."
                        ),
                        evidence_citations=[citation] + supporter_skill.provenance[:1],
                    )
                )
                continue

            # Case 4: UNVERIFIED_MISSING — NEVER treat absence as confirmed lack of skill!
            if req.importance == "required":
                req_unverified += 1
            weighted_upside += weight * sparsity_factor
            evaluations.append(
                SkillRequirementEvaluation(
                    skill=req.skill,
                    importance=req.importance,  # type: ignore[arg-type]
                    target_level=req.target_level,
                    epistemic_status="UNVERIFIED_MISSING",
                    student_level=None,
                    coverage_score=0.0,
                    uncertainty_upside=round(sparsity_factor, 2),
                    explanation=(
                        f"Not mentioned in profile (insufficient data — do not assume lack of {req.skill}; "
                        f"ask student to confirm prior coursework or projects)."
                    ),
                    evidence_citations=[],
                )
            )

        readiness = round((weighted_observed / total_weight) * 100.0, 1) if total_weight else 0.0
        ceiling = round(min(100.0, ((weighted_observed + weighted_upside) / total_weight) * 100.0), 1) if total_weight else 0.0

        return RoleEpistemicAssessment(
            evaluations=evaluations,
            readiness_score=readiness,
            optimistic_ceiling_score=max(readiness, ceiling),
            required_verified_count=req_verified,
            required_inferred_count=req_inferred,
            required_unverified_missing_count=req_unverified,
            required_explicit_gap_count=req_explicit_gap,
            total_required=len(role.required_skills),
            strengths_summary=strengths[:6],
        )

    def build_diagnostics(
        self,
        extraction: ExtractionResult,
        completeness: float,
        top_roles_scores: list[tuple[str, float, list[SkillRequirementEvaluation]]],
        career_interests: str,
    ) -> ProfileDiagnostics:
        """Detect ambiguity/sparsity and generate high-leverage clarifying questions."""
        ambiguity = 0.0
        if completeness < 52.0:
            ambiguity += (52.0 - completeness) * 0.85

        strong_skills = [s for s in extraction.skills if s.level_score >= 1.4]
        if len(extraction.skills) <= 3:
            ambiguity += 24.0
        elif len(strong_skills) <= 1:
            ambiguity += 20.0

        if len(top_roles_scores) >= 2:
            top_score = top_roles_scores[0][1]
            third_score = top_roles_scores[min(2, len(top_roles_scores) - 1)][1]
            if top_score < 28.0:
                ambiguity += 22.0
            spread = top_score - third_score
            if spread < 10.0:
                ambiguity += (10.0 - spread) * 2.4

        interests_lower = (career_interests or "").lower()
        track_keywords = sum(
            1
            for kw in ("backend", "frontend", "ui", "data", "ml", "ai", "cloud", "cyber", "mobile", "qa", "software")
            if kw in interests_lower
        )
        vague_interest = any(
            phrase in interests_lower
            for phrase in ("not sure", "exploring", "something in", "internship", "or ")
        )
        if track_keywords >= 2 or not interests_lower.strip() or vague_interest:
            ambiguity += 18.0

        ambiguity_index = round(min(100.0, max(0.0, ambiguity)), 1)
        is_sparse_or_ambiguous = completeness < 45.0 or ambiguity_index >= 50.0 or len(extraction.skills) <= 2

        notice: str | None = None
        if completeness < 35.0:
            notice = (
                "Profile is sparse/incomplete. Unmentioned skills are treated as 'Unverified' rather than "
                "confirmed gaps; recommendations reflect exploratory directions until clarified."
            )
        elif ambiguity_index >= 50.0:
            notice = (
                "Profile signals span multiple career tracks or have modest depth cues. "
                "Top roles are closely ranked — answer the clarifying questions below to sharpen alignment."
            )

        # Generate targeted clarifying questions prioritizing skills that differentiate top roles
        questions: list[str] = []
        skill_frequency: dict[str, int] = {}
        for _title, _score, evals in top_roles_scores[:3]:
            for ev in evals:
                if ev.epistemic_status == "UNVERIFIED_MISSING" and ev.importance == "required":
                    skill_frequency[ev.skill] = skill_frequency.get(ev.skill, 0) + 1

        # Prioritize discriminating missing skills (appearing in 1-2 of top 3 roles, or core foundations)
        discriminating = sorted(skill_frequency.items(), key=lambda kv: (-kv[1], kv[0]))
        if discriminating:
            top_unverified = [s for s, _ in discriminating[:3]]
            questions.append(
                f"Your profile does not mention {', '.join(top_unverified)} — have you encountered any of these in coursework, labs, or self-study?"
            )

        if track_keywords >= 2 or not interests_lower.strip() or "not sure" in interests_lower:
            candidate_names = " vs ".join(title for title, _, _ in top_roles_scores[:2])
            questions.append(
                f"Which day-to-day work excites you more right now: {candidate_names}?"
            )

        if not any(s for s in extraction.experience_signals if "project" in s.lower() or "research" in s.lower()):
            questions.append(
                "Can you share one small lab assignment, group project, or coding exercise you enjoyed and what tools you used?"
            )

        if not questions:
            questions.append(
                "Would you prefer prioritizing free self-paced labs or structured certification prep for your next learning sprint?"
            )

        return ProfileDiagnostics(
            profile_completeness=completeness,
            ambiguity_index=ambiguity_index,
            is_sparse_or_ambiguous=is_sparse_or_ambiguous,
            uncertainty_notice=notice,
            clarifying_questions=questions[:3],
        )
