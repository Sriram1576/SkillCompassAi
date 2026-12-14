"""Hybrid NLP Skill & Experience Extractor with Alias Normalization, Fuzzy Match & Negation Guard."""

from __future__ import annotations

import re
from dataclasses import dataclass

from rapidfuzz import fuzz

from backend.core.ontology import ONTOLOGY, SkillOntology
from backend.schemas import EvidenceProvenance, ExtractedSkill, SkillLevel

# Phrases indicating the student explicitly lacks or has not tried a skill
NEGATION_REGEX = re.compile(
    r"\b(?:never\s+(?:worked\s+with|used|touched|tried|learned)|"
    r"no\s+(?:prior\s+)?(?:experience|exposure|knowledge)\s+(?:in|with|of)?|"
    r"zero\s+[a-z0-9\s\+\.#\-]{0,25}experience|"
    r"don'?t\s+know|do\s+not\s+know|haven'?t\s+(?:used|learned|worked\s+with)|"
    r"not\s+familiar\s+with|lack(?:ing)?\s+experience\s+in|"
    r"unfamiliar\s+with)\b",
    re.IGNORECASE,
)

# Phrases indicating aspirational intent rather than verified skill experience
ASPIRATION_REGEX = re.compile(
    r"\b(?:want\s+to\s+(?:become|be|learn|explore|get\s+into)|"
    r"still\s+deciding\s+between|deciding\s+between|"
    r"interested\s+in\s+becoming|looking\s+for\s+(?:an?\s+)?(?:internship|role|job)|"
    r"exploring\s+(?:options|next)|goal\s+is\s+to)\b",
    re.IGNORECASE,
)

# Phrases indicating weak/introductory exposure (not full intermediate proficiency)
WEAK_EXPOSURE_REGEX = re.compile(
    r"\b(?:watched\s+\d+\s+.*videos|basic\s+|intro(?:ductory)?\s+|beginner\s+|"
    r"exploring\s+|prep(?:aring)?|in\s+progress|just\s+started|simple\s+)\b",
    re.IGNORECASE,
)

# Phrases indicating deeper applied competence
STRONG_EVIDENCE_REGEX = re.compile(
    r"\b(?:built|developed|designed|deployed|published|containerized|automated|"
    r"architected|trained|audited|analyzed|implemented|multi-tenant|production|"
    r"well|strong|proficient|comfortable)\b",
    re.IGNORECASE,
)

# Very short aliases that must ONLY match as standalone whole words (avoid substring false positives)
STRICT_WORD_ALIASES = {"c", "py", "js", "ts", "tf", "ml", "ai", "sh", "ux", "ui", "sql", "git", "aws", "s3", "rag", "llm", "nlp", "oop", "ood", "dsa", "iam", "xss"}


@dataclass
class ExtractionResult:
    skills: list[ExtractedSkill]
    negated_skills: list[ExtractedSkill]
    experience_signals: list[str]
    combined_text: str
    field_word_counts: dict[str, int]


def _score_to_level(score: float) -> SkillLevel:
    if score >= 2.45:
        return "Advanced"
    if score >= 1.55:
        return "Intermediate"
    return "Beginner"


