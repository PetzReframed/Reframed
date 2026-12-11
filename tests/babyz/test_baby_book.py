"""The Baby Book's artwork on the house page (tools/babyz/baby_book.py), from an authored Babyz.exe: each bitmap the
window draws, at its own size and with its own pixels, and the same bitmaps that web/babyz/book-plan.mjs places
(babyz/photos-and-baby-book.md#the-baby-book-on-the-pages)."""

from base64 import b64decode
from html.parser import HTMLParser
from pathlib import Path
import re
import struct
from tempfile import TemporaryDirectory
import unittest
import zlib

from tests.babyz.test_nursery_props import bitmap
from tests.petz.fixtures.resource_pe import resource_pe
from tools.babyz.baby_book import BOOK_BITMAPS, EXECUTABLE, book_artwork, photo_palette

ROOT = Path(__file__).resolve().parents[2]
# RT_BITMAP, whose resources hold the bitmap without its file header.
BITMAP = 2


def book_bitmap(number: int) -> tuple[int, int, int]:
    """The authored size and gray of a book bitmap: each its own."""
    return 2 + number % 5, 1 + number % 3, number


def book_executable() -> bytes:
    """A Babyz.exe that holds the book's bitmaps, each filled with its own gray."""
    resources = {}
    for number in BOOK_BITMAPS:
        width, height, gray = book_bitmap(number)
        resources[BITMAP, number] = bitmap(width, height, [bytes([gray]) * width] * height)[14:]
    return resource_pe(resources)[0]


def png_pixels(png: bytes) -> tuple[int, int, bytes]:
    """The size and the RGB rows of an 8-bit RGB PNG whose rows have no filter."""
    width, height = struct.unpack(">II", png[16:24])
    data, at = b"", 8
    while at < len(png):
        length, = struct.unpack(">I", png[at:at + 4])
        if png[at + 4:at + 8] == b"IDAT":
            data += png[at + 8:at + 8 + length]
        at += 12 + length
    rows = zlib.decompress(data)
    stride = 1 + 3 * width
    return width, height, b"".join(rows[y * stride + 1:(y + 1) * stride] for y in range(height))


class Images(HTMLParser):
    def __init__(self, text: str):
        super().__init__()
        self.tags = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))


class BookArtworkTests(unittest.TestCase):
    def test_artwork_holds_each_bitmap_at_its_own_size_with_its_own_pixels(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            (root / EXECUTABLE).write_bytes(book_executable())
            html = book_artwork(root)
        tags = Images(html).tags
        self.assertEqual(tags[0], ("div", {"id": "babyz-book-art", "hidden": None}))
        images = [attrs for tag, attrs in tags[1:]]
        self.assertEqual([tag for tag, _ in tags[1:]], ["img"] * len(BOOK_BITMAPS))
        self.assertEqual([int(attrs["data-book-bitmap"]) for attrs in images], list(BOOK_BITMAPS))
        for attrs in images:
            number = int(attrs["data-book-bitmap"])
            width, height, gray = book_bitmap(number)
            self.assertEqual((attrs["width"], attrs["height"], attrs["alt"]), (str(width), str(height), ""))
            source = attrs["src"]
            self.assertTrue(source.startswith("data:image/png;base64,"), number)
            self.assertEqual(png_pixels(b64decode(source.split(",", 1)[1])),
                             (width, height, bytes([gray]) * 3 * width * height), number)

    def test_artwork_holds_the_bitmaps_the_window_places(self):
        # BOOK_WINDOW in book-plan.mjs names the background, cover, page and line's bitmaps, the missing photo's and
        # each button's resting, lit and pressed bitmaps.
        plan = (ROOT / "web/babyz/book-plan.mjs").read_text(encoding="utf-8")
        window = plan[plan.index("export const BOOK_WINDOW"):]
        window = window[:window.index("});") + 3]
        named = {int(number) for number in re.findall(r"\bbitmap: (\d+)", window)}
        named |= {int(number) for group in re.findall(r"\bbitmaps: \[([\d, ]+)\]", window)
                  for number in group.split(", ")}
        named |= {int(re.search(r"\bmissing: (\d+)", window)[1])}
        self.assertEqual(sorted(named), list(BOOK_BITMAPS))

    def test_palette_holds_the_rooms_colours_in_order(self):
        # Local Files writes a camera photo in these colours (web/babyz/local-files-plan.mjs gamePalette).
        colors = [f"#{index:02x}{255 - index:02x}{index // 2:02x}" for index in range(256)]
        tags = Images(photo_palette(colors)).tags
        self.assertEqual(tags, [("div", {"id": "babyz-photo-palette", "hidden": None,
                                         "data-palette": ",".join(colors)})])


if __name__ == "__main__":
    unittest.main()
