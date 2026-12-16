"""Draw connected base balls and polygon faces for the CU room pose."""

from dataclasses import dataclass
import math

from server.petz.assets import AssetError, numbers
from tools.babyz.ball_raster import (PLAIN, LineFill, ball_pixels, line_pixels, paint_pixels, quad_pixels, run_path,
                                     svg_runs)


@dataclass(frozen=True)
class PoseLine:
    start: int
    end: int
    fill: int
    start_percent: int
    end_percent: int
    mode: int = -1
    fuzz: int = 0
    left: int = -1
    right: int = -1
    outline: int = -1


@dataclass(frozen=True)
class PosePolygon:
    vertices: tuple[int, ...]
    fill: str


def base_polygons(appearance: dict, count: int, colors: list[str]) -> list[PosePolygon]:
    polygons = []
    for row in appearance.get("polygons", []):
        fields = numbers(row)
        if len(fields) not in (9, 10) or not all(value.is_integer() for value in fields):
            raise AssetError("Invalid CU polygon specification")
        a, b, c, d, fill, left, right, fuzz, texture, *outline = map(int, fields)
        vertices = (a, b, c, d)
        if min(vertices) < 0:
            raise AssetError("Negative CU polygon vertex")
        if max(vertices) >= count:
            continue
        if (not 0 <= fill < len(colors) or left not in (-1, fill) or right not in (-1, fill)
                or (fuzz, texture) != (0, -1) or outline not in ([], [-1])):
            raise AssetError("Unsupported CU polygon material")
        polygons.append(PosePolygon(vertices, colors[fill]))
    return polygons


def base_lines(appearance: dict, count: int) -> list[PoseLine]:
    lines = []
    for row in appearance.get("linez", []):
        fields = numbers(row)
        if len(fields) not in (9, 10) or not all(value.is_integer() for value in fields):
            raise AssetError("Invalid CU line specification")
        # Linez::ParseALineSpec reads start, end, fuzz, color, left and right colors, both widths, the outline
        # mode and the draw mode (VA 0x4c1374).
        start, end, fuzz, fill, left, right, first, last, outline, *mode = map(int, fields)
        if min(start, end, first, last) < 0:
            raise AssetError("Negative CU line endpoint or width")
        if max(start, end) >= count:
            continue  # Room preview currently contains only the base skeleton.
        draw_mode = mode[0] if mode else -1
        if not -1 <= draw_mode <= 3:
            raise AssetError("Unsupported CU line draw mode")
        lines.append(PoseLine(start, end, fill, first, last, draw_mode, fuzz, left, right, outline))
    return lines


def line_raster(line: PoseLine, a, b, colors: list[str], cx: int, cy: int, materials: dict) -> dict:
    _, ax, ay, ar, a_fill = a
    _, bx, by, br, b_fill = b
    # DoDrawLine caps each endpoint diameter at 127 before its width percentage (VA 0x49093e-0x490a25).
    first = min(2 * ar - 1, 127) * line.start_percent // 100
    last = min(2 * br - 1, 127) * line.end_percent // 100
    if (ax, ay) == (bx, by) or max(first, last) < 1:
        return {}
    if line.fill == -1:
        fill = LineFill(a_fill, materials.get(line.start, PLAIN))
    elif line.fill == -2:
        fill = LineFill(b_fill, materials.get(line.end, PLAIN))
    elif 0 <= line.fill < len(colors):
        fill = LineFill(colors[line.fill])
    else:
        raise AssetError("CU line fill exceeds the room palette")
    edges = []
    for edge in (line.left, line.right):
        if not -1 <= edge < len(colors):
            raise AssetError("CU line edge color exceeds the room palette")
        edges.append(colors[edge] if edge >= 0 else None)
    # The line runs between the endpoint centers moved one pixel up and left.
    return line_pixels((ax - cx - 1, ay - cy - 1), (bx - cx - 1, by - cy - 1), (first, last), fill, *edges,
                       line.outline, line.fuzz, colors)


