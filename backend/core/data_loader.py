"""Modular Data Repository Layer with CSV implementation and schema validation."""

from __future__ import annotations

import csv
import io
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

from backend.config import CONFIG
from backend.schemas import SkillLevel


@dataclass(frozen=True)
class SkillRequirement:
    skill: str
    target_level: SkillLevel
    importance: str  # "required" | "preferred"


@dataclass(frozen=True)
class StudentRecord:
    student_id: str
    name: str
    education: str
    skills: str
    projects: str
    certifications: str
    career_interests: str
    raw_profile_notes: str
    profile_archetype: str

    def is_applicable(self) -> bool:
        """Applicable if student_id exists and at least one profile field carries signal."""
        fields = (
            self.education,
            self.skills,
            self.projects,
            self.certifications,
            self.career_interests,
            self.raw_profile_notes,
        )
        return bool(self.student_id.strip()) and any(f.strip() for f in fields)


@dataclass(frozen=True)
class JobRoleRecord:
    role_id: str
    role_title: str
    domain: str
    experience_level: str
    description: str
    required_skills: tuple[SkillRequirement, ...]
    preferred_skills: tuple[SkillRequirement, ...]
    key_responsibilities: str

    def full_corpus_text(self) -> str:
        req = " ".join(r.skill for r in self.required_skills)
        pref = " ".join(p.skill for p in self.preferred_skills)
        return (
            f"{self.role_title}. Domain: {self.domain}. {self.description} "
            f"Required: {req}. Preferred: {pref}. Responsibilities: {self.key_responsibilities}"
        )


@dataclass(frozen=True)
class LearningResourceRecord:
    resource_id: str
    title: str
    provider: str
    resource_type: str
    target_skill: str
    secondary_skills: tuple[str, ...]
    level: SkillLevel
    prerequisites: tuple[str, ...]
    estimated_hours: float
    cost_usd: float
    url: str
    description: str

    def full_corpus_text(self) -> str:
        sec = " ".join(self.secondary_skills)
        return f"{self.title} {self.target_skill} {sec} {self.level} {self.description}"


class DataRepository(Protocol):
    """Pluggable repository protocol (CSV today, SQL/NoSQL tomorrow)."""

    def list_students(self) -> list[StudentRecord]: ...
    def get_student(self, student_id: str) -> StudentRecord | None: ...
    def list_roles(self) -> list[JobRoleRecord]: ...
    def get_role(self, role_id: str) -> JobRoleRecord | None: ...
    def list_resources(self) -> list[LearningResourceRecord]: ...
    def reload(self) -> None: ...


def _parse_skill_requirements(raw: str, importance: str) -> tuple[SkillRequirement, ...]:
    items: list[SkillRequirement] = []
    for chunk in (raw or "").split(";"):
        part = chunk.strip()
        if not part:
            continue
        if ":" in part:
            skill_name, level_raw = part.split(":", 1)
            level_clean = level_raw.strip().capitalize()
            level: SkillLevel = (
                level_clean if level_clean in ("Beginner", "Intermediate", "Advanced") else "Intermediate"
            )  # type: ignore[assignment]
        else:
            skill_name = part
            level = "Intermediate"
        items.append(SkillRequirement(skill=skill_name.strip(), target_level=level, importance=importance))
    return tuple(items)


def _split_semicolons(raw: str) -> tuple[str, ...]:
    return tuple(x.strip() for x in (raw or "").split(";") if x.strip())


