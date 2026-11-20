"""Write the derived previews of resources/petz/ again (<stem>.preview.png and the like), from the tree's own files.

Previews are for looking at: the build never reads them, Git does not track them (.gitignore), and extract writes
them too. This command remakes them in a fresh checkout without the original installation.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

from tools.petz.assets.build import module_payloads
from tools.petz.assets.kinds import is_preview, kinds as registered_kinds
from tools.petz.assets.tree import GAME_ROOT


def previews(game: Path = GAME_ROOT) -> int:
    game = Path(game).resolve()
    index = json.loads((game / "index.json").read_text(encoding="utf-8"))
    registered = registered_kinds()
    by_name = {kind.KIND: kind for kind in registered}
    modules = []
    for row in index["modules"]:
        doc = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        entries, payloads = module_payloads(game, row["tree"], doc, registered)
        groups: dict = {}
        for entry, recorded in zip(entries, doc["entries"]):
            entry.data, entry.note, entry.file = payloads[entry], {}, None
            if recorded["kind"] in by_name:
                groups.setdefault(by_name[recorded["kind"]], []).append(entry)
        modules.append((row["tree"], entries, groups))
    everything = [entry for _, entries, _ in modules for entry in entries]
    for kind in registered:
        if hasattr(kind, "prepare"):
            kind.prepare(everything)
    written = 0
    for tree, _, groups in modules:
        for kind, members in groups.items():
            for path, payload in kind.to_files(members).items():
                if not is_preview(path):
                    continue
                target = game / tree / path
                if not target.is_file() or target.read_bytes() != payload:
                    target.parent.mkdir(parents=True, exist_ok=True)
                    temporary = target.with_name(target.name + ".part")
                    temporary.write_bytes(payload)
                    os.replace(temporary, target)
                written += 1
    return written
