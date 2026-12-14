"""Cost-Aware Tiered AI Provider (Local $0 Hybrid default + optional LLM enrichment)."""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from typing import Protocol

import requests

from backend.config import CONFIG


class AIProvider(Protocol):
    """Modular adapter contract for optional Generative AI enrichment."""

    name: str

    def extract_additional_skills(self, free_text: str, candidate_skills: list[str]) -> list[str]: ...


@dataclass
class CostTelemetry:
    total_analyses: int = 0
    local_zero_cost_analyses: int = 0
    llm_enriched_analyses: int = 0
    cache_hits: int = 0
    total_estimated_cost_usd: float = 0.0
    estimated_savings_vs_all_llm_usd: float = 0.0
    avg_latency_ms: float = 0.0
    _latencies: list[float] = field(default_factory=list, repr=False)

    def record(self, *, used_llm: bool, cache_hit: bool, cost_usd: float, latency_ms: float) -> None:
        self.total_analyses += 1
        if used_llm:
            self.llm_enriched_analyses += 1
        else:
            self.local_zero_cost_analyses += 1
        if cache_hit:
            self.cache_hits += 1
        self.total_estimated_cost_usd = round(self.total_estimated_cost_usd + cost_usd, 6)
        # Baseline assumption: naive LLM-everywhere pipeline costs ~$0.008 per profile analysis
        self.estimated_savings_vs_all_llm_usd = round(
            max(0.0, self.total_analyses * 0.008 - self.total_estimated_cost_usd), 4
        )
        self._latencies.append(latency_ms)
        if len(self._latencies) > 200:
            self._latencies.pop(0)
        self.avg_latency_ms = round(sum(self._latencies) / len(self._latencies), 2)


class CostAwareAIRouter:
    """Routes normal/clear profiles to $0 local AI; optionally calls LLM only when key+ambiguity warrant."""

    def __init__(self) -> None:
        self._cache: dict[str, list[str]] = {}
        self.telemetry = CostTelemetry()

    def has_configured_llm(self) -> bool:
        return bool(CONFIG.openai_api_key.strip() or CONFIG.gemini_api_key.strip())

    def maybe_enrich_skills(
        self,
        *,
        free_text: str,
        candidate_skills: list[str],
        ambiguity_index: float,
        allow_llm: bool,
    ) -> tuple[list[str], str, float, bool]:
        """Returns (extra_skills, engine_mode, estimated_cost_usd, cache_hit)."""
        if not allow_llm or not self.has_configured_llm() or ambiguity_index < CONFIG.ambiguity_llm_threshold:
            return [], "local_hybrid_zero_cost", 0.0, False

        cleaned = free_text.strip()
        if not cleaned:
            return [], "local_hybrid_zero_cost", 0.0, False

        cache_key = hashlib.sha256(cleaned.encode("utf-8")).hexdigest()[:16]
        if cache_key in self._cache:
            return self._cache[cache_key], "hybrid_plus_llm_cached", 0.0, True

        # Optional live OpenAI-compatible call if user/team supplies OPENAI_API_KEY
        if CONFIG.openai_api_key.strip():
            try:
                resp = requests.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={
                        "Authorization": f"Bearer {CONFIG.openai_api_key.strip()}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": CONFIG.openai_model,
                        "temperature": 0,
                        "max_tokens": 180,
                        "messages": [
                            {
                                "role": "system",
                                "content": (
                                    "Extract ONLY canonical skills positively demonstrated in the student text "
                                    "from the provided allowed list. Never include negated or merely desired skills. "
                                    "Return JSON: {\"skills\": [...]}."
                                ),
                            },
                            {
                                "role": "user",
                                "content": json.dumps(
                                    {"allowed_skills": candidate_skills, "profile_text": cleaned[:2000]}
                                ),
                            },
                        ],
                    },
                    timeout=8,
                )
                if resp.ok:
                    content = resp.json()["choices"][0]["message"]["content"]
                    parsed = json.loads(content)
                    allowed = set(candidate_skills)
                    extra = [s for s in parsed.get("skills", []) if s in allowed]
                    self._cache[cache_key] = extra
                    return extra, "hybrid_plus_openai", 0.0012, False
            except Exception:
                pass

        return [], "local_hybrid_zero_cost", 0.0, False
