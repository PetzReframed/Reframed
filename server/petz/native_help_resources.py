"""Original WinHelp 4 help (Petz5.hlp plus its Petz5.cnt contents) converted to viewer data.

Layout follows Manfred Winterhoff's helpfile.txt (helpdeco), checked against the bytes of the
original Petz5.hlp: an uncompressed |TOPIC (|SYSTEM flags 0, no phrase files) of 4096-byte
blocks, 11-byte font descriptors and RLE-packed DIB pictures in |bm0..|bm3."""

from base64 import b64encode
from bisect import bisect_right
from hashlib import sha256
import struct

from server.petz.assets import AssetError, unpack

HELP_FILE = "Petz5.hlp"
HELP_CONTENTS_FILE = "Petz5.cnt"
HELP_FORMAT = "petz-help-v1"
# The converted help, beside (not inside) the source tree of the asset directory.
HELP_PACKET = "help/petz5-help.json"

_TOPIC_BLOCK = 4096
_TOPIC_BLOCK_HEADER = 12
# Context-string hash values (hash = hash * 43 + value), limited to the characters validated by
# every context string in Petz5.cnt resolving in |CONTEXT: letters fold case, '0' is 10, '_' 13.
_HASH = {**{c: ord(c) - 0x30 for c in "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"},
         **{c: ord(c) - 0x50 for c in "abcdefghijklmnopqrstuvwxyz"}, "0": 10, "_": 13}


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
    if magic != 0x00035F3F or size != len(hlp):
        raise AssetError("Not a WinHelp file")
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


def _bitmap(name: str, data: bytes) -> dict:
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
    pixels_at = unpack(data, "<I", offset)[0]
    colors = colors or (1 << bits if bits <= 8 else 0)
    palette = data[offset + 8:offset + 8 + colors * 4]
    pixels = data[picture + pixels_at:picture + pixels_at + size]
    if packing == 1:
        pixels = _unrle(pixels)
    stride = (width * bits + 31) // 32 * 4
    if planes != 1 or hotspots or len(palette) != colors * 4 or len(pixels) != stride * height:
        raise AssetError(f"Malformed WinHelp bitmap: {name}")
    head = struct.pack("<IiiHHIIiiII", 40, width, height, 1, bits, 0, len(pixels), 0, 0, colors, important)
    start = 14 + len(head) + len(palette)
    bmp = struct.pack("<2sIHHI", b"BM", start + len(pixels), 0, 0, start) + head + palette + pixels
    return {"name": name.lstrip("|"), "width": width, "height": height, "mime": "image/bmp",
            "data": b64encode(bmp).decode("ascii")}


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
            if kind == 0x20:  # display text; tables (0x23) do not occur in Petz5.hlp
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
                self.topics[-1][region] += self.record(data1, data2)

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
        pending = [run for topic in self.topics for region in ("nonScroll", "body") for paragraph in topic[region]
                   for run in paragraph["runs"] if run["t"] == "link"]
        for link in pending:
            offset = link.pop("offset", None)
            link["anchor"] = None if offset is None else self.anchor(offset)

    def record(self, data1: bytes, data2: bytes) -> list[dict]:
        _, offset = scan_long(data1, 0)  # topic size
        _, offset = scan_word(data1, offset)  # topic length (characters, counted above)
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
        return self.commands(data1, offset, data2, style)

    def commands(self, data1: bytes, offset: int, data2: bytes, style: dict) -> list[dict]:
        paragraphs, runs, font, link, text = [], [], 0, None, 0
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
                    _, offset = scan_word(data1, offset)  # hotspot count; the pictures hold no hotspots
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
                target.append({"t": "text", "text": "\u00a0" if code == 0x8B else "\u2011", "font": font})
            elif code in (0xC8, 0xCC, 0xE2, 0xE3, 0xE6, 0xE7):  # hotspot start, closed by 0x89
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
                    link = {"t": "link", "kind": "popup" if code in (0xE2, 0xE6) else "jump", "topic": self.index(self.contexts[key]),
                            "offset": self.contexts[key], "macro": None, "runs": []}
                runs.append(link)
                target = link["runs"]
            else:
                raise AssetError(f"Unsupported WinHelp formatting command {code:#x}")
        if text < len(data2):
            raise AssetError("WinHelp display text left after the end command")
        if runs:
            paragraphs.append({**style, "runs": runs})
        return paragraphs


def convert_help(hlp: bytes, cnt: bytes) -> dict:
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

    keyword_data = files["|KWDATA"]
    keywords = []
    for text, count, offset in _btree(files["|KWBTREE"], _keyword_entry):
        keywords.append({"text": text, "topics": [topics.index(value) for value in unpack(keyword_data, f"<{count}I", offset)]})

    rows = []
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

    return {"format": HELP_FORMAT, "title": title,
            "source": {"hlp": {"name": HELP_FILE, "size": len(hlp), "sha256": sha256(hlp).hexdigest()},
                       "cnt": {"name": HELP_CONTENTS_FILE, "size": len(cnt), "sha256": sha256(cnt).hexdigest()}},
            "defaultTopic": by_offset[contents], "fonts": _fonts(files["|FONT"]), "topics": topics.topics,
            "contents": rows, "keywords": keywords, "bitmaps": [_bitmap(name, files[name]) for name in names],
            "unsupported": topics.unsupported}


def _title_entry(data, offset):
    text, end = _cstring(data, offset + 4)
    return (unpack(data, "<I", offset)[0], text), end


def _keyword_entry(data, offset):
    text, offset = _cstring(data, offset)
    count, kwdata = unpack(data, "<HI", offset)
    return (text, count, kwdata), offset + 6
