"""The source job reports install-dependent skips without changing unittest outcomes."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


class SummaryTests(unittest.TestCase):
    def test_cli_lists_case_and_class_skips_and_propagates_failure(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "fixture_cases.py").write_text(
                "import unittest\n"
                "class Cases(unittest.TestCase):\n"
                " @unittest.skip('missing <fixture>')\n"
                " def test_skip(self): pass\n"
                " def test_failure(self): self.fail('broken fixture')\n"
                "class Missing(unittest.TestCase):\n"
                " @classmethod\n"
                " def setUpClass(cls): raise unittest.SkipTest('missing <fixture>')\n"
                " def test_case(self): pass\n", encoding="utf-8")
            summary = root / "summary.md"
            summary.write_text("Existing results\n", encoding="utf-8")
            project = Path(__file__).resolve().parents[2]
            env = {**os.environ, "GITHUB_STEP_SUMMARY": str(summary), "PYTHONPATH": str(project)}
            run = subprocess.run([sys.executable, "-m", "tools.shared.ci_unittest", "fixture_cases"],
                                 cwd=root, env=env, capture_output=True, text=True, timeout=10)
            self.assertEqual(run.returncode, 1, run.stderr)
            self.assertIn("broken fixture", run.stderr)
            text = summary.read_text(encoding="utf-8")
            self.assertTrue(text.startswith("Existing results\n"))
            self.assertIn("missing &lt;fixture&gt; (2)", text)
            self.assertIn("fixture_cases.Cases.test_skip", text)
            self.assertIn("setUpClass (fixture_cases.Missing)", text)
