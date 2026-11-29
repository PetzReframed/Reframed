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


def held_motion_prefix(action_id, sources, *, start_state=None, end_state=6, variant=None, sounds=False):
    """Frames of an action's only script, or of its given variant, up to the first command the page does not
    play, and whether the script ended there in `end_state`. With `sounds`, a soundPlay command outside the
    scuffle block is played too, and each frame also carries the sound IDs listed before it."""
    matches = [(source, source.actions[action_id]) for _, source in sources if action_id in source.actions]
    if len(matches) != 1:
        return [], False
    source, action = matches[0]
    scripts = action.scripts if variant is None else action.scripts[variant:variant + 1]
    # BabyStateHeld suppresses the next automatic transition before PushScript.
    if len(scripts) != 1 or (start_state is not None and action.start_state != start_state):
        return [], False
    script = source.scripts[scripts[0]]
    frames = []
    pending_mask = 0
    scuffle = False
    pending_sounds = ()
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
        # HandleSoundVerb plays one of the listed child sound-list slots (Babyz.exe 0x4e5926-0x4e595a).
        if (sounds and op.command == f"soundPlay{len(op.arguments)}" and op.arguments and not pending_sounds
                and all(type(slot) is int for slot in op.arguments)):
            pending_sounds = op.arguments
            continue
        if op.command not in ("frame", "sequence2"):
            break
        for frame in motion_frames(replace(script, instructions=(op,)), maximum_frames=MAX_FRAME_TRACE-len(frames)):
            frames.append((frame, pending_mask, scuffle, pending_sounds) if sounds else (frame, pending_mask, scuffle))
            pending_mask = 0
            scuffle = False
            pending_sounds = ()
    return frames, False


def transition_action(source, start_state, end_state):
    """The action the loaded transition table keeps for two states: the lowest ID whose third metadata
    field is set (Babyz.exe 0x4d3fd8-0x4d4164)."""
    return min((action.id for action in source.actions.values()
                if (action.start_state, action.end_state) == (start_state, end_state) and action.metadata[2]),
               default=None)


# The high chair's page groups (babyz/feeding.md): prefix, action (None for a transition between the two states)
# and the script states it starts and ends in. BabyStateDroppedIntoChairTub pushes 435 (0x5c3f26-0x5c3f33),
# BabyStateHighchair 433 (0x5c556e-0x5c55a6) and BabyStateSuckleSprite 62 and 651 (0x58ae83, 0x58b65a-0x58b6e4).
# GetNearestActionForCorePose picks up a baby in script state 42 with action 442 (0x5943cb-0x5943d1).
CHAIR_GROUPS = (
    ("chair-drop-", 435, 6, 42), ("chair-sit-", 433, 42, 42), ("suckle-start-", None, 42, 16),
    ("suckle-a-", 62, 16, 16), ("suckle-b-", 651, 16, 16), ("suckle-end-", None, 16, 42),
    ("chair-lift-", 442, 42, 6),
)


def chair_frames(sources, master):
    """Every high chair group's frames as (prefix, start state, end state, [(frame, cue mask, scuffle, sounds)]),
    or nothing when one of them stops before its end."""
    groups = []
    for prefix, action_id, start, end in CHAIR_GROUPS:
        if action_id is None:
            action_id = transition_action(master, start, end)
        frames, complete = held_motion_prefix(action_id, sources, start_state=start, end_state=end, sounds=True)
        if not complete or not frames:
            return []
        groups.append((prefix, start, end, frames))
    return groups


def entry_animation(module: PeFile, executable: bytes, adopted_index: int, load_type: int,
                    *, pose_variant: int | None = None, include_held: bool = False, include_chair: bool = False) -> dict:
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
                    sounds = {}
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
                                # The Babble and LookAroundAtToys goals drawn after a landing push action 2, the
                                # core pose 0 action from state 3 (0x5944c0), behind the transition from state 3.
                                # The original draws its variant from ScriptRand, and the page shows the first.
                                rise, complete_rise = held_motion_prefix(transition_action(master, 3, 24), sources,
                                                                         start_state=3, end_state=24)
                                sit, complete_sit = held_motion_prefix(2, sources, start_state=24, end_state=24,
                                                                       variant=0)
                                if complete_rise and complete_sit:
                                    ids.extend(f"planner-{i}" for i in range(len(rise) + len(sit)))
                                    held.extend(rise + sit)
                            chair = chair_frames(sources, master) if include_chair else []
                            if chair and candidate.get("stateSixPickup"):
                                lift_state = chair[-1][1]
                                candidate["chairGroups"] = {}
                                for prefix, start, end, frames in chair:
                                    # A frame in script state 42 is picked up with action 442, one in state 6 or
                                    # 16 with action 17 (GetNearestActionForCorePose, 0x5943cb, 0x5944ad).
                                    pickup = chair[-1][0] if end == lift_state else candidate["stateSixPickup"]
                                    candidate["chairGroups"][prefix] = {"states": (start, end), "pickup": pickup}
                                    for index, (frame, mask, scuffle, sound) in enumerate(frames):
                                        if sound:
                                            sounds[len(held)] = sound
                                        ids.append(f"{prefix}{index}")
                                        held.append((frame, mask, scuffle))
                    if any(frame < 0 or frame >= ends[-1] for frame, _, _ in held):
                        raise AssetError("Held action references a missing skeletal frame")
                    candidate["heldFrames"] = [(frame, frame_pose(frame)[2]) for frame, _, _ in held]
                    candidate["heldIds"] = ids
                    candidate["heldCueMasks"] = [mask for _, mask, _ in held]
                    candidate["heldScuffles"] = [scuffle for _, _, scuffle in held]
                    candidate["heldSounds"] = [sounds.get(index, ()) for index in range(len(held))]
            candidates.append(candidate)
    if not candidates:
        raise AssetError(f"Missing baby entry action {action_id}")
    if pose_variant is not None and not 0 <= pose_variant < len(candidates):
        raise AssetError(f"Baby entry action {action_id} has no variant {pose_variant}")
    return {"adoptedIndex": adopted_index, "loadType": load_type, "childScript": child_name,
            "soundList": child_name + "SND", "headerSource": sources[-1][0], "startState": sources[-1][1].start_state,
            "action": action_id, "candidates": candidates}
