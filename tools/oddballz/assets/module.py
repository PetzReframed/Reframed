"""An NE module as resource entries and the parts that are not resources, and back together byte for byte.

The resources are cut out at the places the module's resource table gives. Everything else stays opaque under ne/:
headers.bin (all before the first segment or resource: the DOS stub, the NE header and its tables, the resource table
included), one segment-<n>.bin per segment (from its start to the next part: its bytes, its relocation records and
the alignment padding), and tail.bin for bytes after the last resource. Nothing is regenerated: joining puts each
part and each resource back at its recorded offset, which must cover the file exactly once.
"""

from __future__ import annotations

from hashlib import sha256
import re

from server.oddballz.ne import Module
from tools.petz.assets.kinds import Entry
from tools.oddballz.assets.kinds import true_sizes


class ModuleError(ValueError):
    """A module whose resources and parts do not tile the file."""


#1120:0063 copies these adjacent initialized data tables. They are data,
#not NE resources or reconstructed code; the importer gates their version.
BRAIN_TABLES = {'events': {'offset': 0, 'rows': 198, 'stride': 20},
                'responses': {'offset': 3960, 'rows': 179, 'stride': 4},
                'groups': {'offset': 4676, 'rows': 25, 'stride': 24}}
BRAIN_FILE, BRAIN_OFFSET, BRAIN_SIZE = 'native/brain-defaults.bin', 0x2d56, 5276


def brain_packet(doc: dict, original: dict | None, read_bytes, indexed_assets: list) -> tuple[dict, bytes] | None:
    """Validate the one supported native-data packet before build/export use.

    Old resource-only trees have no nativeData. Declared packets bind to the
    module's original index identity and fixed NE table ranges, not a fallback.
    """
    fail = lambda: ModuleError('The native brain packet or its original module source is not valid.')
    if not isinstance(indexed_assets, list):
        raise fail()
    indexed = [row for row in indexed_assets if isinstance(row, dict) and
               (row.get('path') == 'program/' + BRAIN_FILE or row.get('module') == 'program' and row.get('kind') == 'native')]
    if 'nativeData' not in doc:
        if indexed:
            raise ModuleError('The indexed native brain packet has no module metadata.')
        return None
    native = doc['nativeData']
    if not isinstance(native, dict) or set(native) != {'brain'} or not isinstance(original, dict):
        raise fail()
    row = native['brain']
    if not isinstance(row, dict) or not isinstance(row.get('source'), dict):
        raise fail()
    if len(indexed) != 1 or any(indexed[0].get(key) != value for key, value in {
            'path': 'program/' + BRAIN_FILE, 'module': 'program', 'kind': 'native',
            'size': row.get('size'), 'sha256': row.get('sha256')}.items()):
        raise ModuleError('The native brain packet and index asset declaration disagree.')
    source = row['source']
    if original.get('tree') != 'program' or original.get('install') != 'ODDBALLZ.WAD' \
            or doc.get('install') != original['install'] or doc.get('size') != original.get('size') \
            or doc.get('sha256') != original.get('sha256') \
            or not isinstance(doc.get('size'), int) or doc['size'] <= 0 \
            or not isinstance(doc.get('sha256'), str) or not re.fullmatch('[a-f0-9]{64}', doc['sha256']):
        raise fail()
    if row.get('file') != BRAIN_FILE or row.get('size') != BRAIN_SIZE or row.get('tables') != BRAIN_TABLES \
            or not isinstance(row.get('sha256'), str) or not re.fullmatch('[a-f0-9]{64}', row['sha256']) \
            or set(source) != {'segment', 'selector', 'offset', 'fileOffset'} \
            or source['segment'] != 60 or source['selector'] != 0x11d8 or source['offset'] != BRAIN_OFFSET \
            or not isinstance(source['fileOffset'], int) or source['fileOffset'] <= BRAIN_OFFSET \
            or (source['fileOffset'] - BRAIN_OFFSET) % 512 or source['fileOffset'] + BRAIN_SIZE > doc['size']:
        raise fail()
    try:
        data = read_bytes(BRAIN_FILE)
    except OSError as error:
        raise ModuleError('The native brain packet is missing.') from error
    if len(data) != BRAIN_SIZE or sha256(data).hexdigest() != row['sha256']:
        raise ModuleError('The native brain packet differs from its recorded bytes.')
    return row, data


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
