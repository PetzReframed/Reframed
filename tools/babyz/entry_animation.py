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
# A chance between two layered actions, as action 571 holds after its cue 0. The page draws no layer, so with `layered`
# it plays the frames around the block and neither layered action.
LAYERED_CHANCE_BLOCK = ("startBlockChance1", "playLayeredAction3", "endBlock0", "startBlockElse0", "playLayeredAction3",
                        "endBlock0")


def held_motion_prefix(action_id, sources, *, start_state=None, end_state=6, variant=None, sounds=False, cues=(0, 24),
                       layered=False):
    """Frames of an action's only script, or of its given variant, up to the first command the page does not
    play, and whether the script ended there in `end_state`. With `sounds`, a soundPlay command outside the
    scuffle block is played too, and each frame also carries the sound IDs listed before it. A cue of `cues` sets its
    bit on the next frame."""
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
            if tuple((item.command, item.arguments) for item in block) == HELD_SCUFFLE_BLOCK:
                scuffle = True
            elif not layered or tuple(item.command for item in block) != LAYERED_CHANCE_BLOCK:
                break
            cursor += len(block)
            continue
        cursor += 1
        if op.command == "endPos":
            return frames, action.end_state == end_state
        if op.command == "startPos":
            continue
        if op.command == "cueCode1" and len(op.arguments) == 1 and op.arguments[0] in cues:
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


def chair_frames(sources, master, rows=CHAIR_GROUPS, **options):
    """Every group's frames as (prefix, start state, end state, [(frame, cue mask, scuffle, sounds)]), the high chair's
    unless `rows` names others, or nothing when one of them stops before its end. A row's fifth item is the script of an
    action that has several, and `options` go to held_motion_prefix."""
    groups = []
    for prefix, action_id, start, end, *variant in rows:
        if action_id is None:
            action_id = transition_action(master, start, end)
        frames, complete = held_motion_prefix(action_id, sources, start_state=start, end_state=end, sounds=True,
                                              variant=variant[0] if variant else None, **options)
        if not complete or not frames:
            return []
        groups.append((prefix, start, end, frames))
    return groups


# Action 20, the landing, plays from the held state 6 to the sitting state 3. The crib's drop plays it too.
LANDING_STATES = (6, 3)
# The frames a landing's goal starts: the transition from state 3 to state 24, then action 2 in state 24.
PLANNER_STATES = (3, 24)
# The reach for a toy the hand offers (babyz/toys.md#reaching-for-the-toy). State 40 reaches with action 372 for a baby
# sitting in state 3 or 24 (VA 0x55df3e-0x55df6e), behind transition 371 from state 3, or behind 287 and 371 from state
# 24. After a fumble the next goal pushes its action behind transition 373 from the reach state 30.
REACH_GROUPS = (("reach-24-3-", None, 24, 3), ("reach-3-30-", None, 3, 30), ("reach-", 372, 30, 30),
                ("reach-30-3-", None, 30, 3))
# The crib's and sleep's page groups (babyz/sleep.md), in the order of CHAIR_GROUPS, with the script of action 2 and of
# action 483, which have several. BabyStateInCrib, BabyStateSleep and HandleSleepScripts push these actions directly or
# through the metascripts 566, 572 to 575, 577 and 628, whose first scripts play them (VA 0x5c7fff, 0x5649c3, 0x53e9c8).
CRIB_GROUPS = (
    ("crib-3-24-", None, 3, 24), ("crib-sit-", 2, 24, 24, 0), ("crib-24-3-", None, 24, 3), ("crib-yawn-", 493, 3, 3),
    ("crib-lie-back-", 568, 3, 23), ("crib-23-49-", None, 23, 49), ("crib-sleep-back-", 476, 49, 49),
    ("crib-stir-back-", 492, 49, 49), ("crib-49-23-", None, 49, 23), ("crib-wake-back-", 569, 23, 4),
    ("crib-4-3-", None, 4, 3), ("crib-lie-tummy-", 570, 3, 27), ("crib-27-50-", None, 27, 50),
    ("crib-sleep-tummy-", 485, 50, 50), ("crib-stir-tummy-", 486, 50, 50), ("crib-50-27-", None, 50, 27),
    ("crib-stretch-tummy-", 356, 27, 27), ("crib-crawl-tummy-", 483, 27, 27, 0), ("crib-wake-tummy-", 571, 27, 3),
    # The lifts out of the crib and off the floor: GetNearestActionForCorePose takes action 290 in script state 23, 49
    # or 51, 429 in state 27 or 50 and 18 in state 4 (VA 0x594337, 0x594381, 0x5943a6, case table at 0x59450a).
    ("crib-lift-back-", 290, 23, 6), ("crib-lift-tummy-", 429, 27, 6), ("crib-lift-sit-", 18, 4, 6),
    # A baby held asleep: 638 still, 669 moving from state 6 and 640 moving from state 62, the transitions between
    # states 6 and 62, and 641, which lands one put on the floor asleep. A held baby moved in state 6 while its shake
    # count runs plays 598 (VA 0x53b88a-0x53b951, 0x53c266).
    ("held-6-62-", None, 6, 62), ("held-asleep-still-", 638, 62, 62), ("held-asleep-moving-", 640, 62, 62),
    ("held-asleep-rise-", 669, 6, 62), ("held-62-6-", None, 62, 6), ("drop-asleep-", 641, 62, 50),
    ("held-shaken-", 598, 6, 6),
)
# The sleep actions carry cue 9, which HandleSleepCues tests (VA 0x53e8fc), besides cues 0 and 24.
SLEEP_CUES = (0, 9, 24)
# A frame of a crib group ending in one of these states is lifted with that lift, and any other with action 17.
CRIB_LIFTS = {4: "crib-lift-sit-", 23: "crib-lift-back-", 49: "crib-lift-back-", 27: "crib-lift-tummy-",
              50: "crib-lift-tummy-"}


