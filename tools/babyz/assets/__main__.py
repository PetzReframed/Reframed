"""Convert an installation, verify the named files, or rebuild the Babyz house."""

import argparse
import os
from pathlib import Path

from tools.babyz.assets.build import build, reconstruct
from tools.babyz.assets.bundle import BUNDLE_ROOT, bundle as write_bundle
from tools.babyz.assets.tree import BUILD, TREE, extract


def main():
    parser = argparse.ArgumentParser(prog="python -m tools.babyz.assets", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    take = commands.add_parser("extract", help="Convert the supported stock files into named assets")
    take.add_argument("--game-dir", type=Path, default=os.environ.get("BABYZ_GAME_DIR"))
    take.add_argument("--out", type=Path, default=TREE)
    take.add_argument("--jxl-tools", type=Path)
    take.add_argument("--flac-tools", type=Path)
    make = commands.add_parser("build", help="Reconstruct the modules and prepare the seven-room house")
    make.add_argument("--tree", type=Path, default=TREE)
    make.add_argument("--out", type=Path, default=BUILD)
    make.add_argument("--no-bundle", action="store_true", help="Reconstruct the files only")
    pack = commands.add_parser("bundle", help="Write the content-addressed Babyz asset bundle")
    pack.add_argument("--tree", type=Path, default=TREE)
    pack.add_argument("--out", type=Path, default=BUNDLE_ROOT)
    pack.add_argument("--songs", type=Path, help="Optional directory of rendered CC0 record songs")
    pack.add_argument("--no-packets", action="store_true", help="Write each item as its own file instead of PZJF packets")
    check = commands.add_parser("verify", help="Check the tree, optionally against an installation")
    check.add_argument("--tree", type=Path, default=TREE)
    check.add_argument("--game-dir", type=Path)
    args = parser.parse_args()
    try:
        if args.command == "extract":
            if not args.game_dir:
                parser.exit(1, "Set BABYZ_GAME_DIR or pass --game-dir to identify the Babyz installation.\n")
            if args.jxl_tools:
                os.environ["PETZ_JXL_TOOLS"] = str(args.jxl_tools)
            if args.flac_tools:
                os.environ["PETZ_FLAC_TOOLS"] = str(args.flac_tools)
            index = extract(args.game_dir, args.out)
            print(f"Converted {len(index['modules'])} modules and {len(index['files'])} files into {args.out}")
        elif args.command == "build":
            count = build(args.tree, args.out, bundle=not args.no_bundle)
            print(f"Rebuilt {count} sources into {args.out}")
        elif args.command == "bundle":
            manifest = write_bundle(args.tree, args.out, packets=not args.no_packets, songs=args.songs)
            packets = len(manifest.get("packets", {}))
            print(f"Wrote {len(manifest['files'])} Babyz bundle items"
                  + (f" in {packets} packets" if packets else "") + f" into {args.out}")
        else:
            print(f"Verified {reconstruct(args.tree, game_dir=args.game_dir)} Babyz sources")
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f"Babyz assets: {error}\n")


if __name__ == "__main__":
    main()
