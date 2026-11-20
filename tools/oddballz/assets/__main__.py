"""python -m tools.oddballz.assets extract|build|verify|bundle|egg-pack|prepare-egg-pack|apply-egg-pack."""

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
from tools.oddballz.assets.bundle import BUNDLE_ROOT, INSTALLABLE_EGGS, bundle
from tools.oddballz.assets.egg_pack import egg_pack
from tools.oddballz.assets.prepare_egg_pack import prepare_egg_pack
from tools.oddballz.assets.apply_egg_pack import apply_egg_pack
from tools.oddballz.assets.extract import ExtractError, extract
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
    four.add_argument("--install-egg", action="append", choices=INSTALLABLE_EGGS,
                      help="install a downloadable egg in the playpen (repeatable, requires --include-food)")
    pack = commands.add_parser("egg-pack", help="make one optional egg pack from two prepared food-enabled playpens")
    pack.add_argument("code", choices=INSTALLABLE_EGGS)
    pack.add_argument("--base", type=Path, required=True, help="prepared playpen without the selected download")
    pack.add_argument("--installed", type=Path, required=True, help="same playpen prepared with the selected egg installed")
    pack.add_argument("--out", type=Path, required=True, help="new directory for pack.json and content-addressed blobs")
    prepare = commands.add_parser("prepare-egg-pack", help="prepare one local egg pack matching the exact served manifest")
    prepare.add_argument("code", choices=INSTALLABLE_EGGS)
    prepare.add_argument("--base", type=Path, required=True, help="served manifest.json file or prepared bundle directory")
    prepare.add_argument("--tree", type=Path, default=TREE_ROOT, help="local Oddballz asset tree")
    prepare.add_argument("--out", type=Path, required=True, help="new directory for pack.json and content-addressed blobs")
    apply = commands.add_parser("apply-egg-pack", help="add a prepared egg pack to its matching base bundle")
    apply.add_argument("--base", type=Path, required=True, help="original prepared bundle")
    apply.add_argument("--pack", type=Path, action="append", required=True, help="directory containing pack.json (repeatable for packs prepared from the same base)")
    apply.add_argument("--out", type=Path, required=True, help="new directory for the complete installed playpen")
    args = parser.parse_args()
    started = time.time()
    try:
        if args.command == "extract":
            if args.disk_dir is None:
                parser.error(f"name the disk folder with --disk-dir or {ENVIRONMENT}")
            if args.jxl_tools:
                os.environ["PETZ_JXL_TOOLS"] = str(args.jxl_tools)
            extract(args.disk_dir, args.out, esp_dir=args.esp_dir)
        elif args.command == "build":
            build(args.tree, args.out)
        elif args.command == "bundle":
            manifest = bundle(args.tree, args.out, include_food=args.include_food, install_egg=args.install_egg)
            print(f"{len(manifest['files'])} items, {sum(row['size'] for row in manifest['files'].values())} bytes, in {args.out}")
        elif args.command == "apply-egg-pack":
            manifest = apply_egg_pack(args.base, args.pack, args.out)
            print(f"{len(manifest['eggs'])} eggs in {args.out}")
        elif args.command == "prepare-egg-pack":
            manifest = prepare_egg_pack(args.tree, args.base, args.out, args.code)
            print(f"{args.code}: {len(manifest['files'])} resource records in {args.out}, base SHA-256 {manifest['baseManifestSha256']}")
        elif args.command == "egg-pack":
            manifest = egg_pack(args.base, args.installed, args.out, args.code)
            print(f"{args.code}: {len(manifest['files'])} resource records in {args.out}")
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
