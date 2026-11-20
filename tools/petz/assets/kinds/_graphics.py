"""Shared helpers of the picture kinds (bitmaps, icons, cursors, palettes, sprites, filmstrips).

Bitmap header arithmetic, a small PNG writer, the game palette for 8-bit previews, the icon/cursor group containers,
and the plain-word labels the game's own data gives pictures (note["label"], and in the file name of numeric ids). A
resource a kind cannot express exactly keeps its original bytes as <stem>.raw (<stem>.group.raw / <stem>.image.raw
for icon and cursor groups and images), and its note says why ("raw").
"""

from __future__ import annotations

import struct
import zlib

from tools.petz.assets.kinds import stem

RT_CURSOR, RT_BITMAP, RT_ICON, RT_DIALOG, RT_GROUP_CURSOR, RT_GROUP_ICON = 1, 2, 3, 5, 12, 14
SS_ICON, SS_BITMAP = 0x03, 0x0E


# --- bitmaps ---------------------------------------------------------------------------------------------------

def pixels_offset(dib: bytes) -> int | None:
    """Where the pixels of a packed DIB start (header, colour masks, colour table); None for an unknown header."""
    if len(dib) < 12:
        return None
    size = struct.unpack_from("<I", dib)[0]
    if size == 12:
        bits = struct.unpack_from("<H", dib, 10)[0]
        return 12 + (3 << bits if bits <= 8 else 0)
    if size not in (40, 52, 56, 108, 124) or len(dib) < size:
        return None
    bits, compression = struct.unpack_from("<HI", dib, 14)
    used = struct.unpack_from("<I", dib, 32)[0]
    masks = {3: 12, 6: 16}.get(compression, 0) if size == 40 else 0
    return size + masks + 4 * (used or (1 << bits if bits <= 8 else 0))


def file_header(dib: bytes) -> bytes:
    """The BITMAPFILEHEADER that makes a packed DIB a .bmp file."""
    return struct.pack("<2sIHHI", b"BM", 14 + len(dib), 0, 0, 14 + pixels_offset(dib))


def bmp_dib(bmp: bytes) -> bytes:
    """The packed DIB inside a .bmp file: its header and colour table, then the pixels from bfOffBits (an editor may
    leave a gap before them). The exact inverse of file_header() + dib."""
    offset = pixels_offset(bmp[14:]) if bmp[:2] == b"BM" and len(bmp) >= 26 else None
    if offset is None:
        raise ValueError("not a .bmp file with a Windows bitmap header")
    start = struct.unpack_from("<I", bmp, 10)[0]
    if not 14 + offset <= start <= len(bmp):
        raise ValueError(f"bitmap pixels start at {start}, inside its header or past its end")
    return bmp[14:14 + offset] + bmp[start:]


def dib_size(dib: bytes) -> tuple[int, int, int, int]:
    """(width, height, planes, bits) of a packed DIB with a BITMAPINFOHEADER or later header."""
    if len(dib) < 16 or struct.unpack_from("<I", dib)[0] < 40:
        raise ValueError("image is not a DIB with a BITMAPINFOHEADER")
    return struct.unpack_from("<iiHH", dib, 4)


# --- PNG previews and the game palette -------------------------------------------------------------------------

def png(width: int, height: int, rgba: bytes) -> bytes:
    """An 8-bit RGBA PNG of top-down rows."""
    stride = width * 4
    rows = b"".join(b"\0" + rgba[y * stride:(y + 1) * stride] for y in range(height))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows, 6)) + chunk(b"IEND", b""))


_GREY = bytes(value for index in range(256) for value in (index, index, index, 0))
_game_palette: bytes | None = None


def bmp_palette(bmp: bytes) -> bytes:
    """The colour table of an 8-bit .bmp file as 256 RGBQUADs (blue, green, red, 0); missing entries are black."""
    dib = bmp[14:]
    if bmp[:2] != b"BM" or len(dib) < 40 or dib_size(dib)[3] != 8:
        raise ValueError("palette source is not an 8-bit .bmp file")
    size, used = struct.unpack_from("<I", dib)[0], struct.unpack_from("<I", dib, 32)[0] or 256
    return (dib[size:size + 4 * min(used, 256)] + bytes(1024))[:1024]


