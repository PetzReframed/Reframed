"""Finish the Family Room window at its classic visible width in the wide backdrop."""
import numpy as np


def compact_family_window(picture, restored):
    """Move the right curtain and trim intact. Only the width of the opening changes."""
    shift = 119 if restored else 136
    result = picture.copy()
    for y in range(264):
        original_edge = 1530 if restored else 1539 + round((min(209, max(52, y)) - 52) * .055)
        edge = original_edge - shift
        # Rejoin two bare sections of wall at the same phase of the wallpaper pattern.
        join = 1664
        if restored:
            wall_offset = shift
        else:
            rows = slice(max(0, y-4), min(264, y+5))
            paper = picture[rows, join:join+48].astype('f')
            wall_offset = min(range(shift-13, shift+14), key=lambda d: np.mean(
                (paper - picture[rows, join+d:join+48+d])**2))
        xs = np.arange(edge-40, join+48)
        at = xs + shift + np.clip((xs-1500)/140, 0, 1)*(wall_offset-shift)
        lo = at.astype(int)
        frac = (at-lo)[:, None]
        moved = picture[y,lo]*(1-frac) + picture[y,lo+1]*frac
        # Across the blind, sill and their shadows, blend the continuous horizontal
        # trim. Along the panes instead use the painted inner silhouette of the curtain.
        trim = (y < 46 or y >= 221) if restored else (y < 52 or y >= 209)
        seam = np.clip((xs-edge+40)/58, 0, 1) if trim else (xs >= edge)
        mix = (seam * np.clip((join+48-xs)/48, 0, 1) * min(1, (264-y)/16))[:, None]
        result[y,xs] = np.rint(picture[y,xs]*(1-mix) + moved*mix)
    if restored:
        # Keep the latch in the middle of the blue curtains in both sash positions.
        result[46:221,1331:1411] = picture[46:221,1379:1459]
    return result


def window_sheet_frame(picture, restored):
    return compact_family_window(picture, restored)[:264,1303:1712]

