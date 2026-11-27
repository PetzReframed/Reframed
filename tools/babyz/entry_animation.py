"""Resolve the stored action requested by the adopted-index branch of InitBabySprite."""

from bisect import bisect_right
from dataclasses import replace

from server.petz.assets import MAX_FRAME_TRACE, AssetError, PeFile
from server.petz.scp import ScpFile, command_table, motion_frames
from tools.babyz.base_pose import animation_layout, decode_baby_animation_group


HELD_SCUFFLE_BLOCK = (
    ("startBlockChance1", (50,)), ("soundPlay4", (2445, 2446, 2447, 2448)), ("endBlock0", ()),
    ("startBlockElse0", ()), ("soundPlay3", (2449, 2450, 2451)), ("endBlock0", ()),
)


def held_motion_prefix(action_id, sources, *, start_state=None, end_state=6):
    matches = [(source, source.actions[action_id]) for _, source in sources if action_id in source.actions]
    if len(matches) != 1:
        return [], False
    source, action = matches[0]
    # BabyStateHeld suppresses the next automatic transition before PushScript.
    if len(action.scripts) != 1 or (start_state is not None and action.start_state != start_state):
        return [], False
    script = source.scripts[action.scripts[0]]
    frames = []
    pending_mask = 0
    scuffle = False
    cursor = 0
    while cursor < len(script.instructions):
        op = script.instructions[cursor]
        if op.command == "startBlockChance1":
            block = script.instructions[cursor:cursor + len(HELD_SCUFFLE_BLOCK)]
            if tuple((item.command, item.arguments) for item in block) != HELD_SCUFFLE_BLOCK:
                break
            scuffle = True
            cursor += len(block)
            continue
        cursor += 1
        if op.command == "endPos":
            return frames, action.end_state == end_state
        if op.command == "startPos":
            continue
        if op.command == "cueCode1" and op.arguments in ((0,), (24,)):
            pending_mask |= 1 << op.arguments[0]
            continue
        if op.command not in ("frame", "sequence2"):
            break
        for frame in motion_frames(replace(script, instructions=(op,)), maximum_frames=MAX_FRAME_TRACE-len(frames)):
            frames.append((frame, pending_mask, scuffle))
            pending_mask = 0
            scuffle = False
    return frames, False


def entry_animation(module: PeFile, executable: bytes, adopted_index: int, load_type: int,
                    *, pose_variant: int | None = None, include_held: bool = False) -> dict:
    child_name = {2: "SH", 3: "CR"}.get(load_type, "CU")
    action_id = {1: 1, 2: 3}.get(adopted_index, 2)
    specs = command_table(executable)
    master = ScpFile(module.get("SCP", "BABY"), specs)
    sources = [("BABY", master)]
    if any((r.kind, r.name) == ("SCP", child_name) for r in module.resources):
        sources.append((child_name, ScpFile(module.get("SCP", child_name), specs)))
    header = module.get("BHD", "BABY")
    _, ends = animation_layout(header)
    groups = {}

    def frame_pose(frame):
        group = bisect_right(ends, frame)
        if group not in groups:
            groups[group] = decode_baby_animation_group(header, module.get("BDT", f"BABY{group}"), group)
        local = frame - groups[group]["firstFrame"]
        return group, local, groups[group]["frames"][local]

    candidates = []
    for name, source in sources:
        if action_id not in source.actions:
            continue
        action = source.actions[action_id]
        for variant, offset in enumerate(action.scripts):
            frames = motion_frames(source.scripts[offset])
            if any(frame < 0 or frame >= ends[-1] for frame in frames):
                raise AssetError("Baby entry action references a missing skeletal frame")
            group, local, first = frame_pose(frames[0])
            candidate = {"source": name, "variant": variant, "frames": frames, "firstGroup": group,
                         "firstLocalFrame": local, "firstPose": first}
            if pose_variant == len(candidates):
                candidate["poses"] = [frame_pose(frame)[2] for frame in frames]
                if include_held and action.start_state == action.end_state:
                    initial_action = {2: 54, 4: 18, 24: 17}.get(action.end_state)
                    held, complete = held_motion_prefix(initial_action, sources)
                    candidate["initialPickupAction"] = initial_action
                    ids = [f"held-reference-{i}" for i in range(len(held))]
                    if complete:
                        initial_count = len(held)
                        for loop_id, name in ((19, "still"), (67, "moving")):
                            sequence, loops = held_motion_prefix(loop_id, sources, start_state=6)
                            if loops:
                                ids.extend(f"held-{name}-{i}" for i in range(len(sequence)))
                                held.extend(sequence)
                        if len(held) > initial_count:
                            if initial_action == 17:
                                candidate["stateSixPickup"] = "held-reference-"
                            else:
                                pickup, complete_pickup = held_motion_prefix(17, sources)
                                if complete_pickup and pickup:
                                    candidate["stateSixPickup"] = "held-repickup-"
                                    ids.extend(f"held-repickup-{i}" for i in range(len(pickup)))
                                    held.extend(pickup)
                            landing, complete_landing = held_motion_prefix(20, sources, start_state=6, end_state=3)
                            if complete_landing:
                                ids.extend(f"landing-{i}" for i in range(len(landing)))
                                held.extend(landing)
                    if any(frame < 0 or frame >= ends[-1] for frame, _, _ in held):
                        raise AssetError("Held action references a missing skeletal frame")
                    candidate["heldFrames"] = [(frame, frame_pose(frame)[2]) for frame, _, _ in held]
                    candidate["heldIds"] = ids
                    candidate["heldCueMasks"] = [mask for _, mask, _ in held]
                    candidate["heldScuffles"] = [scuffle for _, _, scuffle in held]
            candidates.append(candidate)
    if not candidates:
        raise AssetError(f"Missing baby entry action {action_id}")
    if pose_variant is not None and not 0 <= pose_variant < len(candidates):
        raise AssetError(f"Baby entry action {action_id} has no variant {pose_variant}")
    return {"adoptedIndex": adopted_index, "loadType": load_type, "childScript": child_name,
            "soundList": child_name + "SND", "headerSource": sources[-1][0], "startState": sources[-1][1].start_state,
            "action": action_id, "candidates": candidates}
