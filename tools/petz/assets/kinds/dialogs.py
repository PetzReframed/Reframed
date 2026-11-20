"""RT_DIALOG templates as readable JSON that rebuilds byte-exactly.

DIALOG and DIALOGEX templates are decoded field by field: styles, position and size, menu, window class, caption,
font, and every control with its class, text, creation data and any non-zero alignment padding. Styles are hex
strings; a control class that the template stores as a predefined atom is written by name ("Button", "Static",
...). A template that does not rebuild exactly from its JSON keeps its original bytes instead.
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import _json_or_raw, _utf16

KIND = "dialogs"
TYPES = (5,)
README = ("dialogs/<id> <caption>.json: dialog templates (RT_DIALOG): styles, position, font and every "
          "control, styles as hex; the caption is the dialog's own title, absent when it has none.")

DS_SETFONT = 0x40
ATOMS = {0x80: "Button", 0x81: "Edit", 0x82: "Static", 0x83: "ListBox", 0x84: "ScrollBar", 0x85: "ComboBox"}
ATOM_IDS = {name: atom for atom, name in ATOMS.items()}


def _class_from(value):
    if isinstance(value, int) and value in ATOMS:
        return ATOMS[value]
    if isinstance(value, str) and value in ATOM_IDS:
        return {"string": value}
    return value


def _class_bytes(value) -> bytes:
    if isinstance(value, str) and value in ATOM_IDS:
        return _utf16.sz_or_ord(ATOM_IDS[value])
    if isinstance(value, dict) and "string" in value:
        return _utf16.string(value["string"])
    return _utf16.sz_or_ord(value)


def decode(data: bytes) -> dict:
    r = _utf16.Reader(data)
    ex = data[2:4] == b"\xff\xff"
    if ex:
        version, _, help_id, ex_style, style, count, x, y, cx, cy = r.take("<HHIIIHhhhh")
        if version != 1:
            raise ValueError(f"DIALOGEX version {version}")
    else:
        style, ex_style, count, x, y, cx, cy = r.take("<IIHhhhh")
    out = {"template": "DIALOGEX" if ex else "DIALOG", "caption": None, "x": x, "y": y, "width": cx, "height": cy,
           "style": f"0x{style:08X}", "exStyle": f"0x{ex_style:08X}"}
    if ex:
        out["helpId"] = help_id
    out["menu"] = r.sz_or_ord()
    out["class"] = r.sz_or_ord()
    out["caption"] = r.string()
    if style & DS_SETFONT:
        if ex:
            size, weight, italic, charset = r.take("<HHBB")
            out["font"] = {"size": size, "weight": weight, "italic": italic, "charset": charset, "face": r.string()}
        else:
            out["font"] = {"size": r.take("<H")[0], "face": r.string()}
    controls = []
    for _ in range(count):
        before = _utf16.padding(r.align())
        if ex:
            help_id, ex_style, style, x, y, cx, cy, ident = r.take("<IIIhhhhI")
        else:
            style, ex_style, x, y, cx, cy, ident = r.take("<IIhhhhH")
        cls, text = _class_from(r.sz_or_ord()), r.sz_or_ord()
        control = {"id": ident, "class": cls, "text": "" if text is None else text, "x": x, "y": y, "width": cx,
                   "height": cy, "style": f"0x{style:08X}", "exStyle": f"0x{ex_style:08X}"}
        if ex:
            control["helpId"] = help_id
        extra = r.raw(r.take("<H")[0])
        if extra:
            control["data"] = extra.hex()
        if before is not None:
            control["padBefore"] = before
        controls.append(control)
    out["controls"] = controls
    if r.pos < len(data):
        out["trailing"] = data[r.pos:].hex()
    return out


def encode(dialog: dict) -> bytes:
    ex = dialog["template"] == "DIALOGEX"
    style, ex_style = int(dialog["style"], 16), int(dialog["exStyle"], 16)
    controls = dialog["controls"]
    if ex:
        out = bytearray(struct.pack("<HHIIIHhhhh", 1, 0xFFFF, dialog["helpId"], ex_style, style, len(controls),
                                    dialog["x"], dialog["y"], dialog["width"], dialog["height"]))
    else:
        out = bytearray(struct.pack("<IIHhhhh", style, ex_style, len(controls), dialog["x"], dialog["y"],
                                    dialog["width"], dialog["height"]))
    out += _utf16.sz_or_ord(dialog["menu"]) + _utf16.sz_or_ord(dialog["class"]) + _utf16.string(dialog["caption"])
    if style & DS_SETFONT:
        font = dialog["font"]
        out += struct.pack("<HHBB", font["size"], font["weight"], font["italic"], font["charset"]) if ex else \
            struct.pack("<H", font["size"])
        out += _utf16.string(font["face"])
    for control in controls:
        _utf16.pad(out, control.get("padBefore"))
        style, ex_style = int(control["style"], 16), int(control["exStyle"], 16)
        if ex:
            out += struct.pack("<IIIhhhhI", control["helpId"], ex_style, style, control["x"], control["y"],
                               control["width"], control["height"], control["id"])
        else:
            out += struct.pack("<IIhhhhH", style, ex_style, control["x"], control["y"], control["width"],
                               control["height"], control["id"])
        extra = bytes.fromhex(control.get("data", ""))
        out += _class_bytes(control["class"]) + _utf16.sz_or_ord(control["text"]) + struct.pack("<H", len(extra))
        out += extra
    out += bytes.fromhex(dialog.get("trailing", ""))
    return bytes(out)


def dump(dialog: dict) -> bytes:
    """JSON text with one control per line."""
    head = {key: value for key, value in dialog.items() if key != "controls"}
    lines = [f"  {json.dumps(key)}: {json.dumps(value, ensure_ascii=False)}" for key, value in head.items()]
    controls = ",\n".join(f"    {json.dumps(control, ensure_ascii=False)}" for control in dialog["controls"])
    lines.append(f'  "controls": [\n{controls}\n  ]' if controls else '  "controls": []')
    return ("{\n" + ",\n".join(lines) + "\n}\n").encode("utf-8")


def caption(data: bytes) -> str | None:
    """The dialog's caption (the game's own name for it), or None when it has none or does not decode."""
    try:
        text = decode(data)["caption"]
    except (ValueError, struct.error):
        return None
    return text if isinstance(text, str) and text.strip() else None


def to_files(entries: list) -> dict:
    path = _json_or_raw.folder_path(KIND, lambda entry: caption(entry.data))
    return _json_or_raw.to_files(entries, decode, encode, dump, path)


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, encode)