def set_game_palette(bmp: bytes) -> None:
    """Colours for 8-bit sprite previews and filmstrip sheets: the game's master palette, the 8-bit BMP resource
    PALETTE of Petz 5.exe (\\Art\\palette.bmp, which XAbstractDraw::CreatePetzPalette loads for every 8-bit sprite).
    It changes how pictures look, never the rebuilt bytes."""
    global _game_palette
    _game_palette = bmp_palette(bmp)


def prepare(entries: list) -> None:
    """Kind hook (extract calls it once with every entry of every module): take the game palette from Petz 5.exe."""
    for entry in entries:
        if entry.install == "Petz 5.exe" and (entry.type, entry.name) == ("BMP", "PALETTE") and entry.data:
            set_game_palette(entry.data)
            return


def game_palette(entries: list) -> tuple[bytes, str]:
    """(256 RGBQUADs, "game" or "grey") for 8-bit previews: the module's own PALETTE bitmap (Petz 5.exe), else the
    game palette when set, else a grey ramp."""
    for entry in entries[0].module_entries if entries else ():
        if (entry.type, entry.name) == ("BMP", "PALETTE") and entry.data:
            try:
                return bmp_palette(entry.data), "game"
            except ValueError:
                pass
    return (_game_palette, "game") if _game_palette is not None else (_GREY, "grey")


# --- labels: plain-word names from the game's own data -----------------------------------------------------------

def dialog_labels(entries: list, style: int) -> dict:
    """Captions of the dialogs that show a picture: a Static control with this SS_ style whose text is the picture's
    numeric id. Only a picture shown by exactly one captioned dialog gets one."""
    from tools.petz.assets.kinds import dialogs

    captions = {}
    for entry in entries[0].module_entries if entries else ():
        if entry.type != RT_DIALOG or not entry.data:
            continue
        try:
            dialog = dialogs.decode(entry.data)
        except (ValueError, struct.error):
            continue
        caption = dialog["caption"] if isinstance(dialog["caption"], str) else ""  # not text: {"utf16le": hex}
        for control in dialog["controls"]:
            if (control["class"] == "Static" and isinstance(control["text"], int)
                    and int(control["style"], 16) & 0x1F == style):
                captions.setdefault(control["text"], set()).add(caption)
    return {ident: name for ident, names in captions.items() if len(names) == 1 for name in names if name.strip()}


def sprite_labels(entries: list) -> dict:
    """Display names the game gives its sprites, keyed by upper-case resource name: the module's LoadInfo records
    (RCDATA 1003) pair a sprite class with the item's display name, and a class "Sprite_<NAME>" names the resource
    <NAME> ("Sprite_Trea_H1" -> TREA_H1, "Candy Heart")."""
    from tools.petz.assets.kinds import load_info

    found = {}
    for item in load_info.records(entries[0].module_entries if entries else []):
        sprite, name = item["sprite"].strip(), item["name"].strip()
        if sprite[:7].lower() == "sprite_" and len(sprite) > 7 and name:
            found.setdefault(sprite[7:].upper(), set()).add(name)
    return {key: name for key, names in found.items() if len(names) == 1 for name in names}


def label_for(labels: dict, entry) -> str | None:
    return labels.get(entry.name.upper() if isinstance(entry.name, str) else entry.name)


def keep_raw(entry, files: dict, kind: str, reason: str, what: str = "") -> None:
    """Keep a resource a kind cannot express exactly as its original bytes, <stem>[.what].raw; the note says why."""
    entry.file = f"{kind}/{stem(entry)}{'.' + what if what else ''}.raw"
    files[entry.file] = entry.data
    entry.note = {"raw": reason}


# --- icon and cursor groups --------------------------------------------------------------------------------------
# A group resource (RT_GROUP_ICON/RT_GROUP_CURSOR) is a 6-byte header and 14-byte entries ending in the image's
# resource id; an .ico/.cur file is the same header, 16-byte entries ending in the image's file offset, then the
# images. Each kind supplies two functions for one image:
#   to_file(group entry (14 bytes), image resource) -> (file entry without its offset (12 bytes), file image)
#   from_file(file entry (12 bytes), file image, resource id) -> (group entry (14 bytes), image resource)

