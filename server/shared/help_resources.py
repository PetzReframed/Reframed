"""Original WinHelp help converted to the data of the Help viewer both games share (web/shared/browser-help-viewer.js):
Petz 5's Petz5.hlp (WinHelp 4) with its Petz5.cnt contents file (server/petz/native_help_resources.py), and Oddballz's
ODDZHELP.HLP (WinHelp 3.1, no contents file; server/oddballz/help.py).

Layout follows Manfred Winterhoff's helpfile.txt (helpdeco), checked against the bytes of both original files: an
uncompressed |TOPIC (|SYSTEM flags 0, no phrase files) of 4096-byte blocks, 11-byte font descriptors and RLE-packed
DIB pictures in |bm0..|bmN. ODDZHELP.HLP also has table rows (|TOPIC record 0x23), popup links and pictures with
hotspots (a hotspot table after the picture's pixels); Petz5.hlp has none of them, and its converted help has none of
the keys they add. The layout of a table row's cells is the one web/oddballz/bundle.js read from ODDZHELP.HLP before
this converter took it over. Anything else that cannot be read raises."""

from base64 import b64encode
from bisect import bisect_right
from hashlib import sha256
import struct

from server.petz.assets import AssetError, unpack

# The viewer's data format; its name is the one Petz 5's packet had first, and both games' packets have it.
HELP_FORMAT = "petz-help-v1"

_TOPIC_BLOCK = 4096
_TOPIC_BLOCK_HEADER = 12
# Context-string hash values (hash = hash * 43 + value), limited to the characters validated by
# every context string in Petz5.cnt resolving in |CONTEXT: letters fold case, '0' is 10, '_' 13.
_HASH = {**{c: ord(c) - 0x30 for c in "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"},
         **{c: ord(c) - 0x50 for c in "abcdefghijklmnopqrstuvwxyz"}, "0": 10, "_": 13}
# Hotspot and formatting-command codes of a jump or a popup (0xE6 and 0xE7 are drawn without the hotspot's own font).
_POPUPS, _JUMPS = (0xE2, 0xE6), (0xE3, 0xE7)


def context_hash(name: str) -> int:
    value = 0
    for char in name:
        if char not in _HASH:
            raise AssetError(f"Unsupported help context character: {name!r}")
        value = (value * 43 + _HASH[char]) & 0xFFFFFFFF
    return value


# Compressed integers: the low bit of the first byte (or word) selects the long form;
# the signed forms subtract half the range.
def scan_word(data: bytes, offset: int) -> tuple[int, int]:
    if unpack(data, "<B", offset)[0] & 1:
        return unpack(data, "<H", offset)[0] >> 1, offset + 2
    return data[offset] >> 1, offset + 1


def scan_int(data: bytes, offset: int) -> tuple[int, int]:
    value, end = scan_word(data, offset)
    return value - (0x40 if end == offset + 1 else 0x4000), end


def scan_dword(data: bytes, offset: int) -> tuple[int, int]:
    if unpack(data, "<H", offset)[0] & 1:
        return unpack(data, "<I", offset)[0] >> 1, offset + 4
    return unpack(data, "<H", offset)[0] >> 1, offset + 2


def scan_long(data: bytes, offset: int) -> tuple[int, int]:
    value, end = scan_dword(data, offset)
    return value - (0x4000 if end == offset + 2 else 0x40000000), end


def _internal_files(hlp: bytes) -> dict[str, bytes]:
    magic, directory, _, size = unpack(hlp, "<4I", 0)
    # The header's size ends the container: ODDZHELP.HLP has 72 more bytes on its disk, after it.
    if magic != 0x00035F3F or size > len(hlp):
        raise AssetError("Not a WinHelp file")
    hlp = hlp[:size]
    files = {}
    for name, offset in _btree(_internal(hlp, directory), _directory_entry):
        files[name] = _internal(hlp, offset)
    return files


def _internal(hlp: bytes, offset: int) -> bytes:
    _, used, _ = unpack(hlp, "<IIB", offset)
    if offset + 9 + used > len(hlp):
        raise AssetError("Truncated WinHelp internal file")
    return hlp[offset + 9:offset + 9 + used]