def room_primitives(balls: dict, lines: list[PoseLine], before: bool, colors: list[str], cx: int, cy: int,
                    polygons=(), *, eyes=None, frame=0, look_at_user=False, gaze_offset=(0, 0), paints=None,
                    materials=None, after=None, split=None) -> list:
    """The drawn primitives in order: (data attribute, pixel colors) for each raster, or a vector iris's markup. With
    `after`, a set of balls, the primitives drawn before the first of those balls are left out. With `split`, a drawn
    ball that is no iris, None follows the last primitive drawn before the lines over that ball: the ball, its paints,
    its iris and the faces it completes."""
    eyes = eyes or {}
    # Each ball's paint balls (native rectangle, color and material) in drawing order.
    paints = paints or {}
    # Each ball's outline mode and color, fuzz and texture; a ball without one is a plain fill.
    materials = materials or {}
    iris_ids = set(eyes.values())
    order = sorted((ball for ball in balls if ball not in iris_ids), key=lambda index: balls[index][0])
    ranks = {ball: rank for rank, ball in enumerate(order)}
    under, over = {}, {}
    for line in reversed(lines):
        if line.start in ranks and line.end in ranks:
            mode = int(not before) if line.mode == -1 else line.mode
            if mode == 0:
                endpoint = min((line.start, line.end), key=ranks.__getitem__)
                under.setdefault(endpoint, []).append(line)
            else:
                if mode == 1:
                    endpoint = max((line.start, line.end), key=ranks.__getitem__)
                else:
                    endpoint = line.start if mode == 2 else line.end
                over.setdefault(endpoint, []).append(line)
    faces = {}
    for face_index, polygon in enumerate(polygons):
        if all(vertex in balls for vertex in polygon.vertices):
            for vertex in polygon.vertices:
                faces.setdefault(vertex, []).append(face_index)
    visits = [0] * len(polygons)
    items = []
    first = min((ranks[ball] for ball in after if ball in ranks), default=len(order)) if after else 0

    def line_item(line):
        items.append((f'data-line="{line.start} {line.end}"',
                      line_raster(line, balls[line.start], balls[line.end], colors, cx, cy, materials)))

    for ball in order:
        if ranks[ball] < first:
            # A face whose last vertex comes earlier is drawn before the first of `after`.
            for face_index in faces.get(ball, []):
                visits[face_index] += 1
            continue
        _, x, y, radius, fill = balls[ball]
        for line in under.get(ball, []):
            line_item(line)
        pixels, block = ball_pixels(x - cx, y - cy, radius, fill, materials.get(ball, PLAIN), colors)
        items.append((f'data-ball="{ball}"', pixels))
        if block is not None:
            # A drawn ball's paint follows it inside its circle (XBallz::DisplayBallzFrame, VA 0x48d9eb-0x48da50).
            for (left, top, right, bottom), color, material in paints.get(ball, []):
                paint = paint_pixels(block, (left - cx, top - cy, right - cx, bottom - cy), color, material, colors)
                items.append((f'data-paint="{ball}"', paint))
        if block is not None and ball in eyes and eyes[ball] in balls:
            iris = eyes[ball]
            _, ix, iy, ir, color = balls[iris]
            dx, dy = (0, 0) if look_at_user else (ix - x + gaze_offset[0], iy - y + gaze_offset[1])
            length = math.hypot(dx, dy)
            if length > radius // 2:
                factor = radius / (2 * length)
                dx, dy = int(dx * factor), int(dy * factor)
            clip = f"entry-eye-{frame}-{ball}"
            # XBallz::DrawEyeball draws the iris with the iris ball's outline mode and outline color (VA 0x48e3ba). A
            # mode of 2 or more is a ring of mode - 1 pixels inside the circle, and a ring as thick as the circle
            # fills it (XFillOutlineCircle, tools/babyz/ball_raster.py ball_pixels). The circle's stroke is the ring.
            ring, material = "", materials.get(iris, PLAIN)
            if material.outline >= 2 and material.edge is not None:
                thickness = material.outline - 1
                if 2 * thickness >= 2 * ir - 1:
                    color = material.edge
                else:
                    ring = f' stroke="{material.edge}" stroke-width="{thickness}"'
                    ir -= thickness / 2
            # The iris stays a circle clipped to the drawn eye, so the gaze control can move it. The clipped group names
            # the eye's ball and its half-width, and takes the eyelids (web/babyz/live-models.mjs bindLiveModels).
            items.append(f'<clipPath id="{clip}"><path d="{run_path(pixels)}"/></clipPath>'
                         f'<g data-eye="{ball} {radius}" clip-path="url(#{clip})"><circle data-iris="{iris}" '
                         f'data-eye-center="{x-cx},{y-cy}" cx="{x-cx+dx}" cy="{y-cy+dy}" r="{ir:g}" '
                         f'fill="{color}"{ring}/></g>')
        for face_index in reversed(faces.get(ball, [])):
            face = polygons[face_index]
            visits[face_index] += 1
            if visits[face_index] == len(set(face.vertices)):
                # DoDrawPolygon fills the face through XDrawLine with its vertices moved one pixel up and left
                # (VA 0x490391-0x4903e7).
                corners = [(balls[v][1] - cx - 1, balls[v][2] - cy - 1) for v in face.vertices]
                items.append((f'data-face="{face_index}"', quad_pixels(corners, LineFill(face.fill), None, None, -1, 0,
                                                                       colors)))
        if ball == split:
            # XBallz::DisplayBallzFrame draws the sprite the ball state names for a ball between that ball's faces and
            # the lines drawn after the ball (VA 0x48db58-0x48dcc1, babyz/kitchen.md#high-chairs).
            items.append(None)
        for line in over.get(ball, []):
            line_item(line)
    return items


# XDrawPort::XCopyBitsWithOutline writes this palette index on the pixels of the outline (Babyz.exe VA 0x47921d).
OUTLINE = 0xf4


