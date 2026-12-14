"""Role matching, prerequisite pathway planning, budget caps, and full CSV audit tests."""

from __future__ import annotations

import unittest

from backend.schemas import StudentProfileInput
from backend.services.intelligence_service import IntelligenceService


class TestMatchingPathwayAndAllProfiles(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.svc = IntelligenceService()

    def test_expected_domain_alignment_for_representative_archetypes(self) -> None:
        expected_top = {
            "STU-001": "ROLE-01",  # Backend Software Engineer
            "STU-007": "ROLE-03",  # Data Analyst (career switcher)
            "STU-008": "ROLE-08",  # Cybersecurity Analyst
            "STU-009": "ROLE-09",  # Frontend UI Engineer
            "STU-010": "ROLE-05",  # GenAI & LLM Application Engineer
            "STU-011": "ROLE-06",  # Data Engineer
            "STU-012": "ROLE-07",  # Cloud & DevOps Engineer
            "STU-013": "ROLE-10",  # QA Automation Engineer
            "STU-014": "ROLE-11",  # Mobile App Developer
            "STU-016": "ROLE-12",  # AI Research Intern
        }
        for sid, expected_role_id in expected_top.items():
            res = self.svc.analyze_profile(StudentProfileInput(student_id=sid))
            self.assertEqual(
                res.recommended_roles[0].role_id,
                expected_role_id,
                f"Expected {sid} top role {expected_role_id}, got {res.recommended_roles[0].role_id} ({res.recommended_roles[0].role_title})",
            )

    def test_pathway_respects_budget_and_hours_constraints(self) -> None:
        res_free = self.svc.analyze_profile(
            StudentProfileInput(student_id="STU-003", max_budget_usd=0.0, max_hours=25.0)
        )
        self.assertEqual(res_free.learning_pathway.total_cost_usd, 0.0)
        self.assertLessEqual(res_free.learning_pathway.total_hours, 25.0)
        self.assertGreaterEqual(len(res_free.learning_pathway.steps), 1)

    def test_pathway_prerequisite_ordering(self) -> None:
        res = self.svc.analyze_profile(
            StudentProfileInput(
                name="Zero-to-DevOps",
                raw_profile_text="First year student interested in Cloud and Docker.",
                target_role_id="ROLE-07",
            )
        )
        steps = res.learning_pathway.steps
        seen_skills = {s.canonical_skill for s in res.extracted_skills}
        for step in steps:
            for prereq in step.prerequisites:
                # If prereq is covered in the pathway, it must appear BEFORE this step
                covered_later = any(other.target_skill == prereq and other.step_order > step.step_order for other in steps)
                self.assertFalse(
                    covered_later,
                    f"Prerequisite '{prereq}' appeared AFTER dependent '{step.target_skill}'",
                )
            seen_skills.add(step.target_skill)

    def test_every_applicable_student_profile_in_csv_passes_audit(self) -> None:
        audit = self.svc.evaluate_all_csv_profiles()
        self.assertEqual(audit.applicable_profiles_tested, audit.total_profiles_in_csv)
        self.assertEqual(audit.failed_count, 0, f"Audit failures: {[r for r in audit.results if not r.invariant_passed]}")
        self.assertEqual(audit.passed_count, audit.applicable_profiles_tested)
        self.assertEqual(audit.total_estimated_api_cost_usd, 0.0)


if __name__ == "__main__":
    unittest.main()
