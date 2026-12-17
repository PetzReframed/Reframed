"""The glass of the Clothes Closet's mirror on the pages, which shows what moves in the strip of the room beside it
(babyz/rooms.md#the-mirror-on-the-pages)."""

from tools.babyz.ball_raster import run_path
from tools.babyz.page_modules import WEB, inline_module
from tools.babyz.room_preview import MIRROR_STRIP


def mirror_view(frame: dict, width: int, height: int) -> tuple[str, str]:
    """The drawing that lies over the mirror's frame in the room's image, and the module that fills it. draw_mirror
    (room_preview.py) puts the same strip of the still room into that image: pixel x of the glass, index 253, shows
    the pixel 2 * left - 215 + width - 1 - x. The rectangle above the reflection keeps the pointer off it."""
    left, top, w, h = frame["left"], frame["top"], frame["width"], frame["height"]
    glass = run_path([(left + x, top + y) for y in range(h) for x in range(w)
                      if frame["pixels"][(h - 1 - y) * frame["stride"] + x] == 253])
    strip = left - MIRROR_STRIP
    return (f'<svg class="mirror" viewBox="0 0 {width} {height}" aria-hidden="true"><clipPath id="mirror-glass">'
            f'<path d="{glass}"/></clipPath><g clip-path="url(#mirror-glass)"><g id="mirror-image" '
            f'data-strip="{strip},{strip + w}" transform="matrix(-1 0 0 1 {strip + left + w} 0)"></g></g>'
            f'<rect x="{left}" y="{top}" width="{w}" height="{h}" fill="none" pointer-events="all"/></svg>',
            inline_module(WEB / "babyz/mirror.mjs"))
