"""Epistemic reasoning, negation detection, alias normalization, and ambiguity handling tests."""

from __future__ import annotations

import unittest

from backend.schemas import StudentProfileInput
from backend.services.intelligence_service import IntelligenceService


class TestEpistemicAndExtraction(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.svc = IntelligenceService()

    def test_alias_and_abbreviation_normalization(self) -> None:
        res = self.svc.analyze_profile(StudentProfileInput(student_id="STU-006"))
        skills = {s.canonical_skill for s in res.extracted_skills}
        for expected in ("Python", "JavaScript", "React", "HTML & CSS", "PostgreSQL", "Node.js", "GitHub Actions", "Git"):
            self.assertIn(expected, skills, f"Failed to normalize alias for {expected}")

    def test_implicit_skills_extracted_from_projects(self) -> None:
        # STU-002 only puts "Python" in skills, but projects use Pandas, Scikit-learn, SQL, Data Visualization
        res = self.svc.analyze_profile(StudentProfileInput(student_id="STU-002"))
        skills = {s.canonical_skill for s in res.extracted_skills}
        for expected in ("Python", "Pandas", "Scikit-learn", "SQL", "Data Visualization"):
            self.assertIn(expected, skills, f"Missed implicit project skill {expected}")

    def test_negation_guard_separates_explicit_gaps_from_unverified(self) -> None:
        # STU-005: "never worked with Kubernetes or Terraform and have zero frontend React experience"
        res = self.svc.analyze_profile(StudentProfileInput(student_id="STU-005"))
        negated = {n.canonical_skill for n in res.explicit_negations}
        positive = {s.canonical_skill for s in res.extracted_skills}

        self.assertTrue({"Kubernetes", "Terraform", "React"}.issubset(negated))
        self.assertTrue({"Python", "SQL", "Flask", "REST APIs"}.issubset(positive))

        # Verify on Cloud & DevOps role that Kubernetes & Terraform are EXPLICIT_GAP while Docker (unmentioned) is UNVERIFIED_MISSING!
        devops = next(r for r in res.recommended_roles if r.role_id == "ROLE-07")
        by_skill = {ev.skill: ev for ev in devops.all_skill_evaluations}
        self.assertEqual(by_skill["Kubernetes"].epistemic_status, "EXPLICIT_GAP")
        self.assertEqual(by_skill["Terraform"].epistemic_status, "EXPLICIT_GAP")
        self.assertEqual(by_skill["Docker"].epistemic_status, "UNVERIFIED_MISSING")
        self.assertIn("insufficient data", by_skill["Docker"].explanation.lower())

    def test_missing_information_never_treated_as_lack_on_sparse_profile(self) -> None:
        for sid in ("STU-003", "STU-018"):
            res = self.svc.analyze_profile(StudentProfileInput(student_id=sid))
            self.assertTrue(res.diagnostics.is_sparse_or_ambiguous, f"{sid} should be flagged sparse/ambiguous")
            self.assertGreaterEqual(len(res.diagnostics.clarifying_questions), 1)
            for role in res.recommended_roles:
                self.assertGreater(role.optimistic_ceiling_score, role.readiness_score)
                for ev in role.all_skill_evaluations:
                    self.assertNotEqual(
                        ev.epistemic_status,
                        "EXPLICIT_GAP",
                        f"{sid} unmentioned skill {ev.skill} falsely marked EXPLICIT_GAP",
                    )

    def test_aspirational_statements_do_not_inflate_verified_skills(self) -> None:
        res = self.svc.analyze_profile(
            StudentProfileInput(
                name="Aspiring Student",
                raw_profile_text=(
                    "First year CS student. Learned basic HTML and watched two beginner Python videos. "
                    "Want to become a Cloud Architect or AI Researcher."
                ),
            )
        )
        skills = {s.canonical_skill for s in res.extracted_skills}
        self.assertNotIn("AWS", skills)
        self.assertNotIn("LLM Engineering", skills)
        self.assertTrue(res.diagnostics.is_sparse_or_ambiguous)


if __name__ == "__main__":
    unittest.main()
