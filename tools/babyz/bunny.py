"""The Back Yard bunny's model, motion and scripts for web/babyz/bunny.mjs (babyz/toys.md#the-bunny)."""

from bisect import bisect_right
import json
from pathlib import Path

from server.petz.assets import AssetError, PeFile, _key_ball_references, default_glue_ball, lnz_sections, numbers
from server.petz.scp import ScpFile, command_table
from tools.babyz.baby_model import live_frames, packed_form
from tools.babyz.base_pose import animation_layout, decode_animation_group
from tools.babyz.entry_animation import held_motion_prefix, metascripts
from tools.babyz.pose_preview import appearance_eyes
from tools.babyz.program import script_source

# StateBunnyLocomote and StateBunnyWatching push 2, 42, 66, 67 and 69. The four metascripts, including 43 which
# 66 plays, name the remaining actions. State 40 joins the other script states to the run in 189.
META = (42, 43, 66, 67)
MOTION = (2, 5, 7, 15, 19, 24, 48, 52, 55, 58, 61, 64, 69)


def bunny_actions(script: ScpFile) -> dict:
    """The scripts and the steps between their states. Each step and each motion holds its variants as frame lists."""
    sources = [("BUNNY", script)]
    scripts = metascripts(sources, META)
    if not scripts:
        raise AssetError("Unsupported Back Yard bunny metascripts")
    states = {40, *(script.actions[number].start_state for number in MOTION)}
    transitions = [[action.id, action.start_state, action.end_state] for action in script.actions.values()
                   if action.metadata[2] and action.start_state in states and action.end_state in states]
    actions = {}
    for number in (*MOTION, *(step[0] for step in transitions)):
        action = script.actions[number]
        actions[number] = [action.start_state, action.end_state]
        variants = []
        for index in range(len(action.scripts)):
            frames, done = held_motion_prefix(number, sources, variant=index, end_state=action.end_state, aims=True)
            if not done or not frames:
                raise AssetError(f"Unsupported Back Yard bunny motion {number}")
            variants.append([frame for frame, *_ in frames])
        scripts[str(number)] = variants
    return {"start": script.start_state, "transitions": transitions, "actions": actions, "scripts": scripts}


def bunny_form(module: PeFile, colors: list[str], actions: dict) -> dict:
    """The bunny in the room's palette. Only the frames its actions and transitions play are packed."""
    sections = lnz_sections(module.get("LNZ", "BUNNY"))
    # The bunny's eight-field lines leave the outline to Linez::ParseALineSpec (VA 0x4c169e-0x4c16c9), -1 without
    # edge colors, 0 otherwise. SetDefaults draws lines before balls (0x4b9052).
    lines = []
    for row in sections.get("linez", []):
        values = numbers(row)
        if len(values) == 8:
            row += " -1" if values[4:6] == [-1, -1] else " 0"
        lines.append(row)
    sections["linez"] = lines
    sections.setdefault("draw linez before ballz", ["1"])
    header = module.get("BHD", "BUNNY")
    sizes, ends = animation_layout(header)
    poses = {}
    wanted = {frame for number in actions["actions"] for script in actions["scripts"][str(number)] for frame in script}
    group = None
    for number in sorted(wanted):
        index = bisect_right(ends, number)
        if not group or group["group"] != index:
            group = decode_animation_group(header, module.get("BDT", f"BUNNY{index}"), index)
        poses[number] = group["frames"][number - group["firstFrame"]]
    form = packed_form(live_frames(module, colors, poses, sections))
    if form["eyes"]:
        materials = [numbers(row) for row in sections["ballz info"]]
        _, form["lidColors"] = appearance_eyes(sections, materials, colors)
    belly, = _key_ball_references({}, sections, len(sizes), (9,), "belly")
    return {**form, "name": "Bunny", "belly": belly, "glue": default_glue_ball(sections, {}, len(sizes)), **actions}


def bunny_view(game_dir: Path, colors: list[str], width: int, height: int) -> tuple[str, str]:
    """The scene's non-grabbable sprite and the converted data. An installation without the toy has no visits."""
    if not (game_dir / "Resource/Toyz/Bunny.toy").is_file():
        return "", ""
    module = PeFile(game_dir / "Resource/BabyzRez.dll")
    script = ScpFile(module.get("SCP", "BUNNY"), command_table(script_source(game_dir)))
    form = bunny_form(module, colors, bunny_actions(script))
    data = json.dumps(form, separators=(",", ":")).replace("<", "\\u003c")
    view = (f'<svg class="nursery-prop" viewBox="0 0 {width} {height}" aria-hidden="true">'
            '<g id="yard-bunny" display="none" data-moving=""></g></svg>')
    return view, f'<script type="application/json" id="yard-bunny-model">{data}</script>'
