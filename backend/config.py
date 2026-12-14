"""Centralized configuration for SkillCompass AI."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


@dataclass(frozen=True)
class AppConfig:
    """Immutable runtime settings supporting $0 local AI and optional LLM refinement."""

    app_name: str = "SkillCompass AI — Student Skill & Career Intelligence"
    version: str = "1.0.0"
    data_dir: Path = BASE_DIR / "data"
    frontend_dir: Path = BASE_DIR / "frontend"
    students_csv: Path = BASE_DIR / "data" / "student_profiles.csv"
    roles_csv: Path = BASE_DIR / "data" / "job_roles.csv"
    resources_csv: Path = BASE_DIR / "data" / "learning_resources.csv"

    # Cost-Aware AI Configuration (default $0/call local hybrid ML+NLP+Graph)
    ai_mode: str = os.getenv("AI_MODE", "local_hybrid")  # local_hybrid | tiered_llm
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    openai_model: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
    ambiguity_llm_threshold: float = 55.0

    # Hybrid scoring weights
    weight_evidence_coverage: float = 0.65
    weight_semantic_similarity: float = 0.25
    weight_interest_alignment: float = 0.10


CONFIG = AppConfig()
