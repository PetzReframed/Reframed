"""Inventory native sprite metadata without loading modules or exporting their payloads."""

from __future__ import annotations

import argparse
import csv
from hashlib import sha256
from io import StringIO
import json
from pathlib import Path, PureWindowsPath
import re
import struct

from petz.assets import AssetError, PeFile, unpack

EXE_SHA256 = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
ROOT = Path(__file__).resolve().parents[1]
DOCS_ROOT = ROOT.parent / "Petz5Reframed-Docs"
WORKBOOK = DOCS_ROOT / "data" / "behavior-text" / "02-toyz-adjectives.tsv"
OUTPUT = DOCS_ROOT / "data" / "sprites"
TYPE_NAME = re.compile(rb"\.\?AV([A-Za-z0-9_]+)@@\x00")


def address(pe: PeFile, image_base: int, offset: int, size: int = 1) -> int:
    for rva, raw_size, raw in pe.sections:
        if raw <= offset and offset + size <= raw + raw_size and offset + size <= len(pe.data):
            return image_base + rva + offset - raw
    raise AssetError(f"Sprite metadata at file offset {offset} is not section-backed")


def image_layout(pe: PeFile) -> tuple[int, list[tuple[int, int]]]:
    header = unpack(pe.data, "<I", 60)[0]
    image_base = unpack(pe.data, "<I", header + 52)[0]
    section_count = unpack(pe.data, "<H", header + 6)[0]
    sections = header + 24 + unpack(pe.data, "<H", header + 20)[0]
    code = []
    for index in range(section_count):
        entry = sections + 40 * index
        if unpack(pe.data, "<I", entry + 36)[0] & 0x20000000:
            rva, size = unpack(pe.data, "<II", entry + 12)
            code.append((image_base + rva, image_base + rva + size))
    return image_base, code


def class_metadata(pe: PeFile, names: set[str], *, include_secondary: bool = False) -> dict:
    image_base, code = image_layout(pe)

    def read(va: int, fmt: str) -> tuple:
        return unpack(pe.data, fmt, pe.rva_offset(va - image_base, struct.calcsize(fmt)))

    def type_name(va: int) -> str:
        offset = pe.rva_offset(va + 8 - image_base, 1)
        match = TYPE_NAME.match(pe.data, offset)
        if match is None:
            raise AssetError(f"Unsupported RTTI type name at {va:#x}")
        address(pe, image_base, offset, len(match.group()))
        return match[1].decode("ascii")

    def references(value: int) -> list[int]:
        return [match.start() for match in re.finditer(re.escape(struct.pack("<I", value)), pe.data)
                if match.start() % 4 == 0]

    result = []
    for match in TYPE_NAME.finditer(pe.data):
        name = match[1].decode("ascii")
        if name not in names:
            continue
        descriptor = address(pe, image_base, match.start() - 8, len(match.group()) + 8)
        tables, secondary = [], []
        offset_pattern = rb"[\x00-\xff]{4}" if include_secondary else re.escape(b"\0" * 4)
        pattern = re.escape(b"\0" * 4) + offset_pattern + re.escape(b"\0" * 4 + struct.pack("<I", descriptor))
        for locator in re.finditer(pattern, pe.data):
            if locator.start() % 4:
                continue
            locator_va = address(pe, image_base, locator.start(), 20)
            vtables = []
            for offset in references(locator_va):
                first = unpack(pe.data, "<I", offset + 4)[0]
                if any(start <= first < end for start, end in code):
                    read(first, "<B")
                    vtables.append({"address": f"{address(pe, image_base, offset + 4, 4):#010x}",
                                    "firstFunction": f"{first:#010x}"})
            if not vtables:
                continue
            hierarchy = read(locator_va + 16, "<I")[0]
            signature, attributes, count, array = read(hierarchy, "<IIII")
            if signature != 0 or not 1 <= count <= 256:
                raise AssetError(f"Unsupported RTTI hierarchy for {name}")
            bases = []
            subtree_ends = [count]
            for index, pointer in enumerate(read(array, f"<{count}I")):
                base_type, contained, member, vbtable, vbase, flags = read(pointer, "<IIiiiI")
                while subtree_ends and index == subtree_ends[-1]:
                    subtree_ends.pop()
                end = index + contained + 1
                if not subtree_ends or end > subtree_ends[-1]:
                    raise AssetError(f"Invalid RTTI subtree for {name}")
                subtree_ends.append(end)
                bases.append({"name": type_name(base_type), "typeDescriptor": f"{base_type:#010x}",
                              "containedBases": contained, "memberDisplacement": member,
                              "vbtableDisplacement": vbtable, "vbaseDisplacement": vbase,
                              "attributes": flags})
            if bases[0]["typeDescriptor"] != f"{descriptor:#010x}" or bases[0]["containedBases"] != count - 1:
                raise AssetError(f"RTTI hierarchy root does not match {name}")
            direct = []
            index = 1
            while index < count:
                direct.append(bases[index]["name"])
                index += bases[index]["containedBases"] + 1
            table = {"locator": f"{locator_va:#010x}", "hierarchyDescriptor": f"{hierarchy:#010x}",
                     "hierarchyAttributes": attributes, "directBases": direct,
                     "hierarchy": bases, "vtables": vtables}
            object_offset = read(locator_va + 4, "<I")[0]
            if object_offset:
                secondary.append({"objectOffset": object_offset, **table})
            else:
                tables.append(table)
        item = {"name": name, "typeDescriptor": f"{descriptor:#010x}",
                "fileOffset": match.start() - 8, "primaryTables": tables}
        if include_secondary:
            item["secondaryTables"] = secondary
        result.append(item)
    return {"imageBase": f"{image_base:#010x}", "types": sorted(result, key=lambda item: item["name"])}


