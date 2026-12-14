"""Canonical Skill Ontology, Alias Registry, and NetworkX Prerequisite/Transfer Graph."""

from __future__ import annotations

from dataclasses import dataclass

import networkx as nx


@dataclass(frozen=True)
class SkillSpec:
    canonical: str
    domain: str
    aliases: tuple[str, ...]
    prerequisites: tuple[str, ...] = ()


SKILL_SPECS: tuple[SkillSpec, ...] = (
    # Programming & Core CS
    SkillSpec("Python", "Programming & Core CS", ("python", "python3", "py", "python programming")),
    SkillSpec("SQL", "Programming & Core CS", ("sql", "structured query language", "sqlite", "mysql", "t-sql", "tsql")),
    SkillSpec("JavaScript", "Programming & Core CS", ("javascript", "js", "es6", "ecmascript", "vanilla js")),
    SkillSpec("TypeScript", "Programming & Core CS", ("typescript", "ts"), ("JavaScript",)),
    SkillSpec("Java", "Programming & Core CS", ("java", "core java", "jdk")),
    SkillSpec("C", "Programming & Core CS", ("c programming", "c language", "in c", "clang")),
    SkillSpec("Bash", "Programming & Core CS", ("bash", "shell scripting", "shell scripts", "sh", "zsh"), ("Linux",)),
    SkillSpec("Git", "Programming & Core CS", ("git", "version control", "github", "gitlab")),
    SkillSpec("Data Structures & Algorithms", "Programming & Core CS", ("data structures & algorithms", "data structures", "algorithms", "dsa", "leetcode"), ("Python",)),
    SkillSpec("Object-Oriented Design", "Programming & Core CS", ("object-oriented design", "oop", "ood", "object oriented programming", "solid principles")),
    SkillSpec("Unit Testing", "Programming & Core CS", ("unit testing", "unit tests", "automated tests", "tdd", "test suite", "integration tests")),

    # Backend & Web
    SkillSpec("FastAPI", "Backend & Web", ("fastapi", "fast api", "fast-api"), ("Python", "REST APIs")),
    SkillSpec("Flask", "Backend & Web", ("flask",), ("Python",)),
    SkillSpec("REST APIs", "Backend & Web", ("rest apis", "rest api", "restful", "rest endpoints", "http apis", "web apis", "backend apis", "api routes"), ("Git",)),
    SkillSpec("Node.js", "Backend & Web", ("node.js", "nodejs", "node", "express", "expressjs"), ("JavaScript",)),
    SkillSpec("React", "Backend & Web", ("react", "reactjs", "react.js", "react hooks"), ("JavaScript", "HTML & CSS")),
    SkillSpec("HTML & CSS", "Backend & Web", ("html & css", "html5", "css3", "html", "css", "static webpage", "responsive layout")),
    SkillSpec("Tailwind CSS", "Backend & Web", ("tailwind css", "tailwind", "tailwindcss"), ("HTML & CSS",)),
    SkillSpec("PostgreSQL", "Backend & Web", ("postgresql", "postgres", "pgsql", "psql"), ("SQL",)),
    SkillSpec("MongoDB", "Backend & Web", ("mongodb", "mongo", "nosql")),
    SkillSpec("System Design", "Backend & Web", ("system design", "distributed systems", "microservices", "multi-tenant"), ("REST APIs", "SQL")),

    # Data, ML & GenAI
    SkillSpec("Data Analysis", "Data & Analytics", ("data analysis", "data analytics", "eda", "exploratory data analysis", "spreadsheets", "excel", "ms excel", "cohort analysis")),
    SkillSpec("Pandas", "Data & Analytics", ("pandas", "dataframe", "dataframes"), ("Python",)),
    SkillSpec("Data Visualization", "Data & Analytics", ("data visualization", "dataviz", "matplotlib", "seaborn", "tableau", "power bi", "powerbi", "dashboards", "interactive charts"), ("Data Analysis",)),
    SkillSpec("Statistics", "Data & Analytics", ("statistics", "statistical", "hypothesis testing", "significance tests", "probability", "quantitative")),
    SkillSpec("Machine Learning", "Machine Learning & AI", ("machine learning", "ml", "supervised learning", "classification model", "churn model", "forecasting"), ("Python", "Pandas")),
    SkillSpec("Scikit-learn", "Machine Learning & AI", ("scikit-learn", "sklearn", "scikit learn"), ("Python", "Machine Learning")),
    SkillSpec("Deep Learning", "Machine Learning & AI", ("deep learning", "neural networks", "cnn", "transformers", "transformer"), ("Python", "Machine Learning")),
    SkillSpec("PyTorch", "Machine Learning & AI", ("pytorch", "torch"), ("Python", "Deep Learning")),
    SkillSpec("NLP", "Machine Learning & AI", ("nlp", "natural language processing", "text classification", "tokenization", "huggingface"), ("Python",)),
    SkillSpec("Prompt Engineering", "GenAI & LLMs", ("prompt engineering", "prompt grounding", "structured prompting", "few-shot", "json prompting"), ("Python",)),
    SkillSpec("LLM Engineering", "GenAI & LLMs", ("llm engineering", "llm", "llms", "rag", "retrieval augmented generation", "chatbot", "langchain", "agentic"), ("Python", "Prompt Engineering", "REST APIs")),
    SkillSpec("Vector Databases", "GenAI & LLMs", ("vector databases", "vector db", "faiss", "qdrant", "pinecone", "chroma", "embeddings"), ("Python",)),
    SkillSpec("Apache Spark", "Data Engineering", ("apache spark", "spark", "pyspark"), ("Python", "SQL")),
    SkillSpec("ETL Pipelines", "Data Engineering", ("etl pipelines", "etl", "data pipeline", "ingestion pipeline", "data plumbing", "batch etl"), ("Python", "SQL")),
    SkillSpec("Airflow", "Data Engineering", ("airflow", "apache airflow"), ("Python",)),

    # Cloud & DevOps
    SkillSpec("Linux", "Cloud & DevOps", ("linux", "ubuntu", "unix", "systemd", "command line")),
    SkillSpec("Docker", "Cloud & DevOps", ("docker", "docker compose", "containerized", "containerize", "containers", "dockerfile"), ("Linux",)),
    SkillSpec("Kubernetes", "Cloud & DevOps", ("kubernetes", "k8s", "kubectl", "helm"), ("Docker",)),
    SkillSpec("AWS", "Cloud & DevOps", ("aws", "amazon web services", "ec2", "aws s3", "s3", "rds", "aws cloud practitioner", "aws solutions architect")),
    SkillSpec("Terraform", "Cloud & DevOps", ("terraform", "tf", "infrastructure as code", "iac"), ("AWS",)),
    SkillSpec("CI/CD", "Cloud & DevOps", ("ci/cd", "cicd", "continuous integration", "continuous delivery", "automated deployments"), ("Git",)),
    SkillSpec("GitHub Actions", "Cloud & DevOps", ("github actions", "gh actions", "github workflow"), ("Git",)),
    SkillSpec("Monitoring & Observability", "Cloud & DevOps", ("monitoring & observability", "prometheus", "grafana", "observability", "monitoring", "uptime"), ("Docker", "Linux")),

    # Cybersecurity
    SkillSpec("Network Security", "Cybersecurity", ("network security", "pcap", "tcp/ip", "firewall", "ctf", "cybersecurity"), ("Linux",)),
    SkillSpec("Wireshark", "Cybersecurity", ("wireshark", "packet captures", "packet analysis"), ("Network Security",)),
    SkillSpec("OWASP & Web Security", "Cybersecurity", ("owasp & web security", "owasp", "owasp top 10", "sqli", "sql injection", "xss", "csrf", "burp suite"), ("REST APIs",)),
    SkillSpec("Penetration Testing", "Cybersecurity", ("penetration testing", "pentesting", "ethical hacking", "reconnaissance", "nmap"), ("Linux", "Network Security")),
    SkillSpec("IAM & Cloud Security", "Cybersecurity", ("iam & cloud security", "iam", "cloud security", "least privilege"), ("AWS",)),

    # Product, QA & Mobile
    SkillSpec("Figma", "Product & Design", ("figma", "wireframing", "ui prototyping")),
    SkillSpec("UI/UX Design", "Product & Design", ("ui/ux design", "ui/ux", "ui design", "ux", "visual craft", "usability")),
    SkillSpec("Accessibility", "Product & Design", ("accessibility", "wcag", "a11y", "aria", "keyboard-accessible"), ("HTML & CSS",)),
    SkillSpec("API Testing", "Quality Engineering", ("api testing", "postman", "api contract"), ("REST APIs",)),
    SkillSpec("Selenium", "Quality Engineering", ("selenium", "webdriver", "ui regression"), ("Python", "HTML & CSS")),
    SkillSpec("Pytest", "Quality Engineering", ("pytest",), ("Python", "Unit Testing")),
    SkillSpec("Flutter", "Mobile Engineering", ("flutter", "dart"), ("Object-Oriented Design",)),
    SkillSpec("Firebase", "Mobile Engineering", ("firebase", "firestore")),
    SkillSpec("Communication & Stakeholder Analysis", "Professional & Analytical", ("communication & stakeholder analysis", "stakeholder", "presented findings", "mentors")),
)