def _btree(data: bytes, entry):
    magic, _, page_size, _, _, _, root, _, _, levels, total = unpack(data, "<HHH16sHHHhHHI", 0)
    if magic != 0x293B:
        raise AssetError("Invalid WinHelp B+ tree")
    page = root
    for _ in range(levels - 1):  # index pages: unused, count, first child
        page = unpack(data, "<H", 38 + page * page_size + 4)[0]
    entries = []
    while page != 0xFFFF:  # leaf pages: unused, count, previous, next
        base = 38 + page * page_size
        _, count, _, page = unpack(data, "<HHhH", base)
        offset = base + 8
        for _ in range(count):
            value, offset = entry(data, offset)
            entries.append(value)
    if len(entries) != total:
        raise AssetError("WinHelp B+ tree entry count mismatch")
    return entries


def _cstring(data: bytes, offset: int) -> tuple[str, int]:
    end = data.find(b"\0", offset)
    if end < 0:
        raise AssetError("Unterminated WinHelp string")
    return data[offset:end].decode("cp1252"), end + 1


def _directory_entry(data, offset):
    name, offset = _cstring(data, offset)
    return (name, unpack(data, "<I", offset)[0]), offset + 4


def _system(data: bytes) -> tuple[str, int]:
    magic, minor, major, _, flags = unpack(data, "<HHHIH", 0)
    if (magic, major) != (0x036C, 1) or minor <= 16 or flags != 0:
        raise AssetError("Unsupported WinHelp |SYSTEM version or compression")
    title, contents, offset = None, 0, 12
    while offset < len(data):
        kind, size = unpack(data, "<HH", offset)
        record = data[offset + 4:offset + 4 + size]
        if kind == 1:
            title = _cstring(record, 0)[0]
        elif kind == 3:
            contents = unpack(record, "<I", 0)[0]
        offset += 4 + size
    if title is None:
        raise AssetError("WinHelp |SYSTEM has no title")
    return title, contents


def _fonts(data: bytes) -> list[dict]:
    faces, count, face_offset, offset = unpack(data, "<4H", 0)
    if face_offset != 8 or offset + count * 11 != len(data):
        raise AssetError("Unsupported WinHelp |FONT layout")
    width = (offset - face_offset) // faces
    fonts = []
    for index in range(count):  # attributes, half points, family, facename, RGB, background RGB
        attributes, half_points, _, face, r, g, b = unpack(data, "<BBBH3B", offset + index * 11)
        if face >= faces:
            raise AssetError("WinHelp font refers to a missing facename")
        fonts.append({"face": _cstring(data, face_offset + face * width)[0], "size": half_points / 2,
                      "bold": bool(attributes & 1), "italic": bool(attributes & 2),
                      "underline": bool(attributes & 4), "strike": bool(attributes & 8),
                      "color": f"#{r:02x}{g:02x}{b:02x}"})
    return fonts


def _bitmap(name: str, data: bytes, target) -> dict:
    """A |bm picture as its BMP file; target(context hash) gives the (topic, anchor) a hotspot of it leads to."""
    magic, count, picture = unpack(data, "<HHI", 0)
    if magic not in (0x506C, 0x706C) or count != 1:
        raise AssetError(f"Unsupported WinHelp picture container: {name}")
    kind, packing = unpack(data, "<BB", picture)
    if kind != 6 or packing not in (0, 1):  # device-independent bitmap, stored or RLE
        raise AssetError(f"Unsupported WinHelp picture type {kind}/{packing}: {name}")
    offset = picture + 2
    values = []
    for scan in (scan_dword, scan_dword, scan_word, scan_word, scan_dword, scan_dword, scan_dword, scan_dword, scan_dword, scan_dword):
        value, offset = scan(data, offset)
        values.append(value)
    _, _, planes, bits, width, height, colors, important, size, hotspots = values
    pixels_at, hotspots_at = unpack(data, "<II", offset)
    colors = colors or (1 << bits if bits <= 8 else 0)
    palette = data[offset + 8:offset + 8 + colors * 4]
    pixels = data[picture + pixels_at:picture + pixels_at + size]
    if packing == 1:
        pixels = _unrle(pixels)
    stride = (width * bits + 31) // 32 * 4
    if planes != 1 or len(palette) != colors * 4 or len(pixels) != stride * height:
        raise AssetError(f"Malformed WinHelp bitmap: {name}")
    head = struct.pack("<IiiHHIIiiII", 40, width, height, 1, bits, 0, len(pixels), 0, 0, colors, important)
    start = 14 + len(head) + len(palette)
    bmp = struct.pack("<2sIHHI", b"BM", start + len(pixels), 0, 0, start) + head + palette + pixels
    found = {"name": name.lstrip("|"), "width": width, "height": height, "mime": "image/bmp",
             "data": b64encode(bmp).decode("ascii")}
    if hotspots:
        found["hotspots"] = _hotspots(name, data[picture + hotspots_at:picture + hotspots_at + hotspots], width, height, target)
    return found


