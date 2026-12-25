"""Format GitHub job summaries for Petz room performance benchmark runs."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import sys


def format_fixed_replay(folder: Path) -> str:
    result = folder / "fixed-replay" / "result.json"
    if not result.is_file():
        return ""
    report = json.loads(result.read_text(encoding="utf-8"))
    lines = [f"Fixed replay **{report['status']}**. Matched lanes: {', '.join(report['lanes']) or 'none'}."]
    if report["status"] != "passed":
        lines.append(f"Last lane: {report.get('activeLane', 'setup')}. See the replay artifact for details.")
    return "\n".join(lines) + "\n"


def format_crowded(folder: Path) -> str:
    lanes = ["before", "after"] if (folder / "revisions.txt").exists() else ["."]
    lines = [
        "| Run | Pets | TPS | Update median / p95 ms | Over 50 ms | FPS | Visible gap p95 ms | Pointer median / max ms | Worker draws / attempts | Native / browser private MiB |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    for lane in lanes:
        rows = json.loads((folder / lane / "measure.json").read_text(encoding="utf-8"))["rows"]
        label = lane if lane != "." else "single"
        for row in rows:
            response = row.get("pointerResponse")
            pointer = f"{response['medianMs']} / {response['maxMs']}" if response else "–"
            lines.append(
                f"| {label} | {row['pets']} | {row['tps']} | {row['updateMedian']} / {row['updateP95']} | "
                f"{row['overBudgetUpdates']} / {row['updates']} | {row['fps']} | {row['visibleFramePacing']['p95Ms']} | "
                f"{pointer} | {row['workerDraws']} / {row['drawCalls']} | {row['nativeHeapMB']} / {row['edgePrivateMB']} |"
            )
    return "\n".join(lines) + "\n"


def format_paired(folder: Path) -> str:
    report = json.loads((folder / "result.json").read_text(encoding="utf-8"))
    room = report["roomOptions"]
    lines = [
        "Before and after on the same saved household. Each lane follows a live simulation.\n",
        f"Room: {room['room']}. Weather: {room['weather']}. Time: {room['time']}. "
        f"Served modules: {report['served']['before']['modules']} / {report['served']['after']['modules']}.\n",
        (folder / "revisions.txt").read_text(encoding="utf-8").replace("\n", "  \n"),
    ]
    if "workerRepeats" in report:
        lines.extend([
            "| Run | Pets | TPS | Tick median / p95 ms | Over 50 ms | FPS | Presented / published / skipped | Native / browser private MiB | CPU % before / after |",
            "|---|---:|---:|---:|---:|---:|---:|---:|---:|",
        ])
        for label, rows in report["workerRepeats"].items():
            for row in rows:
                delivery = row["delivery"]
                lines.append(
                    f"| {label} | {row['pets']} | {row['tps']} | {row['updateMedian']} / {row['updateP95']} | "
                    f"{row['overBudgetUpdates']} / {row['updates']} | {row['fps']} | "
                    f"{delivery['presented']} / {delivery['published']} / {delivery['skipped']} | "
                    f"{row['nativeHeapMB']} / {row['edgePrivateMB']} | {row['machineLoad'][0]} / {row['machineLoad'][1]} |"
                )
        return "\n".join(lines) + "\n"
    if "repeats" in report:
        runs = report["repeats"]
        lines.extend([
            "| Lane | Updates | Actors at end | FPS | Update p50 (ms) | Update p95 (ms) | Visible p95 (ms) |",
            "|---|---:|---:|---:|---:|---:|---:|",
        ])
        for lane, row in runs.items():
            lines.append(
                f"| {lane} | {row['updates']} | {row['actors']} | {row['fps']} | "
                f"{row['updateMedian']} | {row['updateP95']} | {row['visibleFramePacing']['p95Ms']} |"
            )
        lines.extend([
            "\n| Metric | Baseline range (A1, A2) | Candidate range (B1, B2) | Candidate minus baseline mean |",
            "|---|---:|---:|---:|",
        ])
        for name, unit in [("fps", "FPS"), ("updateMedian", "Update p50 (ms)"), ("updateP95", "Update p95 (ms)")]:
            a = [runs["A" + n][name] for n in ("1", "2")]
            b = [runs["B" + n][name] for n in ("1", "2")]
            lines.append(f"| {unit} | {min(a):.2f}–{max(a):.2f} | {min(b):.2f}–{max(b):.2f} | {(sum(b) - sum(a)) / 2:+.2f} |")
        return "\n".join(lines) + "\n"
    lines.extend([
        "| Runtime | Target FPS | Pets | Measured FPS | Update p95 (ms) | Interval p95 (ms) |",
        "|---|---:|---:|---:|---:|---:|",
    ])
    for row in report["rows"]:
        metrics = [f"{row[key]['before']} → {row[key]['after']}" for key in ("fps", "updateP95", "intervalP95")]
        lines.append(f"| {row['runtime']} | {row['presentationFps']} | {row['pets']} | {' | '.join(metrics)} |")
    return "\n".join(lines) + "\n"


FORMATTERS = {
    "fixed-replay": format_fixed_replay,
    "crowded": format_crowded,
    "paired": format_paired,
}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=sorted(FORMATTERS), required=True)
    parser.add_argument("--folder", type=Path, required=True)
    parser.add_argument("--summary", type=Path)
    args = parser.parse_args(argv)
    text = FORMATTERS[args.mode](args.folder)
    if not text:
        return 0
    summary = args.summary or (Path(os.environ["GITHUB_STEP_SUMMARY"]) if os.environ.get("GITHUB_STEP_SUMMARY") else None)
    if summary:
        with summary.open("a", encoding="utf-8") as handle:
            handle.write(text)
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
