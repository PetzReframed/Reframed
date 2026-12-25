"""The source job reports failures and install-dependent skips without changing outcomes."""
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
                " def test_error(self):\n"
                "  with self.subTest(label='<case>'): raise ValueError('bad input')\n"
                " @unittest.expectedFailure\n"
                " def test_unexpected_success(self): pass\n"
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
            self.assertIn("Python test failures (3)", text)
            self.assertIn("FAIL fixture_cases.Cases.test_failure", text)
            self.assertIn("ERROR fixture_cases.Cases.test_error", text)
            self.assertIn("&lt;case&gt;", text)
            self.assertIn("UNEXPECTED SUCCESS fixture_cases.Cases.test_unexpected_success", text)
            self.assertNotIn("broken fixture", text)
            self.assertIn("missing &lt;fixture&gt; (2)", text)
            self.assertIn("fixture_cases.Cases.test_skip", text)
            self.assertIn("setUpClass (fixture_cases.Missing)", text)

    def test_manifest_expands_selectors_ignores_comments_and_rejects_empty(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "sample_cases.py").write_text(
                "import unittest\n"
                "class Sample(unittest.TestCase):\n"
                " def test_ok(self): pass\n", encoding="utf-8")
            manifest = root / "suites.txt"
            manifest.write_text("# comment\n\nsample_cases.Sample.test_ok\n", encoding="utf-8")
            empty = root / "empty.txt"
            empty.write_text("# only a comment\n\n", encoding="utf-8")
            project = Path(__file__).resolve().parents[2]
            env = {**os.environ, "PYTHONPATH": str(project)}
            ok = subprocess.run([sys.executable, "-m", "tools.shared.ci_unittest", "--manifest", str(manifest)],
                                cwd=root, env=env, capture_output=True, text=True, timeout=10)
            self.assertEqual(ok.returncode, 0, ok.stderr)
            bad = subprocess.run([sys.executable, "-m", "tools.shared.ci_unittest", f"--manifest={empty}"],
                                 cwd=root, env=env, capture_output=True, text=True, timeout=10)
            self.assertEqual(bad.returncode, 1)
            self.assertIn("Empty unittest manifest", bad.stderr)
