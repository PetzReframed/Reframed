"""Temporary directory cleanup helper keeps deletions inside RUNNER_TEMP."""
import contextlib
import io
from pathlib import Path
import tempfile
import unittest

from tools.shared import ci_cleanup_temp


class CiCleanupTempTests(unittest.TestCase):
    def test_removes_matching_child_and_ignores_unset_or_missing_paths(self):
        with tempfile.TemporaryDirectory() as parent:
            target = Path(parent) / "petz-ready-abc"
            target.mkdir()
            (target / "file.txt").write_text("data", encoding="utf-8")
            self.assertEqual(ci_cleanup_temp.main(["--env", "WORK", "--prefix", "petz-ready-"],
                                                  {"WORK": str(target), "RUNNER_TEMP": parent}), 0)
            self.assertFalse(target.exists())
            self.assertEqual(ci_cleanup_temp.main(["--env", "WORK", "--prefix", "petz-ready-"],
                                                  {"WORK": str(target), "RUNNER_TEMP": parent}), 0)
            self.assertEqual(ci_cleanup_temp.main(["--env", "WORK", "--prefix", "petz-ready-"],
                                                  {"RUNNER_TEMP": parent}), 0)

    def test_refuses_wrong_prefix_parent_or_outside_path(self):
        with tempfile.TemporaryDirectory() as parent, tempfile.TemporaryDirectory() as other:
            wrong_prefix = Path(parent) / "other-abc"
            wrong_prefix.mkdir()
            outside = Path(other) / "petz-ready-abc"
            outside.mkdir()
            for candidate in (wrong_prefix, outside, Path(parent)):
                with self.subTest(candidate=candidate):
                    err = io.StringIO()
                    with contextlib.redirect_stderr(err):
                        code = ci_cleanup_temp.main(["--env", "WORK", "--prefix", "petz-ready-"],
                                                    {"WORK": str(candidate), "RUNNER_TEMP": parent})
                    self.assertEqual(code, 1)
                    self.assertIn("Refusing cleanup outside", err.getvalue())
                    self.assertTrue(candidate.exists())


if __name__ == "__main__":
    unittest.main()