def primary_sprite_metadata(pe: PeFile) -> dict:
    names = {match[1].decode("ascii") for match in TYPE_NAME.finditer(pe.data)
             if match[1].startswith(b"Sprite_")}
    return class_metadata(pe, names)


def named_exports(pe: PeFile) -> list[dict]:
    image_base, _ = image_layout(pe)
    header = unpack(pe.data, "<I", 60)[0]
    directory, size = unpack(pe.data, "<II", header + 120)
    if directory == 0 and size == 0:
        return []
    if not directory or size < 40:
        raise AssetError("Invalid PE export directory")

    def read(rva: int, fmt: str) -> tuple:
        return unpack(pe.data, fmt, pe.rva_offset(rva, struct.calcsize(fmt)))

    def text(rva: int) -> str:
        offset = pe.rva_offset(rva, 1)
        end = pe.data.find(b"\0", offset, offset + 4096)
        if end == -1:
            raise AssetError("Unterminated PE export string")
        pe.rva_offset(rva, end - offset + 1)
        try:
            return pe.data[offset:end].decode("ascii")
        except UnicodeDecodeError as exc:
            raise AssetError("Non-ASCII PE export string") from exc

    _, _, _, _, _, ordinal_base, count, name_count, functions, names, ordinals = read(directory, "<IIHHIIIIIII")
    if count > 65536 or name_count > 65536 or (name_count and not count):
        raise AssetError("Unsupported PE export count")
    if not name_count:
        return []
    function_rvas = read(functions, f"<{count}I")
    result = []
    for pointer, index in zip(read(names, f"<{name_count}I"), read(ordinals, f"<{name_count}H")):
        if index >= count or function_rvas[index] == 0:
            raise AssetError("Invalid named PE export ordinal or function")
        rva = function_rvas[index]
        forwarder = text(rva) if directory <= rva < directory + size else None
        if not 0 < rva < unpack(pe.data, "<I", header + 80)[0]:
            raise AssetError("Named PE export points outside its virtual image")
        result.append({"name": text(pointer), "ordinal": ordinal_base + index,
                       "address": f"{image_base + rva:#010x}", "forwarder": forwarder})
    return result


def vtable_slots(pe: PeFile, table_address: int) -> tuple[list[int], int]:
    image_base, code = image_layout(pe)
    slots = []
    for index in range(1024):
        offset = pe.rva_offset(table_address - image_base + index * 4, 4)
        target = unpack(pe.data, "<I", offset)[0]
        if not any(start <= target < end for start, end in code):
            return slots, target
        pe.rva_offset(target - image_base, 1)
        slots.append(target)
    raise AssetError("Native vtable executable-pointer prefix exceeds the 1024-slot limit")


