"""Room performance summary formatter renders fixed-replay, crowded and paired tables."""
import json
from pathlib import Path
import tempfile
import unittest

from tools.petz import summarize_room_performance as summary


class SummarizeRoomPerformanceTests(unittest.TestCase):
    def test_fixed_replay_formats_passed_and_failed_reports(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            self.assertEqual(summary.format_fixed_replay(folder), "")
            replay = folder / "fixed-replay"
            replay.mkdir()
            (replay / "result.json").write_text(json.dumps({"status": "passed", "lanes": ["A1", "B1"]}), encoding="utf-8")
            self.assertEqual(summary.format_fixed_replay(folder), "Fixed replay **passed**. Matched lanes: A1, B1.\n")
            (replay / "result.json").write_text(json.dumps({"status": "failed", "lanes": [], "activeLane": "B2"}), encoding="utf-8")
            text = summary.format_fixed_replay(folder)
            self.assertIn("Fixed replay **failed**. Matched lanes: none.", text)
            self.assertIn("Last lane: B2.", text)

    def test_crowded_formats_single_and_paired_tables(self):
        row = {
            "pets": 50, "tps": 19.9, "updateMedian": 12.1, "updateP95": 24.5,
            "overBudgetUpdates": 1, "updates": 80, "fps": 20.0,
            "visibleFramePacing": {"p95Ms": 51.0}, "pointerResponse": {"medianMs": 14.0, "maxMs": 32.0},
            "workerDraws": 79, "drawCalls": 80, "nativeHeapMB": 40.2, "edgePrivateMB": 180.5,
        }
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "measure.json").write_text(json.dumps({"rows": [row]}), encoding="utf-8")
            single = summary.format_crowded(folder)
            self.assertIn("| single | 50 | 19.9 | 12.1 / 24.5 |", single)
            self.assertIn("| 14.0 / 32.0 |", single)
            (folder / "revisions.txt").write_text("before aaa\nafter bbb\n", encoding="utf-8")
            for lane in ("before", "after"):
                (folder / lane).mkdir()
                (folder / lane / "measure.json").write_text(json.dumps({"rows": [{**row, "pointerResponse": None}]}), encoding="utf-8")
            paired = summary.format_crowded(folder)
            self.assertIn("| before | 50 |", paired)
            self.assertIn("| after | 50 |", paired)
            self.assertIn("| – |", paired)

    def test_paired_formats_rows_repeats_and_worker_repeats(self):
        base = {
            "roomOptions": {"room": "Family Room", "weather": "clear", "time": "day"},
            "served": {"before": {"modules": "release"}, "after": {"modules": "release"}},
        }
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "revisions.txt").write_text("before 111\nafter 222\n", encoding="utf-8")
            (folder / "result.json").write_text(json.dumps({
                **base,
                "rows": [{"runtime": "worker", "presentationFps": 60, "pets": 8,
                          "fps": {"before": 55, "after": 60},
                          "updateP95": {"before": 30, "after": 20},
                          "intervalP95": {"before": 22, "after": 17}}],
            }), encoding="utf-8")
            self.assertIn("| worker | 60 | 8 | 55 → 60 | 30 → 20 | 22 → 17 |", summary.format_paired(folder))

            sample = {"updates": 120, "actors": 8, "fps": 20.0, "updateMedian": 10.0, "updateP95": 15.0,
                      "visibleFramePacing": {"p95Ms": 52.0}}
            (folder / "result.json").write_text(json.dumps({
                **base,
                "repeats": {"A1": sample, "A2": {**sample, "fps": 19.0},
                            "B1": {**sample, "fps": 21.0}, "B2": {**sample, "fps": 20.0}},
            }), encoding="utf-8")
            abba = summary.format_paired(folder)
            self.assertIn("| FPS | 19.00–20.00 | 20.00–21.00 | +1.00 |", abba)

            worker_row = {"pets": 10, "tps": 20.0, "updateMedian": 8.0, "updateP95": 14.0,
                          "overBudgetUpdates": 0, "updates": 600, "fps": 20.0,
                          "delivery": {"presented": 600, "published": 600, "skipped": 0},
                          "nativeHeapMB": 30.0, "edgePrivateMB": 150.0, "machineLoad": [12, 14]}
            (folder / "result.json").write_text(json.dumps({
                **base, "workerRepeats": {"A1": [worker_row]},
            }), encoding="utf-8")
            out = folder / "summary.md"
            self.assertEqual(summary.main(["--mode", "paired", "--folder", str(folder), "--summary", str(out)]), 0)
            self.assertIn("| A1 | 10 | 20.0 | 8.0 / 14.0 | 0 / 600 | 20.0 | 600 / 600 / 0 | 30.0 / 150.0 | 12 / 14 |",
                          out.read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
