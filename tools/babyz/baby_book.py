"""The Baby Book's artwork for the house page (babyz/photos-and-baby-book.md#the-baby-book-on-the-pages): the bitmaps
of Babyz.exe that the book's window draws, which web/babyz/book.mjs places as web/babyz/book-plan.mjs's BOOK_WINDOW
says. Each is a PNG of the page; a hosted page keeps it as a file of its assets (hosted_nursery.py)."""

from pathlib import Path

from server.petz.assets import PeFile
from server.petz.textures import indexed_bitmap, png_image
from tools.babyz.nursery_browser import image_source
from tools.babyz.program import BITMAPS, EXECUTABLE

# The BabyBook constructor's bitmaps (VA 0x5014ca): the missing photo, the background, the buttons' resting, lit and
# pressed bitmaps, the cover, the page and the page line's background.
BOOK_BITMAPS = (205, 209, 214, 215, 216, 217, 224, 225, 227, 228, 229, 230, 231, 232, 233, 234, 241)


def book_artwork(game_dir: Path) -> str:
    """The hidden element that holds the book's bitmaps, each an image named by its resource number."""
    original = game_dir / EXECUTABLE
    executable = PeFile(original) if original.is_file() else None
    images = []
    for number in BOOK_BITMAPS:
        data = executable.get("2", str(number)) if executable else (game_dir / BITMAPS / f"{number}.dib").read_bytes()
        width, height, pixels, colors = indexed_bitmap(data)
        images.append(f'<img data-book-bitmap="{number}" width="{width}" height="{height}" '
                      f'src="{image_source(png_image(width, height, pixels, colors))}" alt="">')
    return f'<div id="babyz-book-art" hidden>{"".join(images)}</div>'


def photo_palette(colors: list[str]) -> str:
    """The hidden element that holds the game's 256 colours, "#rrggbb" each, in which Local Files writes a photo of the
    camera as a bitmap (web/babyz/local-files-plan.mjs gamePalette): the palette of every room's backdrop, the one
    MakePictureFromBuffer copies into a photo (babyz/photos-and-baby-book.md#local-files)."""
    return f'<div id="babyz-photo-palette" hidden data-palette="{",".join(colors)}"></div>'