class CSVDataRepository:
    """Fast stdlib CSV loader holding immutable validated domain records."""

    def __init__(
        self,
        students_csv: Path = CONFIG.students_csv,
        roles_csv: Path = CONFIG.roles_csv,
        resources_csv: Path = CONFIG.resources_csv,
    ) -> None:
        self.students_csv = students_csv
        self.roles_csv = roles_csv
        self.resources_csv = resources_csv
        self._students: list[StudentRecord] = []
        self._roles: list[JobRoleRecord] = []
        self._resources: list[LearningResourceRecord] = []
        self.reload()

    def reload(self) -> None:
        self._students = self._load_students()
        self._roles = self._load_roles()
        self._resources = self._load_resources()

    def _load_students(self) -> list[StudentRecord]:
        with self.students_csv.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            return [
                StudentRecord(
                    student_id=(row.get("student_id") or "").strip(),
                    name=(row.get("name") or "").strip() or "Unnamed Student",
                    education=(row.get("education") or "").strip(),
                    skills=(row.get("skills") or "").strip(),
                    projects=(row.get("projects") or "").strip(),
                    certifications=(row.get("certifications") or "").strip(),
                    career_interests=(row.get("career_interests") or "").strip(),
                    raw_profile_notes=(row.get("raw_profile_notes") or "").strip(),
                    profile_archetype=(row.get("profile_archetype") or "custom").strip(),
                )
                for row in reader
            ]

    def _load_roles(self) -> list[JobRoleRecord]:
        with self.roles_csv.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            return [
                JobRoleRecord(
                    role_id=(row.get("role_id") or "").strip(),
                    role_title=(row.get("role_title") or "").strip(),
                    domain=(row.get("domain") or "").strip(),
                    experience_level=(row.get("experience_level") or "").strip(),
                    description=(row.get("description") or "").strip(),
                    required_skills=_parse_skill_requirements(row.get("required_skills") or "", "required"),
                    preferred_skills=_parse_skill_requirements(row.get("preferred_skills") or "", "preferred"),
                    key_responsibilities=(row.get("key_responsibilities") or "").strip(),
                )
                for row in reader
            ]

    def _load_resources(self) -> list[LearningResourceRecord]:
        with self.resources_csv.open("r", encoding="utf-8", newline="") as f:
            reader = csv.DictReader(f)
            rows: list[LearningResourceRecord] = []
            for row in reader:
                lvl_raw = (row.get("level") or "Beginner").strip().capitalize()
                level: SkillLevel = (
                    lvl_raw if lvl_raw in ("Beginner", "Intermediate", "Advanced") else "Beginner"
                )  # type: ignore[assignment]
                rows.append(
                    LearningResourceRecord(
                        resource_id=(row.get("resource_id") or "").strip(),
                        title=(row.get("title") or "").strip(),
                        provider=(row.get("provider") or "").strip(),
                        resource_type=(row.get("resource_type") or "Course").strip(),
                        target_skill=(row.get("target_skill") or "").strip(),
                        secondary_skills=_split_semicolons(row.get("secondary_skills") or ""),
                        level=level,
                        prerequisites=_split_semicolons(row.get("prerequisites") or ""),
                        estimated_hours=float(row.get("estimated_hours") or 4.0),
                        cost_usd=float(row.get("cost_usd") or 0.0),
                        url=(row.get("url") or "").strip(),
                        description=(row.get("description") or "").strip(),
                    )
                )
            return rows

    def list_students(self) -> list[StudentRecord]:
        return list(self._students)

    def get_student(self, student_id: str) -> StudentRecord | None:
        target = student_id.strip().lower()
        return next((s for s in self._students if s.student_id.lower() == target), None)

    def list_roles(self) -> list[JobRoleRecord]:
        return list(self._roles)

    def get_role(self, role_id: str) -> JobRoleRecord | None:
        target = role_id.strip().lower()
        return next((r for r in self._roles if r.role_id.lower() == target), None)

    def list_resources(self) -> list[LearningResourceRecord]:
        return list(self._resources)

    def _dataset_meta(self, dataset_type: str) -> tuple[Path, list[str], set[str], str]:
        specs: dict[str, tuple[Path, list[str], set[str], str]] = {
            "students": (
                self.students_csv,
                [
                    "student_id",
                    "name",
                    "education",
                    "skills",
                    "projects",
                    "certifications",
                    "career_interests",
                    "raw_profile_notes",
                    "profile_archetype",
                ],
                {"student_id", "name"},
                "student_id",
            ),
            "roles": (
                self.roles_csv,
                [
                    "role_id",
                    "role_title",
                    "domain",
                    "experience_level",
                    "description",
                    "required_skills",
                    "preferred_skills",
                    "key_responsibilities",
                ],
                {"role_id", "role_title", "required_skills"},
                "role_id",
            ),
            "resources": (
                self.resources_csv,
                [
                    "resource_id",
                    "title",
                    "provider",
                    "resource_type",
                    "target_skill",
                    "secondary_skills",
                    "level",
                    "prerequisites",
                    "estimated_hours",
                    "cost_usd",
                    "url",
                    "description",
                ],
                {"resource_id", "title", "target_skill"},
                "resource_id",
            ),
        }
        if dataset_type not in specs:
            raise ValueError(f"Unsupported dataset_type '{dataset_type}'")
        return specs[dataset_type]

    def get_csv_template(self, dataset_type: str) -> str:
        _path, columns, _req, _id_col = self._dataset_meta(dataset_type)
        samples = {
            "students": [
                "STU-901",
                "Riya Sen",
                "B.Tech CSE 3rd Year",
                "Python; SQL; Git",
                "Built FastAPI notes service with PostgreSQL",
                "",
                "Backend Software Engineer",
                "Looking for backend internship",
                "uploaded_sample",
            ],
            "roles": [
                "ROLE-99",
                "Platform Engineer",
                "Cloud & DevOps",
                "Junior",
                "Automates internal developer tooling and Kubernetes deployments.",
                "Python:Intermediate;Docker:Intermediate;Linux:Intermediate",
                "Kubernetes:Beginner;CI/CD:Beginner",
                "Build CI workflows, manage container clusters",
            ],
            "resources": [
                "RES-901",
                "Docker Compose Hands-on Lab",
                "Docker Docs",
                "Hands-on Lab",
                "Docker",
                "Linux",
                "Beginner",
                "Linux",
                "6",
                "0",
                "https://learn.local/docker-compose",
                "Practical container multi-service setup.",
            ],
        }
        buf = io.StringIO()
        writer = csv.writer(buf, lineterminator="\n")
        writer.writerow(columns)
        writer.writerow(samples[dataset_type])
        return buf.getvalue()

    def ingest_csv(self, dataset_type: str, csv_content: str, mode: str = "append") -> int:
        """Validate, normalize, and replace/append CSV rows safely."""
        target_path, columns, required_cols, id_col = self._dataset_meta(dataset_type)
        cleaned_content = csv_content.lstrip("\ufeff").strip()
        if not cleaned_content:
            raise ValueError("Uploaded CSV content is empty.")

        reader = csv.DictReader(io.StringIO(cleaned_content))
        if not reader.fieldnames:
            raise ValueError("CSV must include a header row.")

        normalized_fields = {f.strip() for f in reader.fieldnames if f}
        missing_headers = sorted(required_cols - normalized_fields)
        if missing_headers:
            raise ValueError(
                f"CSV missing required column(s) for '{dataset_type}': {', '.join(missing_headers)}"
            )

        incoming_rows: list[dict[str, str]] = []
        for idx, raw_row in enumerate(reader, start=2):
            row = {
                col: (raw_row.get(col) or "").strip()
                for col in columns
            }
            if not any(row.values()):
                continue
            if not row[id_col]:
                raise ValueError(f"Row {idx} is missing '{id_col}'.")
            if dataset_type == "resources":
                try:
                    float(row["estimated_hours"] or "4")
                    float(row["cost_usd"] or "0")
                except ValueError as exc:
                    raise ValueError(f"Row {idx} has non-numeric estimated_hours or cost_usd.") from exc
            incoming_rows.append(row)

        if not incoming_rows:
            raise ValueError("No valid data rows found in uploaded CSV.")

        if mode == "append" and target_path.exists():
            with target_path.open("r", encoding="utf-8", newline="") as f:
                existing_reader = csv.DictReader(f)
                merged: dict[str, dict[str, str]] = {}
                for ex in existing_reader:
                    ex_norm = {col: (ex.get(col) or "").strip() for col in columns}
                    if ex_norm[id_col]:
                        merged[ex_norm[id_col]] = ex_norm
                for inc in incoming_rows:
                    merged[inc[id_col]] = inc
                final_rows = list(merged.values())
        else:
            final_rows = incoming_rows

        with target_path.open("w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=columns, lineterminator="\n")
            writer.writeheader()
            writer.writerows(final_rows)

        self.reload()
        return len(incoming_rows)

    def append_student(
        self,
        *,
        student_id: str | None = None,
        name: str,
        education: str = "",
        skills: str = "",
        projects: str = "",
        certifications: str = "",
        career_interests: str = "",
        raw_profile_notes: str = "",
        profile_archetype: str = "custom_added",
    ) -> StudentRecord:
        """Append or update a single student profile row inside student_profiles.csv."""
        sid = (student_id or "").strip()
        if not sid:
            max_num = 0
            for stu in self._students:
                m = re.match(r"^STU-(\d+)$", stu.student_id, re.IGNORECASE)
                if m:
                    max_num = max(max_num, int(m.group(1)))
            sid = f"STU-{max_num + 1:03d}"

        _path, columns, _req, _id_col = self._dataset_meta("students")
        row = {
            "student_id": sid,
            "name": name.strip() or "Custom Student",
            "education": education.strip(),
            "skills": skills.strip(),
            "projects": projects.strip(),
            "certifications": certifications.strip(),
            "career_interests": career_interests.strip(),
            "raw_profile_notes": raw_profile_notes.strip(),
            "profile_archetype": profile_archetype.strip() or "custom_added",
        }

        buf = io.StringIO()
        writer = csv.DictWriter(buf, fieldnames=columns, lineterminator="\n")
        writer.writeheader()
        writer.writerow(row)
        self.ingest_csv("students", buf.getvalue(), mode="append")
        created = self.get_student(sid)
        assert created is not None
        return created
