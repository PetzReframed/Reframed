"""Draw connected base balls and polygon faces for the CU room pose."""

from dataclasses import dataclass
import math

from server.petz.assets import AssetError, numbers


@dataclass(frozen=True)
class PoseLine:
    start: int
    end: int
    fill: int
    start_percent: int
    end_percent: int
    mode: int = -1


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
        start, end, _, fill, _, _, first, last, _, *mode = map(int, fields)
        if min(start, end, first, last) < 0:
            raise AssetError("Negative CU line endpoint or width")
        if max(start, end) >= count:
            continue  # Room preview currently contains only the base skeleton.
        draw_mode = mode[0] if mode else -1
        if not -1 <= draw_mode <= 3:
            raise AssetError("Unsupported CU line draw mode")
        lines.append(PoseLine(start, end, fill, first, last, draw_mode))
    return lines


def line_polygon(line: PoseLine, a, b, colors: list[str], cx: int, cy: int) -> str:
    _, ax, ay, ar, a_fill = a
    _, bx, by, br, b_fill = b
    dx, dy = bx - ax, by - ay
    length = math.hypot(dx, dy)
    first = min(2 * ar - 1, 127) * line.start_percent // 100
    last = min(2 * br - 1, 127) * line.end_percent // 100
    if not length or max(first, last) == 0:
        return ""
    if line.fill == -1:
        fill = a_fill
    elif line.fill == -2:
        fill = b_fill
    elif 0 <= line.fill < len(colors):
        fill = colors[line.fill]
    else:
        raise AssetError("CU line fill exceeds the room palette")

    def corners(x, y, width):
        factor = (max(1, width) - 1) / (2 * length)
        def rounded(v):
            return int(math.copysign(math.floor(abs(v) + 0.5), v))
        u, v = rounded(dy * factor), rounded(-dx * factor)
        x, y = x - cx - 1, y - cy - 1
        return f"{x-u},{y-v}", f"{x+u},{y+v}"

    al, ar = corners(ax, ay, first)
    bl, br = corners(bx, by, last)
    return f'<polygon data-line="{line.start} {line.end}" points="{al} {ar} {br} {bl}" fill="{fill}"/>'


def room_shapes(balls: dict, lines: list[PoseLine], before: bool, colors: list[str], cx: int, cy: int,
                polygons=(), *, eyes=None, frame=0, look_at_user=False, gaze_offset=(0, 0)) -> str:
    eyes = eyes or {}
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
    shapes = []
    for ball in order:
        _, x, y, radius, fill = balls[ball]
        circle = f'<circle cx="{x-cx}" cy="{y-cy}" r="{radius}" fill="{fill}"/>'
        for line in under.get(ball, []):
            shapes.append(line_polygon(line, balls[line.start], balls[line.end], colors, cx, cy))
        shapes.append(circle)
        if ball in eyes and eyes[ball] in balls:
            iris = eyes[ball]
            _, ix, iy, ir, color = balls[iris]
            dx, dy = (0, 0) if look_at_user else (ix - x + gaze_offset[0], iy - y + gaze_offset[1])
            length = math.hypot(dx, dy)
            if length > radius // 2:
                factor = radius / (2 * length)
                dx, dy = int(dx * factor), int(dy * factor)
            clip = f"entry-eye-{frame}-{ball}"
            shapes.append(f'<clipPath id="{clip}">{circle}</clipPath>'
                          f'<circle data-iris="{iris}" data-eye-center="{x-cx},{y-cy}" cx="{x-cx+dx}" cy="{y-cy+dy}" r="{ir}" '
                          f'fill="{color}" clip-path="url(#{clip})"/>')
        for face_index in reversed(faces.get(ball, [])):
            face = polygons[face_index]
            visits[face_index] += 1
            if visits[face_index] == len(set(face.vertices)):
                points = " ".join(f"{balls[v][1]-cx-1},{balls[v][2]-cy-1}" for v in face.vertices)
                shapes.append(f'<polygon data-face="{face_index}" points="{points}" fill="{face.fill}"/>')
        for line in over.get(ball, []):
            shapes.append(line_polygon(line, balls[line.start], balls[line.end], colors, cx, cy))
    return "".join(shapes)
