"""Where the runtime and the tests pin original bytes: SHA-256 literals of a module, a resource or a file in petz/,
web/, tools/ and tests/. An asset whose original hash is pinned there cannot change without that code following the
change; `accept` refuses such an edit unless forced, and `python -m tools.petz.assets pins` lists them.

The places are found by the hash itself, whatever table holds it: inventories (server/petz/native_*_inventory.py and the
web/native-*-resource-inventory.js copies), packet decoders (server/petz/native_*_resources.py), evidence tables and tests.
"""

from __future__ import annotations

import json
from pathlib import Path
import re

from tools.petz.assets.tree import GAME_ROOT

REPO = GAME_ROOT.parents[1]
HASH = re.compile(rb"(?<![0-9a-fA-F])[0-9a-f]{64}(?![0-9a-fA-F])")
# Runtime code (what the game runs) and checks (what proves fidelity to the original) are told apart in reports.
RUNTIME = ("server", "web", "deploy")
CHECKS = ("tests", "tools")
SKIP_PARTS = {"__pycache__", "node_modules", "vendor", "fixtures"}


def pin_index(repo: Path = REPO) -> dict:
    """{sha256: sorted repo-relative files that contain it} for every code file of RUNTIME and CHECKS."""
    found: dict = {}
    for folder in RUNTIME + CHECKS:
        root = repo / folder
        for path in sorted(root.rglob("*")) if root.is_dir() else ():
            if path.suffix not in (".py", ".js", ".mjs") or SKIP_PARTS & set(path.parts):
                continue
            if folder == "tools" and path.is_relative_to(repo / "tools" / "petz" / "assets"):
                continue
            name = path.relative_to(repo).as_posix()
            for match in set(HASH.findall(path.read_bytes())):
                found.setdefault(match.decode("ascii"), set()).add(name)
    return {key: sorted(value) for key, value in found.items()}


def runtime_files(files: list) -> list:
    return [name for name in files if name.split("/", 1)[0] in RUNTIME]


def report(game: Path = GAME_ROOT, repo: Path = REPO) -> dict:
    """Every asset of the tree with the code that pins its bytes: {"modules": {...}, "resources": {...}, "files": {...}}
    keyed by tree path, each value the pinning files (runtime and checks)."""
    pins = pin_index(repo)
    index = json.loads((game / "index.json").read_text(encoding="utf-8"))
    out = {"modules": {}, "resources": {}, "files": {}}
    for row in index["modules"]:
        original = (row.get("edited") or {}).get("originalSha256", row["sha256"])
        out["modules"][row["tree"]] = pins.get(original, [])
        doc = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        originals = {(r["type"], r["name"], r["language"]): r["sha256"]
                     for r in ((doc.get("edited") or {}).get("original") or {}).get("entries", [])}
        for entry in doc["entries"]:
            key = (entry["type"], entry["name"], entry["language"])
            checksum = originals.get(key, entry["sha256"])
            out["resources"][f"{row['tree']}/{entry['file']} {key[0]}/{key[1]}"] = pins.get(checksum, [])
    for row in index["files"]:
        original = (row.get("edited") or {}).get("originalSha256", row["sha256"])
        out["files"][row["tree"]] = pins.get(original, [])
    return out
