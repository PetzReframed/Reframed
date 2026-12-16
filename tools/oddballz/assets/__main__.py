"""python -m tools.oddballz.assets extract|build|verify|bundle|pictures."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import sys
import time

from server.oddballz.disk import ENVIRONMENT, DiskError
from server.oddballz.downloads import ENVIRONMENT as DOWNLOADS, DownloadsError
from server.oddballz.ne import NeError
from tools.petz.assets.pictures import PictureError
from tools.oddballz.assets.build import BuildError, build, verify
from tools.oddballz.assets.bundle import BUNDLE_ROOT, PHOTO_TREE, bundle
from tools.oddballz.assets.extract import ExtractError, extract, store_help_pictures
from tools.oddballz.assets.tree import BUILD_ROOT, TREE_ROOT, TreeError


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m tools.oddballz.assets", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    disk = {"type": Path, "default": os.environ.get(ENVIRONMENT), "help": f"the Oddballz disk folder, read only (default: {ENVIRONMENT})"}
    esp = {"type": Path, "default": os.environ.get(DOWNLOADS),
           "help": f"the folder of downloadable eggs (.esp cabinets), read only (default: {DOWNLOADS})"}
    one = commands.add_parser("extract", help="the installer disk and the downloadable eggs -> resources/oddballz/")
    one.add_argument("--disk-dir", **disk)
    one.add_argument("--esp-dir", **esp)
    one.add_argument("--playpens-dir", type=Path, help="folder with the nine extra Playpen BMPs from the re-release")
    one.add_argument("--out", type=Path, default=TREE_ROOT)
    one.add_argument("--jxl-tools", type=Path, help="the folder holding libjxl's cjxl and djxl (default: PETZ_JXL_TOOLS)")
    two = commands.add_parser("build", help="resources/oddballz/ -> the original files (build/resources/oddballz/, or --out)")
    two.add_argument("--tree", type=Path, default=TREE_ROOT)
    two.add_argument("--out", type=Path, default=BUILD_ROOT)
    three = commands.add_parser("verify", help="rebuild in memory and check every record (and the disk, with --disk-dir; "
                                               "the downloadable eggs, with --esp-dir)")
    three.add_argument("--tree", type=Path, default=TREE_ROOT)
    three.add_argument("--disk-dir", **disk)
    three.add_argument("--esp-dir", **esp)
    four = commands.add_parser("bundle", help="resources/oddballz/ -> what the Oddballz page loads (build/resources/oddballz/bundle/, or --out)")
    four.add_argument("--tree", type=Path, default=TREE_ROOT)
    four.add_argument("--out", type=Path, default=BUNDLE_ROOT)
    four.add_argument("--include-food", action="store_true", help="include the five FoodSprite owners' models, scripts, sounds and state tables")
    four.add_argument("--photo-tree", type=Path,
                      help="the folder the Photo window's pictures come from (default: resources/shared/photo/ for the "
                           "served bundle, --include-food of the project's own tree, which is refused without it; "
                           "none for any other bundle)")
    five = commands.add_parser("pictures", help="store the help file's pictures as JPEG XL (help/pictures/) in a tree extracted "
                                                "before the tree kept them, without the disk")
    five.add_argument("--tree", type=Path, default=TREE_ROOT)
    five.add_argument("--jxl-tools", type=Path, help="the folder holding libjxl's cjxl and djxl (default: PETZ_JXL_TOOLS)")
    args = parser.parse_args()
    started = time.time()
    try:
        if args.command == "extract":
            if args.disk_dir is None:
                parser.error(f"name the disk folder with --disk-dir or {ENVIRONMENT}")
            if args.jxl_tools:
                os.environ["PETZ_JXL_TOOLS"] = str(args.jxl_tools)
            extract(args.disk_dir, args.out, esp_dir=args.esp_dir, playpens_dir=args.playpens_dir)
        elif args.command == "pictures":
            if args.jxl_tools:
                os.environ["PETZ_JXL_TOOLS"] = str(args.jxl_tools)
            store_help_pictures(args.tree)
        elif args.command == "build":
            build(args.tree, args.out)
        elif args.command == "bundle":
            # The served bundle (what the workflows publish) always has the Photo window's pictures: built from the
            # project's own tree it takes them from resources/shared/photo/ and is refused when that is absent. A
            # bundle of another tree (a test's) or without the food owners (the earlier milestones') has none unless
            # --photo-tree names their folder.
            photo_tree = args.photo_tree
            if photo_tree is None and args.include_food and args.tree.resolve() == TREE_ROOT.resolve():
                photo_tree = PHOTO_TREE
            manifest = bundle(args.tree, args.out, include_food=args.include_food, packets=True, photo_tree=photo_tree)
            stored = {row["file"]: row["size"] for row in (*manifest["files"].values(), *manifest["packets"].values()) if "file" in row}
            print(f"{len(manifest['files'])} items in {len(stored)} files ({len(manifest['packets'])} of them packets), {sum(stored.values())} bytes, in {args.out}")
        else:
            report = verify(args.tree, args.disk_dir, args.esp_dir)
            print(json.dumps(report["compared"]))
            for problem in report["problems"]:
                print("PROBLEM", problem)
            print(f"{len(report['problems'])} problems" if report["problems"] else "identical", f"({time.time() - started:.0f} s)")
            return 1 if report["problems"] else 0
    except (DiskError, DownloadsError, NeError, TreeError, ExtractError, BuildError, PictureError) as error:
        print(f"NOT DONE: {error}")
        return 1
    print(f"({time.time() - started:.0f} s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