# Directed soft-transfer relationships: if student demonstrates `source`,
# `target` gains INFERRED_ADJACENT support with transfer weight (0..1).
ADJACENT_TRANSFER_EDGES: tuple[tuple[str, str, float], ...] = (
    ("FastAPI", "Python", 0.90),
    ("FastAPI", "REST APIs", 0.85),
    ("Flask", "Python", 0.90),
    ("Flask", "REST APIs", 0.80),
    ("Pytest", "Unit Testing", 0.90),
    ("Pytest", "Python", 0.85),
    ("Selenium", "Unit Testing", 0.60),
    ("API Testing", "REST APIs", 0.65),
    ("PostgreSQL", "SQL", 0.90),
    ("Pandas", "Python", 0.85),
    ("Pandas", "Data Analysis", 0.80),
    ("Scikit-learn", "Machine Learning", 0.85),
    ("Scikit-learn", "Python", 0.80),
    ("PyTorch", "Deep Learning", 0.85),
    ("PyTorch", "Python", 0.80),
    ("PyTorch", "Machine Learning", 0.60),
    ("Deep Learning", "Machine Learning", 0.70),
    ("LLM Engineering", "Prompt Engineering", 0.75),
    ("LLM Engineering", "Python", 0.75),
    ("LLM Engineering", "NLP", 0.60),
    ("Vector Databases", "LLM Engineering", 0.50),
    ("Apache Spark", "ETL Pipelines", 0.75),
    ("Apache Spark", "Python", 0.70),
    ("Airflow", "ETL Pipelines", 0.80),
    ("Airflow", "Python", 0.70),
    ("ETL Pipelines", "SQL", 0.60),
    ("GitHub Actions", "CI/CD", 0.85),
    ("GitHub Actions", "Git", 0.70),
    ("Kubernetes", "Docker", 0.80),
    ("Monitoring & Observability", "Linux", 0.65),
    ("Monitoring & Observability", "Docker", 0.60),
    ("Bash", "Linux", 0.75),
    ("Wireshark", "Network Security", 0.75),
    ("Penetration Testing", "Network Security", 0.70),
    ("Penetration Testing", "Linux", 0.65),
    ("OWASP & Web Security", "Network Security", 0.55),
    ("React", "JavaScript", 0.85),
    ("React", "HTML & CSS", 0.75),
    ("TypeScript", "JavaScript", 0.85),
    ("Tailwind CSS", "HTML & CSS", 0.80),
    ("Node.js", "JavaScript", 0.85),
    ("Node.js", "REST APIs", 0.70),
    ("Accessibility", "HTML & CSS", 0.70),
    ("Figma", "UI/UX Design", 0.75),
    ("Flutter", "Object-Oriented Design", 0.65),
    ("Data Visualization", "Data Analysis", 0.70),
    ("Statistics", "Data Analysis", 0.55),
)


