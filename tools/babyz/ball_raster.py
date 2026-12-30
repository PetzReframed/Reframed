"""Rasterize balls, connecting lines and paint balls with the native Babyz drawing rules.

Each primitive becomes the colors of its pixels in drawing order. The room shapes emit them as SVG outlines of
their one-pixel rows, and the PNG preview fills the same pixels. babyz/nursery.md records the routines behind each
rule.
"""

from dataclasses import dataclass
from functools import lru_cache
import math
from pathlib import PureWindowsPath
import re

from server.petz.assets import AssetError, PeFile, _lnz_random_values, numbers
from server.petz.textures import indexed_bitmap
from tools.babyz.nursery_picture import room_mapping
from tools.babyz.pose_tears import offset_position, rotate_pair, rotation_coefficients, turned_head

# XTexture::CreateRemap looks up a single-color texture pixel's shade in the row of the ball's shade
# (Babyz.exe 0x789364). Row 4 keeps every shade.
TEXTURE_SHADES = bytes.fromhex(
    "00010102020303040405" "00010102030304050506" "00010202030405060607" "00010203040505060708"
    "00010203040506070809" "01020304050506070809" "02030404050607070809" "03040405060607080809"
    "04050506060707080809" "05050606070708080909")
# Linez::ParseTexture tiles each texture over 256 by 256 pixels unless its row names a size.
TILE = 256
# XTiled::InitAndTile marks a texture holding this index as transparent.
TRANSPARENT = 253
# The circle tables cover sizes 1 through 129 (XDrawPort::_initStaticCircleLookup).
LARGEST_CIRCLE = 129
# Fuzzy rows come from the C library's rand() the first time a drawing port builds its circle tables. The game
# seeds it from the system timer (Randomize), so the port draws them from this fixed seed of the same generator.
FUZZ_SEED = 1


def _cdiv(a: int, b: int) -> int:
    # C integer division truncates toward zero.
    quotient = abs(a) // abs(b)
    return quotient if (a >= 0) == (b > 0) else -quotient


def _round(value: float) -> int:
    # The renderer rounds halves away from zero (Babyz.exe 0x492cb0).
    return int(math.copysign(math.floor(abs(value) + 0.5), value))


