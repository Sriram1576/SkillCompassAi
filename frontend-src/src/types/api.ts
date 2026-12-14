export type EpistemicStatus =
  | 'VERIFIED'
  | 'INFERRED_ADJACENT'
  | 'UNVERIFIED_MISSING'
  | 'EXPLICIT_GAP';

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type ConfidenceBand = 'High' | 'Moderate' | 'Exploratory / Low Evidence';
export type PriorityTier =
  | 'P1: Critical Foundation'
  | 'P2: Core Required Gap'
  | 'P3: Verify / Level-Up'
  | 'P4: Preferred Accelerator';

export interface StudentProfileInput {
  student_id?: string | null;
  name?: string | null;
  education?: string;
  skills?: string | string[];
  projects?: string;
  certifications?: string;
  career_interests?: string;
  raw_profile_text?: string;
  target_role_id?: string | null;
  max_budget_usd?: number | null;
  max_hours?: number | null;
  use_llm_if_configured?: boolean;
}

export interface EvidenceProvenance {
  field: string;
  snippet: string;
  match_method: 'exact' | 'alias' | 'fuzzy' | 'inferred_from_adjacent' | 'negation_detected';
  confidence: number;
}

export interface ExtractedSkill {
  canonical_skill: string;
  domain: string;
  inferred_level: SkillLevel;
  level_score: number;
  confidence: number;
  is_negated: boolean;
  provenance: EvidenceProvenance[];
}

export interface SkillRequirementEvaluation {
  skill: string;
  importance: 'required' | 'preferred';
  target_level: SkillLevel;
  epistemic_status: EpistemicStatus;
  student_level?: SkillLevel | null;
  coverage_score: number;
  uncertainty_upside: number;
  explanation: string;
  evidence_citations: EvidenceProvenance[];
}

export interface RoleMatchResult {
  role_id: string;
  role_title: string;
  domain: string;
  experience_level: string;
  readiness_score: number;
  optimistic_ceiling_score: number;
  semantic_similarity_score: number;
  interest_alignment_score: number;
  composite_rank_score: number;
  confidence_band: ConfidenceBand;
  required_verified_count: number;
  required_inferred_count: number;
  required_unverified_missing_count: number;
  required_explicit_gap_count: number;
  total_required: number;
  strengths_summary: string[];
  gaps_and_uncertainties: SkillRequirementEvaluation[];
  all_skill_evaluations: SkillRequirementEvaluation[];
  rationale: string;
}

export interface PathwayStep {
  step_order: number;
  resource_id: string;
  title: string;
  provider: string;
  resource_type: string;
  target_skill: string;
  secondary_skills: string[];
  level: SkillLevel;
  prerequisites: string[];
  prerequisites_satisfied: boolean;
  estimated_hours: number;
  cost_usd: number;
  priority_tier: PriorityTier;
  roi_score: number;
  why_prioritized: string;
  url: string;
}

export interface LearningPathway {
  target_role_id: string;
  target_role_title: string;
  total_hours: number;
  total_cost_usd: number;
  steps: PathwayStep[];
  unaddressed_skills: string[];
  clarify_before_investing: string[];
}

export interface ProfileDiagnostics {
  profile_completeness: number;
  ambiguity_index: number;
  is_sparse_or_ambiguous: boolean;
  uncertainty_notice?: string | null;
  clarifying_questions: string[];
}

export interface AnalysisResponse {
  student_id?: string | null;
  student_name: string;
  ai_engine_mode: string;
  inference_ms: number;
  estimated_api_cost_usd: number;
  extracted_skills: ExtractedSkill[];
  explicit_negations: ExtractedSkill[];
  experience_signals: string[];
  diagnostics: ProfileDiagnostics;
  recommended_roles: RoleMatchResult[];
  selected_role_id: string;
  learning_pathway: LearningPathway;
}

export interface PathwayRequest {
  profile: StudentProfileInput;
  target_role_id: string;
  max_budget_usd?: number | null;
  max_hours?: number | null;
}

export interface BatchAuditRow {
  student_id: string;
  name: string;
  profile_archetype: string;
  completeness: number;
  ambiguity_index: number;
  extracted_skill_count: number;
  explicit_negation_count: number;
  top_role_id: string;
  top_role_title: string;
  readiness_score: number;
  optimistic_ceiling_score: number;
  confidence_band: ConfidenceBand;
  pathway_steps_count: number;
  pathway_hours: number;
  pathway_cost_usd: number;
  unverified_missing_not_penalized: boolean;
  invariant_passed: boolean;
  invariant_notes: string[];
  inference_ms: number;
}

export interface BatchAuditSummary {
  total_profiles_in_csv: number;
  applicable_profiles_tested: number;
  passed_count: number;
  failed_count: number;
  total_runtime_ms: number;
  avg_inference_ms: number;
  total_estimated_api_cost_usd: number;
  results: BatchAuditRow[];
}

export interface DatasetStudent {
  student_id: string;
  name: string;
  education: string;
  skills: string;
  projects: string;
  certifications: string;
  career_interests: string;
  raw_profile_notes: string;
  profile_archetype: string;
}

export interface DatasetRoleSkill {
  skill: string;
  target_level: SkillLevel;
  importance?: string;
}

export interface DatasetRole {
  role_id: string;
  role_title: string;
  domain: string;
  experience_level: string;
  description: string;
  required_skills: DatasetRoleSkill[];
  preferred_skills: DatasetRoleSkill[];
  key_responsibilities: string;
}

export interface DatasetResource {
  resource_id: string;
  title: string;
  provider: string;
  resource_type: string;
  target_skill: string;
  secondary_skills: string[];
  level: SkillLevel;
  prerequisites: string[];
  estimated_hours: number;
  cost_usd: number;
  url: string;
  description: string;
}

export interface DatasetsResponse {
  students: DatasetStudent[];
  roles: DatasetRole[];
  resources: DatasetResource[];
  canonical_skills: string[];
}

export interface ArchitectureStage {
  step: number;
  module: string;
  name: string;
  detail: string;
}

export interface ArchitectureUsp {
  id: string;
  title: string;
  summary: string;
}

export interface TelemetryStats {
  total_analyses: number;
  local_zero_cost_analyses: number;
  llm_enriched_analyses: number;
  cache_hits: number;
  total_estimated_cost_usd: number;
  estimated_savings_vs_all_llm_usd: number;
  avg_latency_ms: number;
}

export interface ArchitectureResponse {
  system_name: string;
  usps: ArchitectureUsp[];
  pipeline_stages: ArchitectureStage[];
  ontology_stats: {
    canonical_skills: number;
    aliases_registered: number;
    prerequisite_edges: number;
    adjacent_transfer_edges: number;
  };
  telemetry: TelemetryStats;
}

export type DatasetKind = 'students' | 'roles' | 'resources';
export type UploadMode = 'append' | 'replace';

export interface CSVUploadRequest {
  dataset_type: DatasetKind;
  mode: UploadMode;
  csv_content: string;
}

export interface CSVUploadResponse {
  status: string;
  dataset_type: DatasetKind;
  mode: UploadMode;
  rows_processed: number;
  counts: Record<string, number>;
}

export interface AddStudentRequest {
  student_id?: string | null;
  name: string;
  education?: string;
  skills?: string;
  projects?: string;
  certifications?: string;
  career_interests?: string;
  raw_profile_notes?: string;
  profile_archetype?: string;
}

export interface AddStudentResponse {
  status: string;
  student: DatasetStudent;
  counts: Record<string, number>;
}
