"""Hybrid ML Role Matcher combining TF-IDF + TruncatedSVD LSA with Epistemic Evidence Scoring."""

from __future__ import annotations

import numpy as np
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from backend.config import CONFIG
from backend.core.data_loader import JobRoleRecord
from backend.core.epistemic_engine import EpistemicEvaluator
from backend.core.extractor import ExtractionResult
from backend.schemas import ConfidenceBand, RoleMatchResult


class HybridRoleMatcher:
    """Stateless-inference, pre-indexed ML + Epistemic role recommendation engine."""

    def __init__(
        self,
        roles: list[JobRoleRecord],
        epistemic: EpistemicEvaluator | None = None,
    ) -> None:
        self.epistemic = epistemic or EpistemicEvaluator()
        self.roles: list[JobRoleRecord] = []
        self.vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            stop_words="english",
            sublinear_tf=True,
            min_df=1,
        )
        self.svd: TruncatedSVD | None = None
        self.role_tfidf = None
        self.role_lsa = None
        self.fit(roles)

    def fit(self, roles: list[JobRoleRecord]) -> None:
        """Precompute TF-IDF and LSA embeddings for all job roles."""
        self.roles = list(roles)
        if not self.roles:
            self.role_tfidf = None
            self.role_lsa = None
            return

        corpus = [r.full_corpus_text() for r in self.roles]
        self.role_tfidf = self.vectorizer.fit_transform(corpus)
        n_features = self.role_tfidf.shape[1]
        n_components = min(6, max(2, len(self.roles) // 2), max(1, n_features - 1))
        if n_components >= 2:
            self.svd = TruncatedSVD(n_components=n_components, random_state=42)
            self.role_lsa = self.svd.fit_transform(self.role_tfidf)
        else:
            self.svd = None
            self.role_lsa = None

    def rank_roles(
        self,
        extraction: ExtractionResult,
        career_interests: str,
        completeness: float,
    ) -> list[RoleMatchResult]:
        if not self.roles:
            return []

        # 1. Semantic similarity via TF-IDF + LSA blend (guard against OOV/sparse SVD noise)
        profile_doc = extraction.combined_text.strip() or "student exploring software technology"
        query_tfidf = self.vectorizer.transform([profile_doc])
        tfidf_sims = cosine_similarity(query_tfidf, self.role_tfidf)[0]

        if self.svd is not None and self.role_lsa is not None and query_tfidf.nnz >= 2:
            query_lsa = self.svd.transform(query_tfidf)
            lsa_sims = np.clip(cosine_similarity(query_lsa, self.role_lsa)[0], 0.0, 1.0)
            semantic_scores = 0.75 * tfidf_sims + 0.25 * lsa_sims
        else:
            semantic_scores = tfidf_sims

        # 2. Soft interest alignment (bounded to avoid inflating unsupported roles)
        interest_doc = (career_interests or "").strip()
        if interest_doc:
            int_tfidf = self.vectorizer.transform([interest_doc])
            interest_sims = cosine_similarity(int_tfidf, self.role_tfidf)[0]
        else:
            interest_sims = np.zeros(len(self.roles), dtype=float)

        results: list[RoleMatchResult] = []
        for idx, role in enumerate(self.roles):
            epi = self.epistemic.evaluate_role(extraction, role, completeness)
            sem_pct = round(float(np.clip(semantic_scores[idx] * 100.0 * 1.45, 0.0, 100.0)), 1)
            int_pct = round(float(np.clip(interest_sims[idx] * 100.0 * 1.65, 0.0, 100.0)), 1)

            # Interest cannot overpower missing/zero technical evidence
            effective_interest = int_pct if (epi.readiness_score > 10.0 or sem_pct > 15.0) else int_pct * 0.35

            # Foundational entry tracks get a tiny tie-breaker ONLY when technical readiness is near zero
            broad_entry_bonus = (
                2.5
                if epi.readiness_score < 12.0
                and role.role_id in ("ROLE-01", "ROLE-02", "ROLE-03", "ROLE-10")
                else 0.0
            )

            composite = round(
                min(
                    100.0,
                    CONFIG.weight_evidence_coverage * epi.readiness_score
                    + CONFIG.weight_semantic_similarity * sem_pct
                    + CONFIG.weight_interest_alignment * effective_interest
                    + broad_entry_bonus,
                ),
                1,
            )

            # Confidence band reflects both readiness AND evidence density
            req_supported = epi.required_verified_count + epi.required_inferred_count
            req_ratio = (req_supported / epi.total_required) if epi.total_required else 0.0
            if epi.readiness_score >= 62.0 and req_ratio >= 0.60 and completeness >= 40.0:
                band: ConfidenceBand = "High"
            elif epi.readiness_score >= 34.0 or (req_supported >= 2 and sem_pct >= 22.0):
                band = "Moderate"
            else:
                band = "Exploratory / Low Evidence"

            gaps_and_uncertainties = [
                ev for ev in epi.evaluations
                if ev.epistemic_status in ("EXPLICIT_GAP", "UNVERIFIED_MISSING", "INFERRED_ADJACENT")
                or ev.coverage_score < 0.75
            ]

            rationale = self._build_rationale(role, epi, sem_pct, int_pct, band)
            results.append(
                RoleMatchResult(
                    role_id=role.role_id,
                    role_title=role.role_title,
                    domain=role.domain,
                    experience_level=role.experience_level,
                    readiness_score=epi.readiness_score,
                    optimistic_ceiling_score=epi.optimistic_ceiling_score,
                    semantic_similarity_score=sem_pct,
                    interest_alignment_score=int_pct,
                    composite_rank_score=composite,
                    confidence_band=band,
                    required_verified_count=epi.required_verified_count,
                    required_inferred_count=epi.required_inferred_count,
                    required_unverified_missing_count=epi.required_unverified_missing_count,
                    required_explicit_gap_count=epi.required_explicit_gap_count,
                    total_required=epi.total_required,
                    strengths_summary=epi.strengths_summary,
                    gaps_and_uncertainties=gaps_and_uncertainties,
                    all_skill_evaluations=epi.evaluations,
                    rationale=rationale,
                )
            )

        results.sort(
            key=lambda r: (
                r.composite_rank_score,
                r.readiness_score,
                r.required_verified_count,
                -r.required_explicit_gap_count,
            ),
            reverse=True,
        )
        return results

    def _build_rationale(
        self,
        role: JobRoleRecord,
        epi,
        sem_pct: float,
        int_pct: float,
        band: ConfidenceBand,
    ) -> str:
        parts = [
            f"{epi.required_verified_count}/{epi.total_required} required skills directly verified"
        ]
        if epi.required_inferred_count:
            parts.append(f"{epi.required_inferred_count} inferred from adjacent skills")
        if epi.required_unverified_missing_count:
            parts.append(
                f"{epi.required_unverified_missing_count} unmentioned (held as unverified rather than penalized)"
            )
        if epi.required_explicit_gap_count:
            parts.append(f"{epi.required_explicit_gap_count} confirmed explicit gap(s)")
        parts.append(f"semantic alignment {sem_pct}%")
        if int_pct >= 20.0:
            parts.append(f"career interest fit {int_pct}%")
        return f"[{band}] " + "; ".join(parts) + "."
