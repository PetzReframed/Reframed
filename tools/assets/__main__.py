"""python -m tools.assets extract|build|previews|verify|accept|pins|fonts|pictures (see tools/assets/__init__.py)."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import sys
import time

from tools.assets.build import build
from tools.assets.extract import PROJECT, extract
from tools.assets.tree import GAME_ROOT
from tools.assets.verify import verify


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m tools.assets", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    one = commands.add_parser("extract", help="original installation (+ project additions) -> assets/")
    one.add_argument("--game-dir", type=Path, required=True, help="read-only Petz 5 installation")
    one.add_argument("--project", type=Path, default=PROJECT, help="an asset directory with a source/ tree and font packets (for files the installation lacks)")
    one.add_argument("--out", type=Path, default=GAME_ROOT)
    two = commands.add_parser("build", help="assets/ -> the asset directory (build/assets/, or --out)")
    two.add_argument("--game", type=Path, default=GAME_ROOT)
    two.add_argument("--out", type=Path, help="asset directory to write (default: build/assets/, or PETZ_ASSETS_DIR)")
    two.add_argument("--no-bundle", action="store_true", help="skip the application bundle")
    two.add_argument("--media", action="store_true", help="also convert the viewer audio and textures")
    two.add_argument("--replace-imported", action="store_true",
                     help="make --out from assets/ even though it holds an imported (e.g. committed) source tree")
    four = commands.add_parser("previews", help="write the derived previews (*.preview.png) of assets/ again")
    four.add_argument("--game", type=Path, default=GAME_ROOT)
    three = commands.add_parser("verify", help="check a built asset directory against its build record")
    three.add_argument("--out", type=Path, help="asset directory to check (default: build/assets/, or PETZ_ASSETS_DIR)")
    three.add_argument("--reference", type=Path, help="also compare file by file with this asset directory")
    three.add_argument("--game", type=Path, default=GAME_ROOT)
    three.add_argument("--game-dir", type=Path, help="also compare with this Petz 5 installation")
    five = commands.add_parser("accept", help="take edited files of assets/ into its records (asset-layout.md, Editing an asset)")
    five.add_argument("paths", nargs="+", type=Path, help="edited files of the tree")
    five.add_argument("--game", type=Path, default=GAME_ROOT)
    five.add_argument("--built", type=Path, help="the asset directory built before the edit (default: build/assets/), to compare with")
    five.add_argument("--force", action="store_true", help="accept an edit the game's code still pins (a scratch tree)")
    six = commands.add_parser("pins", help="which code checks the original bytes of tree files")
    six.add_argument("paths", nargs="*", type=Path, help="tree files or module folders (default: a summary of all)")
    six.add_argument("--game", type=Path, default=GAME_ROOT)
    seven = commands.add_parser("fonts", help="take newly converted font packets (petz.native_font_resources) into assets/fonts/")
    seven.add_argument("--packets", type=Path, required=True, help="the folder holding the three converted packets")
    seven.add_argument("--game", type=Path, default=GAME_ROOT)
    eight = commands.add_parser("pictures", help="store the bitmaps assets/ still holds as .bmp files as JPEG XL (jpeg-xl-pictures.md)")
    eight.add_argument("--game", type=Path, default=GAME_ROOT)
    for command in (one, five, eight):
        command.add_argument("--jxl-tools", type=Path, help="the folder holding libjxl's cjxl and djxl (default: PETZ_JXL_TOOLS); "
                             "without them no picture is stored and an edited .jxl cannot be read")
    args = parser.parse_args()
    if getattr(args, "jxl_tools", None):
        os.environ["PETZ_JXL_TOOLS"] = str(args.jxl_tools)
    started = time.time()
    if args.command == "extract":
        from tools.assets.pictures import PictureError
        try:
            index = extract(args.game_dir, args.project, args.out)
        except PictureError as error:
            print("NOT EXTRACTED", error)
            return 1
        print(f"Extracted {len(index['modules'])} modules, {len(index['files'])} plain files and "
              f"{len(index['assets'])} module files into {args.out} ({time.time() - started:.0f} s)")
        return 0
    if args.command == "build":
        if args.out is None:
            from petz.asset_root import ASSET_ROOT
            args.out = ASSET_ROOT
        stamp = build(args.game, args.out, bundle=not args.no_bundle, media=args.media,
                      replace_imported=args.replace_imported)
        print(f"Built {len(stamp['files'])} files into {args.out} ({time.time() - started:.0f} s)")
        return 0
    if args.command == "previews":
        from tools.assets.previews import previews
        print(f"Wrote {previews(args.game)} previews ({time.time() - started:.0f} s)")
        return 0
    if args.command == "accept":
        from tools.assets.edit import AcceptError, accept
        try:
            accepted = accept(args.paths, args.game, built=args.built, force=args.force)
        except AcceptError as error:
            print("NOT ACCEPTED", error)
            return 1
        print(f"Accepted {len(accepted)} edits; python -m tools.assets build makes the game's files from them")
        return 0
    if args.command == "fonts":
        from tools.assets.fonts import take
        changed = take(args.packets, args.game)
        print(f"Took the font packets of {args.packets} into {args.game}: {len(changed)} files changed; "
              "python -m tools.assets build makes the game's files from them")
        return 0
    if args.command == "pictures":
        from tools.assets.pictures import PictureError, convert
        try:
            converted = convert(args.game)
        except PictureError as error:
            print("NOT CONVERTED", error)
            return 1
        print(f"Converted {converted} bitmaps of {args.game} ({time.time() - started:.0f} s); "
              "python -m tools.assets build makes the game's files from them")
        return 0
    if args.command == "pins":
        from tools.assets.pins import report as pin_report, runtime_files
        found = pin_report(args.game)
        wanted = [p.resolve().relative_to(args.game.resolve()).as_posix() if p.is_absolute() else p.as_posix() for p in args.paths]
        for part in ("modules", "files", "resources"):
            for name, files in found[part].items():
                path = name.split(" ", 1)[0]  # a resource line is "<file> <TYPE>/<NAME>"
                if wanted and not any(path == w or path.startswith(w.rstrip("/") + "/") for w in wanted):
                    continue
                if not wanted and part == "resources":
                    continue
                runtime = runtime_files(files)
                state = "game code" if runtime else ("tests" if files else "free")
                print(f"{state:9} {name}" + (f"  ({', '.join(files[:4])}{' ...' if len(files) > 4 else ''})" if files else ""))
        return 0
    report = verify(args.out, args.reference, args.game_dir, args.game)
    print(json.dumps(report["compared"]))
    for problem in report["problems"]:
        print("PROBLEM", problem)
    for edit in report["edits"]:
        print("EDITED", edit["path"], f"({edit['originalSize']} -> {edit['size']} bytes)")
    if report["problems"]:
        print(f"{len(report['problems'])} problems", f"({time.time() - started:.0f} s)")
    elif report["edits"]:
        print(f"identical, except {len(report['edits'])} accepted edits (listed)", f"({time.time() - started:.0f} s)")
    else:
        print("identical", f"({time.time() - started:.0f} s)")
    return 1 if report["problems"] else 0


if __name__ == "__main__":
    sys.exit(main())
