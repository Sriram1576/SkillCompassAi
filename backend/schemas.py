"""Typed Pydantic contracts for the SkillCompass AI pipeline and API."""

from __future__ import annotations

from typing import Literal, Optional, Union

from pydantic import BaseModel, Field

EpistemicStatus = Literal[
    "VERIFIED",
    "INFERRED_ADJACENT",
    "UNVERIFIED_MISSING",
    "EXPLICIT_GAP",
]
SkillLevel = Literal["Beginner", "Intermediate", "Advanced"]
ConfidenceBand = Literal["High", "Moderate", "Exploratory / Low Evidence"]
PriorityTier = Literal[
    "P1: Critical Foundation",
    "P2: Core Required Gap",
    "P3: Verify / Level-Up",
    "P4: Preferred Accelerator",
]


class StudentProfileInput(BaseModel):
    """Unified input accepting structured fields, natural language, or CSV student_id."""

    student_id: Optional[str] = Field(default=None, description="Lookup an existing CSV student profile")
    name: Optional[str] = Field(default=None, description="Student display name")
    education: Optional[str] = Field(default="", description="Degree, branch, year, or coursework")
    skills: Optional[Union[str, list[str]]] = Field(
        default="", description="Comma/semicolon separated skills or list of skill names"
    )
    projects: Optional[str] = Field(default="", description="Descriptions of academic/personal projects")
    certifications: Optional[str] = Field(default="", description="Completed or in-progress certifications")
    career_interests: Optional[str] = Field(default="", description="Stated career goals or tracks")
    raw_profile_text: Optional[str] = Field(
        default="", description="Unstructured normal-language resume snippet or bio"
    )
    target_role_id: Optional[str] = Field(
        default=None, description="Optional target role_id for gap & pathway focus"
    )
    max_budget_usd: Optional[float] = Field(
        default=None, ge=0, description="Optional cost cap for pathway planning"
    )
    max_hours: Optional[float] = Field(
        default=None, gt=0, description="Optional total time budget in hours"
    )
    use_llm_if_configured: bool = Field(
        default=False, description="Allow optional external LLM refinement when API keys are configured"
    )


class EvidenceProvenance(BaseModel):
    """Exact citation linking an extracted skill back to profile evidence."""

    field: str
    snippet: str
    match_method: Literal["exact", "alias", "fuzzy", "inferred_from_adjacent", "negation_detected"]
    confidence: float = Field(ge=0.0, le=1.0)


class ExtractedSkill(BaseModel):
    """Normalized canonical skill extracted from structured or free-text profile input."""

    canonical_skill: str
    domain: str
    inferred_level: SkillLevel
    level_score: float = Field(ge=0.0, le=3.0)
    confidence: float = Field(ge=0.0, le=1.0)
    is_negated: bool = False
    provenance: list[EvidenceProvenance] = Field(default_factory=list)


class SkillRequirementEvaluation(BaseModel):
    """Epistemic assessment of one role skill against a student's available evidence."""

    skill: str
    importance: Literal["required", "preferred"]
    target_level: SkillLevel
    epistemic_status: EpistemicStatus
    student_level: Optional[SkillLevel] = None
    coverage_score: float = Field(ge=0.0, le=1.0)
    uncertainty_upside: float = Field(ge=0.0, le=1.0)
    explanation: str
    evidence_citations: list[EvidenceProvenance] = Field(default_factory=list)


class RoleMatchResult(BaseModel):
    """Ranked career role recommendation with evidence & epistemic confidence bounds."""

    role_id: str
    role_title: str
    domain: str
    experience_level: str
    readiness_score: float = Field(ge=0.0, le=100.0)
    optimistic_ceiling_score: float = Field(ge=0.0, le=100.0)
    semantic_similarity_score: float = Field(ge=0.0, le=100.0)
    interest_alignment_score: float = Field(ge=0.0, le=100.0)
    composite_rank_score: float = Field(ge=0.0, le=100.0)
    confidence_band: ConfidenceBand
    required_verified_count: int
    required_inferred_count: int
    required_unverified_missing_count: int
    required_explicit_gap_count: int
    total_required: int
    strengths_summary: list[str]
    gaps_and_uncertainties: list[SkillRequirementEvaluation]
    all_skill_evaluations: list[SkillRequirementEvaluation]
    rationale: str


