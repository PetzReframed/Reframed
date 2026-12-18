"""The falling tears of a crying baby as drawings of the pose view (babyz/live-drawing.md#the-falling-tears)."""

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import decode_legacy_filmstrip
from tools.babyz.ball_raster import svg_runs
from tools.babyz.nursery_preview import draw_frame, named_frame

TEARS = "TEARS_X1"
# The frames of one eye's burst, from the frame with its comment to the first one whose flags hold 4
# (Filmstrip::GetCommentCount, VA 0x4ab1cf), as the playback counts them (web/babyz/entry-playback.mjs fallTears).
BURST = 6
LAST = 4


def falling_tears(module: PeFile, colors: list[str]) -> str:
    """A drawing of each frame of both eyes' bursts, `tear-left-0` to `tear-right-5`, at the place the filmstrip
    gives the frame, which `data-rect` repeats."""
    frames = decode_legacy_filmstrip(module.get("FLH", TEARS), module.get("FLM", TEARS))["frames"]
    drawings = []
    for side in ("Left", "Right"):
        first = named_frame(frames, TEARS, side)
        burst = frames[first:first + BURST]
        if [bool(frame["flags"] & LAST) for frame in burst] != [False] * (BURST - 1) + [True]:
            raise AssetError(f"{TEARS} has no burst of {BURST} frames for {side}")
        for index, frame in enumerate(burst):
            left, top, width, height = (frame[name] for name in ("left", "top", "width", "height"))
            pixels = [None] * (width * height)
            draw_frame(pixels, width, height, frame, -left, -top)
            shown = {(left + at % width, top + at // width): colors[pixel]
                     for at, pixel in enumerate(pixels) if pixel is not None}
            drawings.append(svg_runs(shown, f'id="tear-{side.lower()}-{index}" '
                                            f'data-rect="{left},{top},{frame["right"]},{frame["bottom"]}"'))
    return "".join(drawings)
