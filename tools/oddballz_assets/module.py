"""An NE module as resource entries and the parts that are not resources, and back together byte for byte.

The resources are cut out at the places the module's resource table gives. Everything else stays opaque under ne/:
headers.bin (all before the first segment or resource: the DOS stub, the NE header and its tables, the resource table
included), one segment-<n>.bin per segment (from its start to the next part: its bytes, its relocation records and
the alignment padding), and tail.bin for bytes after the last resource. Nothing is regenerated: joining puts each
part and each resource back at its recorded offset, which must cover the file exactly once.
"""

from __future__ import annotations

from hashlib import sha256

from oddballz.ne import Module
from tools.assets.kinds import Entry
from tools.oddballz_assets.kinds import true_sizes


class ModuleError(ValueError):
    """A module whose resources and parts do not tile the file."""


def read(tree: str, install: str, data: bytes):
    """The Module with entries: its resources as kind entries in table order. An entry carries the resource at its true length
    (data), where it lies (rva: the file offset), the padding that follows it in the module (tail) and the table's own
    ids and flags (ids, flags); size and sha256 describe the true bytes."""
    module = Module(data)
    padded = [module.resource_bytes(resource) for resource in module.resources]
    sizes = true_sizes([(resource.type, resource.name, blob) for resource, blob in zip(module.resources, padded)])
    entries = []
    for resource, blob, size in zip(module.resources, padded, sizes):
        entry = Entry(resource.type, resource.name, 0, 0, blob[:size], None, {}, tree, install, size,
                      sha256(blob[:size]).hexdigest(), rva=resource.offset)
        entry.tail, entry.ids, entry.flags = blob[size:], [resource.type_id, resource.name_id], resource.flags
        entries.append(entry)
    if len({(entry.type, entry.name) for entry in entries}) != len(entries):
        raise ModuleError(f"{install}: two resources have the same type and name")
    for entry in entries:
        entry.module_entries = entries
    module.entries = entries
    return module


def split(module: Module) -> tuple[list, dict]:
    """([{"file", "offset", "size", "sha256"}, ...], {file: bytes}): the parts of a module that are not resources."""
    data = module.data
    taken = sorted((entry.rva, entry.rva + entry.size + len(entry.tail)) for entry in module.entries
                   if entry.size + len(entry.tail))
    cuts = {0, len(data)}
    names = {0: "ne/headers.bin"}
    for start, end in taken:
        cuts |= {start, end}
    for segment in module.segments:
        if segment.offset and not any(start <= segment.offset < end for start, end in taken):
            cuts.add(segment.offset)
            names.setdefault(segment.offset, f"ne/segment-{segment.number}.bin")
    resource_starts = {start for start, _ in taken}
    if any(first[1] > second[0] for first, second in zip(taken, taken[1:])):
        raise ModuleError("resources overlap")
    parts, files = [], {}
    ordered = sorted(cuts)
    for start, end in zip(ordered, ordered[1:]):
        if start in resource_starts:
            continue
        if any(first < end and start < last for first, last in taken):
            raise ModuleError("a resource does not start at a cut")
        name = names.get(start) or ("ne/tail.bin" if end == len(data) else f"ne/gap-{start}.bin")
        files[name] = data[start:end]
        parts.append({"file": name, "offset": start, "size": end - start, "sha256": sha256(files[name]).hexdigest()})
    return parts, files


def join(size: int, parts: list, files: dict, resources: list) -> bytes:
    """The module of this size from its parts ({file: bytes}) and its resources ([(offset, padded bytes)])."""
    pieces = sorted([(part["offset"], files[part["file"]]) for part in parts] + list(resources))
    at = 0
    for offset, piece in pieces:
        if offset != at:
            raise ModuleError(f"parts and resources leave a gap or overlap at byte {min(at, offset)}")
        at += len(piece)
    if at != size:
        raise ModuleError(f"parts and resources give {at} bytes, not {size}")
    return b"".join(piece for _, piece in pieces)