class HybridSkillExtractor:
    """Extracts canonical skills, negation statements, and evidence provenance from structured or free text."""

    def __init__(self, ontology: SkillOntology = ONTOLOGY) -> None:
        self.ontology = ontology
        # Precompile longest-first regex patterns for exact/alias matches
        sorted_aliases = sorted(self.ontology.alias_to_canonical.keys(), key=len, reverse=True)
        self._alias_patterns: list[tuple[str, str, re.Pattern[str]]] = []
        for alias in sorted_aliases:
            canonical = self.ontology.alias_to_canonical[alias]
            escaped = re.escape(alias)
            if alias in STRICT_WORD_ALIASES or len(alias) <= 3:
                pattern = re.compile(rf"(?<![A-Za-z0-9_]){escaped}(?![A-Za-z0-9_])", re.IGNORECASE)
            else:
                pattern = re.compile(rf"(?<![A-Za-z0-9_]){escaped}(?![A-Za-z0-9_])", re.IGNORECASE)
            self._alias_patterns.append((alias, canonical, pattern))

    def extract(
        self,
        *,
        education: str = "",
        skills: str | list[str] = "",
        projects: str = "",
        certifications: str = "",
        career_interests: str = "",
        raw_profile_text: str = "",
    ) -> ExtractionResult:
        skills_text = "; ".join(skills) if isinstance(skills, list) else (skills or "")

        field_map: list[tuple[str, str]] = [
            ("skills", skills_text),
            ("projects", projects or ""),
            ("certifications", certifications or ""),
            ("education", education or ""),
            ("raw_profile_text", raw_profile_text or ""),
        ]
        # Note: career_interests are deliberately NOT treated as verified skill evidence!
        # Saying "Want to become a Cloud Architect or AI Researcher" is an interest, NOT proof of Cloud/AI skill!

        positive_evidence: dict[str, list[tuple[EvidenceProvenance, float]]] = {}
        negated_evidence: dict[str, list[EvidenceProvenance]] = {}
        field_word_counts: dict[str, int] = {}

        for field_name, text in field_map:
            cleaned = text.strip()
            field_word_counts[field_name] = len(cleaned.split()) if cleaned else 0
            if not cleaned:
                continue

            clauses = self._split_into_clauses(cleaned)
            for clause in clauses:
                if field_name == "raw_profile_text" and ASPIRATION_REGEX.search(clause):
                    # Aspirational phrases ("want to become AI Researcher") are career intent, not proven skill
                    continue
                neg_match = NEGATION_REGEX.search(clause)
                if neg_match:
                    # Split at negation boundary so pre-negation text isn't invalidated if present
                    neg_span_start = neg_match.start()
                    pre_clause = clause[:neg_span_start].strip()
                    neg_clause = clause[neg_span_start:].strip()
                    if pre_clause:
                        self._extract_positive_clause(field_name, pre_clause, positive_evidence)
                    self._extract_negated_clause(field_name, neg_clause, negated_evidence)
                else:
                    self._extract_positive_clause(field_name, clause, positive_evidence)

        # Resolve final positive skills (exclude skills explicitly negated unless concrete project contradicts? Keep explicit negation prominent!)
        extracted: list[ExtractedSkill] = []
        for canonical, hits in positive_evidence.items():
            # Deduplicate provenance entries while preserving distinct snippets
            seen_keys: set[tuple[str, str]] = set()
            provs: list[EvidenceProvenance] = []
            max_conf = 0.0
            level_scores: list[float] = []
            for prov, lvl in hits:
                key = (prov.field, prov.snippet)
                if key not in seen_keys:
                    seen_keys.add(key)
                    provs.append(prov)
                max_conf = max(max_conf, prov.confidence)
                level_scores.append(lvl)

            # Aggregate level: multi-field backing (e.g. skills + projects + certs) lifts score
            distinct_fields = {p.field for p in provs}
            base_score = max(level_scores)
            if len(distinct_fields) >= 2 and base_score >= 1.5:
                base_score = min(3.0, base_score + 0.35)
            if len(provs) >= 3 and "projects" in distinct_fields:
                base_score = min(3.0, base_score + 0.25)

            extracted.append(
                ExtractedSkill(
                    canonical_skill=canonical,
                    domain=self.ontology.domain_of(canonical),
                    inferred_level=_score_to_level(base_score),
                    level_score=round(min(3.0, max(0.5, base_score)), 2),
                    confidence=round(min(0.99, max_conf), 2),
                    is_negated=False,
                    provenance=provs,
                )
            )

        extracted.sort(key=lambda s: (s.level_score, s.confidence), reverse=True)

        negated_list: list[ExtractedSkill] = []
        for canonical, provs in negated_evidence.items():
            # If the student explicitly stated zero/never experience, record it cleanly
            negated_list.append(
                ExtractedSkill(
                    canonical_skill=canonical,
                    domain=self.ontology.domain_of(canonical),
                    inferred_level="Beginner",
                    level_score=0.0,
                    confidence=0.92,
                    is_negated=True,
                    provenance=provs,
                )
            )

        # Remove explicitly negated skills from positive list if they only appeared weakly
        negated_names = {n.canonical_skill for n in negated_list}
        extracted = [s for s in extracted if s.canonical_skill not in negated_names]

        signals = self._extract_experience_signals(
            education=education,
            projects=projects,
            certifications=certifications,
            raw_profile_text=raw_profile_text,
        )
        # Semantic corpus text excludes career_interests, negated clauses, and aspirational clauses
        # so TF-IDF/LSA reflects actual demonstrated experience rather than wishlists.
        positive_notes = " ".join(
            clause
            for clause in self._split_into_clauses(raw_profile_text or "")
            if not ASPIRATION_REGEX.search(clause) and not NEGATION_REGEX.search(clause)
        )
        combined = " ".join(
            part
            for part in (
                education,
                skills_text,
                projects,
                certifications,
                positive_notes,
                " ".join(s.canonical_skill for s in extracted),
            )
            if part
        )

        return ExtractionResult(
            skills=extracted,
            negated_skills=negated_list,
            experience_signals=signals,
            combined_text=combined,
            field_word_counts=field_word_counts,
        )

    def _split_into_clauses(self, text: str) -> list[str]:
        # Split on sentence boundaries, semicolons, newlines, and contrast conjunctions ("but", "however")
        raw_parts = re.split(r"(?:[\n;\.]+|\b(?:but|however|although)\b)", text, flags=re.IGNORECASE)
        return [p.strip(" ,") for p in raw_parts if p.strip(" ,")]

    def _find_matches_in_clause(self, clause: str) -> list[tuple[str, str, float]]:
        """Return list of (canonical_skill, match_method, match_confidence)."""
        found: dict[str, tuple[str, float]] = {}

        # 1. Exact & Alias regex matching
        for alias, canonical, pattern in self._alias_patterns:
            if pattern.search(clause):
                method = "exact" if alias == canonical.lower() else "alias"
                conf = 0.96 if method == "exact" else 0.91
                if canonical not in found or found[canonical][1] < conf:
                    found[canonical] = (method, conf)

        # 2. RapidFuzz fallback for comma-separated short tokens / misspellings (e.g. "kubernates", "postgress")
        tokens = [t.strip(" ()[]\"'") for t in re.split(r"[,/&]+", clause) if t.strip()]
        for token in tokens:
            if len(token) < 4 or len(token) > 36:
                continue
            token_lower = token.lower()
            if self.ontology.normalize(token_lower):
                continue
            best_score = 0.0
            best_canonical = ""
            for alias, canonical in self.ontology.alias_to_canonical.items():
                if len(alias) < 4:
                    continue
                score = fuzz.ratio(token_lower, alias)
                if score >= 88.0 and score > best_score:
                    best_score = score
                    best_canonical = canonical
            if best_canonical and best_canonical not in found:
                found[best_canonical] = ("fuzzy", round(best_score / 100.0, 2))

        return [(canon, method, conf) for canon, (method, conf) in found.items()]

    def _estimate_clause_level(self, field_name: str, clause: str) -> float:
        is_weak = bool(WEAK_EXPOSURE_REGEX.search(clause))
        is_strong = bool(STRONG_EVIDENCE_REGEX.search(clause))

        if field_name == "certifications":
            return 1.35 if is_weak else 2.10
        if field_name == "projects":
            if is_weak:
                return 1.25
            return 2.25 if is_strong else 1.95
        if field_name == "skills":
            return 1.75 if is_strong else 1.45
        if field_name == "education":
            return 1.15 if is_weak else 1.35
        # raw_profile_text
        if is_weak:
            return 0.95
        if is_strong:
            return 2.00
        return 1.35

    def _extract_positive_clause(
        self,
        field_name: str,
        clause: str,
        store: dict[str, list[tuple[EvidenceProvenance, float]]],
    ) -> None:
        matches = self._find_matches_in_clause(clause)
        if not matches:
            return
        est_level = self._estimate_clause_level(field_name, clause)
        snippet = clause[:180]
        for canonical, method, conf in matches:
            # Slightly attenuate confidence for weak raw notes
            adj_conf = conf * (0.78 if WEAK_EXPOSURE_REGEX.search(clause) else 1.0)
            prov = EvidenceProvenance(
                field=field_name,
                snippet=snippet,
                match_method=method,  # type: ignore[arg-type]
                confidence=round(adj_conf, 2),
            )
            store.setdefault(canonical, []).append((prov, est_level))

    def _extract_negated_clause(
        self,
        field_name: str,
        clause: str,
        store: dict[str, list[EvidenceProvenance]],
    ) -> None:
        matches = self._find_matches_in_clause(clause)
        snippet = clause[:180]
        for canonical, _method, _conf in matches:
            prov = EvidenceProvenance(
                field=field_name,
                snippet=snippet,
                match_method="negation_detected",
                confidence=0.94,
            )
            store.setdefault(canonical, []).append(prov)

    def _extract_experience_signals(
        self,
        *,
        education: str,
        projects: str,
        certifications: str,
        raw_profile_text: str,
    ) -> list[str]:
        signals: list[str] = []
        if education.strip():
            signals.append(f"Education: {education.strip()}")
        if certifications.strip() and certifications.strip().lower() != "none":
            signals.append(f"Certification signal: {certifications.strip()}")
        proj_lower = projects.lower()
        if any(k in proj_lower for k in ("published", "paper", "research")):
            signals.append("Academic research / publication evidence")
        if any(k in proj_lower for k in ("deployed", "docker", "aws", "ci/cd", "production")):
            signals.append("Deployment / operational project exposure")
        if any(k in proj_lower for k in ("api", "backend", "full-stack", "frontend")):
            signals.append("Hands-on software application build experience")
        if any(k in proj_lower for k in ("forecasting", "analyzed", "dataset", "transactions", "model")):
            signals.append("Applied analytical / modeling project experience")
        if any(k in (raw_profile_text + " " + education).lower() for k in ("1st year", "2nd year", "second year")):
            signals.append("Early-stage undergraduate profile (sparse history expected)")
        return signals