@lru_cache(maxsize=None)
def circle_offsets(size: int) -> tuple[int, ...]:
    """Left offset of each row of a zero-fuzz circle, from its first drawn row.

    A row starts at the first pixel at least half covered by the circle, and the lower half mirrors the upper
    (XDrawPort::_initStaticCircleLookup, VA 0x4a1b00)."""
    if not 1 <= size <= LARGEST_CIRCLE:
        raise AssetError("Native circles span 1 through 129 pixels")
    radius = size / 2

    def area(x):
        return radius * radius * math.asin(x / radius) / 2 + x / 2 * math.sqrt(radius * radius - x * x)

    rows = []
    for row in range(1, (size + 1) // 2 + 1):
        height = radius - row
        root = -math.sqrt(radius * radius - height * height)
        offset = math.floor(root + radius)
        if height >= 0:
            edge = root
            while area(offset + 1 - radius) - area(edge) - height < 0.5:
                offset += 1
                edge = offset - radius
        rows.append(offset)
    while len(rows) < size:
        rows.append(rows[size - len(rows) - 1])
    return tuple(rows)


@lru_cache(maxsize=1)
def _fuzzy_offsets() -> tuple[tuple[int, ...], ...]:
    # One draw per size, row and fuzz level 1-7, in that order. A level shifts a row by up to
    # min(level, (size + 1) / 2 - 1) pixels. Both ends move, so the zero-fuzz width stays (VA 0x4a1d9d-0x4a1e1a).
    draws = _lnz_random_values(FUZZ_SEED)
    levels = [[] for _ in range(8)]
    for size in range(1, LARGEST_CIRCLE + 1):
        for offset in circle_offsets(size):
            levels[0].append(offset)
            for level in range(1, 8):
                span = min(level, (size + 1) // 2 - 1)
                levels[level].append(offset + next(draws) % (span + 1) - span // 2)
    return tuple(map(tuple, levels))


def circle_rows(size: int, fuzz: int) -> list[tuple[int, int]]:
    """Start and end (exclusive) of each row of a native circle, from its first drawn row."""
    zero = circle_offsets(size)
    base = size * (size - 1) // 2
    starts = _fuzzy_offsets()[fuzz][base:base + size] if fuzz else zero
    return [(start, start + size - 2 * offset) for start, offset in zip(starts, zero)]


@dataclass(frozen=True)
class Texture:
    """A ball texture as the game loads it: the bitmap in room palette indices, repeated over its tile.

    remap and partial record a [Texture List] mode above 0 and from 2 up (Linez::ParseTexture,
    VA 0x4b7e33-0x4b7ea0)."""
    width: int
    height: int
    pixels: bytes
    remap: bool
    partial: bool
    transparent: bool
    tile: tuple[int, int] = (TILE, TILE)

    def periods(self) -> tuple[int, int]:
        # XTiled::InitAndTile wraps by half the repeats of a bitmap that tiles exactly, otherwise by half the
        # tile (VA 0x4fae65-0x4fb195).
        result = []
        for size, tile in zip((self.width, self.height), self.tile):
            repeats = tile // size
            result.append((repeats // 2) * size if repeats >= 2 and repeats * size == tile else tile // 2)
        return result[0], result[1]

    def value(self, linear: int) -> int:
        # The bitmap repeats from the tile's top-left. The tile is bottom-up in memory, as the drawing port is,
        # and decoded rows are top-down.
        width, height = self.tile
        if not 0 <= linear < width * height:
            raise AssetError("A native texture sample left its tile")
        row, column = divmod(linear, width)
        return self.pixels[(height - 1 - row) % self.height * self.width + column % self.width]

    def color(self, value: int, ball_color: int) -> int | None:
        """The drawn index of a texture pixel on a ball of the given color, or None where it is transparent."""
        # XTexture::SetRemap takes the ball color's palette group when the texture recolors (VA 0x4fbcc1).
        group, shade = divmod(ball_color - 10, 10)
        if not self.remap:
            group = 0
        if self.remap and not self.partial and 10 <= value <= 229:
            # XTexture::CreateRemap recolors through the shade table (VA 0x4fc0d7).
            value = TEXTURE_SHADES[shade * 10 + (value - 10) % 10] + 10
        if self.transparent and value == TRANSPARENT:
            return None
        # GetTextureOffset moves the pixel into the ball's palette group as a byte (VA 0x418930). A partial texture
        # moves only its indices below 10, one group further.
        if self.partial:
            return (value + group * 10 + 10) & 255 if value < 10 else value
        return (value + group * 10) & 255


def texture_list(rows: list[str]) -> list[tuple[str, int, tuple[int, int]]]:
    """Resource name, mode and tile size of each [Texture List] row (Linez::ParseTexture, VA 0x4b7cc1)."""
    result = []
    for row in rows:
        fields = [field for field in re.split(r"[\s,]+", row.strip()) if field]
        if len(fields) < 2 or not re.fullmatch(r"-?\d+", fields[1]):
            raise AssetError(f"Unsupported Texture List row: {row}")
        tile = (TILE, TILE)
        if len(fields) >= 4 and all(re.fullmatch(r"\d+", value) for value in fields[2:4]):
            tile = (int(fields[2]), int(fields[3]))
        result.append((PureWindowsPath(fields[0]).stem.upper(), int(fields[1]), tile))
    return result


def load_texture(module: PeFile, name: str, mode: int, tile: tuple[int, int], palette: list[str]) -> Texture | None:
    """Load one texture list entry, or None when its bitmap is missing and its balls stay untextured
    (CleanupTextureInfo)."""
    try:
        data = module.get("BMP", name)
    except AssetError:
        from tools.babyz.restored_toys import supplemental_texture_bmp
        data = supplemental_texture_bmp(name)
        if data is None:
            return None
    width, height, pixels, source = indexed_bitmap(data)
    if width > tile[0] or height > tile[1]:
        raise AssetError(f"Texture {name} is larger than its tile")
    # The filmstrip loader keeps matching room colors and looks up the others (VA 0x4ad394).
    pixels = pixels.translate(room_mapping(source, palette))
    return Texture(width, height, pixels, mode > 0, mode >= 2, TRANSPARENT in pixels, tile)


def paint_list(rows: list[str], count: int, label: str) -> list[dict]:
    """Each [Paint Ballz] row of a model of `count` balls: its ball, then what PaintBallInfo::Parse reads
    (VA 0x4c32da): the diameter as a percentage of the ball's, the direction, which it normalizes, the color, the
    outline color, the fuzz, the outline mode, the group and the texture. It projects the paint ball unless a twelfth
    field clears that. `fill` is the color's palette index."""
    result = []
    for row in rows:
        values = numbers(row)
        if (len(values) not in (11, 12) or not all(math.isfinite(v) for v in values)
                or any(not values[i].is_integer() for i in (0, 1, *range(5, len(values))))):
            raise AssetError(f"Invalid {label} [Paint Ballz] row")
        ux, uy, uz = values[2:5]
        length = math.sqrt(ux * ux + uy * uy + uz * uz)
        if not 0 <= values[0] < count or not length:
            raise AssetError(f"{label} paint ball needs an existing ball and a direction")
        result.append({"ball": int(values[0]), "diameterPercent": int(values[1]),
                       "direction": [value / length for value in (ux, uy, uz)], "fill": int(values[5]),
                       "outlineColor": int(values[6]), "fuzz": int(values[7]), "outline": int(values[8]),
                       "texture": int(values[10]),
                       "project": bool(values[11]) if len(values) == 12 else True})
    return result


def texture_turn(words, xz: int = 0, xy: int = 0, yz: int = 0, tilt: int = 0, head=(0, 0, 0)) -> tuple[int, int]:
    """Texture angles of a ball's first drawing: where its Z axis points after its frame and sprite turns.

    SetBallTextureInfo turns the basis by RotateBallPoint, which turns a ball of the head by the head's turn `head`
    (tools/babyz/pose_tears.py turned_head) and ends with the sprite's turns and its after-tilt (VA 0x4871c2), and
    converts the X and Y leans of the Z axis to 256 units per turn (VA 0x48b33a)."""
    x, y, z = turned_head(offset_position((0, 0, 0), words, (0, 0, 256)), head)
    x, z = rotate_pair(x, z, rotation_coefficients(xz))
    x, y = rotate_pair(x, y, rotation_coefficients(xy))
    y, z = rotate_pair(y, z, rotation_coefficients(yz))
    y, z = rotate_pair(y, z, rotation_coefficients(tilt))
    return _round(math.atan2(x, z) * 256 / math.tau), _round(math.atan2(y, z) * 256 / math.tau)


@dataclass(frozen=True)
class Material:
    """The drawing fields of a ball or paint ball: outline mode and color, fuzz and texture."""
    outline: int = -1
    edge: str | None = None
    fuzz: int = 0
    color: int | None = None
    texture: Texture | None = None
    turn: tuple[int, int] = (0, 0)

    def textured(self) -> bool:
        # SetBallTextureInfo draws a texture only on a ball color from 10 through 229 (VA 0x48b36d-0x48b373).
        return self.texture is not None and self.color is not None and 10 <= self.color <= 229


PLAIN = Material()


@dataclass(frozen=True)
class Block:
    """A drawn circle: its rectangle's top-left, size, fuzz, rows and outline mode."""
    left: int
    top: int
    size: int
    fuzz: int
    rows: list[tuple[int, int]]
    outline: int

    def row_y(self, row: int) -> int:
        # The first table row is the bottom of the circle.
        return self.top + self.size - 1 - row


def rect_block(left: int, top: int, right: int, bottom: int, fuzz: int, outline: int = -1) -> Block | None:
    """The circle XFillCircleEx draws in a square rectangle, or None for one it skips."""
    # It skips a rectangle narrower than 2 and clamps fuzz to 0-7 (VA 0x4a5ba9-0x4a5c27).
    if right - left < 2:
        return None
    fuzz = max(0, min(7, fuzz))
    if right - left - 1 + fuzz > 127:
        # A fuzzy circle wider than the tables shrinks about its center (VA 0x4a5c2a-0x4a5d83).
        extent = 128 - fuzz
        left, top = _cdiv(left + right, 2) - extent // 2, _cdiv(top + bottom, 2) - extent // 2
        right = left + extent
    size = right - left - 1
    return Block(left, top, size, fuzz, circle_rows(size, fuzz), outline)


def circle_block(x: int, y: int, half: int, fuzz: int, outline: int = -1) -> Block | None:
    # DisplayBallzFrame gives a ball the rectangle of its half-width about its center (VA 0x48d5dc-0x48d6b5).
    return rect_block(x - half, y - half, x + half, y + half, fuzz, outline)


def _texture_window(material: Material, diameter: int) -> tuple[int, int]:
    # _initTextureDrawing centers a window of the circle size plus fuzz on the tile, moves it by the texture
    # angles and wraps it inside the tile (VA 0x4a119a).
    texture = material.texture
    width, height = texture.tile
    x, y = _cdiv(width - diameter, 2), _cdiv(height - diameter, 2)
    if material.turn != (0, 0):
        period_x, period_y = texture.periods()
        x += _cdiv(material.turn[0] * diameter, 128)
        y += _cdiv(material.turn[1] * diameter, 128)
        while x < 0:
            x += period_x
        while x + diameter > width:
            x -= period_x
        while y < 0:
            y += period_y
        while y + diameter > height:
            y -= period_y
    return x, y


def _texture_pixel(material: Material, window, row: int, column: int, colors: list[str]) -> str | None:
    texture = material.texture
    value = texture.value((window[1] + row) * texture.tile[0] + window[0] + column)
    index = texture.color(value, material.color)
    return None if index is None else colors[index]


def ball_pixels(x: int, y: int, half: int, fill: str, material: Material, colors: list[str]):
    """Pixels of one ball and its drawn block, or no block when XFillCircleEx draws nothing."""
    outline = material.outline
    if outline < -2:
        raise AssetError(f"Ball outline mode {outline} is not supported")
    block = circle_block(x, y, half, material.fuzz, outline)
    if block is None:
        return {}, None
    textured = material.textured()
    window = _texture_window(material, block.size + block.fuzz) if textured else None
    edge = material.edge
    if outline != -1 and edge is None:
        raise AssetError("An outlined ball needs an outline color")
    pixels = {}

    def put(px, row, color):
        if color is not None:
            pixels[px, block.row_y(row)] = color

    def body(px, row, shift=0):
        # The fill, or the texture pixel at the same column of the window.
        return _texture_pixel(material, window, row, px - block.left - shift, colors) if textured else fill

    size = block.size
    thickness = outline - 1
    inner = None
    if outline >= 2 and 2 * thickness < size:
        inner = circle_rows(size - 2 * thickness, block.fuzz)
    for row, (start, end) in enumerate(block.rows):
        first, last = block.left + start, block.left + end
        if outline == -1:
            # XFillNormalCircle (VA 0x4a2fa3).
            for px in range(first, last):
                put(px, row, body(px, row))
        elif outline in (0, -2):
            # XFillEmbossCircle draws the left (mode 0) or right (mode -2) pixel of each row in the outline
            # color; with a texture, mode 0 copies the window one pixel to the right (VA 0x4a343f).
            for px in range(first, last):
                on_edge = px == (first if outline == 0 else last - 1)
                put(px, row, edge if on_edge else body(px, row, 1 if outline == 0 else 0))
        elif outline >= 2 and 2 * thickness >= size:
            # A ring as thick as the circle fills it with the outline color (VA 0x4a3b6c-0x4a3bd7).
            for px in range(first, last):
                put(px, row, edge)
        elif outline == 1 or thickness < 1:
            # XFillOutlineCircle edges each row with one outline pixel on both sides. With a texture the right
            # edge follows the copied run, one pixel in at the narrowest rows (VA 0x4a4595-0x4a4656, textured
            # 0x4a3c55-0x4a401a).
            width = end - start
            right = first + max(1, width - 1) if textured else last - 1
            for px in range(first, max(last, right + 1)):
                put(px, row, edge if px in (first, right) else body(px, row))
        elif thickness < row + 1 <= size - thickness:
            # Rows within the inner circle: a left edge of at least one pixel, the inner circle's width of fill,
            # then the rest in the outline color (VA 0x4a465b-0x4a4875).
            inner_start, inner_end = inner[row - thickness]
            inner_width, width = inner_end - inner_start, end - start
            candidate = inner_start - start + thickness
            left_edge = 1 if candidate < 1 else min(candidate, width - inner_width)
            right_edge = width - inner_width - left_edge
            for px in range(first, last):
                is_edge = px < first + left_edge or px >= last - right_edge
                put(px, row, edge if is_edge else body(px, row))
        else:
            # The outer rows above and below the inner circle.
            for px in range(first, last):
                put(px, row, edge)
    return pixels, block


def paint_pixels(parent: Block, rect, fill: str, material: Material, colors: list[str]) -> dict:
    """A paint ball drawn inside its parent's circle (PaintBallInfo::DrawIt, XDrawPort::XDrawClipCircle)."""
    block = rect_block(*rect, material.fuzz, material.outline)
    if block is None:
        return {}
    # The clip leaves the parent's outline ring (thickness outline - 1) uncovered (VA 0x4a4b5d-0x4a4cd6).
    inset = max(0, parent.outline - 1)
    inner = (parent.left + inset, parent.top + inset, parent.left + parent.size + 1 - inset,
             parent.top + parent.size + 1 - inset)
    p_right, p_bottom = block.left + block.size + 1, block.top + block.size + 1
    if not (block.left < inner[2] and block.top < inner[3] and inner[0] < p_right and inner[1] < p_bottom):
        return {}
    textured = material.textured()
    window = _texture_window(material, block.size + block.fuzz) if textured else None
    outline = material.outline
    edge = material.edge
    outlined = not textured and edge is not None and outline >= -2 and outline != -1
    thickness = outline - 1
    inner_rows = circle_rows(block.size - 2 * thickness, block.fuzz) if outlined and outline >= 2 and 2 * thickness < block.size else None
    pixels = {}
    first_y = max(block.top, parent.top + inset)
    last_y = min(block.top + block.size - 1, parent.top + parent.size - 1 - inset)
    for y in range(first_y, last_y + 1):
        row = block.top + block.size - 1 - y
        start, end = block.rows[row]
        parent_start, parent_end = parent.rows[parent.top + parent.size - 1 - y]
        row_first, row_last = block.left + start, block.left + end
        clip_first = max(row_first, parent.left + parent_start + inset)
        clip_last = min(row_last, parent.left + parent_end - inset)
        for px in range(clip_first, clip_last):
            if textured:
                color = _texture_pixel(material, window, row, px - block.left, colors)
            elif not outlined:
                color = fill
            elif outline in (0, -2):
                color = edge if px == (row_first if outline == 0 else row_last - 1) else fill
            elif outline >= 2 and 2 * thickness >= block.size:
                color = edge
            elif outline == 1 or thickness < 1:
                color = edge if px in (row_first, row_last - 1) else fill
            elif thickness < row + 1 <= block.size - thickness:
                in_start, in_end = inner_rows[row - thickness]
                in_width, width = in_end - in_start, end - start
                candidate = in_start - start + thickness
                left_edge = 1 if candidate < 1 else min(candidate, width - in_width)
                right_edge = width - in_width - left_edge
                color = edge if px < row_first + left_edge or px >= row_last - right_edge else fill
            else:
                color = edge
            if color is not None:
                pixels[px, y] = color
    return pixels


def _bresenham(x0: int, y0: int, x1: int, y1: int):
    # The integer line walk of CalcOffsetTable and XDrawLine's edges (VA 0x4a69e4-0x4a6bb9).
    dx, dy = abs(x1 - x0), abs(y1 - y0)
    sx, sy = (1 if x1 >= x0 else -1), (1 if y1 >= y0 else -1)
    x, y = x0, y0
    if 2 * dy < 2 * dx:
        error = -dx
        while True:
            error += 2 * dy
            yield x, y
            if x == x1:
                return
            if error >= 0:
                y += sy
                error -= 2 * dx
            x += sx
    else:
        error = -dy
        while True:
            error += 2 * dx
            yield x, y
            if y == y1:
                return
            if error >= 0:
                x += sx
                error -= 2 * dy
            y += sy


@lru_cache(maxsize=8)
def _line_fuzz(level: int) -> tuple[int, ...]:
    # Vertex4List::CalcOffsetTable shifts each row of a fuzzy line by (rand() >> 2) % (fuzz + 1) - fuzz / 2
    # from a table that grows on demand (VA 0x4a6bbe-0x4a6d63). The port draws each level from its own seed.
    draws = _lnz_random_values(FUZZ_SEED + level)
    return tuple(next(draws) % (level + 1) - level // 2 for _ in range(1024))


@dataclass(frozen=True)
class LineFill:
    """What a line draws with: its color, and the inherited ball's texture."""
    color: str
    material: Material = PLAIN


def line_pixels(a, b, widths, fill: LineFill, left: str | None, right: str | None, outline: int, fuzz: int,
                colors: list[str]) -> dict:
    """Pixels of one tapered connecting line (XBallz::DoDrawLine, XDrawPort::XDrawLine).

    a and b are endpoint centers already moved one pixel up and left; widths are their native widths."""
    (ax, ay), (bx, by) = a, b
    first, last = (max(1, width) for width in widths)
    dy, dx = by - ay, ax - bx
    length = 2 * math.sqrt(dy * dy + dx * dx)
    corners = []
    # The quadrilateral's corners lie half of each width minus one along the perpendicular (VA 0x4a70ac-0x4a718b).
    for (x, y), width, sign in (((ax, ay), first, -1), ((ax, ay), first, 1), ((bx, by), last, 1),
                                ((bx, by), last, -1)):
        u, v = _round(dy * (width - 1) / length), _round(dx * (width - 1) / length)
        corners.append((x + sign * u, y + sign * v))
    return quad_pixels(corners, fill, left, right, outline, fuzz, colors)


def quad_pixels(corners, fill: LineFill, left: str | None, right: str | None, outline: int, fuzz: int,
                colors: list[str]) -> dict:
    """Pixels of the quadrilateral XDrawLine fills, for a line or a polygon face (XBallz::DoDrawPolygon)."""
    fuzz = max(0, min(7, fuzz))
    xs, ys = [x for x, _ in corners], [y for _, y in corners]
    # Vertex4List::CalcBounds draws nothing for a single point (VA 0x4a66ca).
    if max(xs) - min(xs) < 1 and max(ys) - min(ys) < 1:
        return {}
    top, height = min(ys), max(ys) - min(ys) + 1
    width = max(xs) - min(xs) + 1 + fuzz
    spans = {}
    for index in (3, 2, 1, 0):
        (x0, y0), (x1, y1) = corners[index], corners[index - 1]
        for x, y in _bresenham(x0, y0, x1, y1):
            low, high = spans.get(y, (x, x))
            spans[y] = (min(low, x), max(high, x))
    shifts = _line_fuzz(fuzz) if fuzz else None
    textured = fill.material.textured()
    if textured:
        tile_width, tile_height = fill.material.texture.tile
        # XDrawLine centers the texture on the line's bounds and draws nothing past the tile (VA 0x4a75b3-0x4a7649).
        if width > tile_width or height > tile_height:
            return {}
        origin_x, origin_y = _cdiv(tile_width - width, 2), _cdiv(tile_height - height, 2)
        bounds_left = min(xs) - fuzz // 2
    plain = fill.color
    left, right = left or plain, right or plain
    pixels = {}
    for y in range(top, top + height):
        low, high = spans[y]
        if shifts:
            low, high = low + shifts[y - top], high + shifts[y - top]

        def body(px):
            if not textured:
                return plain
            # The bottom row samples the window's first row.
            linear = (origin_y + top + height - 1 - y) * tile_width + origin_x + px - bounds_left
            index = fill.material.texture.color(fill.material.texture.value(linear), fill.material.color)
            return None if index is None else colors[index]

        if outline == 0:
            # One pixel of the left and right colors on each row, all left color below three pixels.
            for px in range(low, high + 1):
                if high - low + 1 < 3 or px == low:
                    color = left
                elif px == high:
                    color = right
                else:
                    color = body(px)
                if color is not None:
                    pixels[px, y] = color
        elif outline in (-1, 1):
            for px in range(low, high + 1):
                color = body(px)
                if color is not None:
                    pixels[px, y] = color
    if outline == 1:
        # The full outline walks both long sides in the left and right colors (VA 0x4a83d5-0x4a89f1).
        for (x0, y0), (x1, y1), color in ((corners[0], corners[3], left), (corners[1], corners[2], right)):
            for point in _bresenham(x0, y0, x1, y1):
                pixels[point] = color
    return pixels


def _runs(points) -> list[list[int]]:
    runs = []
    for x, y in sorted(points, key=lambda point: (point[1], point[0])):
        if runs and runs[-1][1] == y and runs[-1][0] + runs[-1][2] == x:
            runs[-1][2] += 1
        else:
            runs.append([x, y, 1])
    return runs


def _pair(x: int, y: int) -> str:
    # A minus sign separates two numbers of path data as a space does.
    return f"{x}{'' if y < 0 else ' '}{y}"


def _path(runs) -> str:
    # Runs on consecutive rows that overlap join one outline: down along their right ends, back along the last run and
    # up along their left ends. The outline's inside is exactly their pixels, and it has the same vertical edges as the
    # runs drawn one by one, so a fill paints the same pixels with fewer commands. A run that overlaps no run of the row
    # above starts an outline of its own, a run alone keeps the form h<width>v1h-<width>z.
    outlines, above, current, row = [], [], [], None
    for x, y, width in runs:
        if y != row:
            above, current, row = current if row == y - 1 else [], [], y
        outline = next((o for o in above if o[-1][0] < x + width and x < o[-1][0] + o[-1][2]), None)
        if outline is None:
            outlines.append(outline := [])
        else:
            above.remove(outline)
        outline.append((x, y, width))
        current.append(outline)
    # Each closed outline leaves the current point at its start, so later outlines move relative to it.
    parts, previous = [], None
    for outline in outlines:
        x, y, width = outline[0]
        steps, right = [("h", width)], x + width
        for run_x, _, run_width in outline[1:]:
            steps += [("v", 1), ("h", run_x + run_width - right)]
            right = run_x + run_width
        steps += [("v", 1), ("h", outline[-1][0] - right)]
        left = outline[-1][0]
        for x_above, _, _ in reversed(outline[:-1]):
            steps += [("v", -1), ("h", x_above - left)]
            left = x_above
        commands = []
        for axis, length in steps:
            if commands and axis == "v" == commands[-1][0] and (length > 0) == (commands[-1][1] > 0):
                commands[-1][1] += length
            elif length:
                commands.append([axis, length])
        move = f"M{_pair(x, y)}" if previous is None else f"m{_pair(x - previous[0], y - previous[1])}"
        parts.append(move + "".join(f"{axis}{length}" for axis, length in commands) + "z")
        previous = x, y
    return "".join(parts)


def run_path(points) -> str:
    """SVG path data covering the given pixels with outlines of their one-pixel-high runs."""
    return _path(_runs(points))


def svg_runs(pixels: dict, attribute: str) -> str:
    """A path of runs per color, carrying the attribute itself when there is one color and in one group with it
    otherwise: the page holds about a hundred thousand primitives, so a group fewer for each is a smaller document.

    When it takes fewer runs, the whole primitive is first painted in its most fragmented color, such as an
    outline, and the other colors are painted over it."""
    if not pixels:
        return ""
    by_color = {}
    for point, color in sorted(pixels.items(), key=lambda item: (item[0][1], item[0][0])):
        by_color.setdefault(color, []).append(point)
    runs = {color: _runs(points) for color, points in by_color.items()}
    layers = []
    base = max(runs, key=lambda color: len(runs[color]))
    whole = _runs(pixels)
    if len(runs) > 1 and len(whole) < len(runs[base]):
        layers.append((base, whole))
        del runs[base]
    layers.extend(runs.items())
    if len(layers) == 1:
        (color, color_runs), = layers
        return f'<path {attribute} fill="{color}" d="{_path(color_runs)}"/>'
    body = "".join(f'<path fill="{color}" d="{_path(color_runs)}"/>' for color, color_runs in layers)
    return f"<g {attribute}>{body}</g>"


PATH_PART = re.compile(r"([Mm])(-?\d+) ?(-?\d+)|([hv])(-?\d+)|z")


def run_pixels(path: str):
    """The pixels of a path written by run_path or svg_runs, row by row from the left: the vertical edges a row
    crosses give the winding that a nonzero fill paints. Each outline closes with a vertical edge to its start."""
    crossings = {}

    def edge(x, top, bottom):
        for row in range(min(top, bottom), max(top, bottom)):
            crossings.setdefault(row, []).append((x, 1 if bottom > top else -1))

    x = y = 0
    start = (0, 0)
    for move, dx, dy, axis, length in PATH_PART.findall(path):
        if move:
            x, y = start = (int(dx), int(dy)) if move == "M" else (x + int(dx), y + int(dy))
        elif axis == "h":
            x += int(length)
        elif axis == "v":
            edge(x, y, y + int(length))
            y += int(length)
        else:
            edge(x, y, start[1])
            x, y = start
    for row in sorted(crossings):
        winding = 0
        for x, step in sorted(crossings[row]):
            if not winding:
                left = x
            winding += step
            if not winding:
                yield from ((px, row) for px in range(left, x))