def deleting_destructor(pe: PeFile, function_address: int) -> dict | None:
    image_base, code = image_layout(pe)
    offset = pe.rva_offset(function_address - image_base, 1)
    raw = pe.data[offset:offset + 41]
    if (len(raw) != 41 or raw[:4] != b"\x56\x8b\xf1\xe8"
            or raw[8:10] != b"\x8d\x8e" or raw[14] != 0xE8
            or raw[19:28] != b"\xf6\x44\x24\x08\x01\x74\x09\x56\xe8"
            or raw[32:] != b"\x83\xc4\x04\x8b\xc6\x5e\xc2\x04\x00"):
        return None
    pe.rva_offset(function_address - image_base, len(raw))
    targets = {}
    for name, position in (("destructor", 3), ("virtualBaseDestructor", 14), ("deallocator", 27)):
        target = (function_address + position + 5 + unpack(raw, "<i", position + 1)[0]) & 0xFFFFFFFF
        if not any(start <= target < end for start, end in code):
            raise AssetError("Deleting-destructor wrapper calls a non-executable address")
        pe.rva_offset(target - image_base, 1)
        targets[name] = f"{target:#010x}"
    return {"wrapper": f"{function_address:#010x}", **targets,
            "virtualBaseOffset": unpack(raw, "<i", 10)[0]}


def engine_sprite_bases(pe: PeFile) -> list[dict]:
    sprites = primary_sprite_metadata(pe)["types"]
    names = {item["name"] for item in sprites}
    parents = {base for item in sprites for table in item["primaryTables"] for base in table["directBases"]}
    types = {item["name"]: item for item in class_metadata(pe, names | parents, include_secondary=True)["types"]}
    exports = named_exports(pe)
    by_address, members = {}, {name: [] for name in names}
    member_pattern = re.compile(r"^(\?[^@]+@|\?\?(?:[0-9A-Z]|_[A-Z0-9]+))(Sprite_[A-Za-z0-9_]+)@@(.*)$")
    for exported in exports:
        if exported["forwarder"] is None:
            by_address.setdefault(exported["address"], []).append(exported["name"])
        match = member_pattern.fullmatch(exported["name"])
        if not match or match[2] not in names:
            continue
        qualifier = match[3][:1]
        kind = next((kind for codes, kind in (("ABIJQR", "nonvirtual"), ("CDKLST", "static"),
                                             ("EFMNUV", "virtual"), ("GHOPWX", "adjustor"))
                     if qualifier in codes and qualifier), "unclassified")
        if match[1] in {"??_7", "??_8"}:
            kind = "vftable" if match[1] == "??_7" else "vbtable"
        label = {"??0": "constructor", "??1": "destructor",
                 "??_7": "vftable", "??_8": "vbtable"}.get(match[1], match[1].strip("?@"))
        members[match[2]].append({**exported, "member": label, "kind": kind})

    def tables(item: dict) -> list[dict]:
        result = []
        for table in item["primaryTables"] + item.get("secondaryTables", []):
            for vtable in table["vtables"]:
                slots, terminator = vtable_slots(pe, int(vtable["address"], 16))
                result.append({"address": vtable["address"], "locator": table["locator"],
                               "objectOffset": table.get("objectOffset", 0),
                               "slotCount": len(slots), "terminator": f"{terminator:#010x}", "entries": slots})
        return result

    result = []
    for name in sorted(names):
        item = types[name]
        recovered = tables(item)
        primary = [table for table in recovered if table["objectOffset"] == 0]
        parent = item["primaryTables"][0]["directBases"][0] if item["primaryTables"] and item["primaryTables"][0]["directBases"] else None
        parent_tables = [table for table in tables(types[parent]) if table["objectOffset"] == 0] if parent in types else []
        comparison, changes = "primary-table-unresolved", None
        ancestry = item["primaryTables"][0]["hierarchy"] if item["primaryTables"] else []
        if (len(primary) == 1 and len(parent_tables) == 1 and len(ancestry) > 1
                and ancestry[1]["memberDisplacement"] == 0 and ancestry[1]["vbtableDisplacement"] == -1):
            comparison = "executable-pointer-prefix"
            previous = parent_tables[0]["entries"]
            changes = [{"slot": f"{index * 4:#x}", "function": f"{target:#010x}",
                        "parentFunction": f"{previous[index]:#010x}" if index < len(previous) else None,
                        "exports": by_address.get(f"{target:#010x}", [])}
                       for index, target in enumerate(primary[0]["entries"])
                       if index >= len(previous) or target != previous[index]]
        declared = []
        for member in members[name]:
            matches = [{"table": table["address"], "objectOffset": table["objectOffset"], "slot": f"{index * 4:#x}"}
                       for table in recovered for index, target in enumerate(table["entries"])
                       if member["forwarder"] is None and target == int(member["address"], 16)]
            declared.append({**member, "vtableMatches": matches})
        deletion = deleting_destructor(pe, primary[0]["entries"][0]) if len(primary) == 1 else None
        if deletion is not None:
            deletion = {"table": primary[0]["address"], "slot": "0x0", **deletion,
                        "destructorExports": by_address.get(deletion["destructor"], [])}
        result.append({"name": name, "primaryParent": parent, "primaryComparison": comparison,
                       "parentPrimarySlotCount": parent_tables[0]["slotCount"] if len(parent_tables) == 1 else None,
                       "primarySlotChanges": changes,
                       "tables": [{key: value for key, value in table.items() if key != "entries"} for table in recovered],
                       "declaredExports": declared, "deletingDestructor": deletion})
    return result