def _container(file_type: int, images: list) -> bytes:
    head, body, offset = struct.pack("<HHH", 0, file_type, len(images)), b"", 6 + 16 * len(images)
    for entry, image in images:
        head += entry + struct.pack("<I", offset + len(body))
        body += image
    return head + body


def read_container(data: bytes, file_type: int) -> list:
    """[(file entry without its offset, image)] of an .ico/.cur file."""
    if len(data) < 6 or struct.unpack_from("<HH", data) != (0, file_type):
        raise ValueError(f"not an {'.ico' if file_type == 1 else '.cur'} file")
    count = struct.unpack_from("<H", data, 4)[0]
    images = []
    for index in range(count):
        entry = data[6 + 16 * index:22 + 16 * index]
        if len(entry) != 16:
            raise ValueError("truncated image directory")
        size, offset = struct.unpack_from("<II", entry, 8)
        if offset + size > len(data):
            raise ValueError(f"image {index} lies past the end of the file")
        images.append((entry[:12], data[offset:offset + size]))
    return images


def _group(file_type: int, entries: list) -> bytes:
    return struct.pack("<HHH", 0, file_type, len(entries)) + b"".join(entries)


def groups_to_files(entries: list, kind: str, extension: str, types: tuple, to_file, from_file, labels: dict) -> dict:
    """Write every group as one .ico/.cur file holding its images; a group or image that does not rebuild exactly from
    that file stays raw. Group note: {"ids": [image resource ids]}; image note: {"image": index in the file}."""
    group_type, image_type, file_type = types
    files, placed = {}, set()
    images = {}
    for entry in entries:
        if entry.type == image_type:
            images.setdefault(entry.name, []).append(entry)
    for group in (entry for entry in entries if entry.type == group_type):
        try:
            data = group.data
            if len(data) < 6 or struct.unpack_from("<HH", data) != (0, file_type):
                raise ValueError(f"group header is not 0, {file_type}")
            count = struct.unpack_from("<H", data, 4)[0]
            if len(data) != 6 + 14 * count:
                raise ValueError(f"group is {len(data)} bytes, not 6 + 14 x {count}")
            ids, members, records = [], [], []
            for index in range(count):
                record = data[6 + 14 * index:20 + 14 * index]
                ident = struct.unpack_from("<H", record, 12)[0]
                candidates = images.get(ident, [])
                same = [image for image in candidates if image.language == group.language]
                if len(same or candidates) != 1:
                    raise ValueError(f"image id {ident} is missing or ambiguous")
                ids.append(ident)
                members.append((same or candidates)[0])
                records.append(to_file(record, members[-1].data))
            container = _container(file_type, records)
            back = [from_file(entry, image, ident)
                    for (entry, image), ident in zip(read_container(container, file_type), ids)]
            if (_group(file_type, [entry for entry, _ in back]) != data
                    or [image for _, image in back] != [member.data for member in members]):
                raise ValueError("does not rebuild exactly from the file")
        except (ValueError, struct.error) as exc:
            keep_raw(group, files, kind, str(exc), "group")
            continue
        label = label_for(labels, group)
        group.file = f"{kind}/{stem(group, label)}.{extension}"
        group.note = {"ids": ids} | ({"label": label} if label else {})
        files[group.file] = container
        for index, member in enumerate(members):
            if id(member) not in placed:
                placed.add(id(member))
                member.file, member.note = group.file, {"image": index}
    for entry in entries:
        if entry.type == image_type and id(entry) not in placed:
            keep_raw(entry, files, kind, "no group of this module shows it", "image")
    return files


def groups_from_files(files: dict, entries: list, types: tuple, from_file) -> dict:
    group_type, _, file_type = types
    out, parsed = {}, {}
    for entry in entries:
        if "raw" in entry.note:
            out[entry] = files[entry.file]
            continue
        if entry.file not in parsed:
            parsed[entry.file] = read_container(files[entry.file], file_type)
        records = parsed[entry.file]
        if entry.type == group_type:
            ids = entry.note["ids"]
            if len(ids) != len(records):
                raise ValueError(f"{entry.file} holds {len(records)} images; its group lists {len(ids)} image ids")
            out[entry] = _group(file_type, [from_file(record, image, ident)[0]
                                            for (record, image), ident in zip(records, ids)])
        else:
            record, image = records[entry.note["image"]]
            out[entry] = from_file(record, image, 0)[1]
    return out
