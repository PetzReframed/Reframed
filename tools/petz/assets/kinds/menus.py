"""RT_MENU templates as readable JSON that rebuilds byte-exactly.

A MENU template becomes a tree of items: {"id", "text", "flags"} for commands and {"text", "flags", "items"} for
popups. The end-of-list and popup bits are implied by the tree; the other option bits are listed by their resource
script names (GRAYED, INACTIVE, CHECKED, ...), any unnamed bit as hex. MENUEX templates keep their type, state and
help ids as hex. A template that does not rebuild exactly from its JSON keeps its original bytes instead.
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import _json_or_raw, _utf16

KIND = "menus"
TYPES = (4,)
README = "menus/<id>.json: menus (RT_MENU) as an item tree: command ids, texts and option flags."

MF_POPUP, MF_END = 0x10, 0x80
FLAGS = {0x1: "GRAYED", 0x2: "INACTIVE", 0x4: "BITMAP", 0x8: "CHECKED", 0x20: "MENUBARBREAK", 0x40: "MENUBREAK",
         0x100: "OWNERDRAW", 0x4000: "HELP"}
FLAG_BITS = {name: bit for bit, name in FLAGS.items()}


def _flag_names(option: int) -> list:
    names = [name for bit, name in FLAGS.items() if option & bit]
    rest = option & ~sum(FLAGS) & ~(MF_POPUP | MF_END)
    return names + ([f"0x{rest:04X}"] if rest else [])


def _flag_bits(names: list) -> int:
    return sum(FLAG_BITS[name] if name in FLAG_BITS else int(name, 16) for name in names)


def _items(r: _utf16.Reader) -> list:
    items = []
    while True:
        option, = r.take("<H")
        item = {} if option & MF_POPUP else {"id": r.take("<H")[0]}
        item["text"] = r.string()
        if option & ~(MF_POPUP | MF_END):
            item["flags"] = _flag_names(option)
        if option & MF_POPUP:
            item["items"] = _items(r)
        items.append(item)
        if option & MF_END:
            return items


def _items_ex(r: _utf16.Reader) -> list:
    items = []
    while True:
        kind, state, ident, res_info = r.take("<IIIH")
        item = {"id": ident, "text": r.string(), "type": f"0x{kind:08X}", "state": f"0x{state:08X}"}
        padding = _utf16.padding(r.align())
        if padding is not None:
            item["padAfterText"] = padding
        if res_info & ~0x81:
            item["resInfo"] = f"0x{res_info:04X}"
        if res_info & 0x01:
            item["helpId"] = r.take("<I")[0]
            item["items"] = _items_ex(r)
        items.append(item)
        if res_info & 0x80:
            return items


def decode(data: bytes) -> dict:
    r = _utf16.Reader(data)
    version, offset = r.take("<HH")
    if version == 0:
        out = {"template": "MENU"}
        header = r.raw(offset)
        if header:
            out["header"] = header.hex()
        out["items"] = _items(r)
    elif version == 1:
        header = r.raw(offset)
        out = {"template": "MENUEX", "helpId": struct.unpack("<I", header[:4])[0]}
        if len(header) != 4:
            out["header"] = header.hex()
        out["items"] = _items_ex(r)
    else:
        raise ValueError(f"menu template version {version}")
    if r.pos < len(data):
        out["trailing"] = data[r.pos:].hex()
    return out


def _encode_items(out: bytearray, items: list) -> None:
    for index, item in enumerate(items):
        option = _flag_bits(item.get("flags", [])) | (MF_POPUP if "items" in item else 0)
        option |= MF_END if index == len(items) - 1 else 0
        out += struct.pack("<H", option) + (b"" if "items" in item else struct.pack("<H", item["id"]))
        out += _utf16.string(item["text"])
        if "items" in item:
            _encode_items(out, item["items"])


def _encode_items_ex(out: bytearray, items: list) -> None:
    for index, item in enumerate(items):
        res_info = int(item.get("resInfo", "0"), 16) | (0x01 if "items" in item else 0)
        res_info |= 0x80 if index == len(items) - 1 else 0
        out += struct.pack("<IIIH", int(item["type"], 16), int(item["state"], 16), item["id"], res_info)
        out += _utf16.string(item["text"])
        _utf16.pad(out, item.get("padAfterText"))
        if "items" in item:
            out += struct.pack("<I", item["helpId"])
            _encode_items_ex(out, item["items"])


def encode(menu: dict) -> bytes:
    if menu["template"] == "MENU":
        header = bytes.fromhex(menu.get("header", ""))
        out = bytearray(struct.pack("<HH", 0, len(header)) + header)
        _encode_items(out, menu["items"])
    else:
        header = bytes.fromhex(menu["header"]) if "header" in menu else struct.pack("<I", menu["helpId"])
        out = bytearray(struct.pack("<HH", 1, len(header)) + header)
        _encode_items_ex(out, menu["items"])
    out += bytes.fromhex(menu.get("trailing", ""))
    return bytes(out)


def _dump_items(items: list, indent: str) -> str:
    rows = []
    for item in items:
        if "items" in item:
            head = json.dumps({key: value for key, value in item.items() if key != "items"}, ensure_ascii=False)
            rows.append(f'{indent}{head[:-1]}, "items": [\n{_dump_items(item["items"], indent + "  ")}\n{indent}]}}')
        else:
            rows.append(indent + json.dumps(item, ensure_ascii=False))
    return ",\n".join(rows)


def dump(menu: dict) -> bytes:
    """JSON text with one item per line, popups nested."""
    head = [f"  {json.dumps(key)}: {json.dumps(value)}" for key, value in menu.items() if key != "items"]
    head.append(f'  "items": [\n{_dump_items(menu["items"], "    ")}\n  ]')
    return ("{\n" + ",\n".join(head) + "\n}\n").encode("utf-8")


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode, encode, dump, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, encode)