def workbook_columns(source: Path, names: set[str]) -> dict:
    data = source.read_bytes()
    rows = list(csv.DictReader(StringIO(data.decode("utf-8"), newline=""), delimiter="\t"))
    if not rows or set(rows[0]) != {"cell", "type", "value", "formula"}:
        raise AssetError("Sprite workbook export requires cell/type/value/formula columns")
    cells = {}
    for row in rows:
        if (set(row) != {"cell", "type", "value", "formula"} or None in row.values()
                or not re.fullmatch(r"[A-Z]+[1-9][0-9]*", row["cell"])
                or row["cell"] in cells):
            raise AssetError("Sprite workbook export has an invalid or duplicate cell")
        cells[row["cell"]] = row
    columns = []
    for cell, row in cells.items():
        match = re.fullmatch(r"([A-Z]+)1", cell)
        if match:
            column = match[1]
            columns.append({"cell": cell, "column": column, "label": row["value"],
                            "nativeClass": row["value"] if row["value"] in names else None,
                            "populatedCells": sum(bool(re.fullmatch(column + r"[1-9][0-9]*", key))
                                                  for key in cells)})
    return {"source": source.name, "sha256": sha256(data).hexdigest(), "cellCount": len(cells),
            "columns": columns}


def build_inventory(game_dir: Path, workbook: Path = WORKBOOK) -> dict:
    root = game_dir.resolve()
    executable = root / "Petz 5.exe"
    if executable.is_symlink():
        raise AssetError("Linked sprite inventory inputs are not supported")
    original = PeFile(executable)
    if sha256(original.data).hexdigest() != EXE_SHA256:
        raise AssetError("Sprite inventory requires the verified supplied Petz 5 executable revision")
    resources = root / "Resource"
    if not resources.is_dir():
        raise AssetError("Sprite inventory requires the original Resource directory")
    modules, classes, resource_names = [], {}, {}
    paths = [executable, *sorted(resources.rglob("*"))]
    for path in paths:
        if path.is_symlink() or not path.resolve().is_relative_to(root):
            raise AssetError(f"Linked sprite inventory inputs are not supported: {path}")
        if not path.is_file():
            continue
        with path.open("rb") as stream:
            if stream.read(2) != b"MZ":
                if path.suffix.lower() in {".exe", ".dll", ".toy", ".clo", ".env", ".cat", ".dog"}:
                    raise AssetError(f"Expected a native PE resource module: {path}")
                continue
        pe = original if path == executable else PeFile(path)
        relative = str(PureWindowsPath(path.relative_to(root)))
        metadata = primary_sprite_metadata(pe)
        module = {"path": relative, "sha256": sha256(pe.data).hexdigest(), "size": len(pe.data),
                  "imageBase": metadata["imageBase"], "resources": []}
        for resource in pe.resources:
            entry = {"kind": resource.kind, "name": resource.name, "language": resource.language,
                     "fileOffset": resource.offset, "size": resource.size,
                     "sha256": sha256(pe.data[resource.offset:resource.offset + resource.size]).hexdigest()}
            module["resources"].append(entry)
            ref = {"module": relative, "kind": resource.kind, "name": resource.name, "language": resource.language}
            resource_names.setdefault(resource.name, []).append(ref)
        modules.append(module)
        for item in metadata["types"]:
            name = item["name"]
            record = classes.setdefault(name, {"name": name, "occurrences": []})
            record["occurrences"].append({"module": relative, **{key: value for key, value in item.items()
                                                               if key != "name"}})
    if not classes:
        raise AssetError("No native Sprite_ RTTI names found")
    reference = workbook_columns(workbook, set(classes))
    for name, record in classes.items():
        stem = name.removeprefix("Sprite_").upper()
        record["resourceNameLeads"] = resource_names.get(stem, []) + resource_names.get(stem + "_AWAY", [])
        record["workbookCells"] = [column["cell"] for column in reference["columns"] if column["nativeClass"] == name]
    return {
        "version": 3,
        "scope": "Petz 5.exe and PE files recursively under Resource; RTTI Sprite_ names only",
        "limitations": [
            "Names and primary RTTI tables do not establish complete initialization, interactions or lifecycle.",
            "Class occurrences recover primary locators only; engineBases additionally recover secondary non-construction locators.",
            "Vtable firstFunction is not identified as a constructor; module paths qualify all virtual addresses.",
            "Resource name leads and same-module resources are not verified class-to-resource load mappings.",
            "Workbook columns are supplied reference data, not native-verified property values; duplicates remain.",
            "Engine-base slot changes compare executable-pointer prefixes, not complete C++ ABI layouts or all source overrides.",
            "Engine export lists omit unexported helpers; empty vtable matches do not prove a method is nonvirtual.",
            "Deleting-destructor links recognize one complete compiler wrapper shape; null means unresolved, not absent.",
        ],
        "modules": modules, "classes": [classes[name] for name in sorted(classes)], "workbook": reference,
        "engineBases": engine_sprite_bases(original),
    }


