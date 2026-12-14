"""Live HTTP end-to-end tests against running FastAPI + static UI server."""

from __future__ import annotations

import socket
import subprocess
import sys
import time
import unittest
from pathlib import Path

import requests


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


class TestLiveServerE2E(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.port = _free_port()
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        root = str(Path(__file__).resolve().parent.parent)
        cls.proc = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "backend.main:app",
                "--host",
                "127.0.0.1",
                "--port",
                str(cls.port),
            ],
            cwd=root,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        deadline = time.time() + 30.0
        ready = False
        while time.time() < deadline:
            try:
                r = requests.get(f"{cls.base_url}/api/health", timeout=1.5)
                if r.status_code == 200:
                    ready = True
                    break
            except requests.RequestException:
                time.sleep(0.4)
        if not ready:
            cls.tearDownClass()
            raise RuntimeError("FastAPI server failed to become ready in time")

    @classmethod
    def tearDownClass(cls) -> None:
        if getattr(cls, "proc", None) is not None and cls.proc.poll() is None:
            cls.proc.terminate()
            try:
                cls.proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                cls.proc.kill()

    def test_frontend_assets_and_api_endpoints(self) -> None:
        # 1. Static SPA & assets
        r_html = requests.get(f"{self.base_url}/", timeout=5)
        self.assertEqual(r_html.status_code, 200)
        self.assertIn("SkillCompass AI", r_html.text)

        r_css = requests.get(f"{self.base_url}/static/styles.css", timeout=5)
        self.assertEqual(r_css.status_code, 200)

        r_js = requests.get(f"{self.base_url}/static/app.js", timeout=5)
        self.assertEqual(r_js.status_code, 200)

        # 2. Health, Datasets & Architecture
        r_health = requests.get(f"{self.base_url}/api/health", timeout=5)
        self.assertEqual(r_health.status_code, 200)
        self.assertEqual(r_health.json()["status"], "ok")

        r_ds = requests.get(f"{self.base_url}/api/datasets", timeout=5)
        self.assertEqual(r_ds.status_code, 200)
        self.assertGreaterEqual(len(r_ds.json()["students"]), 18)

        r_arch = requests.get(f"{self.base_url}/api/architecture", timeout=5)
        self.assertEqual(r_arch.status_code, 200)
        self.assertEqual(len(r_arch.json()["usps"]), 3)

        # 3. Free-text analysis
        r_free = requests.post(
            f"{self.base_url}/api/analyze",
            json={
                "name": "Live Bio Test",
                "raw_profile_text": (
                    "B.Tech IT student. Built FastAPI services with PostgreSQL and Docker. "
                    "Never worked with Kubernetes."
                ),
            },
            timeout=5,
        )
        self.assertEqual(r_free.status_code, 200)
        body = r_free.json()
        self.assertEqual(body["estimated_api_cost_usd"], 0.0)
        self.assertIn("Kubernetes", {n["canonical_skill"] for n in body["explicit_negations"]})

        # 4. Pathway recomputation
        r_path = requests.post(
            f"{self.base_url}/api/pathway",
            json={
                "profile": {"student_id": "STU-005"},
                "target_role_id": "ROLE-07",
                "max_budget_usd": 0,
            },
            timeout=5,
        )
        self.assertEqual(r_path.status_code, 200)
        self.assertEqual(r_path.json()["total_cost_usd"], 0.0)

        # 5. Full CSV batch evaluation
        r_audit = requests.post(f"{self.base_url}/api/evaluate-all", timeout=10)
        self.assertEqual(r_audit.status_code, 200)
        audit = r_audit.json()
        self.assertEqual(audit["failed_count"], 0)
        self.assertEqual(audit["passed_count"], audit["applicable_profiles_tested"])

        # 6. CSV templates & upload validation
        for kind in ("students", "roles", "resources"):
            r_tpl = requests.get(f"{self.base_url}/api/datasets/template/{kind}", timeout=5)
            self.assertEqual(r_tpl.status_code, 200)
            self.assertIn(",", r_tpl.text)

        r_bad_upload = requests.post(
            f"{self.base_url}/api/datasets/upload",
            json={"dataset_type": "students", "mode": "append", "csv_content": "wrong,headers\n1,2"},
            timeout=5,
        )
        self.assertEqual(r_bad_upload.status_code, 400)


if __name__ == "__main__":
    unittest.main()
