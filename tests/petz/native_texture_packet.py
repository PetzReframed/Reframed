"""Print the original texture packet for the local native XLoad comparison."""

from functools import cache
from hashlib import sha256
import json
import os
from pathlib import Path
from types import SimpleNamespace

from server.petz.assets import AssetStore, PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_texture_resources import native_texture_resource_packet


def prefer_verified_texture_modules(assets: AssetStore, installation: Path) -> None:
    """Use exact installed bytes for the queried PE modules when available."""
    root = installation.resolve()
    rebuild = assets.pe

    @cache
    def resolve_module(path):
        row = path.source.modules.get(path.as_posix())
        if row and row.get("origin") == "installation":
            doc_path = path.source.game / row["tree"] / "module.json"
            doc = json.loads(doc_path.read_text(encoding="utf-8"))
            if all(row[key] == doc[key] for key in ("install", "size", "sha256")):
                try:
                    original = (root / row["install"]).resolve()
                    if original.is_relative_to(root) and original.is_file() and original.stat().st_size == row["size"]:
                        data = original.read_bytes()
                        if len(data) == row["size"] and sha256(data).hexdigest() == row["sha256"]:
                            return PeFile(SimpleNamespace(name=original.name, read_bytes=lambda: data))
                except OSError:
                    pass
        return rebuild(path)

    assets.pe = resolve_module


def main():
    assets = load_project_assets()
    if installation := os.environ.get("PETZ_GAME_DIR"):
        prefer_verified_texture_modules(assets, Path(installation))
    print(json.dumps(native_texture_resource_packet(assets, next(iter(assets.breeds)))))


if __name__ == "__main__":
    main()
