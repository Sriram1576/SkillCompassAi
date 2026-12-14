"""Data integrity and SkillOntology DAG verification tests."""

from __future__ import annotations

import shutil
import tempfile
import unittest
from pathlib import Path

import networkx as nx

from backend.config import CONFIG
from backend.core.data_loader import CSVDataRepository
from backend.core.ontology import ONTOLOGY


class TestDataAndOntology(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.repo = CSVDataRepository()

    def test_csv_datasets_non_empty(self) -> None:
        self.assertGreaterEqual(len(self.repo.list_students()), 15)
        self.assertGreaterEqual(len(self.repo.list_roles()), 10)
        self.assertGreaterEqual(len(self.repo.list_resources()), 40)

    def test_all_role_and_resource_skills_exist_in_ontology(self) -> None:
        for role in self.repo.list_roles():
            for req in list(role.required_skills) + list(role.preferred_skills):
                self.assertIn(
                    req.skill,
                    ONTOLOGY.specs_by_name,
                    f"Role {role.role_id} references unknown skill '{req.skill}'",
                )
        for res in self.repo.list_resources():
            self.assertIn(
                res.target_skill,
                ONTOLOGY.specs_by_name,
                f"Resource {res.resource_id} target_skill '{res.target_skill}' missing in ontology",
            )
            for prereq in res.prerequisites:
                self.assertIn(
                    prereq,
                    ONTOLOGY.specs_by_name,
                    f"Resource {res.resource_id} prerequisite '{prereq}' missing in ontology",
                )

    def test_ontology_prerequisite_graph_is_dag(self) -> None:
        self.assertTrue(nx.is_directed_acyclic_graph(ONTOLOGY.prereq_graph))

    def test_csv_ingest_and_append_student_isolated(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            s_csv = tmp_dir / "students.csv"
            r_csv = tmp_dir / "roles.csv"
            res_csv = tmp_dir / "resources.csv"
            shutil.copy(CONFIG.students_csv, s_csv)
            shutil.copy(CONFIG.roles_csv, r_csv)
            shutil.copy(CONFIG.resources_csv, res_csv)

            repo = CSVDataRepository(students_csv=s_csv, roles_csv=r_csv, resources_csv=res_csv)
            initial_count = len(repo.list_students())

            # Append single student
            created = repo.append_student(
                name="Test Newcomer",
                education="B.Tech CSE 3rd Year",
                skills="Python; SQL",
                projects="Built REST API with FastAPI",
            )
            self.assertEqual(len(repo.list_students()), initial_count + 1)
            self.assertTrue(created.student_id.startswith("STU-"))

            # Append CSV with UTF-8 BOM
            tpl = "\ufeff" + repo.get_csv_template("students")
            processed = repo.ingest_csv("students", tpl, mode="append")
            self.assertEqual(processed, 1)
            self.assertIsNotNone(repo.get_student("STU-901"))

            # Replace mode
            processed_rep = repo.ingest_csv("students", tpl, mode="replace")
            self.assertEqual(processed_rep, 1)
            self.assertEqual(len(repo.list_students()), 1)

            # Invalid header rejected cleanly
            with self.assertRaises(ValueError):
                repo.ingest_csv("students", "bad_col,other\n1,2", mode="append")


if __name__ == "__main__":
    unittest.main()