def _hotspots(name: str, data: bytes, width: int, height: int, target) -> list[dict]:
    """A picture's hotspot table: a byte 1, the number of hotspots and the size of their macro data, then 15 bytes for
    each (its kind, two bytes, x, y, width and height in the picture's pixels, the context hash); the hotspots' names
    and context strings after them are not needed."""
    one, count, _ = unpack(data, "<BHI", 0)
    if one != 1 or 7 + count * 15 > len(data):
        raise AssetError(f"Malformed WinHelp picture hotspots: {name}")
    found = []
    for index in range(count):
        kind, _, _, x, y, w, h, key = unpack(data, "<BBBHHHHI", 7 + index * 15)
        if kind not in _POPUPS + _JUMPS or x + w > width or y + h > height:
            raise AssetError(f"Unsupported WinHelp picture hotspot {kind:#x}: {name}")
        topic, anchor = target(key)
        found.append({"x": x, "y": y, "width": w, "height": h, "kind": "popup" if kind in _POPUPS else "jump",
                      "topic": topic, "anchor": anchor})
    return found


def _unrle(data: bytes) -> bytes:
    out, offset = bytearray(), 0
    while offset < len(data):
        count = data[offset]
        if count & 0x80:  # copy the next count & 0x7F bytes
            out += data[offset + 1:offset + 1 + (count & 0x7F)]
            offset += 1 + (count & 0x7F)
        else:  # repeat the next byte count times
            out += data[offset + 1:offset + 2] * count
            offset += 2
    return bytes(out)


def _paragraphs(items: list) -> list:
    """The paragraphs of a topic's region, a table row's cells' paragraphs in their place."""
    return [paragraph for item in items for paragraph in
            ([p for cell in item["row"]["cells"] for p in cell] if "row" in item else [item])]


def _text(runs: list) -> str:
    return "".join(run["text"] if run["t"] == "text" else _text(run["runs"]) if run["t"] == "link"
                   else " " if run["t"] in ("tab", "break") else "" for run in runs)