class PathwayStep(BaseModel):
    """Single prioritized learning resource inside a prerequisite-aware pathway."""

    step_order: int
    resource_id: str
    title: str
    provider: str
    resource_type: str
    target_skill: str
    secondary_skills: list[str]
    level: SkillLevel
    prerequisites: list[str]
    prerequisites_satisfied: bool
    estimated_hours: float
    cost_usd: float
    priority_tier: PriorityTier
    roi_score: float
    why_prioritized: str
    url: str


class LearningPathway(BaseModel):
    """Ordered learning roadmap tailored to verified gaps, prerequisites, time & cost."""

    target_role_id: str
    target_role_title: str
    total_hours: float
    total_cost_usd: float
    steps: list[PathwayStep]
    unaddressed_skills: list[str]
    clarify_before_investing: list[str]


class ProfileDiagnostics(BaseModel):
    """Meta-assessment of profile completeness, ambiguity, and clarifying prompts."""

    profile_completeness: float = Field(ge=0.0, le=100.0)
    ambiguity_index: float = Field(ge=0.0, le=100.0)
    is_sparse_or_ambiguous: bool
    uncertainty_notice: Optional[str] = None
    clarifying_questions: list[str] = Field(default_factory=list)


class AnalysisResponse(BaseModel):
    """Full explainable AI output for a single student profile."""

    student_id: Optional[str] = None
    student_name: str
    ai_engine_mode: str
    inference_ms: float
    estimated_api_cost_usd: float
    extracted_skills: list[ExtractedSkill]
    explicit_negations: list[ExtractedSkill]
    experience_signals: list[str]
    diagnostics: ProfileDiagnostics
    recommended_roles: list[RoleMatchResult]
    selected_role_id: str
    learning_pathway: LearningPathway


class PathwayRequest(BaseModel):
    """Request payload for recomputing a pathway against a chosen target role and constraints."""

    profile: StudentProfileInput
    target_role_id: str
    max_budget_usd: Optional[float] = Field(default=None, ge=0)
    max_hours: Optional[float] = Field(default=None, gt=0)


class BatchAuditRow(BaseModel):
    """Summary audit record for testing one applicable student profile from CSV."""

    student_id: str
    name: str
    profile_archetype: str
    completeness: float
    ambiguity_index: float
    extracted_skill_count: int
    explicit_negation_count: int
    top_role_id: str
    top_role_title: str
    readiness_score: float
    optimistic_ceiling_score: float
    confidence_band: ConfidenceBand
    pathway_steps_count: int
    pathway_hours: float
    pathway_cost_usd: float
    unverified_missing_not_penalized: bool
    invariant_passed: bool
    invariant_notes: list[str]
    inference_ms: float


class BatchAuditSummary(BaseModel):
    """Aggregate report across every applicable student profile in data/student_profiles.csv."""

    total_profiles_in_csv: int
    applicable_profiles_tested: int
    passed_count: int
    failed_count: int
    total_runtime_ms: float
    avg_inference_ms: float
    total_estimated_api_cost_usd: float
    results: list[BatchAuditRow]


class CSVUploadRequest(BaseModel):
    """Upload raw CSV content to replace or append to students, roles, or resources."""

    dataset_type: Literal["students", "roles", "resources"]
    mode: Literal["replace", "append"] = "append"
    csv_content: str = Field(min_length=1, description="UTF-8 CSV file contents")


class AddStudentRequest(BaseModel):
    """Create and persist a new student profile row into data/student_profiles.csv."""

    student_id: Optional[str] = None
    name: str = Field(min_length=1)
    education: str = ""
    skills: str = ""
    projects: str = ""
    certifications: str = ""
    career_interests: str = ""
    raw_profile_notes: str = ""
    profile_archetype: str = "custom_added"
