"""Writes the Babyz page icons from the icon of Babyz.exe, as tools/oddballz/make_site_icons.py writes Oddballz's: the
game's icon in the frame of the Petz Reframed site icon, and its own pixels unframed for the browser tab.

The picture is the program's icon, its first icon group (the one Windows shows for the program): 32 x 32, 256 colours,
with its transparency mask. Nothing of it is redrawn. Babyz has no tracked asset tree, so the files written here,
web/babyz/icons/, are the icon's tracked form; the game chooser shows icon-192.png on the Babyz card.

Usage: python tools/babyz/make_site_icons.py [--game-dir <Babyz installation>] [--out web/babyz/icons]
(the installation defaults to BABYZ_GAME_DIR)
"""
from __future__ import annotations

import argparse
import os
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from server.petz.assets import PeFile
from tools.oddballz.make_site_icons import SIZE, dib_pixels, icon_files, write_icons
from tools.petz.assets.kinds._graphics import RT_GROUP_ICON, RT_ICON

EXECUTABLE = 'Babyz.exe'


def program_icon(executable: Path) -> bytes:
    """The 32 x 32 image (an RT_ICON resource, a DIB with its mask) of the program's first icon group."""
    program = PeFile(executable)
    groups = [resource.name for resource in program.resources if resource.kind == str(RT_GROUP_ICON)]
    if not groups:
        raise ValueError(f'{executable.name} has no icon')
    group = program.get(str(RT_GROUP_ICON), groups[0])
    # The group: reserved, type, count, then 14 bytes an image: width, height, colours, reserved, planes, bits, size, id.
    for index in range(struct.unpack_from('<H', group, 4)[0]):
        entry = 6 + 14 * index
        if (group[entry], group[entry + 1]) == (SIZE, SIZE):
            return program.get(str(RT_ICON), str(struct.unpack_from('<H', group, entry + 12)[0]))
    raise ValueError(f'the icon of {executable.name} has no 32 x 32 image')


def site_icons(game_dir: Path) -> dict[str, bytes]:
    """File name -> bytes of the four Babyz icon files."""
    return icon_files(dib_pixels(program_icon(Path(game_dir) / EXECUTABLE)))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--game-dir', type=Path, default=os.getenv('BABYZ_GAME_DIR'))
    parser.add_argument('--out', type=Path, default=ROOT / 'web' / 'babyz' / 'icons')
    args = parser.parse_args()
    if args.game_dir is None:
        parser.error('Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation')
    write_icons(site_icons(args.game_dir), args.out)


if __name__ == '__main__':
    main()
