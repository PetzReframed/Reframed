"""Round trips shared by the tests/test_assets_<kind>.py files of the text and data kinds.

Every resource of a kind, in every module the runtime uses (the original installation from PETZ_GAME_DIR and the
legacy toys and clothes the project adds, made from the resources/petz/ tree in memory), goes to files and back through
tools.petz.assets.kinds.roundtrip and must come back byte-identical.

python -m tests.petz.asset_kind_roundtrip [KIND_MODULE ...] prints the per-module count report (needs PETZ_GAME_DIR).
"""

from __future__ import annotations

from collections import Counter
import importlib
import os
from pathlib import Path
import sys

SKIP = "Set PETZ_GAME_DIR (the original Petz 5 installation) for the asset kind round trips"
D_KINDS = ("strings", "dialogs", "menus", "accelerators", "version", "load_info", "state_names", "text", "lnz",
           "scripts", "animations", "surface_maps")


def form(path: str) -> str:
    """How a file holds its resource: converted to JSON, kept raw beside a failed conversion, or the original bytes."""
    return "json" if path.endswith(".json") else "raw" if path.endswith(".raw") else "bytes"


def round_trip(kind) -> tuple[list, list]:
    """([(source, install, entries, Counter of file forms)], [(source, install, resource key) not exact])."""
    from tests.petz.asset_kind_modules import legacy_modules
    from tools.petz.assets.kinds import roundtrip
    from tools.petz.assets.pe import modules
    rows, failures = [], []
    game = Path(os.environ["PETZ_GAME_DIR"])
    for source, found in ((game.name, modules(game)), ("legacy downloads", legacy_modules())):
        for install, module in found:
            entries = [entry for entry in module.entries if entry.type in kind.TYPES]
            if not entries:
                continue
            failures += [(source, install, entry.key) for entry in roundtrip(kind, entries)]
            rows.append((source, install, len(entries), Counter(form(path) for path in {e.file for e in entries})))
    return rows, failures


def summary(kind, rows: list) -> str:
    total = sum((counts for *_, counts in rows), Counter())
    return (f"{kind.KIND}: {sum(n for _, _, n, _ in rows)} resources in {len(rows)} modules -> "
            f"{sum(total.values())} files ({total['json']} JSON, {total['bytes']} original bytes, "
            f"{total['raw']} kept raw)")


def main(names: list) -> None:
    for name in names or D_KINDS:
        kind = importlib.import_module(f"tools.petz.assets.kinds.{name}")
        rows, failures = round_trip(kind)
        print(f"\n## {summary(kind, rows)}; {len(failures)} not exact\n")
        print("| source | module | resources | JSON | original bytes | kept raw |")
        print("| --- | --- | --- | --- | --- | --- |")
        for source, install, count, forms in rows:
            print(f"| {source} | {install} | {count} | {forms['json']} | {forms['bytes']} | {forms['raw']} |")
        for failure in failures:
            print("NOT EXACT:", *failure)


if __name__ == "__main__":
    if not os.environ.get("PETZ_GAME_DIR"):
        sys.exit(SKIP)
    main(sys.argv[1:])
