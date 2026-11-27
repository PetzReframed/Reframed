"""Authored test input for Windows resource lookups."""
import struct
from hashlib import sha256


def resource_pe(resources):
    """Build a resource-only image for the game PE reader, in the supplied packet order."""
    rva, raw = 0x1000, 0x200
    section = bytearray()
    rows = {}

    def reserve(size):
        section.extend(b"\0" * (-len(section) % 4))
        at = len(section)
        section.extend(b"\0" * size)
        return at

    def directory(ids):
        at = reserve(16 + 8 * len(ids))
        named = sum(isinstance(ident, str) for ident in ids)
        struct.pack_into("<HH", section, at + 12, named, len(ids) - named)
        return at

    def entry(table, index, ident, child, *, is_directory=False):
        if isinstance(ident, str):
            encoded = ident.encode("utf-16-le")
            at = reserve(2 + len(encoded))
            struct.pack_into("<H", section, at, len(encoded) // 2)
            section[at + 2:at + 2 + len(encoded)] = encoded
            ident = at | 0x80000000
        struct.pack_into("<II", section, table + 16 + 8 * index, ident, child | (0x80000000 if is_directory else 0))

    def identifier_order(ident):
        return (isinstance(ident, int), ident)

    keys = list(resources)
    kinds = sorted({kind for kind, _ in keys}, key=identifier_order)
    root = directory(kinds)
    by_kind = {}
    languages = {}
    leaves = {}
    for i, kind in enumerate(kinds):
        names = [n for k, n in keys if k == kind]
        by_kind[kind] = directory(names)
        entry(root, i, kind, by_kind[kind], is_directory=True)
    for kind in kinds:
        names = sorted((n for k, n in keys if k == kind), key=identifier_order)
        for j, name in enumerate(names):
            key = (kind, name)
            languages[key] = directory([1033])
            entry(by_kind[kind], j, key[1], languages[key], is_directory=True)
    for key, language in languages.items():
        leaves[key] = reserve(16)
        entry(language, 0, 1033, leaves[key])
    for kind, name in leaves:
        data = resources[kind, name]
        section.extend(bytes(-len(section) % 8))
        at = reserve(len(data))
        section[at:at + len(data)] = data
        struct.pack_into("<4I", section, leaves[kind, name], rva + at, len(data), 0, 0)
        rows[kind, name] = (str(kind), str(name), raw + at, len(data), sha256(data).hexdigest(), str(name))

    section.extend(bytes(-len(section) % 8))
    virtual_size = len(section)
    section.extend(bytes(-virtual_size % raw))
    header = bytearray(raw)
    header[:2] = b"MZ"
    struct.pack_into("<I", header, 60, 128)
    header[128:132] = b"PE\0\0"
    struct.pack_into("<HH", header, 132, 0x14c, 1)
    struct.pack_into("<H", header, 148, 224)
    struct.pack_into("<H", header, 152, 0x10b)
    struct.pack_into("<I", header, 160, len(section))
    struct.pack_into("<II", header, 184, rva, raw)
    struct.pack_into("<II", header, 208, rva + (virtual_size + rva - 1) // rva * rva, raw)
    struct.pack_into("<I", header, 244, 16)
    struct.pack_into("<II", header, 264, rva, virtual_size)
    header[376:384] = b".rsrc\0\0\0"
    struct.pack_into("<4I", header, 384, virtual_size, rva, len(section), raw)
    return bytes(header + section), tuple(rows[key] for key in keys)