# The spoon's bite in a high chair: PossiblyChompDownOnFood pushes action 443, then 464 (VA 0x5a003d-0x5a0062). 443
# plays from the seated state 42 back to it. 464 is a metascript of action 433, which the page already has.
SPOON_GROUPS = (("spoon-bite-", 443, 42, 42),)
# The actions the baby plays on its layer while it eats from the spoon: the bite (PushLayeredScript(343),
# VA 0x5a01e2), each chew (341) and the swallow (342) (BabySprite::HandleVocalization, VA 0x434107-0x434129).
LAYERED_ACTIONS = (("bite", 343), ("chew", 341), ("swallow", 342))


def layered_action(action_id, sources):
    """The frame count of an action's first variant and the slots of its soundPlay commands, each with the number of
    frames before it, or None when the variant holds any other command."""
    matches = [source for _, source in sources if action_id in source.actions]
    if len(matches) != 1 or not matches[0].actions[action_id].scripts:
        return None
    script = matches[0].scripts[matches[0].actions[action_id].scripts[0]]
    count, sounds = 0, []
    for op in script.instructions:
        if op.command in ("startPos", "endPos"):
            continue
        if (op.command == f"soundPlay{len(op.arguments)}" and op.arguments
                and all(type(slot) is int for slot in op.arguments)):
            sounds.append((count, op.arguments))
        elif op.command in ("frame", "sequence2"):
            try:
                count += len(motion_frames(replace(script, instructions=(op,))))
            except AssetError:
                return None
        else:
            return None
    return count, tuple(sounds)


def layered_actions(sources):
    """The spoon's layered actions by name, or nothing when one of them holds a command the page does not count."""
    found = {name: layered_action(action_id, sources) for name, action_id in LAYERED_ACTIONS}
    return found if all(found.values()) else {}


def entry_animation(module: PeFile, executable: bytes, adopted_index: int, load_type: int,
                    *, pose_variant: int | None = None, include_held: bool = False, include_chair: bool = False,
                    include_crib: bool = False, include_reach: bool = False) -> dict:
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
                            landing, complete_landing = held_motion_prefix(20, sources, start_state=LANDING_STATES[0],
                                                                           end_state=LANDING_STATES[1])
                            planner = False
                            if complete_landing:
                                ids.extend(f"landing-{i}" for i in range(len(landing)))
                                held.extend(landing)
                                # The Babble and LookAroundAtToys goals drawn after a landing push action 2, the
                                # core pose 0 action from state 3 (0x5944c0), behind the transition from state 3.
                                # The original draws its variant from ScriptRand, and the page shows the first.
                                rise_start, sitting = PLANNER_STATES
                                rise, complete_rise = held_motion_prefix(transition_action(master, rise_start, sitting),
                                                                         sources, start_state=rise_start,
                                                                         end_state=sitting)
                                sit, complete_sit = held_motion_prefix(2, sources, start_state=sitting,
                                                                       end_state=sitting, variant=0)
                                if complete_rise and complete_sit:
                                    planner = True
                                    ids.extend(f"planner-{i}" for i in range(len(rise) + len(sit)))
                                    held.extend(rise + sit)
                            chair = chair_frames(sources, master) if include_chair else []
                            # The spoon's bite and its layered actions join the chair only when all of them play.
                            spoon = chair_frames(sources, master, SPOON_GROUPS) if chair else []
                            layered = layered_actions(sources) if spoon else {}
                            if layered:
                                # The lift stays last: the loop below picks up a state 42 frame with it.
                                chair = chair[:-1] + spoon + chair[-1:]
                                candidate["layeredActions"] = layered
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
                            # The crib's and sleep's groups join only when all of them play, and the crib's drop
                            # plays the landing (babyz/sleep.md).
                            crib = (chair_frames(sources, master, CRIB_GROUPS, cues=SLEEP_CUES, layered=True)
                                    if include_crib and complete_landing and candidate.get("stateSixPickup") else [])
                            if crib:
                                candidate["cribGroups"] = {}
                                for prefix, start, end, frames in crib:
                                    pickup = CRIB_LIFTS.get(end, candidate["stateSixPickup"])
                                    candidate["cribGroups"][prefix] = {"states": (start, end), "pickup": pickup}
                                    for index, (frame, mask, scuffle, sound) in enumerate(frames):
                                        if sound:
                                            sounds[len(held)] = sound
                                        ids.append(f"{prefix}{index}")
                                        held.append((frame, mask, scuffle))
                            # The reach joins when every reach group plays and the frames of the landing's goal, which
                            # the reach starts from and a fumble returns to, are there. GetNearestActionForCorePose
                            # picks a baby up with action 17 in states 3, 24 and 30 (case table at VA 0x59450a). The
                            # crib's transition from state 24 to 3 is the same action, and a page that holds it plays
                            # that one.
                            rows = [row for row in REACH_GROUPS
                                    if row[0] != "reach-24-3-" or "crib-24-3-" not in candidate.get("cribGroups", {})]
                            reach = (chair_frames(sources, master, rows)
                                     if include_reach and planner and candidate.get("stateSixPickup") else [])
                            if reach:
                                candidate["reachGroups"] = {}
                                for prefix, start, end, frames in reach:
                                    candidate["reachGroups"][prefix] = {"states": (start, end),
                                                                        "pickup": candidate["stateSixPickup"]}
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
