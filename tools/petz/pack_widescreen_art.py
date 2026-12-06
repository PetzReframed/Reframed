"""Pack prepared, visually reviewed room states as lossless JPEG XL.

Run as python -m tools.petz.pack_widescreen_art --originals ... --outpaints ...
--work ... --cjxl ... --djxl ... [--restored] ROOM [ROOM ...].

The outpaints directory supplies final ROOM.png, ROOMN.png and ROOMR.png files
for each supported state, all 1920 x 1080. Family Room also requires prepared
FAMILYROOM-window.png, FAMILYROOMN-window.png and FAMILYROOMR-window.png sheets,
all 409 x 528. Packing does not generate, repair, register or relight artwork.
Output defaults to the work directory's packed subdirectory for visual review.
Requires OpenCV and NumPy.
"""
import argparse
import os
from pathlib import Path
import subprocess

import cv2 as cv
import numpy as np

from server.petz.runtime_assets import RESTORED_WIDESCREEN_FILES, WIDESCREEN_FILES


def image(path):
    pic = cv.imread(str(path), cv.IMREAD_COLOR)
    if pic is None:
        raise ValueError(f'Cannot read {path}')
    return pic


def prepared_inputs(args):
    """Check every requested input before returning paths for sequential packing."""
    if not args.rooms:
        raise ValueError('Select at least one room to pack')
    files = RESTORED_WIDESCREEN_FILES if args.restored else WIDESCREEN_FILES
    prefix = 'wide-p4-' if args.restored else 'wide-'
    inputs = []

    def add(png, original, name, height=1080, width=1920):
        picture = image(png)
        if picture.shape != (height, width, 3):
            raise ValueError(f'{png.name} must be {width} x {height}')
        if original is not None and image(original).shape != (768, 1024, 3):
            raise ValueError(f'{original.name} must be 1024 x 768')
        inputs.append((png, original, name))

    for selected in args.rooms:
        room = selected.upper()
        variant = room.endswith(('N', 'R')) and prefix + room[:-1].lower() + '.jxl' in files
        if prefix + room.lower() + '.jxl' not in files or variant:
            raise ValueError(f'Unknown room {selected}')
        for suffix in ('', 'N', 'R'):
            key = room + suffix
            name = prefix + key.lower() + '.jxl'
            if name not in files:
                continue
            if args.restored:
                original = args.originals / (room + '.png') if not suffix and room not in ('ADOPTIONCENTER', 'CIRCUS', 'SNOWSCENE', 'SNOWSCENETRN') else None
            else:
                original = args.originals / (key + '.png')
            add(args.outpaints / (key + '.png'), original, name)
            if room == 'FAMILYROOM':
                add(args.outpaints / (key + '-window.png'), None,
                    prefix + key.lower() + '-window.jxl', height=528, width=409)
    return inputs


def pack(args):
    inputs = prepared_inputs(args)
    if args.output is None:
        args.output = args.work / 'packed'
    args.work.mkdir(parents=True, exist_ok=True)
    args.output.mkdir(parents=True, exist_ok=True)
    for png, original, name in inputs:
        publish(image(png), image(original) if original is not None else None, name, args)


def native_center_size(name):
    # The renderer restores the installed bitmap except for the black or discolored
    # outermost rows and column of these stock backdrops.
    if name in ('wide-snowscene.jxl', 'wide-snowscenen.jxl'):
        return 1024, 766
    if name in ('wide-southseas.jxl', 'wide-southseasn.jxl', 'wide-southseasr.jxl'):
        return 1023, 767
    if name in ('wide-p4-familyroom.jxl', 'wide-p4-kitchen.jxl'):
        return 1023, 768
    return 1024, 768


