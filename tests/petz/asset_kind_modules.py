"""Game modules for the kind round-trip tests and their count report.

Trees, each checked when present: the installation (PETZ_GAME_DIR) as tools.petz.assets.pe.modules reads it (Petz 5.exe
and Resource/), the legacy downloaded toys and clothes the project adds (the modules the installation lacks, made from
the resources/petz/ tree in memory by tools/petz/assets/source.py), and the installation's other PE files (installers, DirectX,
manuals, PetzPlayer), which are not game assets but carry more bitmaps, icons and cursors, read with pefile. Nothing is
loaded or run.

python -m tests.petz.asset_kind_modules [KIND ...] prints, per tree, module and kind: the resources, how many convert to
the readable format and how many stay raw and why.
"""

from __future__ import annotations

from collections import Counter
from hashlib import sha256
import importlib
import os
from pathlib import Path
import sys

from tools.petz.assets.kinds import Entry, roundtrip

ROOT = Path(__file__).resolve().parents[2]
TREES = ("installation", "legacy downloads", "other installation files")


def _game_dir() -> Path | None:
    return Path(os.environ["PETZ_GAME_DIR"]) if os.environ.get("PETZ_GAME_DIR") else None


def _other_modules(root: Path):
    """(installation path, entries) of the installation's PE files that tools.petz.assets.pe.modules leaves out (it reads
    Petz 5.exe and Resource/; Resource/Keys holds files the game writes)."""
    import pefile

    for path in sorted(path for path in root.rglob("*") if path.is_file()):
        install = path.relative_to(root).as_posix()
        if install == "Petz 5.exe" or install.startswith("Resource/"):
            continue
        with path.open("rb") as handle:
            if handle.read(2) != b"MZ":
                continue
        try:
            pe = pefile.PE(str(path), fast_load=True)
        except pefile.PEFormatError:  # MMouse.VxD is a DOS/LE driver, not a PE module
            continue
        pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY["IMAGE_DIRECTORY_ENTRY_RESOURCE"]])
        entries = []
        for kind in getattr(getattr(pe, "DIRECTORY_ENTRY_RESOURCE", None), "entries", []):
            for name in kind.directory.entries:
                for language in name.directory.entries:
                    record = language.data.struct
                    data = pe.get_data(record.OffsetToData, record.Size)
                    entries.append(Entry(str(kind.name) if kind.name is not None else kind.id,
                                         str(name.name) if name.name is not None else name.id, language.id,
                                         record.CodePage, data, install=install, size=len(data),
                                         sha256=sha256(data).hexdigest()))
        pe.close()
        for entry in entries:
            entry.module_entries = entries
        yield install, entries


def legacy_modules():
    """(installation path, PeModule) of the legacy downloaded toys and clothes, made from the asset tree in memory, in
    path order."""
    from tests.petz.legacy_downloads import legacy_downloads
    from tools.petz.assets.pe import read_pe
    from tools.petz.assets.source import game_file

    installs = sorted(row["destination"] for row in legacy_downloads() if row["destination"].endswith((".toy", ".clo")))
    game_file().source.warm(installs)  # their pictures decoded together
    for install in installs:
        module = read_pe(game_file(install).read_bytes())
        for entry in module.entries:
            entry.install = install
        yield install, module


def modules(tree: str):
    """(installation path, entries) of every module of a tree, in path order; None when the tree is not here."""
    from tools.petz.assets.pe import modules as pe_modules

    if tree == "legacy downloads":
        return ((install, module.entries) for install, module in legacy_modules())             if (ROOT / "resources/petz" / "index.json").is_file() else None
    root = _game_dir()
    if root is None:
        return None
    return ((install, module.entries) for install, module in pe_modules(root)) if tree == "installation" \
        else _other_modules(root)


class KindRoundTrip:
    """Mixin for unittest.TestCase: every resource a kind claims, in every module of each tree, comes back byte for
    byte (tools.petz.assets.kinds.roundtrip). Set kind, and the trees in which the kind must find resources."""
    kind = None
    expected_trees = TREES

    def check_tree(self, tree: str) -> None:
        found = modules(tree)
        if found is None:
            self.skipTest("Set PETZ_GAME_DIR for the original installation" if tree != "legacy downloads"
                          else "the asset tree (resources/petz/) is not in this checkout")
        total = 0
        for install, entries in found:
            claimed = [entry for entry in entries if entry.type in self.kind.TYPES]
            if claimed:
                total += len(claimed)
                with self.subTest(module=install):
                    self.assertEqual([entry.key for entry in roundtrip(self.kind, claimed)], [])
        if tree in self.expected_trees:
            self.assertGreater(total, 0)

    def test_installation_round_trips(self):
        self.check_tree("installation")

    def test_legacy_downloads_round_trip(self):
        self.check_tree("legacy downloads")

    def test_other_installation_files_round_trip(self):
        self.check_tree("other installation files")


def report(kinds: list) -> str:
    lines = []
    for tree in TREES:
        found = modules(tree)
        if found is None:
            continue
        totals = Counter()
        lines.append(f"## {tree}")
        for install, entries in found:
            for kind in kinds:
                claimed = [entry for entry in entries if entry.type in kind.TYPES]
                if not claimed:
                    continue
                failed = roundtrip(kind, claimed)
                raw = Counter(entry.note["raw"] for entry in claimed if "raw" in entry.note)
                types = Counter(str(entry.type) for entry in claimed)
                totals.update({(kind.KIND, "resources"): len(claimed), (kind.KIND, "readable"): len(claimed) - len(raw),
                               (kind.KIND, "raw"): sum(raw.values()), (kind.KIND, "not exact"): len(failed),
                               (kind.KIND, "modules"): 1})
                totals.update({(kind.KIND, f"type {key}"): value for key, value in types.items()})
                totals.update({(kind.KIND, f"raw: {key}"): value for key, value in raw.items()})
                lines.append(f"{install} | {kind.KIND} | {dict(types)} | readable {len(claimed) - sum(raw.values())}"
                             f" | raw {sum(raw.values())}{' ' + str(dict(raw)) if raw else ''}"
                             f"{' | NOT EXACT ' + str([entry.key for entry in failed]) if failed else ''}")
        lines.append(f"### {tree} totals")
        lines.extend(f"{kind} | {what} | {count}" for (kind, what), count in sorted(totals.items()))
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    names = sys.argv[1:] or ["bitmaps", "icons", "cursors", "palettes", "sprites", "filmstrips"]
    sys.stdout.write(report([importlib.import_module(f"tools.petz.assets.kinds.{name}") for name in names]))