class _Topics:
    """Walks the TOPICLINK chain of an uncompressed |TOPIC."""

    def __init__(self, data: bytes, contexts: dict[int, int], bitmaps: int):
        self.stream = b"".join(data[block + _TOPIC_BLOCK_HEADER:block + _TOPIC_BLOCK]
                               for block in range(0, len(data), _TOPIC_BLOCK))
        self.contexts, self.bitmaps, self.unsupported = contexts, bitmaps, []
        self.topics, self.headers, self.records, links = [], [], [], []
        position, block, counter = unpack(data, "<i", 4)[0], -1, 0
        while position != -1:
            # TOPICPOS = block << 14 | byte offset within the 4096-byte block (header included).
            start = (position >> 14) * (_TOPIC_BLOCK - _TOPIC_BLOCK_HEADER) + (position & 0x3FFF) - _TOPIC_BLOCK_HEADER
            size, length2, _, following, length1, kind = unpack(self.stream, "<IIiiIB", start)
            if size - length1 != length2 or start + size > len(self.stream):
                raise AssetError("Malformed WinHelp topic link")
            if position >> 14 != block:  # TOPICOFFSET = block << 15 | characters so far in the block
                block, counter = position >> 14, position >> 14 << 15
            links.append((position, counter, kind, self.stream[start + 21:start + length1], self.stream[start + length1:start + size]))
            if kind in (0x20, 0x23):  # display text, a table row
                counter += scan_word(self.stream, scan_long(self.stream, start + 21)[1])[0]
            elif kind != 2:
                raise AssetError(f"Unsupported WinHelp topic record type {kind:#x}")
            position = following
        self.offsets = [counter for _, counter, kind, _, _ in links if kind == 2]
        for position, counter, kind, data1, data2 in links:
            if kind == 2:
                _, back, forward, _, _, scroll, _ = unpack(data1, "<7i", 0)
                title = data2.split(b"\0")[0].decode("cp1252")
                self.headers.append((back, forward, scroll))
                self.topics.append({"title": title, "offset": counter, "prev": None, "next": None, "nonScroll": [], "body": []})
            elif not self.topics:
                raise AssetError("WinHelp display text before the first topic")
            else:
                scroll = self.headers[-1][2]
                region = "body" if scroll != -1 and position >= scroll else "nonScroll"
                self.records.append((counter, region, len(self.topics[-1][region])))
                self.topics[-1][region] += self.record(kind, data1, data2)

    def note(self, description: str):
        if description not in self.unsupported:
            self.unsupported.append(description)

    def index(self, offset: int) -> int:
        """Topic containing a TOPICOFFSET (contexts may address a point inside a topic)."""
        index = bisect_right(self.offsets, offset) - 1
        if index < 0:
            raise AssetError(f"WinHelp topic offset {offset:#x} precedes the first topic")
        return index

    def anchor(self, offset: int) -> int | None:
        """Scrolling-region paragraph where a TOPICOFFSET inside a topic begins, or None at its start."""
        topic = self.offsets[self.index(offset)]
        found = None
        for counter, region, paragraph in self.records:
            if topic < counter <= offset:
                found = paragraph if region == "body" else None
        return found

    def resolve(self):
        """Give every jump its target paragraph once all records are known."""
        pending = [run for topic in self.topics for region in ("nonScroll", "body") for paragraph in _paragraphs(topic[region])
                   for run in paragraph["runs"] if run["t"] == "link"]
        for link in pending:
            offset = link.pop("offset", None)
            link["anchor"] = None if offset is None else self.anchor(offset)

    def record(self, kind: int, data1: bytes, data2: bytes) -> list[dict]:
        _, offset = scan_long(data1, 0)  # topic size
        _, offset = scan_word(data1, offset)  # topic length (characters, counted above)
        if kind == 0x20:
            paragraphs, offset, text = self.paragraph(data1, offset, data2, 0)
        else:
            paragraphs, text = self.row(data1, offset, data2)
        if text < len(data2):
            raise AssetError("WinHelp display text left after the end command")
        return paragraphs

    def row(self, data1: bytes, offset: int, data2: bytes) -> tuple[list[dict], int]:
        """A table row (record 0x23): its columns (width and gap, in the units of the indents), then a paragraph for
        each part of a cell, each after its column, to a column of -1; one cell's paragraphs follow one another."""
        columns, table = unpack(data1, "<BB", offset)
        offset += 2
        if table not in (0, 1, 2, 3):
            raise AssetError(f"Unsupported WinHelp table type {table}")
        if table in (0, 2):
            offset += 2  # the table's least width
        widths = []
        for _ in range(columns):
            width, gap = unpack(data1, "<hh", offset)
            widths.append({"width": width, "gap": gap})
            offset += 4
        cells, text = [[] for _ in widths], 0
        while (column := unpack(data1, "<h", offset)[0]) != -1:
            if not 0 <= column < columns:
                raise AssetError("WinHelp table cell outside its row's columns")
            _, offset = scan_long(data1, offset + 3)
            paragraphs, offset, text = self.paragraph(data1, offset, data2, text)
            cells[column] += paragraphs
        return [{"row": {"columns": widths, "cells": cells}}], text

    def paragraph(self, data1: bytes, offset: int, data2: bytes, text: int) -> tuple[list[dict], int, int]:
        offset += 4  # unknown byte, biased byte, paragraph id
        bits, offset = unpack(data1, "<H", offset)[0], offset + 2
        if bits & 0x0001:
            _, offset = scan_long(data1, offset)
        values = {}
        for bit, key in ((0x0002, "spaceAbove"), (0x0004, "spaceBelow"), (0x0008, "lineSpacing"),  # line spacing not rendered
                         (0x0010, "leftIndent"), (0x0020, "rightIndent"), (0x0040, "firstIndent")):
            values[key], offset = scan_int(data1, offset) if bits & bit else (0, offset)
        if bits & 0x0100:
            offset += 3  # border flags and width, not rendered
        tabs = []
        if bits & 0x0200:
            count, offset = scan_int(data1, offset)
            for _ in range(count):
                stop, offset = scan_word(data1, offset)
                if stop & 0x4000:
                    _, offset = scan_word(data1, offset)  # tab type
                tabs.append(stop & 0x3FFF)
        # Spacing, indents and tabs keep the file's units: 10 twips (helpdeco scales them by 10).
        style = {"align": "right" if bits & 0x0400 else "center" if bits & 0x0800 else "left",
                 "spaceAbove": values["spaceAbove"], "spaceBelow": values["spaceBelow"],
                 "leftIndent": values["leftIndent"], "rightIndent": values["rightIndent"],
                 "firstIndent": values["firstIndent"], "tabs": tabs}
        return self.commands(data1, offset, data2, text, style)

    def commands(self, data1: bytes, offset: int, data2: bytes, text: int, style: dict) -> tuple[list[dict], int, int]:
        """The formatting commands to the end command (0xFF), each after the next text of data2 (from text): the
        paragraphs, and where the commands and the text end."""
        paragraphs, runs, font, link = [], [], 0, None
        target = runs
        while True:
            end = data2.find(b"\0", text)
            if end < 0:
                end = len(data2)
            if end > text:
                target.append({"t": "text", "text": data2[text:end].decode("cp1252"), "font": font})
            text = end + 1
            code, offset = unpack(data1, "<B", offset)[0], offset + 1
            if code == 0xFF:
                break
            if code == 0x80:
                font, offset = unpack(data1, "<H", offset)[0], offset + 2
            elif code == 0x81:
                target.append({"t": "break"})
            elif code == 0x82:
                if link is not None:
                    raise AssetError("WinHelp hotspot spans a paragraph end")
                paragraphs.append({**style, "runs": runs})
                runs = target = []
            elif code == 0x83:
                target.append({"t": "tab"})
            elif code in (0x86, 0x87, 0x88):
                kind, offset = unpack(data1, "<B", offset)[0], offset + 1
                size, offset = scan_long(data1, offset)
                if kind == 0x22:
                    _, offset = scan_word(data1, offset)  # its hotspots' number; they are the picture's own (_bitmap)
                if kind == 0x05:  # embedded window: three shorts, then "module, class, data"
                    window = _cstring(data1[:offset + size], offset + 6)[0]
                    self.note(f"{code:#x} embedded window {window!r}")
                    target.append({"t": "unsupported", "code": code})
                    offset += size
                    continue
                embedded, number = unpack(data1, "<HH", offset)
                if kind not in (0x03, 0x22) or size != 4 or embedded:
                    raise AssetError(f"Unsupported WinHelp picture reference {kind:#x}")
                offset += size
                if number >= self.bitmaps:
                    raise AssetError(f"WinHelp picture reference to missing |bm{number}")
                target.append({"t": "image", "bitmap": number, "align": {0x86: "inline", 0x87: "left", 0x88: "right"}[code]})
            elif code == 0x89:
                if link is None:
                    raise AssetError("WinHelp hotspot end without a start")
                link, target = None, runs
            elif code in (0x8B, 0x8C):
                target.append({"t": "text", "text": " " if code == 0x8B else "‑", "font": font})
            elif code in (0xC8, 0xCC) + _POPUPS + _JUMPS:  # hotspot start, closed by 0x89
                if link is not None:
                    raise AssetError("Nested WinHelp hotspots")
                if code in (0xC8, 0xCC):
                    size, offset = unpack(data1, "<H", offset)[0], offset + 2
                    macro = data1[offset:offset + size].split(b"\0")[0].decode("cp1252")
                    offset += size
                    link = {"t": "link", "kind": "macro", "topic": None, "macro": macro, "runs": []}
                else:
                    key, offset = unpack(data1, "<I", offset)[0], offset + 4
                    if key not in self.contexts:
                        raise AssetError(f"WinHelp jump to missing context hash {key:#010x}")
                    link = {"t": "link", "kind": "popup" if code in _POPUPS else "jump", "topic": self.index(self.contexts[key]),
                            "offset": self.contexts[key], "macro": None, "runs": []}
                runs.append(link)
                target = link["runs"]
            else:
                raise AssetError(f"Unsupported WinHelp formatting command {code:#x}")
        if runs:
            paragraphs.append({**style, "runs": runs})
        return paragraphs, offset, text


