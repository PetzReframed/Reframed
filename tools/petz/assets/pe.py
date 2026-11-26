"""Read a PE module into parts and resource entries, and put it back together byte for byte (data only, never run).

A module is: the headers (everything before the first section), its sections, and an overlay (bytes after the last
section; in this game the linker's COFF symbols and debug data). The resource section is not stored: it is
regenerated from the ordered resource entries with the MSVC (cvtres) layout, which every module of this game uses:
directory tables breadth-first, then the data entries, then the name strings in first-use order, then the resource
data at their recorded addresses. Bytes the layout does not reproduce (padding, oddities) are kept as a patch.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from hashlib import sha256
from pathlib import Path
import struct

from tools.petz.assets.kinds import Entry

MAX_PATCH = 4096  # a resource section that needs more than this many patched bytes is not a cvtres layout


class PeError(ValueError):
    """Not a PE module this tool can take apart and rebuild exactly."""


@dataclass
class Section:
    name: str
    header: int        # file offset of its 40-byte section header
    rva: int
    virtual_size: int
    offset: int        # PointerToRawData
    size: int          # SizeOfRawData


@dataclass
class PeModule:
    data: bytes
    sections: list
    headers_end: int
    overlay: int                     # file offset where the overlay starts (== len(data) when there is none)
    resource_rva: int = 0
    resource_size: int = 0
    resource_section: int | None = None   # index into sections
    entries: list = field(default_factory=list)  # Entry objects in directory order, with data and rva
    patch: list = field(default_factory=list)    # [[offset in resource section, hex], ...]

    @property
    def sha256(self) -> str:
        return sha256(self.data).hexdigest()


def _u(data: bytes, fmt: str, offset: int) -> tuple:
    if offset < 0 or offset + struct.calcsize(fmt) > len(data):
        raise PeError(f"truncated at byte {offset}")
    return struct.unpack_from(fmt, data, offset)


def read_pe(data: bytes, *, resources: bool = True) -> PeModule:
    if data[:2] != b"MZ":
        raise PeError("not an MZ executable")
    pe = _u(data, "<I", 60)[0]
    if data[pe:pe + 4] != b"PE\0\0":
        raise PeError("no PE signature")
    count, = _u(data, "<H", pe + 6)
    optional_size, = _u(data, "<H", pe + 20)
    optional = pe + 24
    if _u(data, "<H", optional)[0] != 0x10B:
        raise PeError("only PE32 modules are supported")
    directories, = _u(data, "<I", optional + 92)
    sections = []
    for index in range(count):
        header = optional + optional_size + 40 * index
        raw_name = data[header:header + 8]
        virtual_size, rva, size, offset = _u(data, "<IIII", header + 8)
        sections.append(Section(raw_name.rstrip(b"\0").decode("latin-1"), header, rva, virtual_size, offset, size))
    stored = [s for s in sections if s.size]
    headers_end = min((s.offset for s in stored), default=len(data))
    ends = sorted((s.offset, s.offset + s.size) for s in stored)
    for (_, end), (start, _) in zip(ends, ends[1:]):
        if start < end:
            raise PeError("overlapping sections")
    overlay = max((end for _, end in ends), default=headers_end)
    if overlay > len(data):
        raise PeError("section data runs past the end of the file")
    module = PeModule(data, sections, headers_end, overlay)
    if directories > 2:
        module.resource_rva, module.resource_size = _u(data, "<II", optional + 96 + 16)
    if resources and module.resource_rva:
        _read_resources(module)
    return module


def _read_resources(module: PeModule) -> None:
    data, rva = module.data, module.resource_rva
    hits = [i for i, s in enumerate(module.sections) if s.rva <= rva < s.rva + max(s.virtual_size, s.size)]
    if len(hits) != 1:
        raise PeError("resource directory is not inside one section")
    module.resource_section = hits[0]
    section = module.sections[hits[0]]
    base = section.offset + rva - section.rva

    def name_at(value: int) -> int | str:
        if not value & 0x80000000:
            return value
        offset = base + (value & 0x7FFFFFFF)
        length, = _u(data, "<H", offset)
        return data[offset + 2:offset + 2 + 2 * length].decode("utf-16-le", "surrogatepass")

    def visit(offset: int, trail: tuple) -> None:
        if len(trail) > 2:
            raise PeError("resource directory deeper than type/name/language")
        named, numbered = _u(data, "<HH", base + offset + 12)
        for index in range(named + numbered):
            name, child = _u(data, "<II", base + offset + 16 + 8 * index)
            key = name_at(name)
            if child & 0x80000000:
                visit(child & 0x7FFFFFFF, (*trail, key))
                continue
            if len(trail) != 2 or not isinstance(key, int):
                raise PeError("resource leaf outside type/name/language")
            data_rva, size, codepage, reserved = _u(data, "<IIII", base + child)
            if reserved:
                raise PeError("resource data entry with a nonzero reserved field")
            if not (section.rva <= data_rva and data_rva + size <= section.rva + section.size):
                raise PeError("resource data outside the resource section")
            start = section.offset + data_rva - section.rva
            module.entries.append(Entry(trail[0], trail[1], key, codepage, data[start:start + size],
                                        size=size, sha256=sha256(data[start:start + size]).hexdigest(), rva=data_rva))

    visit(0, ())
    for entry in module.entries:
        entry.module_entries = module.entries
    original = data[section.offset:section.offset + section.size]
    rebuilt = resource_section(module.entries, section, rva, [], {e: e.data for e in module.entries})
    module.patch = _patch(original, rebuilt)
    if sum(len(h) // 2 for _, h in module.patch) > MAX_PATCH:
        raise PeError("resource section does not follow the cvtres layout")


def _patch(original: bytes, rebuilt: bytes) -> list:
    if len(original) != len(rebuilt):
        raise PeError("rebuilt resource section has a different size")
    if original == rebuilt:
        return []
    differ, block = [], 4096
    for start in range(0, len(original), block):
        if original[start:start + block] != rebuilt[start:start + block]:
            differ.extend(i for i in range(start, min(start + block, len(original))) if original[i] != rebuilt[i])
        if len(differ) > MAX_PATCH:
            break
    runs = []
    for index in differ:
        if runs and runs[-1][0] + len(runs[-1][1]) == index:
            runs[-1][1] += original[index:index + 1]
        else:
            runs.append([index, original[index:index + 1]])
    return [[start, value.hex()] for start, value in runs]


def directory_size(entries: list) -> tuple[int, int]:
    """(offset of the data entries, end of the name strings) of the cvtres directory for entries, from its start."""
    tree: dict = {}
    for entry in entries:
        tree.setdefault(entry.type, {}).setdefault(entry.name, []).append(entry)
    tables = 16 + 8 * len(tree) + sum(16 + 8 * len(names) for names in tree.values())
    tables += sum(16 + 8 * len(languages) for names in tree.values() for languages in names.values())
    texts = {text for entry in entries for text in (entry.type, entry.name) if isinstance(text, str)}
    return tables, tables + 16 * len(entries) + sum(2 + len(t.encode("utf-16-le", "surrogatepass")) for t in texts)


def resource_section(entries: list, section: Section, directory_rva: int, patch: list, payloads: dict,
                     rvas: dict | None = None, size: int | None = None) -> bytes:
    """The raw resource section for entries in directory order; each entry's data goes at entry.rva (or rvas[entry]),
    in a section of section.size bytes (or size). Name strings are in first-use order of those addresses."""
    out = bytearray(section.size if size is None else size)
    tree: dict = {}
    for entry in entries:
        tree.setdefault(entry.type, {}).setdefault(entry.name, []).append(entry)
    tables = 16 + 8 * len(tree) + sum(16 + 8 * len(names) for names in tree.values())
    tables += sum(16 + 8 * len(languages) for names in tree.values() for languages in names.values())
    leaves = tables
    strings_at = leaves + 16 * len(entries)
    strings, cursor = {}, strings_at
    for entry in sorted(entries, key=lambda e: e.rva if rvas is None else rvas[e]):
        for text in (entry.type, entry.name):
            if isinstance(text, str) and text not in strings:
                strings[text] = cursor
                cursor += 2 + len(text.encode("utf-16-le", "surrogatepass"))
    base = directory_rva - section.rva

    def table(at: int, rows: list) -> None:
        named = sum(isinstance(key, str) for key, _ in rows)
        struct.pack_into("<IIHHHH", out, base + at, 0, 0, 0, 0, named, len(rows) - named)
        for index, (key, child) in enumerate(rows):
            name = (0x80000000 | strings[key]) if isinstance(key, str) else key
            struct.pack_into("<II", out, base + at + 16 + 8 * index, name, child)

    type_at = 16 + 8 * len(tree)
    name_at = type_at + sum(16 + 8 * len(names) for names in tree.values())
    leaf_index = 0
    root_rows = []
    for kind, names in tree.items():
        root_rows.append((kind, 0x80000000 | type_at))
        type_rows = []
        for name, languages in names.items():
            type_rows.append((name, 0x80000000 | name_at))
            name_rows = []
            for entry in languages:
                leaf = leaves + 16 * leaf_index
                leaf_index += 1
                name_rows.append((entry.language, leaf))
                payload = payloads[entry]
                rva = entry.rva if rvas is None else rvas[entry]
                struct.pack_into("<IIII", out, base + leaf, rva, len(payload), entry.codepage, 0)
                start = rva - section.rva
                if start < 0 or start + len(payload) > len(out):
                    raise PeError(f"resource {entry.key} does not fit its section")
                out[start:start + len(payload)] = payload
            table(name_at, name_rows)
            name_at += 16 + 8 * len(name_rows)
        table(type_at, type_rows)
        type_at += 16 + 8 * len(type_rows)
    table(0, root_rows)
    for text, at in strings.items():
        encoded = text.encode("utf-16-le", "surrogatepass")
        struct.pack_into("<H", out, base + at, len(encoded) // 2)
        out[base + at + 2:base + at + 2 + len(encoded)] = encoded
    for offset, value in patch:
        raw = bytes.fromhex(value)
        out[offset:offset + len(raw)] = raw
    return bytes(out)


def _align(value: int, alignment: int) -> int:
    return -(-value // alignment) * alignment


def relayout(description: dict, files: dict, entries: list, payloads: dict) -> bytes:
    """A module from its pe parts (as join takes them) with resources of other sizes: payloads {entry: bytes}, the
    entries carrying the recorded rva of the module being changed.

    A resource that still fits before the next one stays where it is (the last one may grow in place); one that no
    longer fits goes after the last resource, 8-byte aligned as cvtres places data. The resource section grows to
    the file alignment when it has to, and what follows it (.reloc and the overlay, the linker's debug data) moves,
    with every header field and debug-directory entry that points there. Unchanged resources keep their addresses;
    bytes the cvtres layout does not make (padding oddities, the patch) stay wherever no resource lies now."""
    headers = bytearray(files[description["headers"]])
    pe = _u(headers, "<I", 60)[0]
    optional_size, = _u(headers, "<H", pe + 20)
    optional = pe + 24
    section_alignment, file_alignment = _u(headers, "<II", optional + 32)
    rows = description["sections"]
    index = next(i for i, row in enumerate(rows) if row.get("resources"))
    sections = [_section_from_headers(bytes(headers), i) for i in range(len(rows))]
    section = sections[index]
    directory_rva = description["resources"]["rva"]
    leaves_at, strings_end = directory_size(entries)
    order = sorted(entries, key=lambda e: e.rva)
    rvas, moved = {}, []
    for at, entry in enumerate(order):
        limit = order[at + 1].rva if at + 1 < len(order) else None
        if limit is None or entry.rva + len(payloads[entry]) <= limit:
            rvas[entry] = entry.rva
        else:
            moved.append(entry)
    end = max([rvas[e] + len(payloads[e]) for e in rvas] + [directory_rva + strings_end])
    for entry in moved:
        rvas[entry] = end = _align(end, 8)
        end += len(payloads[entry])
    virtual = _align(end - section.rva, 8)
    raw = section.size if virtual <= section.size else _align(virtual, file_alignment)
    old_end = section.offset + section.size
    shift = raw - section.size  # file bytes after the resource section move by this much
    later = [i for i, s in enumerate(sections) if s.rva > section.rva]
    next_rva = min((sections[i].rva for i in later), default=None)
    move = 0 if next_rva is None else max(0, section.rva + _align(virtual, section_alignment) - next_rva)

    def u32(buffer, at):
        return struct.unpack_from("<I", buffer, at)[0]

    def add32(buffer, at, delta):
        struct.pack_into("<I", buffer, at, u32(buffer, at) + delta)

    table = optional + optional_size
    old_virtual = u32(headers, table + 40 * index + 8)
    struct.pack_into("<I", headers, table + 40 * index + 8, virtual)
    struct.pack_into("<I", headers, table + 40 * index + 16, raw)
    for i in range(len(rows)):
        header = table + 40 * i
        if i in later:
            add32(headers, header + 12, move)
        if u32(headers, header + 16) and u32(headers, header + 20) >= old_end:
            add32(headers, header + 20, shift)  # PointerToRawData
        if u32(headers, header + 28) >= old_end:
            add32(headers, header + 28, shift)  # PointerToLinenumbers
    image_size = u32(headers, optional + 56) + move
    if next_rva is None and section.rva + virtual > image_size:
        image_size = _align(section.rva + virtual, section_alignment)
    struct.pack_into("<I", headers, optional + 56, image_size)  # SizeOfImage
    add32(headers, optional + 8, shift)  # SizeOfInitializedData
    directories = u32(headers, optional + 92)
    for i in range(directories):
        at = optional + 96 + 8 * i
        if i == 2:
            add32(headers, at + 4, virtual - old_virtual)  # the resource directory spans the section
        elif i == 4:
            if u32(headers, at) >= old_end:  # the certificate table is a file offset
                add32(headers, at, shift)
        elif u32(headers, at) and next_rva is not None and u32(headers, at) >= next_rva:
            add32(headers, at, move)
    if u32(headers, pe + 12) >= old_end:
        add32(headers, pe + 12, shift)  # PointerToSymbolTable (COFF symbols in the overlay)

    size = max([row["offset"] + row["size"] for row in rows if row["size"]] + [len(headers)])
    overlay = description.get("debug") or description.get("overlay")
    out = bytearray(size + shift + (len(files[overlay["file"]]) if overlay else 0))
    out[:len(headers)] = headers

    def place(offset: int, payload: bytes) -> None:
        offset += shift if offset >= old_end else 0
        out[offset:offset + len(payload)] = payload

    for row in rows:
        if row.get("file"):
            place(row["offset"], files[row["file"]])
    for gap in description.get("gaps", []):
        place(gap["offset"], files[gap["file"]] if "file" in gap else bytes(gap["size"]))
    if overlay:
        place(overlay["offset"], files[overlay["file"]])
    base = directory_rva - section.rva
    # A moved resource reorders the name strings (first use by address), so the directory keeps no old bytes then.
    taken = [(base, base + strings_end) if moved else (base + leaves_at, base + leaves_at + 16 * len(entries))]
    taken += [(rvas[e] - section.rva, rvas[e] - section.rva + len(payloads[e])) for e in entries]
    patch = [[offset, value] for offset, value in description["resources"].get("patch", [])
             if offset + len(value) // 2 <= raw
             and not any(start < offset + len(value) // 2 and offset < stop for start, stop in taken)]
    out[section.offset:section.offset + raw] = resource_section(entries, section, directory_rva, patch, payloads,
                                                                rvas, raw)
    if directories > 6 and u32(headers, optional + 96 + 52):
        debug = u32(headers, optional + 96 + 48)
        for i in range(len(rows)):
            header = table + 40 * i
            virtual_size, rva, raw_size, offset = struct.unpack_from("<IIII", headers, header + 8)
            if rva <= debug < rva + max(virtual_size, raw_size):
                start = offset + debug - rva
                for k in range(u32(headers, optional + 96 + 52) // 28):
                    entry_at = start + 28 * k
                    if u32(out, entry_at + 20) and next_rva is not None and u32(out, entry_at + 20) >= next_rva:
                        add32(out, entry_at + 20, move)  # AddressOfRawData
                    if u32(out, entry_at + 24) >= old_end:
                        add32(out, entry_at + 24, shift)  # PointerToRawData
                break
    return bytes(out)


def section_file(name: str, taken: set) -> str:
    """pe/<name>.bin for a section (".text" -> "pe/.text.bin"), unique within the module."""
    clean = "".join(c if c.isalnum() or c in "._-" else "_" for c in name) or "section"
    path, index = f"pe/{clean}.bin", 2
    while path.lower() in taken:
        path, index = f"pe/{clean}-{index}.bin", index + 1
    taken.add(path.lower())
    return path


def split(module: PeModule) -> tuple[dict, dict]:
    """The stored parts of a module: (pe description for module.json, {pe/... path: bytes})."""
    data, files, taken = module.data, {}, set()
    files["pe/headers.bin"] = data[:module.headers_end]
    taken.add("pe/headers.bin")
    rows = []
    for index, section in enumerate(module.sections):
        row = {"name": section.name, "offset": section.offset, "size": section.size}
        if index == module.resource_section:
            row["resources"] = True
        elif section.size:
            row["file"] = section_file(section.name, taken)
            files[row["file"]] = data[section.offset:section.offset + section.size]
        rows.append(row)
    gaps, covered = [], sorted((s.offset, s.offset + s.size) for s in module.sections if s.size)
    position = module.headers_end
    for start, end in covered:
        if start > position:
            gaps.append((position, start))
        position = max(position, end)
    description = {"headers": "pe/headers.bin", "sections": rows}
    for start, end in gaps:
        if any(data[start:end]):
            path = f"pe/gap-{start}.bin"
            files[path] = data[start:end]
            description.setdefault("gaps", []).append({"offset": start, "size": end - start, "file": path})
        else:
            description.setdefault("gaps", []).append({"offset": start, "size": end - start})
    if module.overlay < len(data):
        # In this game the bytes after the last section are the linker's debug data (debug directory entries
        # point there: COFF symbols, misc, CodeView/PDB name); name the part for what it is.
        key = "debug" if _debug_in_overlay(module) else "overlay"
        files[f"pe/{key}.bin"] = data[module.overlay:]
        description[key] = {"offset": module.overlay, "file": f"pe/{key}.bin"}
    if module.resource_section is not None:
        description["resources"] = {"rva": module.resource_rva, "size": module.resource_size}
        if module.patch:
            description["resources"]["patch"] = module.patch
    for path, payload in files.items():
        description.setdefault("sha256", {})[path] = sha256(payload).hexdigest()
    return description, files


def join(description: dict, files: dict, entries: list, payloads: dict) -> bytes:
    """Put a module back together from its pe parts and its resource bytes (payloads: {entry: bytes})."""
    headers = files[description["headers"]]
    parts = [(0, headers)]
    for row in description["sections"]:
        if row.get("resources"):
            continue
        if row.get("file"):
            parts.append((row["offset"], files[row["file"]]))
    for gap in description.get("gaps", []):
        parts.append((gap["offset"], files[gap["file"]] if "file" in gap else bytes(gap["size"])))
    size = max([row["offset"] + row["size"] for row in description["sections"] if row["size"]] + [len(headers)])
    overlay = description.get("debug") or description.get("overlay")
    total = size + (len(files[overlay["file"]]) if overlay else 0)
    out = bytearray(total)
    for offset, payload in parts:
        out[offset:offset + len(payload)] = payload
    if overlay:
        out[overlay["offset"]:overlay["offset"] + len(files[overlay["file"]])] = files[overlay["file"]]
    for index, row in enumerate(description["sections"]):
        if row.get("resources"):
            header = _section_from_headers(headers, index)
            raw = resource_section(entries, header, description["resources"]["rva"],
                                   description["resources"].get("patch", []), payloads)
            out[row["offset"]:row["offset"] + row["size"]] = raw
    return bytes(out)


def _debug_in_overlay(module: PeModule) -> bool:
    pe = _u(module.data, "<I", 60)[0]
    optional = pe + 24
    if _u(module.data, "<I", optional + 92)[0] <= 6:
        return False
    rva, size = _u(module.data, "<II", optional + 96 + 48)
    hits = [s for s in module.sections if s.rva <= rva and rva + size <= s.rva + s.size]
    if not size or size % 28 or len(hits) != 1:
        return False
    start = hits[0].offset + rva - hits[0].rva
    pointers = [_u(module.data, "<I", start + 28 * i + 24)[0] for i in range(size // 28)]
    return bool(pointers) and pointers[0] == module.overlay and all(module.overlay <= p < len(module.data) for p in pointers)


def _section_from_headers(headers: bytes, index: int) -> Section:
    pe = _u(headers, "<I", 60)[0]
    optional_size, = _u(headers, "<H", pe + 20)
    header = pe + 24 + optional_size + 40 * index
    virtual_size, rva, size, offset = _u(headers, "<IIII", header + 8)
    return Section(headers[header:header + 8].rstrip(b"\0").decode("latin-1"), header, rva, virtual_size, offset, size)


def modules(root: Path):
    """(install path, PeModule) for Petz 5.exe and every PE module under Resource/ of an installation, sorted;
    Resource/Keys (files the game writes while it runs) is skipped."""
    root = Path(root)
    paths = [root / "Petz 5.exe"] if (root / "Petz 5.exe").is_file() else []
    paths += sorted(p for p in (root / "Resource").rglob("*") if p.is_file() and "Keys" not in p.relative_to(root / "Resource").parts[:1])
    for path in paths:
        data = path.read_bytes()
        if data[:2] != b"MZ":
            continue
        module = read_pe(data)
        install = path.relative_to(root).as_posix()
        for entry in module.entries:
            entry.install = install
        yield install, module
