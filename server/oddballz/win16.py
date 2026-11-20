"""The standard resource templates of 16-bit Windows as Oddballz' modules hold them: string tables, dialogs, menus
and version blocks. Each has a decoder that also says where the template ends (a resource is padded to 512 bytes)
and an encoder that gives the same bytes back.

They differ from the 32-bit forms Petz 5 uses (tools/petz/assets/kinds): text is Windows-1252 bytes, not UTF-16; a
string table entry has a one-byte length; a dialog has a one-byte control count, no extended styles and one-byte
class atoms; nothing is aligned except the version block.
"""

from __future__ import annotations

import struct

DS_SETFONT = 0x40
MF_POPUP, MF_END = 0x10, 0x80
CONTROL_CLASSES = {0x80: "Button", 0x81: "Edit", 0x82: "Static", 0x83: "ListBox", 0x84: "ScrollBar", 0x85: "ComboBox"}
_CLASS_ATOMS = {name: atom for atom, name in CONTROL_CLASSES.items()}


def text(raw: bytes):
    """Windows-1252 bytes as text; bytes that are not Windows-1252 text stay {"hex": ...}."""
    try:
        value = raw.decode("cp1252")
    except UnicodeDecodeError:
        return {"hex": raw.hex()}
    return value


def raw(value) -> bytes:
    return bytes.fromhex(value["hex"]) if isinstance(value, dict) else value.encode("cp1252")


class _Reader:
    def __init__(self, data: bytes):
        self.data, self.at = data, 0

    def take(self, layout: str) -> tuple:
        values = struct.unpack_from(layout, self.data, self.at)
        self.at += struct.calcsize(layout)
        return values

    def sz(self) -> bytes:
        end = self.data.index(b"\0", self.at)
        value, self.at = self.data[self.at:end], end + 1
        return value

    def sz_or_ordinal(self):
        """A NUL-ended name, or 0xFF and a 16-bit resource number."""
        if self.data[self.at] == 0xFF:
            self.at += 1
            return self.take("<H")[0]
        return text(self.sz())


def _sz_or_ordinal(value) -> bytes:
    return b"\xff" + struct.pack("<H", value) if isinstance(value, int) else raw(value) + b"\0"


# --- string tables ------------------------------------------------------------------------------------------------

def strings(data: bytes) -> tuple[list, int]:
    """(the 16 strings of a string table block, where the block ends). Block N holds string ids (N-1)*16 to
    N*16-1; each string is a length byte and that many bytes."""
    found, at = [], 0
    for _ in range(16):
        if at >= len(data) or at + 1 + data[at] > len(data):
            raise ValueError("string runs past the end of its block")
        found.append(text(data[at + 1:at + 1 + data[at]]))
        at += 1 + data[at]
    return found, at


def strings_bytes(values: list) -> bytes:
    out = bytearray()
    for value in values:
        body = raw(value)
        if len(body) > 255:
            raise ValueError("a string of a 16-bit string table has at most 255 bytes")
        out += bytes([len(body)]) + body
    return bytes(out)


# --- dialogs ------------------------------------------------------------------------------------------------------

def dialog(data: bytes) -> tuple[dict, int]:
    """(a dialog template field by field, where it ends)."""
    reader = _Reader(data)
    try:
        style, count, x, y, width, height = reader.take("<IBhhhh")
        out = {"caption": None, "x": x, "y": y, "width": width, "height": height, "style": f"0x{style:08X}",
               "menu": reader.sz_or_ordinal(), "class": text(reader.sz())}
        out["caption"] = text(reader.sz())
        if style & DS_SETFONT:
            out["font"] = {"size": reader.take("<H")[0], "face": text(reader.sz())}
        controls = []
        for _ in range(count):
            x, y, width, height, ident, style = reader.take("<hhhhHI")
            if data[reader.at] & 0x80:
                kind = CONTROL_CLASSES.get(data[reader.at], data[reader.at])
                reader.at += 1
            else:
                kind = {"name": text(reader.sz())}
            control = {"id": ident, "class": kind, "text": reader.sz_or_ordinal(), "x": x, "y": y, "width": width,
                       "height": height, "style": f"0x{style:08X}"}
            extra, = reader.take("<B")
            if extra:
                if reader.at + extra > len(data):
                    raise ValueError("control data runs past the template")
                control["data"] = data[reader.at:reader.at + extra].hex()
                reader.at += extra
            controls.append(control)
    except (struct.error, IndexError) as error:
        raise ValueError(f"dialog template is truncated ({error})") from error
    out["controls"] = controls
    return out, reader.at


