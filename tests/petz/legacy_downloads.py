"""The legacy downloads the project took in, from its tracked record of them: every module and plain file that the
asset tree's index (resources/petz/index.json) marks as a legacy download, as rows of the import plan that added them
(server.petz.additional_assets): destination, sha256 and size as imported, provenance and source. An accepted edit
(python -m tools.petz.assets accept) keeps the imported values here; the tree records them beside the edited ones.

Tests that check every imported legacy file read this rather than the owner's untracked copy of the plan
(resources/petz/imports/legacy-petz/inventory.json), so they run in every checkout that has the tree."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _imported(row: dict) -> tuple[int, str]:
    edited = row.get("edited") or {}
    return edited.get("originalSize", row["size"]), edited.get("originalSha256", row["sha256"])


def legacy_downloads(root: Path = ROOT) -> list[dict]:
    tree = root / "resources" / "petz"
    index = json.loads((tree / "index.json").read_text(encoding="utf-8"))
    rows = []
    for row in index["modules"]:
        if row["origin"] == "legacy download":
            manifest = json.loads((tree / row["tree"] / "module.json").read_text(encoding="utf-8"))["manifest"]
            size, checksum = _imported(row)
            rows.append({"destination": row["install"], "sha256": checksum, "size": size,
                         "provenance": manifest["provenance"], "source": manifest["source"]})
    for row in index["files"]:
        if row["origin"] == "legacy download":
            size, checksum = _imported(row)
            rows.append({"destination": row["install"], "sha256": checksum, "size": size,
                         "provenance": row["manifest"]["provenance"], "source": row["manifest"]["source"]})
    return rows


if __name__ == "__main__":  # the record as JSON, for the Node tests
    print(json.dumps(legacy_downloads()))