def outline_pixels(drawn, rectangle, under=()) -> set:
    """The pixels of a drawing that take the outline's color when XDrawPort::XCopyBitsWithOutline copies the drawing
    out of its own port (Babyz.exe VA 0x478f62, babyz/live-drawing.md#the-outline-around-the-baby). `drawn` holds the
    drawing's pixels and `rectangle` the frame's left, top, right and bottom, the last two excluded. The routine walks
    the rows from the bottom one, each from the left, then the columns from the left one, each from the bottom, and
    marks the first and the last pixel of every run of drawn pixels it passes. A walk does not start again where a row
    or a column ends: a run at the left edge starts only if the row below does not end drawn, a run at the bottom edge
    only if the column to its left does not, and a run that reaches the right or the top edge has no end. With `under`,
    the pixels of the part of a parted drawing that was copied before this one, a run's start that lies on one of them
    and a run's end that one of them follows are not marked (XCopyBitsWithOutlineAndMask, VA 0x4794d4)."""
    left, top, right, bottom = rectangle
    marked = set()
    for x, y in drawn:
        row = (x - 1, y) not in drawn if x > left else y == bottom - 1 or (right - 1, y + 1) not in drawn
        column = (x, y + 1) not in drawn if y < bottom - 1 else x == left or (x - 1, top) not in drawn
        if ((row or column) and (x, y) not in under
                or x + 1 < right and (x + 1, y) not in drawn and (x + 1, y) not in under
                or y > top and (x, y - 1) not in drawn and (x, y - 1) not in under):
            marked.add((x, y))
    return marked


def room_shapes(balls: dict, lines: list[PoseLine], before: bool, colors: list[str], cx: int, cy: int,
                polygons=(), *, over=None, outline=False, **options) -> str:
    """SVG for the room primitives. Each keeps the pixels no later primitive draws over, so the image is unchanged;
    a vector iris covers nothing, since the gaze control can move it. With `over`, a ball and an element id, the
    primitives drawn after that ball, its paints, its iris and the faces it completes lie in a group of that id, in
    their order: a page that lays something on the picture where the original draws it after that ball draws the
    group again on top. A ball that is not drawn, or an iris, gives no group. With `outline`, for a sprite whose ball
    state asks for one, the pixels of the outline (outline_pixels) follow the primitives as one more, marked
    `data-outline`, which also covers an iris. XBallz::HandleOutlineDraw copies a drawing parted by `over` in two
    (VA 0x48c1db): what comes before the group with an outline of its own, which lies just before the group, then the
    group with its outline where the first part is not, which ends the group. A palette without the outline's color,
    as an authored one of a few colors, gives no outline."""
    ball, group = over or (None, None)
    items = room_primitives(balls, lines, before, colors, cx, cy, polygons, split=ball, **options)
    if outline and OUTLINE < len(colors):
        # GetCartesianCoordinates takes the extremes of the balls' squares and widens them by five pixels.
        xs = [x - cx + side * radius for _, x, _, radius, _ in balls.values() for side in (-1, 1)]
        ys = [y - cy + side * radius for _, _, y, radius, _ in balls.values() for side in (-1, 1)]
        rectangle = min(xs) - 5, min(ys) - 5, max(xs) + 5, max(ys) + 5
        cut = items.index(None) if None in items else len(items)
        first, second = (set().union(*(item[1] for item in part if isinstance(item, tuple)))
                         for part in (items[:cut], items[cut:]))
        outlines = [svg_runs(dict.fromkeys(pixels, colors[OUTLINE]), 'data-outline=""')
                    for pixels in (outline_pixels(first, rectangle), outline_pixels(second, rectangle, first))]
        items.insert(cut, outlines[0])
        items.append(outlines[1])
    covered = set()
    for position in range(len(items) - 1, -1, -1):
        if isinstance(items[position], tuple):
            attribute, pixels = items[position]
            items[position] = svg_runs({point: color for point, color in pixels.items() if point not in covered},
                                       attribute)
            covered.update(pixels)
        elif items[position] is None:
            items[position] = f'<g id="{group}">'
            items.append("</g>")
    return "".join(items)


def room_overlay(balls: dict, shown: set, lines: list[PoseLine], before: bool, colors: list[str], cx: int, cy: int,
                 polygons=(), **options) -> str:
    """SVG for the pixels of the balls `shown`, with their paints and the lines and faces that need one of them, that
    no later primitive draws over, in one primitive marked `data-overlay`. Laid on room_shapes of the other balls, it
    gives the image of all of them, as only the primitives drawn after a ball cover it."""
    items = room_primitives(balls, lines, before, colors, cx, cy, polygons, after=shown, **options)
    names = ({f'data-ball="{ball}"' for ball in shown} | {f'data-paint="{ball}"' for ball in shown}
             | {f'data-line="{line.start} {line.end}"' for line in lines if {line.start, line.end} & shown}
             | {f'data-face="{index}"' for index, face in enumerate(polygons) if set(face.vertices) & shown})
    covered, visible = set(), {}
    for item in reversed(items):
        if not isinstance(item, tuple):
            continue
        attribute, pixels = item
        if attribute in names:
            visible.update((point, color) for point, color in pixels.items() if point not in covered)
        covered.update(pixels)
    return svg_runs(visible, 'data-overlay=""')
