"""RT_VERSION resources as readable JSON that rebuilds byte-exactly.

{"fixed": VS_FIXEDFILEINFO fields (versions as "a.b.c.d", the rest hex), "StringFileInfo": {table: {name: text}},
"VarFileInfo": {"Translation": [[language, codepage], ...]}}, in the resource's own order. A string whose stored
form differs from what a resource compiler writes (extra NULs inside its length, another value length) is written
as {"text", "extra", "valueLength"} so it still rebuilds exactly; bytes after the root are kept as "trailing".
A resource with any other shape keeps its original bytes instead.
"""

from __future__ import annotations

import json
import re
import struct

from tools.petz.assets.kinds import _json_or_raw, _utf16

KIND = "version"
TYPES = (16,)
README = (
    "| `version.json`, `version/<id>.json` | RT_VERSION fixed file information and version strings. "
    "Modules with multiple version records have one file per ID. |"
)


def _node(data: bytes, start: int):
    """(key, wValueLength, wType, value offset, end) of the node at start; the value starts DWORD-aligned."""
    length, value_length, kind = struct.unpack_from("<HHH", data, start)
    if length < 6:
        raise ValueError(f"node length {length} at byte {start}")
    r = _utf16.Reader(data)
    r.pos = start + 6
    key = r.string()
    if _utf16.padding(r.align()) is not None:
        raise ValueError("non-zero padding after a key")
    return key, value_length, kind, r.pos, start + length


def _children(data: bytes, offset: int, end: int):
    while offset + (-offset) % 4 < end:
        offset += (-offset) % 4
        node = _node(data, offset)
        yield offset, node
        offset = node[4]


def _version(ms: int, ls: int) -> str:
    return f"{ms >> 16}.{ms & 0xFFFF}.{ls >> 16}.{ls & 0xFFFF}"


def decode(data: bytes) -> dict:
    key, value_length, kind, value, end = _node(data, 0)
    if key != "VS_VERSION_INFO" or kind != 0 or value_length not in (0, 52):
        raise ValueError("not a VS_VERSION_INFO root")
    out = {"fixed": None}
    if value_length:
        f = struct.unpack_from("<13I", data, value)
        out["fixed"] = {"signature": f"0x{f[0]:08X}", "structVersion": f"0x{f[1]:08X}",
                        "fileVersion": _version(f[2], f[3]), "productVersion": _version(f[4], f[5]),
                        "fileFlagsMask": f"0x{f[6]:08X}", "fileFlags": f"0x{f[7]:08X}", "fileOS": f"0x{f[8]:08X}",
                        "fileType": f"0x{f[9]:08X}", "fileSubtype": f"0x{f[10]:08X}",
                        "fileDate": f"0x{f[11]:08X}{f[12]:08X}"}
    for _, (block, block_vlen, block_kind, block_value, block_end) in _children(data, value + value_length, end):
        if block in out or block_vlen or block_kind != 1 or block not in ("StringFileInfo", "VarFileInfo"):
            raise ValueError(f"unexpected block {block!r}")
        tables = out[block] = {}
        for _, (name, vlen, vkind, voffset, vend) in _children(data, block_value, block_end):
            if name in tables:
                raise ValueError(f"duplicate {name!r}")
            if block == "VarFileInfo":
                raw = data[voffset:vend]
                if vkind != 0 or vlen != len(raw) or len(raw) % 4:
                    raise ValueError("unexpected Var value")
                tables[name] = [list(struct.unpack_from("<HH", raw, i)) for i in range(0, len(raw), 4)]
                continue
            if vlen or vkind != 1:
                raise ValueError("unexpected StringTable header")
            strings = tables[name] = {}
            for _, (label, slen, skind, soffset, send) in _children(data, voffset, vend):
                if skind != 1 or label in strings:
                    raise ValueError(f"unexpected String {label!r}")
                strings[label] = _string_value(data[soffset:send], slen)
    if end < len(data):
        out["trailing"] = data[end:].hex()
    return out


def _string_value(region: bytes, value_length: int):
    if len(region) % 2:
        raise ValueError("odd-length string value")
    units = region.decode("utf-16-le", "surrogatepass")
    nul = units.find("\0")
    text = units if nul < 0 else units[:nul]
    plain = (text + "\0").encode("utf-16-le") if text else b""
    if region == plain and value_length == (len(text) + 1 if text else 0) and isinstance(_utf16.text(plain), str):
        return text
    if nul < 0 or not isinstance(_utf16.text(text.encode("utf-16-le", "surrogatepass")), str):
        raise ValueError("unterminated or undecodable string value")
    return {"text": text, "extra": region[len(text) * 2 + 2:].hex(), "valueLength": value_length}


def _pack_node(key: str, kind: int, value_length: int, value: bytes, children: list) -> bytes:
    out = bytearray(6) + _utf16.string(key)
    _utf16.pad(out, None)
    out += value
    for child in children:
        _utf16.pad(out, None)
        out += child
    struct.pack_into("<HHH", out, 0, len(out), value_length, kind)
    return bytes(out)


def _pack_string(label: str, value) -> bytes:
    if isinstance(value, str):
        raw = (value + "\0").encode("utf-16-le") if value else b""
        return _pack_node(label, 1, len(value) + 1 if value else 0, raw, [])
    raw = (value["text"] + "\0").encode("utf-16-le") + bytes.fromhex(value["extra"])
    return _pack_node(label, 1, value["valueLength"], raw, [])


def _parse_version(text: str) -> tuple:
    a, b, c, d = (int(part) for part in text.split("."))
    return (a << 16) | b, (c << 16) | d


def encode(info: dict) -> bytes:
    fixed = b""
    if info["fixed"] is not None:
        f = info["fixed"]
        date = int(f["fileDate"], 16)
        fixed = struct.pack("<13I", int(f["signature"], 16), int(f["structVersion"], 16),
                            *_parse_version(f["fileVersion"]), *_parse_version(f["productVersion"]),
                            int(f["fileFlagsMask"], 16), int(f["fileFlags"], 16), int(f["fileOS"], 16),
                            int(f["fileType"], 16), int(f["fileSubtype"], 16), date >> 32, date & 0xFFFFFFFF)
    blocks = []
    for block, tables in info.items():
        if block == "StringFileInfo":
            children = [_pack_node(name, 1, 0, b"", [_pack_string(label, value) for label, value in strings.items()])
                        for name, strings in tables.items()]
        elif block == "VarFileInfo":
            children = [_pack_node(name, 0, 4 * len(pairs), b"".join(struct.pack("<HH", *pair) for pair in pairs), [])
                        for name, pairs in tables.items()]
        else:
            continue
        blocks.append(_pack_node(block, 1, 0, b"", children))
    return _pack_node("VS_VERSION_INFO", 0, len(fixed), fixed, blocks) + bytes.fromhex(info.get("trailing", ""))


def dump(info: dict) -> bytes:
    """Indented JSON text with each [language, codepage] pair on one line."""
    text = re.sub(r"\[\s+(\d+),\s+(\d+)\s+\]", r"[\1, \2]", json.dumps(info, ensure_ascii=False, indent=2))
    return (text + "\n").encode("utf-8")


def _path(entry, extension: str) -> str:
    if len([e for e in entry.module_entries if e.type == 16]) == 1:
        return KIND + extension
    return _json_or_raw.folder_path(KIND)(entry, extension)


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode, encode, dump, _path)


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, encode)
