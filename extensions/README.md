# Extensions Drop-In Directory

This folder is reserved for clean, modular add-ons (including contributions from a collaborating AI agent) without risking merge conflicts with `backend/core/`.

Examples of drop-in extensions:
- Custom `AIProvider` subclasses implementing `backend/core/llm_adapter.py`
- Domain-specific synthetic dataset generators appending to `data/*.csv`
- Additional evaluation benchmarks or rubric exporters
