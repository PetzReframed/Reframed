"""Add reviewed clothing, toys and loose textures to the named asset tree (resources/petz/).

Containers are inspected as data only. Import does not establish gameplay support.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path, PurePosixPath
import re
import struct

from server.petz.assets import AssetError, PeFile
from server.petz.import_assets import ASSET_ROOT, bundle_path, digest
from server.petz.textures import indexed_bitmap


def load_identity(path: Path, expected_sha256: str | None = None) -> dict:
    pe = PeFile(path)
    if expected_sha256 is not None and digest(pe.data) != expected_sha256:
        raise AssetError("Asset source changed during identity inspection")
    rows = [r for r in pe.resources if r.kind == "10" and r.name == "1003"]
    if len(rows) != 1 or rows[0].size < 76:
        raise AssetError(f"Expected load identity records: {path.name}")
    row = rows[0]
    data = pe.data[row.offset:row.offset + row.size]
    count = struct.unpack_from("<I", data)[0]
    if not 1 <= count <= 4096 or len(data) != 4 + 72 * count:
        raise AssetError(f"Invalid load identity record count: {path.name}")
    def name(start):
        raw = data[start:start + 32]
        if b"\0" not in raw:
            raise AssetError(f"Unterminated load identity: {path.name}")
        try:
            result = raw.split(b"\0", 1)[0].decode("ascii")
        except UnicodeError as exc:
            raise AssetError(f"Non-ASCII load identity: {path.name}") from exc
        if not result:
            raise AssetError(f"Empty load identity: {path.name}")
        return result
    records = [{"internalName": name(4 + 72 * i), "displayName": name(36 + 72 * i),
                "numericId": struct.unpack_from("<I", data, 68 + 72 * i)[0],
                "category": struct.unpack_from("<I", data, 72 + 72 * i)[0]}
               for i in range(count)]
    return {**records[0], "records": records}



def _destination(key: str) -> str:
    if not isinstance(key, str) or not re.fullmatch(
            r"Resource/(?:Clothes/[\x20-\x7e]+\.clo|Toyz/[\x20-\x7e]+\.toy|(?:Textures|Downloaded_Textures)/[\x20-\x7e]+\.bmp)", key):
        raise AssetError("Additional assets require a Clothes .clo, Toyz .toy or Textures .bmp destination")
    parts = PurePosixPath(key).parts
    if len(parts) != 3 or any(c in parts[-1] for c in '\\/:*?"<>|') or parts[-1].endswith((' ', '.')):
        raise AssetError("Invalid additional asset destination")
    if len(parts[-1]) > 127:
        raise AssetError("Additional asset filename exceeds native path budget")
    return key


def import_additional_assets(plan_path: Path, root: Path = ASSET_ROOT, tree: Path | None = None) -> dict:
    """Import an explicit version-1 plan into the named tree the asset directory root is made from.

    Each files row supplies source, destination, sha256 and provenance. Existing
    filenames and byte-identical assets are rejected, checked against the game's files
    as the tree makes them today. Internal identity variants require exact reviewed
    conflicts, a reason and a separate effective ID. The server must be stopped.

    The files go into resources/petz/ where a person looks for them (toys/<toy>/,
    clothes/<garment>/, textures/), marked as legacy downloads in its index, and root
    (an asset directory python -m tools.petz.assets build made: build.json) is built again.
    """
    root = root.resolve()
    plan = json.loads(plan_path.read_text(encoding="utf-8-sig"))
    if not isinstance(plan, dict) or plan.get("version") != 1 or not isinstance(plan.get("files"), list) or not plan["files"]:
        raise AssetError("Expected a nonempty version-1 additional asset plan")
    if not (root / "build.json").is_file():
        raise AssetError(f"{root} is not an asset directory a build made (python -m tools.petz.assets build --out DIR)")
    from tools.petz.assets.build import ensure_built
    from tools.petz.assets.source import store
    from tools.petz.assets.tree import GAME_ROOT
    tree = (tree or GAME_ROOT).resolve()
    ensure_built(root, tree)
    held = store(tree).root  # the checks below compare with the game's files as the tree makes them today
    manifest = json.loads((held / "manifest.json").read_bytes())
    files = manifest["files"]
    names = {key.casefold() for key in files}
    hashes = {entry["sha256"] for entry in files.values()}
    source_hashes = {key: entry["sha256"] for key, entry in files.items()}
    internal, numeric = {}, {}
    effective_ids = {entry["compatibility"]["effectiveId"] for entry in files.values()
                     if "compatibility" in entry and "effectiveId" in entry["compatibility"]}
    for key in files:
        if key.startswith(("Resource/Clothes/", "Resource/Toyz/")) and key.lower().endswith((".clo", ".toy")):
            identity = load_identity(bundle_path(held, key))
            for record in identity.get("records", [identity]):
                internal.setdefault(record["internalName"].casefold(), []).append(key)
                numeric.setdefault(record["numericId"], key)
    prepared = []
    for row in plan["files"]:
        if not isinstance(row, dict):
            raise AssetError("Invalid additional asset plan row")
        key = _destination(row.get("destination"))
        target = bundle_path(held, key)
        if key.casefold() in names or target.exists():
            raise AssetError(f"Additional asset would overwrite an existing path: {key}")
        source = Path(row["source"])
        if not source.is_absolute() or source.is_symlink() or not source.is_file():
            raise AssetError("Additional asset source must be an absolute regular file")
        if source.resolve().is_relative_to(root):
            raise AssetError("Additional asset source must be separate from the bundle")
        payload = source.read_bytes()
        checksum = digest(payload)
        if checksum != row.get("sha256"):
            raise AssetError(f"Additional asset source checksum mismatch: {key}")
        if checksum in hashes:
            raise AssetError(f"Duplicate additional asset bytes: {key}")
        provenance = row.get("provenance")
        if not isinstance(provenance, str) or not provenance.strip():
            raise AssetError("Additional asset requires provenance")
        entry = {"size": len(payload), "sha256": checksum, "source": str(source), "provenance": provenance}
        if key.lower().endswith(".bmp"):
            indexed_bitmap(payload)
        else:
            identity = load_identity(source, checksum)
            records = identity.get("records", [identity])
            collisions, identity_collisions = [], []
            for record in records:
                for previous in internal.get(record["internalName"].casefold(), []):
                    identity_collisions.append({"internalName": record["internalName"],
                                                "conflictsWith": previous,
                                                "sha256": source_hashes[previous]})
                if record["numericId"] in numeric:
                    collisions.append({"numericId": record["numericId"], "conflictsWith": numeric[record["numericId"]]})
            reviewed = row.get("internal_identity_conflicts", [])
            if identity_collisions != reviewed:
                raise AssetError(f"Conflicting internal asset identity requires exact reviewed conflicts: {key}")
            variant_reason = row.get("variant_reason")
            if identity_collisions and (not isinstance(variant_reason, str) or not variant_reason.strip()):
                raise AssetError("Internal identity variant requires variant_reason")
            if not identity_collisions and variant_reason is not None:
                raise AssetError("variant_reason requires internal identity conflicts")
            effective_id = row.get("effective_id")
            if (collisions or identity_collisions) and effective_id is None:
                raise AssetError(f"Conflicting asset identity requires effective_id: {key}")
            if effective_id is not None:
                if not isinstance(effective_id, str) or not re.fullmatch(r"[a-z][a-z0-9_-]*:[a-z0-9_-]+", effective_id):
                    raise AssetError("effective_id requires an explicit namespaced identity")
                if effective_id in effective_ids:
                    raise AssetError("Duplicate effective_id")
                effective_ids.add(effective_id)
                entry["compatibility"] = {"effectiveId": effective_id,
                                          "originalNumericId": identity["numericId"],
                                          "runtimeSupported": False, "numericConflicts": collisions}
                if identity_collisions:
                    entry["compatibility"].update(internalConflicts=identity_collisions,
                                                  variantReason=variant_reason)
            entry["loadIdentity"] = identity
            for record in records:
                internal.setdefault(record["internalName"].casefold(), []).append(key)
                numeric.setdefault(record["numericId"], key)
        names.add(key.casefold())
        hashes.add(checksum)
        source_hashes[key] = checksum
        prepared.append((key, target, payload, entry))
    return _import_into_tree(prepared, root, tree)


def _import_into_tree(prepared: list, root: Path, tree: Path) -> dict:
    """Add validated rows to the named tree as legacy downloads, then build root from it; on a failure the tree is
    put back and root built again from it."""
    from tools.petz.assets.add import INDEX_FILES, add, take_back
    from tools.petz.assets.build import build
    lock = tree / ".importing"
    try:
        stream = lock.open("x")
    except FileExistsError as exc:
        raise AssetError("Another asset import is active") from exc
    try:
        with stream:
            stream.write("Adding reviewed additional resources to the asset tree; stop the server.\n")
        rows = [(key, payload, "legacy download",
                 # as the source manifest keeps it (sorted keys), which is what extract copies into the tree
                 json.loads(json.dumps({k: v for k, v in entry.items() if k not in ("size", "sha256")}, sort_keys=True)))
                for key, _, payload, entry in prepared]
        before = {path: path.read_bytes() for path in (tree / name for name in INDEX_FILES) if path.is_file()}
        written = add(rows, tree)
        try:
            build(tree, root)
        except BaseException:
            take_back(tree, set(written), before)
            build(tree, root)
            raise
    finally:
        lock.unlink()
    from tools.petz.assets.source import Source
    return json.loads(Source(tree).read("manifest.json"))  # the build checked every file it makes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plan", required=True, type=Path)
    parser.add_argument("--assets-dir", type=Path, default=ASSET_ROOT)
    parser.add_argument("--tree", type=Path, help="the named asset tree a generated --assets-dir is made from (default: resources/petz/)")
    args = parser.parse_args()
    manifest = import_additional_assets(args.plan, args.assets_dir, args.tree)
    print(f"Validated bundle: {len(manifest['files'])} source files")


if __name__ == "__main__":
    main()
