"""NetworkX Prerequisite-Aware & Cost/ROI-Optimized Learning Pathway Planner."""

from __future__ import annotations

import networkx as nx

from backend.core.data_loader import LearningResourceRecord
from backend.core.epistemic_engine import LEVEL_VALUE
from backend.core.ontology import ONTOLOGY, SkillOntology
from backend.schemas import (
    ExtractedSkill,
    LearningPathway,
    PathwayStep,
    PriorityTier,
    RoleMatchResult,
    SkillLevel,
)


class PathwayPlanner:
    """Builds prerequisite-valid, ROI-ranked learning roadmaps from provided CSV resources."""

    def __init__(
        self,
        resources: list[LearningResourceRecord],
        ontology: SkillOntology = ONTOLOGY,
    ) -> None:
        self.resources = list(resources)
        self.ontology = ontology
        self._by_skill: dict[str, list[LearningResourceRecord]] = {}
        self.refresh(resources)

    def refresh(self, resources: list[LearningResourceRecord]) -> None:
        self.resources = list(resources)
        self._by_skill = {}
        for res in self.resources:
            self._by_skill.setdefault(res.target_skill, []).append(res)

    def build_pathway(
        self,
        *,
        role_match: RoleMatchResult,
        extracted_skills: list[ExtractedSkill],
        max_budget_usd: float | None = None,
        max_hours: float | None = None,
    ) -> LearningPathway:
        known_levels: dict[str, float] = {
            s.canonical_skill: s.level_score for s in extracted_skills if not s.is_negated
        }

        # Identify target gap skills and assign priority tiers
        candidates: list[tuple[str, PriorityTier, SkillLevel, float, str]] = []
        clarify_before_investing: list[str] = []

        for ev in role_match.all_skill_evaluations:
            if ev.coverage_score >= 0.85:
                continue

            if ev.epistemic_status == "UNVERIFIED_MISSING":
                clarify_before_investing.append(ev.skill)

            desired_level: SkillLevel = ev.target_level
            if ev.epistemic_status in ("EXPLICIT_GAP", "UNVERIFIED_MISSING"):
                if ev.importance == "required":
                    tier: PriorityTier = "P2: Core Required Gap"
                    impact = 10.0 if ev.epistemic_status == "EXPLICIT_GAP" else 8.8
                else:
                    tier = "P4: Preferred Accelerator"
                    impact = 4.8
                # Start at Beginner if no evidence exists yet
                desired_level = "Beginner" if ev.skill not in known_levels else ev.target_level
                reason = (
                    f"Closes confirmed {ev.importance} gap in {ev.skill}."
                    if ev.epistemic_status == "EXPLICIT_GAP"
                    else f"Addresses unmentioned {ev.importance} skill ({ev.skill}) — confirm prior exposure before starting."
                )
            elif ev.epistemic_status == "INFERRED_ADJACENT":
                tier = "P3: Verify / Level-Up" if ev.importance == "required" else "P4: Preferred Accelerator"
                impact = 7.2 if ev.importance == "required" else 4.2
                reason = f"Solidifies inferred familiarity in {ev.skill} into verified {ev.target_level} competence."
            else:
                # VERIFIED but below target level
                tier = "P3: Verify / Level-Up" if ev.importance == "required" else "P4: Preferred Accelerator"
                impact = 6.5 if ev.importance == "required" else 3.8
                reason = f"Levels up {ev.skill} from {ev.student_level} to target {ev.target_level}."

            candidates.append((ev.skill, tier, desired_level, impact, reason))

        # Recursively pull in unverified prerequisites as P1: Critical Foundation
        needed_map: dict[str, tuple[PriorityTier, SkillLevel, float, str]] = {}
        queue = list(candidates)
        visited: set[str] = set()
        while queue:
            skill, tier, lvl, impact, reason = queue.pop(0)
            if skill in visited:
                # Upgrade priority if seen again with higher impact
                if skill in needed_map and impact > needed_map[skill][2]:
                    needed_map[skill] = (tier, lvl, impact, reason)
                continue
            visited.add(skill)
            needed_map[skill] = (tier, lvl, impact, reason)

            for prereq in self.ontology.prerequisites_of(skill):
                if known_levels.get(prereq, 0.0) < 1.0 and prereq not in visited:
                    queue.append(
                        (
                            prereq,
                            "P1: Critical Foundation",
                            "Beginner",
                            impact + 1.5,
                            f"Prerequisite foundation required before {skill}.",
                        )
                    )

        # Pick best matching learning resource for each skill needed
        selected_records: list[tuple[LearningResourceRecord, PriorityTier, float, str]] = []
        unaddressed: list[str] = []
        seen_resource_ids: set[str] = set()

        for skill, (tier, desired_lvl, impact, reason) in needed_map.items():
            best = self._select_resource_for_skill(
                skill=skill,
                desired_level=desired_lvl,
                role_gap_skills=set(needed_map.keys()),
                max_budget_usd=max_budget_usd,
            )
            if best is None:
                unaddressed.append(skill)
                continue
            if best.resource_id in seen_resource_ids:
                continue
            seen_resource_ids.add(best.resource_id)

            secondary_bonus = sum(1.2 for sec in best.secondary_skills if sec in needed_map)
            cost_penalty = 1.0 + (best.cost_usd / 25.0)
            roi = round(((impact + secondary_bonus) / (max(2.0, best.estimated_hours) ** 0.5)) / cost_penalty, 2)
            selected_records.append((best, tier, roi, reason))

        # Order selected resources respecting prerequisite DAG + tier + ROI
        ordered_records = self._topological_order(selected_records)

        # Apply optional budget and hour caps gracefully
        final_steps: list[PathwayStep] = []
        running_cost = 0.0
        running_hours = 0.0
        completed_or_known = set(known_levels.keys())

        for res, tier, roi, reason in ordered_records:
            if max_budget_usd is not None and (running_cost + res.cost_usd) > max_budget_usd + 1e-6:
                continue
            if max_hours is not None and (running_hours + res.estimated_hours) > max_hours + 1e-6:
                continue

            prereqs_ok = all(p in completed_or_known for p in res.prerequisites)
            completed_or_known.add(res.target_skill)
            running_cost += res.cost_usd
            running_hours += res.estimated_hours

            final_steps.append(
                PathwayStep(
                    step_order=len(final_steps) + 1,
                    resource_id=res.resource_id,
                    title=res.title,
                    provider=res.provider,
                    resource_type=res.resource_type,
                    target_skill=res.target_skill,
                    secondary_skills=list(res.secondary_skills),
                    level=res.level,
                    prerequisites=list(res.prerequisites),
                    prerequisites_satisfied=prereqs_ok,
                    estimated_hours=res.estimated_hours,
                    cost_usd=res.cost_usd,
                    priority_tier=tier,
                    roi_score=roi,
                    why_prioritized=reason,
                    url=res.url,
                )
            )

        return LearningPathway(
            target_role_id=role_match.role_id,
            target_role_title=role_match.role_title,
            total_hours=round(running_hours, 1),
            total_cost_usd=round(running_cost, 2),
            steps=final_steps,
            unaddressed_skills=unaddressed,
            clarify_before_investing=clarify_before_investing,
        )

    def _select_resource_for_skill(
        self,
        *,
        skill: str,
        desired_level: SkillLevel,
        role_gap_skills: set[str],
        max_budget_usd: float | None,
    ) -> LearningResourceRecord | None:
        pool = self._by_skill.get(skill, [])
        if not pool:
            return None

        if max_budget_usd is not None:
            affordable = [r for r in pool if r.cost_usd <= max_budget_usd]
            if affordable:
                pool = affordable

        desired_val = LEVEL_VALUE[desired_level]

        def score_res(res: LearningResourceRecord) -> tuple[float, float, float]:
            lvl_diff = abs(LEVEL_VALUE[res.level] - desired_val)
            sec_overlap = sum(1.0 for s in res.secondary_skills if s in role_gap_skills)
            free_bonus = 1.0 if res.cost_usd == 0 else 0.0
            # Higher score is better: close level, free first, multi-skill overlap, shorter duration
            return (-lvl_diff, free_bonus, sec_overlap - res.estimated_hours * 0.02)

        return max(pool, key=score_res)

    def _topological_order(
        self,
        items: list[tuple[LearningResourceRecord, PriorityTier, float, str]],
    ) -> list[tuple[LearningResourceRecord, PriorityTier, float, str]]:
        """Sort selected resources topologically by skill prerequisites, breaking ties by tier & ROI."""
        tier_rank = {
            "P1: Critical Foundation": 0,
            "P2: Core Required Gap": 1,
            "P3: Verify / Level-Up": 2,
            "P4: Preferred Accelerator": 3,
        }

        graph = nx.DiGraph()
        by_id: dict[str, tuple[LearningResourceRecord, PriorityTier, float, str]] = {}
        skill_to_ids: dict[str, list[str]] = {}

        for item in items:
            res = item[0]
            by_id[res.resource_id] = item
            graph.add_node(res.resource_id)
            skill_to_ids.setdefault(res.target_skill, []).append(res.resource_id)

        for res, _tier, _roi, _reason in items:
            for prereq_skill in res.prerequisites:
                for parent_id in skill_to_ids.get(prereq_skill, []):
                    if parent_id != res.resource_id:
                        graph.add_edge(parent_id, res.resource_id)

        # Kahn-style priority topological sort
        in_degree = {n: graph.in_degree(n) for n in graph.nodes}
        ready = [n for n, deg in in_degree.items() if deg == 0]
        ordered: list[tuple[LearningResourceRecord, PriorityTier, float, str]] = []

        while ready:
            ready.sort(
                key=lambda rid: (
                    tier_rank[by_id[rid][1]],
                    -by_id[rid][2],
                    by_id[rid][0].cost_usd,
                    by_id[rid][0].estimated_hours,
                )
            )
            current = ready.pop(0)
            ordered.append(by_id[current])
            for nxt in graph.successors(current):
                in_degree[nxt] -= 1
                if in_degree[nxt] == 0:
                    ready.append(nxt)

        # Fallback if a cycle were ever introduced in CSV edits
        if len(ordered) < len(items):
            seen = {item[0].resource_id for item in ordered}
            remaining = [item for item in items if item[0].resource_id not in seen]
            remaining.sort(key=lambda it: (tier_rank[it[1]], -it[2]))
            ordered.extend(remaining)

        return ordered