def export_inventory(game_dir: Path, destination: Path, workbook: Path = WORKBOOK) -> dict[str, int]:
    source, destination = game_dir.resolve(), destination.resolve()
    if destination.is_relative_to(source) or source.is_relative_to(destination):
        raise AssetError("Sprite inventory output must be separate from the original installation")
    expected = {"inventory.json", "classes.tsv", "engine-bases.tsv"}
    if destination.exists() and (not destination.is_dir() or any(p.name not in expected or not p.is_file()
                                                                or p.is_symlink() for p in destination.iterdir())):
        raise AssetError("Sprite inventory output contains unexpected files")
    inventory = build_inventory(source, workbook)
    output = StringIO(newline="")
    writer = csv.writer(output, delimiter="\t", quoting=csv.QUOTE_ALL, lineterminator="\n")
    writer.writerow(["class", "modules", "primary_vtables", "direct_bases", "resource_name_leads",
                     "workbook_cells", "behavior_coverage"])
    for item in inventory["classes"]:
        tables = [table for occurrence in item["occurrences"] for table in occurrence["primaryTables"]]
        writer.writerow([item["name"], "; ".join(entry["module"] for entry in item["occurrences"]),
                         sum(len(table["vtables"]) for table in tables),
                         "; ".join(sorted({base for table in tables for base in table["directBases"]})),
                         len(item["resourceNameLeads"]), "; ".join(item["workbookCells"]),
                         "not assessed by exporter"])
    destination.mkdir(parents=True, exist_ok=True)
    (destination / "inventory.json").write_text(json.dumps(inventory, indent=2, ensure_ascii=True) + "\n",
                                               encoding="utf-8", newline="\n")
    (destination / "classes.tsv").write_text(output.getvalue(), encoding="utf-8", newline="\n")
    engine = StringIO(newline="")
    engine_writer = csv.writer(engine, delimiter="\t", quoting=csv.QUOTE_ALL, lineterminator="\n")
    engine_writer.writerow(["class", "primary_parent", "primary_slot_changes", "virtual_exports",
                            "nonvirtual_exports", "secondary_tables", "exported_members", "destructor_body"])
    for item in inventory["engineBases"]:
        engine_writer.writerow([item["name"], item["primaryParent"],
                                len(item["primarySlotChanges"]) if item["primarySlotChanges"] is not None else "unresolved",
                                sum(member["kind"] == "virtual" for member in item["declaredExports"]),
                                sum(member["kind"] == "nonvirtual" for member in item["declaredExports"]),
                                sum(table["objectOffset"] != 0 for table in item["tables"]),
                                "; ".join(member["member"] for member in item["declaredExports"]
                                          if member["kind"] not in {"vftable", "vbtable"}),
                                item["deletingDestructor"]["destructor"] if item["deletingDestructor"] else "unresolved"])
    (destination / "engine-bases.tsv").write_text(engine.getvalue(), encoding="utf-8", newline="\n")
    return {"classes": len(inventory["classes"]), "modules": len(inventory["modules"]),
            "workbookColumns": len(inventory["workbook"]["columns"]),
            "matchedWorkbookColumns": sum(column["nativeClass"] is not None for column in inventory["workbook"]["columns"])}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--workbook", type=Path, default=WORKBOOK)
    args = parser.parse_args()
    try:
        result = export_inventory(args.game_dir, args.output, args.workbook)
    except (AssetError, OSError, UnicodeError, csv.Error) as exc:
        parser.error(str(exc))
    print(json.dumps(result, sort_keys=True))


if __name__ == "__main__":
    main()
