"""Compare frames prepared for the stock house with the original baby skeleton and master scripts.

Frame references locate animations to investigate. They cannot establish that an action is reachable or that
the browser plays its commands, timing or transitions correctly.
"""

import argparse
from dataclasses import replace
import json
import os
from pathlib import Path

from server.petz.assets import AssetError, PeFile
from server.petz.scp import ScpFile, command_table, motion_frames
from tools.babyz.base_pose import animation_layout
from tools.babyz.entry_animation import candidate_poses, entry_animation
from tools.babyz.program import script_source


def house_candidate(module: PeFile, commands: bytes) -> dict:
    # assets/build.py enables voice. The Kitchen supplies the shared live pose view for every room
    # (house_browser.write_house_page, kitchen_browser.write_kitchen_page, pose_preview.entry_pose_view).
    entry = entry_animation(module, commands, 0, 0, pose_variant=0, decode_poses=False,
                            include_held=True, include_chair=True, include_crib=True, include_reach=True,
                            include_table=True, include_crawl=True, include_tickle=True, include_music=True,
                            include_grab=True, include_books=True, include_tray=True, include_blocks=True,
                            include_slide=True, include_couch=True, include_pillow=True, include_speech=True,
                            include_standing=True, include_greetings=True, include_carry=True, include_voices=True,
                            include_entry_choices=True)
    return entry["candidates"][0]


def coverage(candidate: dict, master: ScpFile, total: int) -> dict:
    body = set(candidate_poses(candidate))
    layers = [pair for variants in candidate.get("layerPoses", {}).values() for pair in variants]
    face = (candidate.get("facePoses") or {}).get("scripts", {}).values()
    # A sound-only layer has a default base of zero. layer_form needs that base only for actual frame pairs.
    references = {base for base, frames in [*layers, *face] if frames}
    gestures = {frame for _, frames in layers for frame in frames}
    expressions = {frame for _, frames in face for frame in frames}
    used = body | gestures | expressions | references
    programs = {key for bank in ("scripts", "chairScripts") for key in candidate.get(bank, {}).get("actions", {})}

    # Collect literal references, without executing nested scripts or expanding repeats. The same frames
    # can occur in several variants and actions, so each action's count stands on its own.
    gaps = []
    for action in master.actions.values():
        direct = set()
        for offset in action.scripts:
            script = master.scripts[offset]
            for op in script.instructions:
                if op.command in ("frame", "sequence2") and all(type(arg) is int for arg in op.arguments):
                    direct.update(motion_frames(replace(script, instructions=(op,)), maximum_frames=total))
        if direct and max(direct) >= total:
            raise AssetError(f"Action {action.id} references a missing skeletal frame")
        missing = direct - used
        if missing:
            gaps.append({"action": action.id, "states": [action.start_state, action.end_state],
                         "transition": bool(action.metadata[2]), "missingFrames": len(missing),
                         "firstMissingFrame": min(missing)})
    gaps.sort(key=lambda row: (-row["missingFrames"], row["action"]))
    return {
        "frames": {"original": total, "body": len(body), "voiceAndGesture": len(gestures), "face": len(expressions),
                   "referenceOnly": len(references - body - gestures - expressions), "distinctUsed": len(used)},
        "master": {"actions": len(master.actions), "scripts": len(master.scripts)},
        "house": {"metascriptActions": len(programs), "layerScripts": len(layers), "faceScripts": len(face)},
        "masterActionsWithUnpreparedFrames": len(gaps),
        "largestDirectFrameGaps": gaps[:20],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", type=Path, default=os.getenv("BABYZ_GAME_DIR"))
    args = parser.parse_args()
    if not args.game_dir:
        parser.exit(2, "Set BABYZ_GAME_DIR or pass --game-dir to rebuilt Babyz files or an installation.\n")
    try:
        module = PeFile(args.game_dir / "Resource/BabyzRez.dll")
        commands = script_source(args.game_dir)
        _, ends = animation_layout(module.get("BHD", "BABY"))
        candidate = house_candidate(module, commands)
        master = ScpFile(module.get("SCP", "BABY"), command_table(commands))
        print(json.dumps(coverage(candidate, master, ends[-1]), indent=2))
    except (AssetError, OSError) as exc:
        parser.exit(1, f"{exc}\n")


if __name__ == "__main__":
    main()