def _contents_from(topics: _Topics, title: str) -> list[dict]:
    """Contents rows of a help without a contents file, made from its own table of contents, the topic of that title:
    a paragraph of text without a jump is a book, each jump of a paragraph a row in the book above it (a row of its own
    after an empty paragraph, which ends the book); the topic's title paragraph is left out."""
    found = [topic for topic in topics.topics if topic["title"] == title]
    if len(found) != 1:
        raise AssetError(f"Help contents topic {title!r} is missing or not one topic")
    rows, book = [], False
    for paragraph in _paragraphs(found[0]["nonScroll"] + found[0]["body"]):
        text = " ".join(_text(paragraph["runs"]).split())
        jumps = [run for run in paragraph["runs"] if run["t"] == "link" and run["kind"] == "jump"]
        if not text:
            book = False
        elif not jumps and text != title:
            rows.append({"level": 1, "text": text, "topic": None, "anchor": None, "context": None})
            book = True
        for jump in jumps:
            rows.append({"level": 2 if book else 1, "text": " ".join(_text(jump["runs"]).split()), "topic": jump["topic"],
                         "anchor": jump["anchor"], "context": None})
    return rows


def convert_help(hlp: bytes, cnt: bytes | None = None, *, hlp_name: str, cnt_name: str | None = None,
                 contents_topic: str | None = None) -> dict:
    """The help file (hlp, named hlp_name) and its contents file (cnt, named cnt_name) as the viewer's data. A help
    without a contents file has the Contents rows of its topic titled contents_topic, or none."""
    files = _internal_files(hlp)
    needed = ("|SYSTEM", "|TOPIC", "|FONT", "|CONTEXT", "|TTLBTREE", "|KWBTREE", "|KWDATA")
    if missing := [name for name in needed if name not in files]:
        raise AssetError(f"WinHelp file lacks {', '.join(missing)}")
    if "|Phrases" in files or "|PhrIndex" in files:
        raise AssetError("Phrase-compressed WinHelp text is not supported")
    title, contents = _system(files["|SYSTEM"])
    contexts = dict(_btree(files["|CONTEXT"], lambda data, offset: (unpack(data, "<II", offset), offset + 8)))
    names = sorted((name for name in files if name.startswith("|bm")), key=lambda name: int(name[3:]))
    if names != [f"|bm{index}" for index in range(len(names))]:
        raise AssetError("WinHelp pictures are not numbered |bm0..|bmN")
    topics = _Topics(files["|TOPIC"], contexts, len(names))
    topics.resolve()
    by_offset = {topic["offset"]: index for index, topic in enumerate(topics.topics)}
    titles = _btree(files["|TTLBTREE"], _title_entry)
    if dict(titles) != {topic["offset"]: topic["title"] for topic in topics.topics}:
        raise AssetError("WinHelp |TTLBTREE disagrees with the topic headers")
    for topic, (back, forward, _) in zip(topics.topics, topics.headers):
        for key, value in (("prev", back), ("next", forward)):
            if value != -1 and value not in by_offset:
                raise AssetError(f"WinHelp browse sequence refers to missing topic {value:#x}")
            topic[key] = None if value == -1 else by_offset[value]
    if contents not in by_offset:
        raise AssetError("WinHelp contents topic is missing")

    def target(key: int) -> tuple[int, int | None]:
        if key not in contexts:
            raise AssetError(f"WinHelp picture hotspot to missing context hash {key:#010x}")
        return topics.index(contexts[key]), topics.anchor(contexts[key])

    keyword_data = files["|KWDATA"]
    keywords = []
    for text, count, offset in _btree(files["|KWBTREE"], _keyword_entry):
        keywords.append({"text": text, "topics": [topics.index(value) for value in unpack(keyword_data, f"<{count}I", offset)]})

    source = {"hlp": {"name": hlp_name, "size": len(hlp), "sha256": sha256(hlp).hexdigest()}}
    rows = []
    if cnt is not None:
        source["cnt"] = {"name": cnt_name, "size": len(cnt), "sha256": sha256(cnt).hexdigest()}
        for line in cnt.decode("cp1252").splitlines():
            if not line.strip() or line.startswith(":"):
                continue
            level, _, rest = line.partition(" ")
            text, _, context = rest.partition("=")
            topic = anchor = None
            if context:
                key = context_hash(context)
                if key not in contexts:
                    raise AssetError(f"Help contents context is missing from |CONTEXT: {context}")
                topic, anchor = topics.index(contexts[key]), topics.anchor(contexts[key])
            rows.append({"level": int(level), "text": text, "topic": topic, "anchor": anchor, "context": context or None})
    elif contents_topic is not None:
        rows = _contents_from(topics, contents_topic)

    return {"format": HELP_FORMAT, "title": title, "source": source,
            "defaultTopic": by_offset[contents], "fonts": _fonts(files["|FONT"]), "topics": topics.topics,
            "contents": rows, "keywords": keywords, "bitmaps": [_bitmap(name, files[name], target) for name in names],
            "unsupported": topics.unsupported}


def _title_entry(data, offset):
    text, end = _cstring(data, offset + 4)
    return (unpack(data, "<I", offset)[0], text), end


def _keyword_entry(data, offset):
    text, offset = _cstring(data, offset)
    count, kwdata = unpack(data, "<HI", offset)
    return (text, count, kwdata), offset + 6