def publish(pic, original, name, args):
    width, height = native_center_size(name)
    shipping = pic.copy()
    if original is not None:
        shipping[:height,448:448+width] = 0
    native_paint = original is not None and name in ('wide-kitchen.jxl', 'wide-kitchenn.jxl', 'wide-p4-kitchen.jxl', 'wide-p4-beach.jxl',
                                                      'wide-p4-toycloset.jxl', 'wide-p4-backyard.jxl',
                                                      'wide-p4-circustrn.jxl',
                                                      'wide-p4-southseas.jxl',
                                                      'wide-p4-arabia.jxl', 'wide-p4-arabiatrn.jxl',
                                                      'wide-p4-wildwest.jxl', 'wide-p4-wildwesttrn.jxl',
                                                      'wide-p4-southseastrn.jxl')
    if native_paint:
        # The Kitchen appliances and restored Beach rope cross the classic frame.
        # Keep a mask of just the painted pixels so the installed room supplies the rest.
        native = original[:height, :width]
        paint = pic[:height, 448:448+width]
        changed = np.any(paint != native, axis=2)
        if name == 'wide-p4-kitchen.jxl':
            # The dishwasher side enters only this narrow strip. The
            # discolored last column is already outside the restored center.
            if np.count_nonzero(changed) != np.count_nonzero(changed[143:352, :37]):
                raise ValueError(f'{name} may change native pixels only at x0..36, y143..351')
        if name == 'wide-p4-toycloset.jxl':
            # The outermost carpet columns and rows of the restored Toy Closet are darker
            # than the carpet beside them. Nothing else of its native picture is repainted.
            outer = np.zeros_like(changed)
            outer[356:, :2] = outer[356:, 1021:] = outer[763:, :] = True
            if np.any(changed & ~outer):
                raise ValueError(f'{name} may change native pixels only in the carpet at x0..1 and x1021..1023 from y356, and at y763..767')
        if name == 'wide-p4-backyard.jxl':
            # The last row of the restored Back Yard and, in the lawn, its first column are
            # brighter than the lawn beside them. Nothing else of its native picture is repainted.
            if np.any(changed[:660]) or np.any(changed[660:767, 1:]):
                raise ValueError(f'{name} may change native pixels only in the last row, y767, and in the lawn at x0 from y660')
        if name == 'wide-p4-beach.jxl':
            # Below the rope, in the sunlit far dune, the last column of the restored Beach is
            # darker than the dune beside it. Nothing else of its native picture is repainted.
            allowed = (np.count_nonzero(changed[110:145, 992:1024])
                       + np.count_nonzero(changed[145:168, 986:1024])
                       + np.count_nonzero(changed[173:204, 1023]))
            if np.count_nonzero(changed) != allowed:
                raise ValueError(f'{name} may change native pixels only within x992..1023, y110..144 or x986..1023, y145..167 at the rope joins, and at x1023, y173..203')
        if name == 'wide-p4-circustrn.jxl':
            # The last row of the restored Gypsy Circus travel scene is darker than the rows above
            # it, and its first column is darker than the sky and the fence beside it from row 190
            # to row 640. Nothing else of its native picture is repainted.
            outer = np.zeros_like(changed)
            outer[767, :] = outer[190:641, 0] = True
            if np.any(changed & ~outer):
                raise ValueError(f'{name} may change native pixels only in the last row, y767, and at x0, y190..640')
        if name == 'wide-p4-southseas.jxl':
            # The first column of the restored South Seas Island is darker than the sea, the sand
            # and the water beside it from row 64 down, and its last row is darker than the rows
            # above it. Nothing else of its native picture is repainted.
            outer = np.zeros_like(changed)
            outer[767, :] = outer[64:, 0] = True
            if np.any(changed & ~outer):
                raise ValueError(f'{name} may change native pixels only in the last row, y767, and at x0 from y64')
        if name == 'wide-p4-arabia.jxl':
            # The last row of the restored Arabia room is darker than the floor above it, and its
            # first column is darker than the floor beside it from row 488 down, where the wall
            # ends. Nothing else of its native picture is repainted.
            outer = np.zeros_like(changed)
            outer[767, :] = outer[488:, 0] = True
            if np.any(changed & ~outer):
                raise ValueError(f'{name} may change native pixels only in the last row, y767, and at x0 from y488')
        if name == 'wide-p4-arabiatrn.jxl':
            # The last row of the restored Arabia travel scene is darker and greyer than the ground
            # above it from column 480 on, and its first column is darker than the ground beside it
            # in stretches from row 240 down. Nothing else of its native picture is repainted.
            outer = np.zeros_like(changed)
            outer[767, 480:] = outer[240:, 0] = True
            if np.any(changed & ~outer):
                raise ValueError(f'{name} may change native pixels only in the last row, y767, from x480 and at x0 from y240')
        if name == 'wide-p4-wildwest.jxl':
            # The last row of the restored Wild West is darker than the ground above it, and its
            # first column is darker than the sky, the fence and the ground beside it in stretches
            # from row 77 down. Nothing else of its native picture is repainted.
            outer = np.zeros_like(changed)
            outer[767, :] = outer[77:, 0] = True
            if np.any(changed & ~outer):
                raise ValueError(f'{name} may change native pixels only in the last row, y767, and at x0 from y77')
        if name == 'wide-p4-wildwesttrn.jxl':
            # The last row of the restored Wild West travel scene is darker than the rows above it,
            # and its first column is darker than the columns beside it in stretches from row 55 to
            # row 762. Nothing else of its native picture is repainted.
            outer = np.zeros_like(changed)
            outer[767, :] = outer[55:763, 0] = True
            if np.any(changed & ~outer):
                raise ValueError(f'{name} may change native pixels only in the last row, y767, and at x0, y55..762')
        if name == 'wide-p4-southseastrn.jxl':
            # The last row of the restored South Seas Island travel scene and its first column from
            # row 450 down are darker than the sea beside them, and its last column breaks the wave
            # streaks from row 300 to row 549. Nothing else of its native picture is repainted.
            outer = np.zeros_like(changed)
            outer[767, :] = outer[450:, 0] = outer[300:550, 1023] = True
            if np.any(changed & ~outer):
                raise ValueError(f'{name} may change native pixels only in the last row, y767, at x0 from y450 and at x1023, y300..549')
        shipping[:height, 448:448+width][changed] = paint[changed]
        alpha = np.full(pic.shape[:2], 255, dtype=np.uint8)
        alpha[:height, 448:448+width] = changed * 255
        shipping = np.dstack((shipping, alpha))
    source = args.work/(name+'.input.png')
    temp = args.work/name
    checked = args.work/(name+'.decoded.png')
    cv.imwrite(str(source),shipping,[cv.IMWRITE_PNG_COMPRESSION,1])
    subprocess.run([str(args.cjxl),str(source),str(temp),'-d','0','-e','3','--num_threads=1','--quiet'],check=True)
    subprocess.run([str(args.djxl),str(temp),str(checked),'--num_threads=1','--quiet'],check=True)
    decoded = cv.imread(str(checked), cv.IMREAD_UNCHANGED) if native_paint else image(checked)
    if not np.array_equal(decoded,shipping):
        raise ValueError(f'{name} failed the full RGB lossless round-trip')
    restored = decoded[:, :, :3].copy()
    if original is not None:
        center = restored[:height,448:448+width]
        if native_paint:
            np.copyto(center, native, where=(decoded[:height,448:448+width,3] == 0)[:,:,None])
        else:
            center[:] = original[:height,:width]
    if not np.array_equal(restored,pic):
        raise ValueError(f'{name} failed native center restoration')
    checked.unlink()
    source.unlink()
    os.replace(temp,args.output/name)
    print(name,(args.output/name).stat().st_size,flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('originals', 'outpaints', 'work', 'cjxl', 'djxl'):
        parser.add_argument('--' + name, type=Path, required=True)
    parser.add_argument('--restored', action='store_true', help='pack the restored room set')
    parser.add_argument('--output', type=Path, help='staging output directory (default: WORK/packed)')
    parser.add_argument('rooms', nargs='+')
    args = parser.parse_args()
    cv.setNumThreads(1)
    pack(args)


if __name__ == '__main__':
    main()