def dialog_bytes(value: dict) -> bytes:
    style, controls = int(value["style"], 16), value["controls"]
    out = bytearray(struct.pack("<IBhhhh", style, len(controls), value["x"], value["y"], value["width"], value["height"]))
    out += _sz_or_ordinal(value["menu"]) + raw(value["class"]) + b"\0" + raw(value["caption"]) + b"\0"
    if style & DS_SETFONT:
        out += struct.pack("<H", value["font"]["size"]) + raw(value["font"]["face"]) + b"\0"
    for control in controls:
        out += struct.pack("<hhhhHI", control["x"], control["y"], control["width"], control["height"], control["id"],
                           int(control["style"], 16))
        kind = control["class"]
        if isinstance(kind, dict):
            out += raw(kind["name"]) + b"\0"
        else:
            out.append(_CLASS_ATOMS[kind] if isinstance(kind, str) else kind)
        extra = bytes.fromhex(control.get("data", ""))
        out += _sz_or_ordinal(control["text"]) + bytes([len(extra)]) + extra
    return bytes(out)


# --- menus --------------------------------------------------------------------------------------------------------

def menu(data: bytes) -> tuple[dict, int]:
    """(a menu template as an item tree, where it ends). An item is its flags (hex, as stored: 0x10 marks a
    popup, 0x80 the last item of its level), its command id unless it is a popup, and its text."""
    reader = _Reader(data)

    def level(depth: int) -> list:
        if depth > 8:
            raise ValueError("menu is nested too deeply")
        items = []
        while True:
            flags, = reader.take("<H")
            item = {"flags": f"0x{flags:04X}"}
            if not flags & MF_POPUP:
                item["id"] = reader.take("<H")[0]
            item["text"] = text(reader.sz())
            if flags & MF_POPUP:
                item["items"] = level(depth + 1)
            items.append(item)
            if flags & MF_END:
                return items

    try:
        version, offset = reader.take("<HH")
        if version or offset:
            raise ValueError(f"menu header {version}, {offset} is not the 16-bit form")
        return {"items": level(0)}, reader.at
    except (struct.error, IndexError) as error:
        raise ValueError(f"menu template is truncated ({error})") from error


def menu_bytes(value: dict) -> bytes:
    def level(items: list) -> bytes:
        out = bytearray()
        for item in items:
            flags = int(item["flags"], 16)
            out += struct.pack("<H", flags)
            if not flags & MF_POPUP:
                out += struct.pack("<H", item["id"])
            out += raw(item["text"]) + b"\0"
            if flags & MF_POPUP:
                out += level(item["items"])
        return bytes(out)

    return struct.pack("<HH", 0, 0) + level(value["items"])


# --- version blocks -----------------------------------------------------------------------------------------------

def version(data: bytes) -> tuple[dict, int]:
    """(a version resource as its block tree, where it ends). A block is a 16-bit length, a 16-bit value length, a
    NUL-ended key, the value and child blocks, each aligned to four bytes from the start of the resource. The value
    of a version string (a block three levels down) is written as "text", with "open" when it lacks its closing NUL;
    any other value is "value" hex."""

    def block(at: int, limit: int, depth: int) -> tuple[dict, int]:
        if depth > 8 or at + 4 > limit:
            raise ValueError("version block is truncated or nested too deeply")
        length, value_size = struct.unpack_from("<HH", data, at)
        end = at + length
        if length < 4 or end > limit:
            raise ValueError("version block runs past its parent")
        key_end = data.index(b"\0", at + 4, end)
        node = {"key": text(data[at + 4:key_end])}
        value_at = key_end + 1 + 3 & ~3
        if value_at + value_size > end or any(data[key_end + 1:value_at]):
            raise ValueError("version value runs past its block")
        value = data[value_at:value_at + value_size]
        if depth == 3 and value and b"\0" not in value[:-1] and isinstance(text(value.rstrip(b"\0")), str):
            node["text"] = text(value.rstrip(b"\0"))
            if not value.endswith(b"\0"):
                node["open"] = True
        elif value:
            node["value"] = value.hex()
        children, at = [], value_at + value_size + 3 & ~3
        while at < end:
            child, child_end = block(at, end, depth + 1)
            children.append(child)
            at = child_end + 3 & ~3
        if children:
            node["children"] = children
        return node, end

    try:
        return block(0, len(data), 0)
    except (struct.error, IndexError) as error:
        raise ValueError(f"version resource is truncated ({error})") from error


def version_bytes(node: dict) -> bytes:
    def block(node: dict, at: int) -> bytes:
        """The block's bytes when it starts at resource offset at (alignment counts from the resource's start)."""
        value = bytes.fromhex(node.get("value", ""))
        if "text" in node:
            value = raw(node["text"]) + (b"" if node.get("open") else b"\0")
        body = bytearray(raw(node["key"]) + b"\0")
        body += bytes(-(at + 4 + len(body)) % 4) + value
        for child in node.get("children", ()):
            body += bytes(-(at + 4 + len(body)) % 4)
            body += block(child, at + 4 + len(body))
        return struct.pack("<HH", 4 + len(body), len(value)) + bytes(body)

    return block(node, 0)
