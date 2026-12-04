"""Match the grain of a restored floor across the edges of its native bitmap."""
import cv2 as cv
import numpy as np


# Only plain floor materials can borrow fine detail along the native edge.
# Cabinet doors, fence rails and other fixtures must retain their own contours.
FLOOR_START = {
    'BACKYARD': 320,
    'FAMILYROOM': 350,
    'TOYCLOSET': 450,
    'SNOWSCENE': 500,
    'SOUTHSEAS': 220,
    'SOUTHSEASTRN': 308,
}


def blend_floor_seams(painted, native, room):
    start = FLOOR_START.get(room)
    if start is None:
        return painted
    height, width = native.shape[:2]
    left = (painted.shape[1] - width) // 2
    rows, cols = np.mgrid[start:painted.shape[0], :painted.shape[1]]
    x = cols - left
    dx = x - np.clip(x, 0, width - 1)
    dy = np.maximum(rows - height + 1, 0)
    distance = np.hypot(dx, dy)
    border = (distance > 0) & (distance < 180)
    y, col = rows[border], cols[border]
    d, dx, dy = distance[border], dx[border], dy[border]
    # Continue the native grain in its original direction. An interior sample
    # translated across the join avoids a reflected pattern at the floor edge.
    u = col - left - np.sign(dx) * 202
    v = y - np.sign(dy) * 202
    # At corners where the tangent sample starts close to the other join,
    # wrap the sampling window into the same interior strip.
    u = np.clip(u, 2, width - 3)
    v = np.clip(v, 2, height - 3)
    if room == 'FAMILYROOM':
        # The round rug covers most of the centre. Sample its surrounding
        # carpet without carrying the rug's blue rim into the extension.
        u = 12 + u % 128
        v = 595 + v % 150
    painted_smooth = cv.GaussianBlur(painted, (0, 0), 7)
    native_smooth = cv.GaussianBlur(native, (0, 0), 7)
    surface = painted_smooth[y, col].astype('f')
    donor = native_smooth[v, u].astype('f')
    # Match the native illumination at the join, independent of the location
    # that supplies the grain. Avoid borrowing detail from a different material.
    edge_x = np.clip(col - left, 3, width - 4)
    edge_y = np.clip(y, 3, height - 4)
    tone_difference = native_smooth[edge_y, edge_x].astype('f') - surface
    # Crossing the shoreline, the edge of a rug or a stone needs the painted
    # geometry. Weight by the blurred colour of the material on both sides.
    material = np.exp(-(np.max(np.abs(donor - surface), axis=1) / 31) ** 2)
    strength = (material * (1 - d / 180) ** 2 * np.clip((y - start) / 36, 0, 1))[:, None]
    if room == 'SOUTHSEASTRN':
        # The sailing ship and its reflection are landmarks amid otherwise open water.
        # Prevent the grain blend from carrying reflected hull pixels into the foreground.
        clearance = np.maximum(560-u,u-655)
        strength *= np.clip(clearance/28,0,1)[:,None]
    texture = np.clip(native[v, u].astype('f') - donor, -40, 40)
    painted_texture = painted[y, col].astype('f') - surface
    # Retain high-contrast painted details such as flower petals or shells.
    detail = np.clip((75 - np.max(np.abs(painted_texture), axis=1)) / 28, 0, 1)[:, None]
    result = painted.copy()
    result[y, col] = np.clip(painted[y, col] + strength * detail *
                             (texture - painted_texture + tone_difference * 0.85), 0, 255).round().astype('uint8')
    return result