class SkillOntology:
    """Thread-safe knowledge graph & alias index for skills."""

    def __init__(self) -> None:
        self.specs_by_name: dict[str, SkillSpec] = {s.canonical: s for s in SKILL_SPECS}
        self.alias_to_canonical: dict[str, str] = {}
        self.prereq_graph: nx.DiGraph = nx.DiGraph()
        self.transfer_graph: nx.DiGraph = nx.DiGraph()

        for spec in SKILL_SPECS:
            self.prereq_graph.add_node(spec.canonical, domain=spec.domain)
            self.transfer_graph.add_node(spec.canonical, domain=spec.domain)
            self.alias_to_canonical[spec.canonical.lower()] = spec.canonical
            for alias in spec.aliases:
                self.alias_to_canonical[alias.lower()] = spec.canonical

        for spec in SKILL_SPECS:
            for prereq in spec.prerequisites:
                if prereq in self.specs_by_name:
                    self.prereq_graph.add_edge(prereq, spec.canonical)

        for src, dst, weight in ADJACENT_TRANSFER_EDGES:
            if src in self.specs_by_name and dst in self.specs_by_name:
                self.transfer_graph.add_edge(src, dst, weight=weight)

    def normalize(self, text: str) -> str | None:
        """Exact normalized lookup for a skill or alias."""
        cleaned = text.strip().lower()
        return self.alias_to_canonical.get(cleaned)

    def domain_of(self, canonical_skill: str) -> str:
        spec = self.specs_by_name.get(canonical_skill)
        return spec.domain if spec else "General"

    def prerequisites_of(self, canonical_skill: str) -> list[str]:
        if canonical_skill not in self.prereq_graph:
            return []
        return list(self.prereq_graph.predecessors(canonical_skill))

    def transfer_supporters_for(self, target_skill: str) -> list[tuple[str, float]]:
        """Return [(source_skill, transfer_weight)] that imply partial knowledge of target_skill."""
        if target_skill not in self.transfer_graph:
            return []
        return [
            (src, float(self.transfer_graph[src][target_skill]["weight"]))
            for src in self.transfer_graph.predecessors(target_skill)
        ]

    def all_canonical_skills(self) -> list[str]:
        return list(self.specs_by_name.keys())

    def ontology_summary(self) -> dict[str, int]:
        return {
            "canonical_skills": len(self.specs_by_name),
            "aliases_registered": len(self.alias_to_canonical),
            "prerequisite_edges": self.prereq_graph.number_of_edges(),
            "adjacent_transfer_edges": self.transfer_graph.number_of_edges(),
        }


ONTOLOGY = SkillOntology()
