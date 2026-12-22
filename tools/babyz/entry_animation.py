"""Resolve the stored action requested by the adopted-index branch of InitBabySprite."""

from bisect import bisect_right
from dataclasses import replace

from server.petz.assets import MAX_FRAME_TRACE, AssetError, PeFile
from server.petz.scp import Expression, ScpFile, command_table, motion_frames
from tools.babyz.base_pose import animation_layout, decode_baby_animation_group
from tools.babyz.room_inventory import sound_paths


HELD_SCUFFLE_BLOCK = (
    ("startBlockChance1", (50,)), ("soundPlay4", (2445, 2446, 2447, 2448)), ("endBlock0", ()),
    ("startBlockElse0", ()), ("soundPlay3", (2449, 2450, 2451)), ("endBlock0", ()),
)
# A chance between two layered actions, as action 571 holds after its cue 0. With `layered` the page plays the frames
# around the block. The slide landings also keep the order of the gesture and scuffle before the next frame.
LAYERED_CHANCE_BLOCK = ("startBlockChance1", "playLayeredAction3", "endBlock0", "startBlockElse0", "playLayeredAction3",
                        "endBlock0")


def held_motion_prefix(action_id, sources, *, start_state=None, end_state=6, variant=None, sounds=False, cues=(0, 24),
                       layered=False, aims=False, targets=False, gesture_layers=None):
    """Frames of an action's only script, or of its given variant, up to the first command the page does not
    play, and whether the script ended there in `end_state`. With `sounds`, a soundPlay command outside the
    scuffle block is played too, and each frame also carries the sound IDs listed before it. A cue of `cues` sets its
    bit on the next frame. With `aims` the script may also hold enableFudgeAim1 and disableFudgeAim1, which switch the
    aim of the fudgers of a type on and off (ScriptSprite::UpdateRequestedFudgerList, VA 0x4da20f) and draw nothing.
    With `targets` it may hold setFudgerTarget2 and playLayeredAction3 with fixed arguments. The return to holding
    the toy and the throw read their commands separately with frame_events. With `gesture_layers` the
    half-chance between actions 109 and 110 records its frame and order relative to a scuffle."""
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
            elif gesture_layers is not None and tuple(item.arguments for item in block) == (
                    (50,), (109, 1, 0), (), (), (110, 1, 0), ()):
                gesture_layers.setdefault(action_id, {})[len(frames)] = "after" if scuffle else "before"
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
        if aims and op.command in ("enableFudgeAim1", "disableFudgeAim1"):
            continue
        if (targets and op.command in ("setFudgerTarget2", "playLayeredAction3")
                and all(type(item) is int for item in op.arguments)):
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
# The empty-handed baby's later choices in state 25 (VA 0x5c7254-0x5c73e5). Action 438 plays in state 43.
# Metascript 631 plays the vocal metascript 630 and then 433 or, through 632, one of 438 and 436.
CHAIR_IDLE_GROUPS = (
    ("chair-436-0-", 436, 42, 42, 0), ("chair-436-1-", 436, 42, 42, 1), ("chair-436-2-", 436, 42, 42, 2),
    ("chair-42-43-", None, 42, 43), ("chair-438-0-", 438, 43, 43, 0), ("chair-438-1-", 438, 43, 43, 1),
    ("chair-43-42-", None, 43, 42),
)

# State 40 selects 460 to reach from a high chair and 462 for a successful grab (VA 0x55dfdc).
# The baby returns to sitting on a miss, or to the tray's hold in state 44 with the offered toy.
CHAIR_HANDOFF_GROUPS = (
    ("chair-42-46-", None, 42, 46), ("chair-460-", 460, 46, 46),
    ("chair-46-42-", None, 46, 42), ("chair-462-", 462, 46, 44),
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
# A successful grasp resets the reach and pushes action 374 (0x55e902-0x55e967). Its end state has its own
# transitions to sitting, the held toy's actions and another reach.
GRAB_GROUPS = (("grab-", 374, 30, 35), ("grab-35-3-", None, 35, 3), ("grab-35-7-", None, 35, 7),
               ("grab-35-9-", None, 35, 9), ("grab-35-30-", None, 35, 30))
# State 40 can also reach from state 2 or 4 (0x55df3e-0x55e042). Blocks use the first pair and
# the dance uses its transitions. Each group goes into the pose view once.
LOW_REACH_GROUPS = (("block-268-", 268, 22, 22), ("block-281-", 281, 22, 9))
LOW_REACH_TRANSITIONS = (("music-2-22-", None, 2, 22), ("music-22-2-", None, 22, 2))
CRAWL_REACH_GROUPS = (("reach-4-28-", None, 4, 28), ("reach-366-", 366, 28, 28),
                      ("reach-28-4-", None, 28, 4), ("reach-368-", 368, 28, 7))
# A second offer can arrive before the previous grab returns to a sitting pose.
REPEAT_REACH_TRANSITIONS = (("reach-7-35-", None, 7, 35), ("reach-9-35-", None, 9, 35),
                            ("reach-9-22-", None, 9, 22))
# The idle goal's metascript 10 plays action 11, then action 9, whose scripts look with actions 11 and 12 and sit the
# baby in state 24, 2 or 4 with action 2, 1 or 3, or crawl with action 15 (babyz/autonomous-play.md#metascripts). The
# page holds those sitting actions as groups, with the transitions BuildTransition takes between states 2, 3, 4 and 24
# and the lifts GetNearestActionForCorePose takes in states 2 and 4, actions 54 and 18 (case table at VA 0x59450a). A
# row that a crib group already plays is left out for it.
IDLE_GROUPS = (("idle-sit-", 2, 24, 24, 0), ("idle-3-2-", None, 3, 2), ("idle-2-", 1, 2, 2), ("idle-2-3-", None, 2, 3),
               ("idle-3-4-", None, 3, 4), ("idle-4-", 3, 4, 4), ("idle-4-3-", None, 4, 3), ("idle-2-4-", None, 2, 4),
               ("idle-4-2-", None, 4, 2), ("idle-lift-2-", 54, 2, 6), ("idle-lift-4-", 18, 4, 6))
# The metascripts the idle goal plays, and the commands of theirs the page runs (entry-playback.mjs runMetascript).
METASCRIPTS = (10, 9, 11, 12)
METASCRIPT_COMMANDS = ("cueCode1", "playAction2", "playActionStore2", "playActionRecall2", "startBlockLoop1",
                       "startBlockChance1", "startBlockElse0", "endBlock0", "lookAtUser0", "lookForward0",
                       "lookAtRandomPtEyes0", "lookAtRandomPt0", "lookAtUserEarCock0", "lookAtLocationEyes2",
                       "setFudgerTarget2", "setFudgerRate2", "playVocalAction2", "playLayeredVocalAction3",
                       "playLayeredAction3", "playTransitionToAction1")
# The entry's follow-up by entry action (InitBabySprite, VA 0x58606c-0x586189) and action 66, the vocal metascript the
# follow-ups play (babyz/autonomous-play.md#fresh-entry).
FOLLOW_UPS = {2: 73, 1: 696, 3: 697}
VOCAL_METASCRIPT = 66
# The actions a follow-up's second and third scripts play besides the sitting ones, a group for each of their scripts,
# and the transitions BuildTransition takes to them and back that the idle goal's and the reach's groups do not hold.
# Follow-ups 73 and 697 play action 46 in state 13 or action 390 in state 3, and follow-up 696 action 43 in state 10 or
# action 375 in state 29 (babyz/autonomous-play.md#fresh-entry).
FOLLOW_UP_46_390 = (("follow-46-0-", 46, 13, 13, 0), ("follow-46-1-", 46, 13, 13, 1), ("follow-390-0-", 390, 3, 3, 0),
                    ("follow-390-1-", 390, 3, 3, 1), ("follow-3-13-", None, 3, 13), ("follow-13-3-", None, 13, 3))
FOLLOW_UP_GROUPS = {73: FOLLOW_UP_46_390, 697: FOLLOW_UP_46_390,
                    696: (("follow-43-0-", 43, 10, 10, 0), ("follow-43-1-", 43, 10, 10, 1),
                          ("follow-375-0-", 375, 29, 29, 0), ("follow-2-10-", None, 2, 10),
                          ("follow-10-2-", None, 10, 2), ("follow-2-29-", None, 2, 29), ("follow-29-2-", None, 29, 2))}
# GetNearestActionForCorePose(1) lifts a baby in script state 10 or 29 with action 54, as in state 2, one in state 5
# with action 18, as in state 4 (case table at VA 0x59450a, VA 0x594337), and one in state 3 or 13 with action 17.
# The pick-up's states 17 to 21 and the swat's state 40 share state 4's case. The states 38, 39 and 52 of the reaction
# to clothes take action 54, as state 2 does, and action 17, as state 3 does. State 22 of the dance takes action 54, as
# state 2 does, and state 61 action 290, as state 23 does (VA 0x594381). The disco poses use the standing lift 502.
LIFT_STATES = {10: 2, 29: 2, 38: 2, 39: 2, 52: 3, 5: 4, 17: 4, 18: 4, 19: 4, 20: 4, 21: 4, 28: 4, 40: 4, 22: 2,
               53: 4, 55: 3, 61: 23, 64: 47, 65: 47, 66: 47}
# The idle goal's crawl (babyz/autonomous-play.md#the-crawl), on a page that asks for it: action 9's first script plays
# action 15 in state 5, whose three scripts switch the aim of the fudgers of type 0 on (enableFudgeAim1) and show their
# frames, the first two the same ones, and BuildTransition takes the baby from state 4 to 5 and back with actions 14
# and 16.
CRAWL_GROUPS = (("idle-4-5-", None, 4, 5), ("idle-crawl-0-", 15, 5, 5, 0), ("idle-crawl-2-", 15, 5, 5, 2),
                ("idle-5-4-", None, 5, 4))
CRAWL_ACTION = 15
CRAWL_SCRIPTS = ("idle-crawl-0-", "idle-crawl-0-", "idle-crawl-2-")
# The spins in place (babyz/autonomous-play.md#turning-in-place): BabyStateSpinOnAFoot pushes action 363 for a turn
# above the aim and action 364 otherwise (VA 0x563655), both in state 4. A page that holds the crawl holds them too.
SPIN_STATE = 4
SPIN_GROUPS = {363: "spin-363-", 364: "spin-364-"}
# The walk toward a toy (babyz/autonomous-play.md#walking-toward-a-toy): BabyStatePerformLocomote pushes action 432
# (VA 0x561687), which plays in state 26. BuildTransition reaches that state through state 23, from state 3 with action
# 377 and from state 4 with action 284, and leaves it through state 23 to state 4 with actions 337 and 282. Each script
# of action 432 switches the rotation's aim on and off between its frames, as a spin's does. A page that holds the
# spins holds these groups too.
WALK_ACTION = 432
WALK_STATE = 26
WALK_GROUPS = (("walk-3-23-", None, 3, 23), ("walk-4-23-", None, 4, 23), ("walk-23-26-", None, 23, 26),
               ("walk-26-23-", None, 26, 23), ("walk-23-4-", None, 23, 4))
# GetNearestActionForCorePose lifts a baby in script state 23 or 26 with action 290, the crib's lift from state 23
# (VA 0x594381, case table at 0x59450a).
WALK_LIFT = "crib-lift-back-"
# BabyStateSlideDownSlide plays 610 from the ledge's sitting pose through the transition to 60.
# It ends in state 3 or 23, which needs the walk's way back to sitting and the crib's lift.
SLIDE_GROUPS = (("slide-3-60-", None, 3, 60), ("slide-down-", 610, 60, 60),
                ("slide-sit-", 611, 60, 3), ("slide-back-", 612, 60, 23))
# The pick-up (babyz/toys.md#playing-with-the-toy): BabyStatePickUpSprite pushes one of five actions by the angle from
# the baby to the toy (VA 0x55c443), each from state 4 to a state of its own, from which BuildTransition takes the
# baby back to state 4. Their scripts carry cue 2 before the hands close, cue 0 after it and cue 3 where the toy must
# be in the hand. A page that holds the walk holds these groups too.
PICK_ACTIONS = {247: "pick-247-", 250: "pick-250-", 253: "pick-253-", 256: "pick-256-", 259: "pick-259-"}
PICK_STATE = 4
PICK_CUES = (0, 2, 3, 24)
# The swat (babyz/toys.md#playing-with-the-toy): BabyStateSwatSprite pushes action 422 and then 421 or 422 again
# (VA 0x55f9d6), both in state 40, which BuildTransition reaches from state 4 with action 420 and leaves with 423.
# Action 422 carries cue 6 where the hand comes down and, before its second frame, a block that plays a layered action
# at a chance.
SWAT_ACTION = 422
SWAT_AGAIN = 421
SWAT_STATE = 40
SWAT_CUE = 6
SWAT_GROUPS = (("swat-4-40-", None, 4, SWAT_STATE), ("swat-421-", SWAT_AGAIN, SWAT_STATE, SWAT_STATE),
               ("swat-40-4-", None, SWAT_STATE, 4))
SWAT_BLOCK = ("startBlockChance1", "playLayeredAction3", "endBlock0")
# The play with a toy in the hands and the drop that ends it (babyz/toys.md#playing-with-the-toy). BuildTransition
# takes the baby from each end state of the pick-up to state 7, in which it sits with the toy, and on to the states of
# the actions that plan 27's metascripts play: action 36 in state 9, 56 in state 12, 58 in state 14, 262 in state 7 and
# 591 in state 59. Action 602 plays from state 14 to state 2 and lets the toy go at its cue 3.
# BabyStateThrowSpriteAtSprite pushes action 392, from state 9 to state 2, which throws the toy at its cue 3, and then
# action 1 (VA 0x55f363-0x55f380, babyz/toys.md#throwing-the-toy). BabyStateDropSprite pushes one of five actions
# (VA 0x55db47), three from state 9 to state 2 and two from state 7 to state 4, each with cue 3 where the baby lets go,
# and two with cue 2 and cue 6 before it. Transitions 587 and 291 take a baby that lost its toy from states 7 and 9 to
# the states of its next action. Transition 592 aims the head on the way back from action 591. A page that holds
# the pick-up holds these groups too.
HOLD_STATE = 7
HOLD_CUES = (0, 2, 3, 6, 24)
HOLD_ACTIONS = {36: "hold-36-", 56: "hold-56-", 58: "hold-58-", 262: "hold-262-", 591: "hold-591-", 602: "hold-602-",
                392: "hold-392-"}
HOLD_STATES = {36: (9, 9), 56: (12, 12), 58: (14, 14), 262: (7, 7), 591: (59, 59), 602: (14, 2), 392: (9, 2)}
HOLD_TRANSITIONS = ((7, 9), (9, 7), (9, 12), (12, 9), (9, 14), (14, 9), (7, 59), (59, 7), (7, 4), (9, 2))
DROP_ACTIONS = {69: "drop-69-", 37: "drop-37-", 263: "drop-263-", 588: "drop-588-", 589: "drop-589-"}
DROP_STATES = {69: (9, 2), 37: (9, 2), 263: (9, 2), 588: (7, 4), 589: (7, 4)}
DROP_CUE = 3
# Plan 27 plays metascript 53 for a toy smaller than size 75 and 289 otherwise (VA 0x54b145-0x54b172). They play
# actions 52, 288 and 670, metascripts themselves, whose scripts push layered vocal actions 109 and 111. Plan 41 plays
# metascript 65 after a throw at the cursor (VA 0x5792b1-0x5792bb), which plays metascript 114, whose fudgers aim the
# eyelids, action 2 and the vocal metascript the follow-ups hold (VOCAL_METASCRIPT).
HOLD_METASCRIPTS = (53, 289, 52, 288, 670, 65, 114)
HOLD_VOCAL = (109, 111)
# PlayBlocks chooses the action by the row of a six-block tower. Both tables skip one ID
# (Babyz.exe 0x5be6a5 and 0x5beea5). Action 281 takes a block offered by the hand.
BLOCK_PICKS = (552, 553, 554, 556, 557, 558)
BLOCK_DROPS = (559, 560, 561, 563, 564, 565)
BLOCK_METASCRIPTS = (618, 619, 620)
# The baby's voice (babyz/autonomous-play.md#the-babys-voice). Each script of a vocal action plays one recording on the
# baby's layer: actions 22 to 26, 111 and 112, which GetAGenericBabySound, GetACuriousSound, GetAGiggle,
# ReactToVoiceInterpretation, RequestBabyVocalization and action 66 name (VA 0x43582f, 0x43584c, 0x435869, 0x59a088,
# 0x434d05), the babble's actions, which MapPhonemeToScript gives a word of one phoneme at tone 5, phoneme by
# phoneme (jump table at VA 0x4362cc), and the crying sounds 105, 106 and 107 that HandleCrying sets (VA 0x52f27c,
# 0x52f2e3, 0x52f358, 0x52f3cb, babyz/autonomous-play.md#a-crying-babys-voice).
BABBLE_ACTIONS = (27, 120, 28, 29, 126, 132, 30, 138, 33, 144, 150, 156, 31, 162, 168, 174, 180, 186, 192, 198, 204, 210)
# MapPhonemeToScript (0x4358be, table at 0x4362cc). Each row holds a nonfinal syllable and
# the final syllable in tones 0 through 4. Tone 5 already plays through BABBLE_ACTIONS.
PHONEME_ACTIONS = (
    (74, 75, 76, 78, 77, 215), (124, 121, 122, 119, 123, 221), (79, 80, 81, 83, 82, 216),
    (84, 86, 87, 85, 88, 217), (130, 127, 128, 125, 129, 222), (136, 133, 134, 131, 135, 223),
    (92, 90, 91, 89, 93, 218), (142, 139, 140, 137, 141, 224), (96, 95, 97, 94, 98, 219),
    (148, 145, 146, 143, 147, 225), (154, 151, 152, 149, 153, 226), (160, 157, 158, 155, 159, 227),
    (103, 100, 101, 99, 102, 220), (166, 163, 164, 161, 165, 228), (172, 169, 170, 167, 171, 229),
    (178, 175, 176, 173, 177, 230), (184, 181, 182, 179, 183, 231), (190, 187, 188, 185, 189, 232),
    (196, 193, 194, 191, 195, 233), (202, 199, 200, 197, 201, 234), (208, 205, 206, 203, 207, 235),
    (214, 211, 212, 209, 213, 236),
)
# AdjustVocalization uses 117 for a word with zero strength during teaching (0x434c10).
SPEECH_ACTIONS = (117, *(action for row in PHONEME_ACTIONS for action in row))
CRY_ACTIONS = (105, 106, 107)
VOCAL_ACTIONS = (22, 23, 24, 25, 26, 111, 112, *BABBLE_ACTIONS, *CRY_ACTIONS)
# The burp, the hiccup and the two yawns, sound types 2, 9, 3 and 15 of RequestBabyVocalization, that
# HandleBlinkingHiccupingBurping asks for (VA 0x434d05, 0x5d87ae,
# babyz/live-drawing.md#the-yawn-the-burp-and-the-hiccups). They lie in the master's scripts, and each script of the
# burp plays one of four recordings.
BLINK_ACTIONS = (350, 353, 481, 482)
# The poop (babyz/autonomous-play.md#poop-on-the-pages). BabyPlanPoop plays metascript 360 in step 4 for a baby offered
# no sprite, 661 in step 8 and 362 in step 12 (VA 0x572a78, 0x572d33, 0x572f6f). Besides the sitting actions, action
# 13, which only aims fudgers, and action 46 of the follow-ups, they play actions 645, 662, 642 and 64 and transition
# 287 from state 24 to state 3, and they push the vocal actions 21 and 109 and action 361 on the baby's layer. Actions
# 645 and 662 show the same frames in state 3, and both scripts of 642 the same frames in state 2, each with its own
# commands between them. Each of these layered actions plays one recording, as a vocal action does.
POOP_METASCRIPTS = (360, 661, 362, 13)
POOP_GROUPS = (("poop-sit-", (645, 662), 3), ("poop-642-", (642,), 2), ("poop-64-", (64,), 13))
POOP_TRANSITION = 287
POOP_LAYERED = (21, 109, 361)
# BabyStateLocomote pushes 695 before a move in a dirty diaper (VA 0x561293). It plays action 644 and sits
# with action 2, first after vocal metascript 630 and then up to twice after 104. The voice already holds 112.
FUSS_METASCRIPTS = (695, 630, 104)
# The cry (babyz/autonomous-play.md#crying-on-the-pages). BabyPlanCry plays metascript 358 through PlayScript3, action
# 390 or 391 while the crying sound is 105 or 107, and metascript 347 for an offered sprite (VA 0x56a04d,
# 0x56a21b-0x56a245, 0x56a35a). Metascript 358 plays action 2 and, in its third script, action 691 from state 3 to 71
# and action 692 in state 71, and metascript 347 actions 280 and 285 in state 3. Their metascripts 12, 50 and 348 only
# aim fudgers. Each row gives an action, its states and the group of each of its scripts: the first two scripts of
# action 280 show the same frames, and so do its third and fourth. BuildTransition takes the baby from state 71 back
# to 3 with the transition of CRY_TRANSITION. Action 390's groups join where the follow-up's do not hold them. With
# action 347 the plan asks for sound type PickFrom4(6, 21, 1, 8) (VA 0x56a08a), the vocal actions 108, 112, 118 and
# 109 (RequestBabyVocalization, VA 0x434d05), of which 112 is the baby's voice already.
CRY_METASCRIPTS = (358, 347, 50, 348)
# Investigation watches the toy through 49 or 51. Both reuse the cry's 50 and the idle pose's 3.
INVESTIGATE_METASCRIPTS = (49, 51)
CRY_GROUPS = ((691, 3, 71, ("cry-691-",)), (692, 71, 71, ("cry-692-",)), (391, 3, 3, ("cry-391-",)),
              (280, 3, 3, ("cry-280-0-", "cry-280-0-", "cry-280-2-", "cry-280-2-", "cry-280-4-")),
              (285, 3, 3, ("cry-285-",)))
CRY_SOBS = (390, 3, 3, ("cry-390-0-", "cry-390-1-"))
CRY_TRANSITION = ("cry-71-3-", 71, 3)
# The reaction to clothes (babyz/clothing.md#the-reaction-on-the-pages). BabyPlanReactToClothing plays metascript 479
# and, in front of the mirror, 480 (VA 0x57423d, 0x574865). Besides the sitting actions 1 and 2 and the cry's action
# 285 they play action 525 in state 52 and actions 417 and 413 in states 39 and 38, which BuildTransition reaches from
# state 3 and from state 2 and leaves the same way.
CLOTHES_METASCRIPTS = (479, 480)
SITTING_52 = (("clothes-3-52-", None, 3, 52), ("clothes-525-", 525, 52, 52), ("clothes-52-3-", None, 52, 3))
CLOTHES_GROUPS = (*SITTING_52,
                  ("clothes-2-39-", None, 2, 39), ("clothes-417-", 417, 39, 39), ("clothes-39-2-", None, 39, 2),
                  ("clothes-2-38-", None, 2, 38), ("clothes-413-", 413, 38, 38), ("clothes-38-2-", None, 38, 2))
# FaceToFace greets a new playmate with 664 or 665 (0x530b61-0x530bc9) and a familiar one
# with 667 or 668 (0x531574). Both pairs use vocal metascript 666 for an unhappy greeting.
# Music and the entry already prepare 43, 46, 60, 64, 375 and 66.
# The cry supplies 391 and voices 108 and 118, the clothes the transitions to states 38 and 39.
GREETING_GROUPS = (
    ("greet-3-34-", None, 3, 34), ("greet-403-", 403, 34, 34), ("greet-34-3-", None, 34, 3),
    ("greet-3-36-", None, 3, 36), ("greet-407-", 407, 36, 36), ("greet-36-3-", None, 36, 3),
    ("greet-414-", 414, 38, 38), ("greet-418-", 418, 39, 39), ("greet-531-0-", 531, 2, 2, 0),
    ("greet-531-1-", 531, 2, 2, 1), ("greet-534-", 534, 3, 3),
)
# State 37 reacts to a turn of the page with 675 or 401 (0x5bcdb4). The last script of 675 plays
# action 504, which shares the sitting pose and transitions of action 525.
BOOK_METASCRIPTS = (401, 675, 676)
BOOK_GROUPS = (("book-504-0-", 504, 52, 52, 0), ("book-504-1-", 504, 52, 52, 1))
CRY_REQUESTS = (108, 118, 109)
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
# The changing table and the tummy wake-up share both scripts of 483. Keep the original group IDs.
TUMMY_CRAWL_ALT = ("table-483-1-", 483, 27, 27, 1)
# The sleep actions carry cue 9, which HandleSleepCues tests (VA 0x53e8fc), besides cues 0 and 24.
SLEEP_CUES = (0, 9, 24)
# RequestBabyVocalization maps the two breaths at cue 9 to these sound-only actions (0x434e7d, 0x434e8c).
SNORE_ACTIONS = (616, 617)
# A frame of a crib group ending in one of these states is lifted with that lift, and any other with action 17.
CRIB_LIFTS = {4: "crib-lift-sit-", 23: "crib-lift-back-", 49: "crib-lift-back-", 27: "crib-lift-tummy-",
              50: "crib-lift-tummy-"}
# The Clothes Closet's changing table (babyz/clothing.md#the-changing-table), in the order of CHAIR_GROUPS:
# BabyStateDroppedOntoTableCouch pushes the ledge's action 431, from the held state 6 to state 27, and
# BabyStateChangingTable pushes 356 on entry, then 582, 356 or 428, and 441 as the diaper comes off or goes on
# (VA 0x5c4a7b, 0x5c4a8e-0x5c4aeb, 0x5c4c71). Action 582 plays in state 58 behind the transitions from state 27 and back,
# and has three scripts. GetNearestActionForCorePose lifts a baby in state 27 or 58 with action 429 (VA 0x5942ad). A row
# that a crib group already plays is left out for it.
TABLE_GROUPS = (
    ("table-drop-", 431, 6, 27), ("table-stretch-", 356, 27, 27), ("table-428-", 428, 27, 27),
    ("table-441-", 441, 27, 27), ("table-27-58-", None, 27, 58), ("table-582-0-", 582, 58, 58, 0),
    ("table-582-1-", 582, 58, 58, 1), ("table-582-2-", 582, 58, 58, 2), ("table-58-27-", None, 58, 27),
    ("table-lift-", 429, 27, 6),
)
# The cry of a baby that wants off the changing table (babyz/clothing.md#the-cry-on-the-changing-table).
# BabyStateChangingTable plays metascript 633 then (VA 0x5c4f33-0x5c4f96). Each of its nine scripts plays metascript
# 630, which pushes the vocal action 112 or 113 on the baby's layer, then one action: 356, 428, 441 or 582 of the
# table, 483, whose two scripts the crib also plays, or 425 or 427 in state 41, which BuildTransition reaches from
# state 27 with action 424 and leaves with 426. GetNearestActionForCorePose lifts a baby in state 41 as in state 27, with
# action 429 (case table at VA 0x59450a).
# A baby scrubbed on the changing table can also ask for vocal metascript 66 before action 428, 427, 441
# or 582 (VA 0x5c4ed6). The table and its cry already supply those actions and their transitions.
TABLE_SCRUB_METASCRIPTS = (634, VOCAL_METASCRIPT)
TABLE_CRY_METASCRIPTS = (633, 630)
TABLE_CRY_VOCAL = (113,)
TABLE_CRY_GROUPS = (
    ("table-27-41-", None, 27, 41), ("table-425-", 425, 41, 41), ("table-427-0-", 427, 41, 41, 0),
    ("table-427-1-", 427, 41, 41, 1), ("table-41-27-", None, 41, 27), ("table-483-0-", 483, 27, 27, 0),
    TUMMY_CRAWL_ALT,
)
# The Clothes Closet's tub (babyz/clothing.md#the-bath-on-the-pages), in the order of CHAIR_GROUPS.
# BabyStateDroppedIntoChairTub pushes action 435 from the held state 6 to state 42 in a tub as in a high chair
# (VA 0x5c3f26-0x5c3f33). BabyStateBathtub pushes action 499, of five scripts in state 3, as it starts, and then
# metascript 500 or 629 at each completed action (VA 0x5c91cc-0x5c91d9, 0x5c9ff7-0x5ca009). Those play 499, action 2,
# the idle goal's metascripts 11 and 12, the vocal metascript 630, 294, of four scripts in state 25, and 535, of two
# scripts in state 3. BuildTransition reaches them with action 498 from state 42 to 3, 286 and 287 between states 3 and
# 24, and 293 and 295 between states 3 and 25. GetNearestActionForCorePose lifts a baby in state 42 with action 442 and
# one in state 3, 24 or 25 with action 17 (VA 0x5943cb-0x5943d1, case table at VA 0x59450a). A row that a group of the
# crib, the high chair or the reach already plays is left out for it. Action 499 carries cues 6 and 7, at which the tub
# splashes and the baby drifts in the water (VA 0x5c94fc-0x5c9663), besides cues 0 and 24.
BATH_METASCRIPTS = (500, 629)
# At a completed action a scrubbed baby plays metascript 501 (VA 0x5c9bb9-0x5c9c0e). Each of its scripts looks at the
# player, sends cue 7, plays action 66, whose two scripts push the vocal actions 23 and 24, up to once and then action
# 64 or 46 in state 13.
BATH_SCRUB_METASCRIPTS = (501, 66)
BATH_CUES = (0, 6, 7, 24)
BATH_GROUPS = (
    ("bath-drop-", 435, 6, 42), ("bath-42-3-", None, 42, 3), *((f"bath-499-{i}-", 499, 3, 3, i) for i in range(5)),
    ("bath-3-24-", None, 3, 24), ("bath-24-3-", None, 24, 3), ("bath-3-25-", None, 3, 25),
    *((f"bath-294-{i}-", 294, 25, 25, i) for i in range(4)), ("bath-25-3-", None, 25, 3),
    *((f"bath-535-{i}-", 535, 3, 3, i) for i in range(2)), ("bath-lift-", 442, 42, 6),
)


# BabyStateSitOnCouch uses the sitting and looking scripts 577 and 578, 635 for a tickle, 628 and 630 to cry.
# Their actions 46, 64 and 390 already play on the floor. The bath also uses 294 and 535 and the transitions
# between states 3 and 25, so the house can use its groups (babyz/rooms.md#the-family-room-couch).
PILLOW_METASCRIPTS = (577, 578)
COUCH_METASCRIPTS = (*PILLOW_METASCRIPTS, 628, 630, 635, 66)
REQUEST_GROUPS = tuple(row for row in BATH_GROUPS if row[1] == 294 or row[0] in ("bath-3-25-", "bath-25-3-"))
COUCH_GROUPS = (*REQUEST_GROUPS, *(row for row in BATH_GROUPS if row[1] == 535))


# The spoon's bite in a high chair: PossiblyChompDownOnFood pushes action 443, then 464 (VA 0x5a003d-0x5a0062). 443
# plays from the seated state 42 back to it. 464 is a metascript of action 433, which the page already has.
SPOON_GROUPS = (("spoon-bite-", 443, 42, 42),)
# In the chair a full baby can refuse food with metascript 463. Its first two scripts play action 444,
# which has five scripts including two pairs that share frames (VA 0x59f688-0x59f77f).
REFUSAL_GROUPS = tuple((f"chair-444-{i}-", 444, 42, 42, i) for i in range(5))
# The actions the baby plays on its layer while it eats from the spoon: the bite (PushLayeredScript(343),
# VA 0x5a01e2), each chew (341) and the swallow (342) (BabySprite::HandleVocalization, VA 0x434107-0x434129).
LAYERED_ACTIONS = (("bite", 343), ("chew", 341), ("swallow", 342))
# A bite of a treat from the hand pushes action 344 on the layer in place of 343 (PushLayeredScript(344),
# VA 0x5a0311, babyz/feeding.md#a-treat-from-the-hand).
HAND_BITE = ("hand-bite", 344)
# The tickle (babyz/autonomous-play.md#tickling): BabyStateTickling pushes action 686 for a touch in the region of the
# head's ball 63, 683 for one in that of the diaper's balls and 689 for one in that of the feet's balls 59 and 60
# (VA 0x5cdb47-0x5cdbd7, WhichRegionBeingPet at VA 0x5ce90d), each in a state of its own, which
# BuildTransition reaches from the sitting state 3 and leaves for it. Each action's script shows its first frame, cue 24
# and the rest. The general response uses the sitting pose or a gesture (VA 0x5cdbe3-0x5cdc7a). Music supplies
# actions 43 and 60 in state 10 for pose 1. The follow-up and poop supply 46 and 64 in state 13 for pose 2.
# The giggles use the layered actions 21, 22, 24 and 26.
TICKLE_ACTIONS = {686: 69, 683: 67, 689: 70}
TICKLE_GIGGLES = (21, 22, 24, 26)
# The reaction to music (babyz/autonomous-play.md#reacting-to-music). BabyPlanDanceSingOrListen plays metascript 382,
# the dance, and 387, the listening, or 65 for a crying baby (VA 0x56ac78, 0x56b408). 382 plays 378 or 381, each of
# whose scripts plays one move again and again with 380, which looks about, and 12 or 13. The moves are actions 43, 60,
# 600, 46, 64, 603, 375 and 614 and the transitions of MUSIC_MOVES, before each of which BuildTransition takes the baby
# into its start state. 387 and 65 sit with actions 3 and 2, and 65 plays the vocal metascript 66 and action 114, which
# aims fudgers as 12 and 13 do. Besides the groups of the sitting actions, the follow-ups, the poop, the crawl and the
# bath, the page needs action 60 in state 10, 600 in state 2, 603 in state 3 and 614 in state 61, the transitions from
# states 2, 3, 3 and 23 to states 22, 16, 55 and 61 and back, and the groups of follow-up 696, which play actions 43 and
# 375 and the transitions between state 2 and states 10 and 29. Transition 267, from state 2 to 22, carries cue 7,
# which the page reads only in the tub (entry-playback.mjs bathCues). The plan asks for the vocal actions 23, 24, 25,
# 109 and 111, which the voice and the poop hold, and for action 379 (RequestBabyVocalization, VA 0x434cc7). The play
# at the Floor Piano, BabyStatePlayMusic, plays metascript 536 for a baby at development stage 0 (VA 0x605977), which
# sits with action 3 as 387 does (babyz/autonomous-play.md#playing-music).
MUSIC_METASCRIPTS = (382, 378, 381, 380, 387, 65, 114, 536)
MUSIC_CUES = (0, 7, 24)
MUSIC_GROUPS = (
    ("music-60-", 60, 10, 10), *((f"music-600-{i}-", 600, 2, 2, i) for i in range(4)),
    *((f"music-603-{i}-", 603, 3, 3, i) for i in range(2)), *LOW_REACH_TRANSITIONS,
    ("music-3-16-", None, 3, 16), ("music-16-3-", None, 16, 3),
    ("music-3-55-", None, 3, 55), ("music-55-3-", None, 55, 3), ("music-23-61-", None, 23, 61),
    *((f"music-614-{i}-", 614, 61, 61, i) for i in range(2)), ("music-61-23-", None, 61, 23),
)
MUSIC_FOLLOW_UP = 696
MUSIC_MOVES = {16: "idle-5-4-", 44: "follow-10-2-", 47: "follow-13-3-", 63: "music-16-3-", 269: "music-22-2-",
               295: "bath-25-3-", 370: "follow-29-2-", 543: "music-55-3-"}
MUSIC_VOCAL = (379,)
# The alternate dance in BabyPlanDanceSingOrListen (0x56ab03) reaches its three poses from standing.
DISCO_TRANSITIONS = ((653, 47, 64), (654, 64, 47), (656, 64, 65), (658, 65, 66), (660, 66, 47))
DISCO_MOVES = ((655, 64, 64), (657, 65, 65), (659, 66, 66))
# State 39 plays actions in state 53 once the baby knows how to hit a key.
PIANO_ACTIONS = (505, 516, 517, 518)
PIANO_METASCRIPTS = (545, 546, 547, 548)
DRUM_METASCRIPTS = (537, 540, 544, 546, 547)
# The baby's animation layers (babyz/live-drawing.md#the-layers). BabySprite::SetAnimLayer keeps the script a layer
# type asks for in one of two tokens: types 0 to 6 belong to the brows, which play on layered slot 2, and types 7 to
# 18 to the mouth, on slot 1 (VA 0x404692, its index bytes at 0x4047e8, the slots at VA 0x5852e7 and 0x585396).
# BabySprite::GetBabyLayerScript gives a type its intro, its loop and its outro, the same script three times for a
# type of one script (VA 0x404801). InitBabySprite starts the mouth on type 11 and the brows on type 2
# (VA 0x5852ce-0x5852ec, 0x58537d-0x58539b). The pages ask for the open mouth 18 and the brows 3 for offered food
# (PossiblyOpenMouthForFood, VA 0x59fa3a-0x59fa68), for the mouth 17 of the bite (PossiblyChompDownOnFood, VA 0x5a0197)
# and the mouth 11 that shuts it (HandleVocalization, VA 0x434137), and for the types of what the baby feels
# (GetLayersForFacialExpression, VA 0x52e652, babyz/live-drawing.md#the-emotions), which are all of them but 18 and 17.
FACE_LAYERS = {
    "mouth": {"slot": 1, "rest": 11, "types": {
        7: (311, 313, 312), 8: (314, 315, 316), 9: (237, 296, 307), 10: (308, 309, 310), 11: (264, 264, 264),
        12: (317, 318, 319), 13: (306, 238, 239), 14: (329, 330, 331), 15: (241, 242, 243), 16: (332, 333, 334),
        17: (345, 345, 345), 18: (338, 339, 340)}},
    "brows": {"slot": 2, "rest": 2, "types": {
        0: (297, 299, 298), 1: (320, 321, 322), 2: (244, 245, 246), 3: (323, 324, 325), 4: (300, 301, 302),
        5: (303, 304, 305), 6: (326, 327, 328)}},
}


def layered_action(action_id, sources):
    """All scripts of an action on the baby's layer, or None if a script cannot be counted. A child's definition
    replaces the master's (LoadScripts, VA 0x4d3674-0x4d371a)."""
    matches = [source for _, source in sources if action_id in source.actions]
    if not matches or not matches[-1].actions[action_id].scripts:
        return None
    source = matches[-1]
    scripts = [script_layer(source.scripts[offset]) for offset in source.actions[action_id].scripts]
    return None if None in scripts else scripts


def script_layer(script):
    """The frame count of a script on the baby's layer and its soundPlay slots with the frame count before each."""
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
    """The spoon's layered actions by name, or nothing when one of them holds a command the page does not count, and
    with them the bite from the hand when the scripts hold it."""
    found = {name: layered_action(action_id, sources) for name, action_id in LAYERED_ACTIONS}
    if not all(found.values()):
        return {}
    name, action_id = HAND_BITE
    hand = layered_action(action_id, sources)
    return {**found, name: hand} if hand else found


def vocal_actions(sources, actions=VOCAL_ACTIONS):
    """Each vocal action's scripts by action ID, or nothing if one of the actions cannot be played."""
    found = {str(action_id): layered_action(action_id, sources) for action_id in actions}
    return found if all(found.values()) else {}


def add_gesture_layers(sources, candidate, name, rows, layers):
    """Keep the 109/110 choice at its script frame when both gestures play."""
    gestures = vocal_actions(sources, (109, 110)) if layers else {}
    if gestures:
        candidate["vocalActions"].update(gestures)
        candidate["scripts"][name] = {f"{prefix}{at}": order for prefix, action, *_ in rows
                                      for at, order in layers.get(action, {}).items()}


def layer_poses(script, slot):
    """The frame a script on layered slot `slot` is measured from and the frames it shows there, as (reference,
    frames), or None for a script with a command that is not followed. ScriptSprite::PushLayeredAction puts
    setLayeredBaseFrame2(-1, slot) before the script it pushes (VA 0x4d8afb-0x4d8b16), and PopScript gives that
    command's slot the frame it names or, for -1, the next frame the slot's stack holds (VA 0x4e48b1-0x4e4b07). So the
    reference is the script's first frame unless the script names another before it, and 0 for a script without a
    frame."""
    reference, frames = None, []
    for op in script.instructions:
        if op.command in ("startPos", "endPos"):
            continue
        if (op.command == f"soundPlay{len(op.arguments)}" and op.arguments
                and all(type(sound) is int for sound in op.arguments)):
            continue
        if op.command == "setLayeredBaseFrame2":
            if frames or len(op.arguments) != 2 or any(type(value) is not int for value in op.arguments):
                return None
            base, target = op.arguments
            # The command's slot -1 is the slot whose script holds it.
            if target not in (-1, slot) or base < -1:
                return None
            reference = None if base == -1 else base
        elif op.command in ("frame", "sequence2"):
            try:
                frames += motion_frames(replace(script, instructions=(op,)))
            except AssetError:
                return None
        else:
            return None
    if reference is None:
        reference = frames[0] if frames else 0
    return reference, tuple(frames)


def _layer_scripts(action_id, sources, slot):
    """Each script of an action as layer_poses gives it, or None when the action is missing or one of its scripts is
    not followed. A child's definition replaces the master's, as for layered_action."""
    matches = [source for _, source in sources if action_id in source.actions]
    if not matches:
        return None
    source = matches[-1]
    poses = [layer_poses(source.scripts[offset], slot) for offset in source.actions[action_id].scripts]
    return None if not poses or None in poses else poses


def add_child_voice(candidate, sources, shared_slots=()):
    """Keep the sounds and layer of each vocal action the stock house can already play.
    A child can change the number of scripts, the frames and the sound list independently."""
    tag = sources[-1][0]
    voices = {**candidate.get("chairVocal", {}), **candidate.get("vocalActions", {})}
    for name, base in voices.items():
        action = int(name)
        scripts = layered_action(action, sources)
        poses = _layer_scripts(action, sources, 0)
        if not scripts or not poses:
            continue
        # Most CR words are identical to CU. Leave a group shared only when every
        # script, layer frame and recording matches, including the slot order.
        if (scripts == base and poses == candidate["layerPoses"].get(name) and
                all(s in shared_slots for _, sounds in scripts for _, slots in sounds for s in slots)):
            continue
        key = f"{tag}-{name}"
        candidate.setdefault("otherVoices", {})[key] = scripts
        candidate["layerPoses"][key] = poses


def layered_poses(sources, names):
    """The frames each script of the layered groups `names` shows, as layer_poses gives them. A group is named as the
    pose view names it: by LAYERED_ACTIONS and HAND_BITE, or by its action ID. Nothing when a script of one of them
    is not followed."""
    named = dict((*LAYERED_ACTIONS, HAND_BITE))
    # The hand flex plays on slot 3, the chews, swallow and voice on slot 0. The bites on slot 4 hold no frame.
    found = {}
    for name in names:
        action = named[name] if name in named else int(name)
        found[name] = _layer_scripts(action, sources, 3 if action == 277 else 0)
    return found if all(found.values()) else {}


def face_poses(sources):
    """FACE_LAYERS as the pages carry it: for the mouth and the brows the type each rests on and its types' scripts,
    and under "scripts" each script with the frames it shows (layer_poses). None when one of the actions is missing,
    holds another number of scripts than one, shows no frame or is not followed. BabySprite::PerformAnimLayering
    pushes a token's script through PushLayeredScript (VA 0x405005-0x405024), which asks PushLayeredAction for the
    script that ScriptRand draws (VA 0x58bba9, 0x4d89e4-0x4d89ed), and each of these actions holds one script."""
    scripts = {}
    for token in FACE_LAYERS.values():
        for script in sorted({script for triple in token["types"].values() for script in triple}):
            poses = _layer_scripts(script, sources, token["slot"])
            if not poses or len(poses) != 1 or not poses[0][1]:
                return None
            scripts[script] = poses[0]
    return {**{name: {"rest": token["rest"], "types": token["types"]} for name, token in FACE_LAYERS.items()},
            "scripts": scripts}


def metascripts(sources, actions=METASCRIPTS):
    """The idle goal's metascripts, or those of `actions`, by action ID, each a list of its scripts as
    [command, *arguments] with a rand2 argument as ["rand2", low, high], or nothing when one holds another command,
    has unexpected script states, or is defined differently by the master and the child scripts."""
    def argument(value):
        if not isinstance(value, Expression):
            return value
        if value.command != "rand2" or not all(type(item) is int for item in value.arguments):
            raise AssetError("Unsupported metascript argument")
        return ["rand2", *value.arguments]

    found = {}
    for action_id in actions:
        versions = []
        for _, source in sources:
            action = source.actions.get(action_id)
            if action is None:
                continue
            # The hit reaction suppresses the transition to its start state (0x579516).
            # Every other metascript starts and ends in the wildcard state.
            wildcard = source.header_words[0]
            if action.start_state != (1 if action_id == 672 else wildcard) or action.end_state != wildcard:
                return {}
            scripts = []
            for offset in action.scripts:
                ops = [op for op in source.scripts[offset].instructions if op.command not in ("startPos", "endPos")]
                if any(op.command not in METASCRIPT_COMMANDS for op in ops):
                    return {}
                try:
                    scripts.append([[op.command, *map(argument, op.arguments)] for op in ops])
                except AssetError:
                    return {}
            versions.append(scripts)
        if not versions or any(version != versions[0] for version in versions):
            return {}
        found[str(action_id)] = versions[0]
    return found


def idle_groups(sources, master, crib_groups):
    """The idle goal's groups as chair_frames gives them, the group that plays each sitting action by action ID and the
    lift out of each sitting state, with a crib group's prefix for a row that a crib group plays, or nothing when one
    of them stops before its end."""
    crib = {tuple(row[1:]): row[0] for row in CRIB_GROUPS if row[0] in crib_groups}
    groups = chair_frames(sources, master, [row for row in IDLE_GROUPS if tuple(row[1:]) not in crib])
    if not groups:
        return [], {}, {}
    prefixes = {row[0]: crib.get(tuple(row[1:]), row[0]) for row in IDLE_GROUPS}
    actions = {str(action_id): prefixes[prefix] for prefix, action_id, _, end, *_ in IDLE_GROUPS
               if action_id is not None and end != 6}
    lifts = {start: prefixes[prefix] for prefix, _, start, end, *_ in IDLE_GROUPS if end == 6}
    return groups, actions, lifts


def crawl_groups(sources, master):
    """The crawl's groups as chair_frames gives them and the group of each script of action 15 by action ID, or nothing
    when one of them stops before its end, the action has other than three scripts or its second script shows other
    frames than its first."""
    defined = [source.actions[CRAWL_ACTION] for _, source in sources if CRAWL_ACTION in source.actions]
    if len(defined) != 1 or len(defined[0].scripts) != len(CRAWL_SCRIPTS):
        return [], {}
    groups = chair_frames(sources, master, CRAWL_GROUPS, aims=True)
    second, complete = held_motion_prefix(CRAWL_ACTION, sources, start_state=5, end_state=5, variant=1, sounds=True,
                                          aims=True)
    if not groups or not complete or second != groups[1][3]:
        return [], {}
    return groups, {str(CRAWL_ACTION): list(CRAWL_SCRIPTS)}


# BabyStateTryToStand (0x59bbc3) starts on the knees, can make it to state 47 with help,
# or falls back to the floor. Transition 469 has two scripts, as do the rises 468 and 472.
STAND_TRANSITIONS = ((388, 4, 32), (395, 32, 3), (397, 4, 33), (399, 33, 3), (434, 32, 4),
                     (468, 33, 47), (469, 33, 48), (471, 48, 23), (472, 32, 47), (474, 47, 33),
                     (510, 47, 3), (513, 33, 4))
# BabyStateTryToWalk (0x59cee9) balances in state 47, takes short steps and can fall to 3 or 48.
STAND_ACTIONS = ((389, 32, 32), (396, 32, 32), (398, 33, 33), (400, 33, 33), (470, 48, 48),
                 (473, 47, 47), (494, 47, 47), (495, 47, 47), (502, 47, 6), (503, 47, 3),
                 (509, 47, 47), (652, 47, 48))


def standing_script(script):
    """Keep the eyelid, look and sound commands as short programs before the frames that follow them.
    The falls can play a layered action chosen by a nested metascript (512, 514 or 674) and a scuffle together."""
    frames, before = [], {}
    mask, scuffle, depth = 0, False, 0
    cursor = 0
    while cursor < len(script.instructions):
        op = script.instructions[cursor]
        if op.command == "startBlockChance1":
            block = script.instructions[cursor:cursor + len(HELD_SCUFFLE_BLOCK)]
            if tuple((item.command, item.arguments) for item in block) == HELD_SCUFFLE_BLOCK:
                scuffle = True
                cursor += len(block)
                continue
        cursor += 1
        if op.command in ("startPos", "endPos"):
            continue
        if op.command == "cueCode1" and op.arguments == (24,):
            mask = 1 << 24
        elif op.command in ("frame", "sequence2") and not depth:
            for frame in motion_frames(replace(script, instructions=(op,))):
                frames.append((frame, mask, scuffle, ()))
                mask, scuffle = 0, False
        elif (op.command in ("startBlockChance1", "startBlockElse0", "endBlock0", "playLayeredAction3",
                             "setFudgerTarget2", "lookForward0", "playAction2")
              and all(type(arg) is int for arg in op.arguments)):
            if op.command == "playAction2" and op.arguments not in ((512, 1), (514, 1), (674, 1)):
                return [], {}
            depth += int(op.command.startswith("startBlock")) - int(op.command == "endBlock0")
            before.setdefault(len(frames), []).append([op.command, *op.arguments])
        else:
            return [], {}
    if depth or mask or scuffle or len(frames) in before:
        return [], {}
    return frames, before


def standing_groups(sources, master, *, playmates=False, disco=False):
    """The standing and walking actions, optional dance moves, transitions and metascripts."""
    programs = metascripts(sources, (12, 13, 511, 512, 514))
    transitions = [action for action, start, end in STAND_TRANSITIONS if transition_action(master, start, end) == action]
    if not programs or len(transitions) != len(STAND_TRANSITIONS):
        return [], {}, {}, {}
    groups, variants, commands = [], {}, {}
    for number, start, end in (*STAND_TRANSITIONS, *STAND_ACTIONS):
        matches = [source for _, source in sources if number in source.actions]
        if len(matches) != 1:
            return [], {}, {}, {}
        source = matches[0]
        action = source.actions[number]
        if (action.start_state, action.end_state) != (start, end) or not action.scripts:
            return [], {}, {}, {}
        for variant, offset in enumerate(action.scripts):
            frames, before = standing_script(source.scripts[offset])
            if not frames:
                return [], {}, {}, {}
            prefix = f"stand-{number}-{variant}-"
            groups.append((prefix, start, end, frames))
            variants.setdefault(str(number), []).append(prefix)
            if before:
                commands[prefix] = before
    if playmates:
        # The hit reuses the poses of the first fall in 469, with different sounds and a different start state.
        reaction = metascripts(sources, (672, 674))
        matches = [source for _, source in sources if 673 in source.actions]
        if reaction and len(matches) == 1:
            source = matches[0]
            action = source.actions[673]
            if (action.start_state, action.end_state) == (1, 48) and len(action.scripts) == 1:
                frames, before = standing_script(source.scripts[action.scripts[0]])
                if frames:
                    groups.append(("stand-673-0-", 1, 48, frames))
                    variants["673"] = ["stand-673-0-"]
                    commands["stand-673-0-"] = before
                    programs.update(reaction)
    if disco:
        # Keep the ordinary dance and standing practice if any part of the alternate dance is missing.
        dance = metascripts(sources, (663,))
        if dance and all(transition_action(master, start, end) == n for n, start, end in DISCO_TRANSITIONS):
            rows = [(f"stand-{n}-0-", n, start, end) for n, start, end in (*DISCO_TRANSITIONS, *DISCO_MOVES)]
            moves, choices = table_groups(sources, master, {}, rows, cues=(24,))
            if moves:
                groups.extend(moves)
                variants.update(choices)
                programs.update(dance)
                transitions.extend(n for n, _, _ in DISCO_TRANSITIONS)
    return groups, variants, programs, {"transitions": transitions, "before": commands}


def stride_aim(sources, action, count, aimed):
    """The page can aim from the start of a stride or leave the aim off throughout it."""
    matches = [source for _, source in sources if action in source.actions]
    if len(matches) != 1 or len(matches[0].actions[action].scripts) != count:
        return False
    source = matches[0]
    for offset in source.actions[action].scripts:
        aims = [(i, op.command, op.arguments) for i, op in enumerate(source.scripts[offset].instructions)
                if op.command in ("enableFudgeAim1", "disableFudgeAim1")]
        if aims != ([(1, "enableFudgeAim1", (0,))] if aimed else []):
            return False
    return True


def target_crawl_groups(sources, master):
    """The alternate short crawl and the longer stride toward a target in state 33.
    Both use action 15's transitions. Only the long stride starts with the aim on."""
    rows = (("crawl-71-0-", 71, 5, 5, 0), ("crawl-71-1-", 71, 5, 5, 1), ("crawl-72-", 72, 5, 5))
    if not stride_aim(sources, 71, 2, False) or not stride_aim(sources, 72, 1, True):
        return [], {}
    groups = chair_frames(sources, master, rows, aims=True)
    if not groups:
        return [], {}
    return groups, {"71": [rows[0][0], rows[1][0]], "72": [rows[2][0]]}


def spin_script(action_id, sources, state=SPIN_STATE):
    """The only script of a spin as (frames in the form held_motion_prefix gives them with `sounds`, the indexes of the
    frames that enableFudgeAim1(0) and disableFudgeAim1(0) come before, and the index of the frame that
    setRotationPivotBall1 comes before with its ball), or nothing when the action does not play in the given state with one
    script, the script holds another command or lacks one of the three. The aim commands switch the rotation fudger's
    aim on and off (ScriptSprite::UpdateRequestedFudgerList, VA 0x4da20f), and the pivot is the ball that
    XBallz::MoveFrameRect then keeps in place (VA 0x485102)."""
    matches = [source for _, source in sources if action_id in source.actions]
    if len(matches) != 1:
        return None
    source = matches[0]
    action = source.actions[action_id]
    if (action.start_state, action.end_state) != (state, state) or len(action.scripts) != 1:
        return None
    return aimed_script(source.scripts[action.scripts[0]])


def aimed_script(script, pivots=True):
    """A script that aims the rotation while it shows its frames, as spin_script gives a spin's. Without `pivots` the
    script holds no setRotationPivotBall1, and the pivot of the answer is None."""
    frames, mask, on, off, pivot = [], 0, None, None, None
    for op in script.instructions:
        if op.command in ("startPos", "endPos"):
            continue
        if op.command == "cueCode1" and len(op.arguments) == 1 and op.arguments[0] in (0, 24):
            mask |= 1 << op.arguments[0]
        elif op.command == "enableFudgeAim1" and tuple(op.arguments) == (0,) and on is None:
            on = len(frames)
        elif op.command == "disableFudgeAim1" and tuple(op.arguments) == (0,) and on is not None and off is None:
            off = len(frames)
        elif (pivots and op.command == "setRotationPivotBall1" and len(op.arguments) == 1
              and type(op.arguments[0]) is int and pivot is None):
            pivot = (len(frames), op.arguments[0])
        elif op.command in ("frame", "sequence2"):
            for frame in motion_frames(replace(script, instructions=(op,))):
                frames.append((frame, mask, False, ()))
                mask = 0
        else:
            return None
    if not frames or on is None or off is None or (pivots and pivot is None):
        return None
    return frames, (on, off), pivot


def spin_groups(sources):
    """The spins' groups as chair_frames gives them, and by action ID each spin's group with the indexes of its aim
    commands and its pivot as spin_script gives them, or nothing when one of the spins does not play."""
    groups, spins = [], {}
    for action_id, prefix in SPIN_GROUPS.items():
        found = spin_script(action_id, sources)
        if found is None:
            return [], {}
        frames, aim, pivot = found
        groups.append((prefix, SPIN_STATE, SPIN_STATE, frames))
        spins[str(action_id)] = {"group": prefix, "aim": list(aim), "pivot": list(pivot)}
    return groups, spins


def carry_groups(sources, master):
    """The stride and turn with a toy in hand, both in state 31 (VA 0x56317f and 0x56370d)."""
    rows = (("carry-7-31-", None, 7, 31), ("carry-384-", 384, 31, 31), ("carry-31-7-", None, 31, 7))
    groups = chair_frames(sources, master, rows, aims=True)
    spin = spin_script(584, sources, 31)
    if not groups or not spin or not stride_aim(sources, 384, 1, True):
        return [], {}
    frames, aim, pivot = spin
    groups.append(("carry-584-", 31, 31, frames))
    return groups, {"group": "carry-584-", "aim": list(aim), "pivot": list(pivot)}


def walk_groups(sources, master):
    """The groups of the walk toward a toy as chair_frames gives them, the transitions of WALK_GROUPS and a group for
    each script of action 432, and those scripts' groups in their order, each with the indexes of its aim commands as
    spin_script gives them, or nothing when one of them stops before its end, the action does not play in WALK_STATE or
    one of its scripts holds a command the page does not play."""
    matches = [source for _, source in sources if WALK_ACTION in source.actions]
    groups = chair_frames(sources, master, WALK_GROUPS)
    if len(matches) != 1 or not groups:
        return [], []
    action = matches[0].actions[WALK_ACTION]
    if (action.start_state, action.end_state) != (WALK_STATE, WALK_STATE) or not action.scripts:
        return [], []
    walk = []
    for index, offset in enumerate(action.scripts):
        found = aimed_script(matches[0].scripts[offset], pivots=False)
        if found is None:
            return [], []
        prefix = f"walk-{WALK_ACTION}-{index}-"
        groups.append((prefix, WALK_STATE, WALK_STATE, found[0]))
        walk.append({"group": prefix, "aim": list(found[1])})
    return groups, walk


def pick_groups(sources, master):
    """The pick-up's groups as chair_frames gives them, each action of PICK_ACTIONS and the transition from its end
    state back to PICK_STATE, and each action's group by action ID, or nothing when one of them stops before its end or
    an action lacks cue 2 or cue 3."""
    rows = []
    for action_id, prefix in PICK_ACTIONS.items():
        matches = [source for _, source in sources if action_id in source.actions]
        if len(matches) != 1 or matches[0].actions[action_id].start_state != PICK_STATE:
            return [], {}
        end = matches[0].actions[action_id].end_state
        rows += [(prefix, action_id, PICK_STATE, end), (f"pick-{end}-{PICK_STATE}-", None, end, PICK_STATE)]
    groups = chair_frames(sources, master, rows, cues=PICK_CUES)
    for prefix, *_, frames in groups:
        if prefix in PICK_ACTIONS.values() and not all(
                any(mask & 1 << cue for _, mask, *_ in frames) for cue in (2, 3)):
            return [], {}
    return groups, ({str(action_id): prefix for action_id, prefix in PICK_ACTIONS.items()} if groups else {})


def swat_groups(sources, master):
    """The swat's groups as chair_frames gives them, the rows of SWAT_GROUPS and the only script of action 422, and
    what the page needs of them: the groups of actions 422 and 421 and the block of action 422 as the index of the
    frame it comes before, its percent chance, its layered action and that action's count. Nothing when one of the
    groups stops before its end or action 422 holds another command, another block or no cue 6."""
    groups = chair_frames(sources, master, SWAT_GROUPS)
    matches = [source for _, source in sources if SWAT_ACTION in source.actions]
    if not groups or len(matches) != 1:
        return [], {}
    action = matches[0].actions[SWAT_ACTION]
    if (action.start_state, action.end_state) != (SWAT_STATE, SWAT_STATE) or len(action.scripts) != 1:
        return [], {}
    script = matches[0].scripts[action.scripts[0]]
    frames, mask, block, cursor = [], 0, None, 0
    while cursor < len(script.instructions):
        op = script.instructions[cursor]
        cursor += 1
        if op.command in ("startPos", "endPos"):
            continue
        if op.command == "cueCode1" and tuple(op.arguments) in ((SWAT_CUE,), (0,), (24,)):
            mask |= 1 << op.arguments[0]
        elif op.command == "startBlockChance1" and block is None:
            ops = script.instructions[cursor - 1:cursor - 1 + len(SWAT_BLOCK)]
            arguments = [item.arguments for item in ops]
            if (tuple(item.command for item in ops) != SWAT_BLOCK
                    or not all(type(value) is int for value in (*arguments[0], *arguments[1]))):
                return [], {}
            block = {"frame": len(frames), "chance": arguments[0][0], "action": arguments[1][0],
                     "count": arguments[1][1]}
            cursor += len(SWAT_BLOCK) - 1
        elif op.command in ("frame", "sequence2"):
            for frame in motion_frames(replace(script, instructions=(op,))):
                frames.append((frame, mask, False, ()))
                mask = 0
        else:
            return [], {}
    if not any(mask & 1 << SWAT_CUE for _, mask, *_ in frames):
        return [], {}
    prefix = f"swat-{SWAT_ACTION}-"
    groups.append((prefix, SWAT_STATE, SWAT_STATE, frames))
    return groups, {"group": prefix, "again": "swat-421-", **({"block": block} if block else {})}


def hold_groups(sources, master, pick_scripts):
    """The groups of the play with a held toy and of its drop as chair_frames gives them: the transition from each end
    state of the pick-up's actions (`pick_scripts`, as pick_groups gives them) to HOLD_STATE, the transitions of
    HOLD_TRANSITIONS, the actions of HOLD_ACTIONS and those of DROP_ACTIONS. With them the group of each action of
    HOLD_ACTIONS by action ID and what the page needs of the drop: its actions in the order BabyStateDropSprite draws
    them from and each one's group. Nothing when one of the groups stops before its end, an action plays between other
    states than the stock ones, action 602, the throw's action 392 or a drop lacks cue 3, or the pick-up does not
    play."""
    if not pick_scripts:
        return [], {}, {}
    rows = []
    for action_id in pick_scripts:
        matches = [source for _, source in sources if int(action_id) in source.actions]
        if len(matches) != 1:
            return [], {}, {}
        end = matches[0].actions[int(action_id)].end_state
        rows.append((f"hold-{end}-{HOLD_STATE}-", None, end, HOLD_STATE))
    rows += [(f"hold-{start}-{end}-", None, start, end) for start, end in HOLD_TRANSITIONS]
    rows += [(prefix, action_id, *HOLD_STATES[action_id]) for action_id, prefix in HOLD_ACTIONS.items()]
    rows += [(prefix, action_id, *DROP_STATES[action_id]) for action_id, prefix in DROP_ACTIONS.items()]
    groups = chair_frames(sources, master, rows, cues=HOLD_CUES, targets=True)
    lets_go = {HOLD_ACTIONS[602], HOLD_ACTIONS[392], *DROP_ACTIONS.values()}
    for prefix, *_, frames in groups:
        if prefix in lets_go and not any(mask & 1 << DROP_CUE for _, mask, *_ in frames):
            return [], {}, {}
    if not groups:
        return [], {}, {}
    return (groups, {str(action_id): prefix for action_id, prefix in HOLD_ACTIONS.items()},
            {"actions": list(DROP_ACTIONS), "groups": {str(action_id): prefix
                                                       for action_id, prefix in DROP_ACTIONS.items()}})


def block_groups(sources, master, played=()):
    """Prepare the tower sequence and the Block Bucket reaches when their scripts are available."""
    rows = [(f"block-{n}-", n, 2, 9) for n in BLOCK_PICKS]
    rows += [(f"block-{n}-", n, 9, 2) for n in BLOCK_DROPS]
    rows += [("block-551-", 551, 2, 2), *LOW_REACH_GROUPS]
    # The music goal can already have supplied the transitions into and out of the reach.
    rows += [row for row in LOW_REACH_TRANSITIONS if row[0] not in played]
    groups = chair_frames(sources, master, rows, cues=(2, 3, 7, 24))
    scripts = metascripts(sources, BLOCK_METASCRIPTS) if groups else {}
    if not scripts:
        return [], {}, {}
    for (_, action, *_), (_, _, _, frames) in zip(rows, groups):
        cue = 2 if action in (*BLOCK_PICKS, 281) else 3 if action in BLOCK_DROPS else None
        if cue is not None and not any(mask & (1 << cue) for _, mask, *_ in frames):
            return [], {}, {}
    # Keep the tower playable if either bucket reach lacks the movement sound or hand transfer.
    bucket = [(f"block-{n}-", n, 2, 9) for n in (627, 643)]
    reaches = chair_frames(sources, master, bucket, cues=(24, 2))
    if reaches and all([mask for _, mask, *_ in frames if mask] == [1 << 24, 1 << 2] for *_, frames in reaches):
        rows += bucket
        groups += reaches
    return groups, {str(n): prefix for prefix, n, *_ in rows if n is not None}, scripts


def tickle_groups(sources, master):
    """The tickle's groups as chair_frames gives them, each action of TICKLE_ACTIONS with the transitions from state 3
    to its state and back, and each action's group by action ID, or nothing when one of them stops before its end."""
    rows = []
    for action_id, state in TICKLE_ACTIONS.items():
        rows += [(f"tickle-{action_id}-", action_id, state, state), (f"tickle-3-{state}-", None, 3, state),
                 (f"tickle-{state}-3-", None, state, 3)]
    groups = chair_frames(sources, master, rows)
    return groups, ({str(action_id): f"tickle-{action_id}-" for action_id in TICKLE_ACTIONS} if groups else {})


def candidate_poses(candidate: dict) -> dict[int, dict]:
    """The pose of each frame that a candidate of entry_animation holds, its entry's and its held groups', by the
    frame's number."""
    return {**dict(zip(candidate["frames"], candidate["poses"], strict=True)), **dict(candidate.get("heldFrames", []))}


def frame_poses(module: PeFile, numbers) -> list[dict]:
    """The decoded skeletal frames of `numbers` (tools/babyz/base_pose.py)."""
    header = module.get("BHD", "BABY")
    _, ends = animation_layout(header)
    groups, poses = {}, []
    for frame in numbers:
        if not 0 <= frame < ends[-1]:
            raise AssetError("Baby frame list references a missing skeletal frame")
        group = bisect_right(ends, frame)
        if group not in groups:
            groups[group] = decode_baby_animation_group(header, module.get("BDT", f"BABY{group}"), group)
        poses.append(groups[group]["frames"][frame - groups[group]["firstFrame"]])
    return poses


def table_groups(sources, master, played, rows=TABLE_GROUPS, **options):
    """The changing table's groups, or those of `rows`, as chair_frames gives them with `options` and the groups of
    each action's scripts by action ID, with the prefix of a group of the crib, the high chair or the reach among the
    groups `played` for a row that it plays, or nothing when one of them stops before its end."""
    shared = {tuple(row[1:]): row[0] for row in (*CRIB_GROUPS, TUMMY_CRAWL_ALT, *CHAIR_GROUPS, *REACH_GROUPS)
              if row[0] in played}
    groups = chair_frames(sources, master, [row for row in rows if tuple(row[1:]) not in shared], **options)
    actions = {}
    for prefix, action_id, *rest in rows if groups else ():
        if action_id is not None:
            actions.setdefault(str(action_id), []).append(shared.get((action_id, *rest), prefix))
    return groups, actions


def frame_events(action_id, sources, start_state, end_state, variant=0, aims=False, cues=(0, 24), layered=False):
    """The frames of one script of an action, in the form held_motion_prefix gives them with `sounds`, and the commands
    between them that the page plays, each as (the index of the frame it comes before, "sound", slots) for a soundPlay
    command or (index, "vocal", action, count) for playLayeredVocalAction3, whose count may be ("rand2", low, high). PopScript
    runs a frame's commands in the pop that shows it, including the cue bits in `cues`. With `layered`, a
    playLayeredAction3 in slot 0 gives "action" in place of "vocal". With `aims` the script may also hold lookForward0 and
    setFudgerTarget2 with fixed arguments, which show no frame, as (index, "look") and (index, "aim", type, target):
    they aim the head and the eyes, and in actions 691 and 692 they shut the eyelids
    (babyz/live-drawing.md#the-lids-on-the-pages). Nothing when the action does not play between the states or the
    script holds another command."""
    matches = [source for _, source in sources if action_id in source.actions]
    if len(matches) != 1:
        return None
    source = matches[0]
    action = source.actions[action_id]
    if (action.start_state, action.end_state) != (start_state, end_state) or variant >= len(action.scripts):
        return None
    script = source.scripts[action.scripts[variant]]
    frames, events, mask = [], [], 0
    ops = iter(script.instructions)
    for op in ops:
        if op.command in ("startPos", "endPos"):
            continue
        if action_id == 539 and op.command == "enableFudgeAim1" and op.arguments == (0,):
            # DockToDrum sets up an angle and a point. The script starts the two together.
            align = next(ops, None)
            if not align or align.command != "alignBallToPtGo0" or align.arguments:
                return None
            events.append((len(frames), "dock"))
        elif (action_id in PIANO_ACTIONS and op.command == "startBlockChance1" and
                op.arguments == (50,) and 24 in cues):
            # The three piano hits can issue cue 24 once, before the second frame.
            block = [next(ops, None), next(ops, None)]
            if [(i.command, i.arguments) for i in block if i] != [("cueCode1", (24,)), ("endBlock0", ())]:
                return None
            events.append((len(frames), "cue24", 50))
        elif op.command == "cueCode1" and len(op.arguments) == 1 and op.arguments[0] in cues:
            mask |= 1 << op.arguments[0]
        elif (op.command == f"soundPlay{len(op.arguments)}" and op.arguments
              and all(type(slot) is int for slot in op.arguments)):
            events.append((len(frames), "sound", op.arguments))
        elif (op.command == "playLayeredVocalAction3" or
              (layered and op.command == "playLayeredAction3" and op.arguments[2] == 0)) and type(op.arguments[0]) is int:
            count = op.arguments[1]
            if isinstance(count, Expression):
                if count.command != "rand2" or not all(type(item) is int for item in count.arguments):
                    return None
                count = ("rand2", *count.arguments)
            kind = "action" if op.command == "playLayeredAction3" else "vocal"
            events.append((len(frames), kind, op.arguments[0], count))
        elif aims and op.command == "lookForward0":
            events.append((len(frames), "look"))
        elif aims and op.command == "setFudgerTarget2" and all(type(item) is int for item in op.arguments):
            events.append((len(frames), "aim", *op.arguments))
        elif op.command in ("frame", "sequence2"):
            for frame in motion_frames(replace(script, instructions=(op,))):
                frames.append((frame, mask, False, ()))
                mask = 0
        else:
            return None
    return frames, events


def drum_groups(sources, master):
    """State 5 lines up the baby with the drum before state 39 plays in posture 55."""
    rows = [(f"drum-{number}-", number, 55, 55) for number in (528, 529, 530)]
    groups = chair_frames(sources, master, rows, cues=(6,))
    scripts = metascripts(sources, DRUM_METASCRIPTS) if groups else {}
    dock = frame_events(539, sources, 4, 3, cues=(24,)) if scripts else None
    if not dock or any(not any(mask & 64 for _, mask, *_ in groups[i][3]) for i in (0, 2)):
        return [], {}, {}, None
    frames, events = dock
    if len(events) != 1 or events[0][1] != "dock" or events[0][0] >= len(frames):
        return [], {}, {}, None
    groups.append(("drum-dock-", 4, 3, frames))
    names = {str(action): prefix for prefix, action, *_ in rows}
    return groups, scripts, names, events[0][0]


def piano_groups(sources, master):
    """The complete solo for skill 2 above stage zero, with each key hit on cue 6."""
    rows = [("piano-4-53-", None, 4, 53), ("piano-53-4-", None, 53, 4)]
    groups = chair_frames(sources, master, rows)
    programs = metascripts(sources, PIANO_METASCRIPTS) if groups else {}
    if not programs or any(not variants or not all(variants) for variants in programs.values()):
        return [], {}, {}, {}
    names, commands = {}, {}
    for number in PIANO_ACTIONS:
        result = frame_events(number, sources, 53, 53, cues=(6, 24))
        if not result:
            return [], {}, {}, {}
        frames, events = result
        if not frames or (number != 516 and not any(mask & (1 << 6) for _, mask, *_ in frames)):
            return [], {}, {}, {}
        names[str(number)] = prefix = f"piano-{number}-"
        groups.append((prefix, 53, 53, frames))
        if events:
            commands[f"{number}-0"] = events
    return groups, programs, names, commands


def eat_held_groups(sources, master, *, chair=False):
    """State 16's bite of a snack in the baby's own hand (VA 0x5a1c10, 0x5a1d52). Both scripts show the same
    frames with cue 3 on the bite. Keep their eyelid targets separately, as cry_groups does. On the floor the
    hand comes up from state 9. In the high chair a reach already ends in state 44. Both have a way back if the
    snack is lost before the bite."""
    if chair:
        action, prefix, start, end = 451, "chair-eat-held-", 44, 42
        transitions = (("chair-eat-held-44-42-", None, 44, 42),)
    else:
        action, prefix, start, end = 376, "eat-held-", 11, 2
        transitions = (("eat-held-9-11-", None, 9, 11), ("eat-held-11-9-", None, 11, 9))
    groups = chair_frames(sources, master, transitions)
    if not groups or action not in master.actions or len(master.actions[action].scripts) != 2:
        return [], {}, {}
    frames, events = None, {}
    for variant in range(2):
        found = frame_events(action, sources, start, end, variant, aims=True, cues=(3,))
        if not found or (frames is not None and frames != found[0]):
            return [], {}, {}
        frames = found[0]
        if found[1]:
            events[f"{action}-{variant}"] = found[1]
    if sum(bool(mask & (1 << 3)) for _, mask, *_ in frames) != 1:
        return [], {}, {}
    groups.append((prefix, start, end, frames))
    return groups, {str(action): [prefix, prefix]}, events


def food_reaction_groups(sources, candidate, *, chair=False):
    """Prepare the two exits from chewing in state 23. The spit plays a layer before cue 0 and releases
    food on cue 3 (0x5a1085–0x5a1170). Taking it back into the hand uses cue 3 in the chair (0x5c6a1f)
    or cue 2 on the floor (0x55f6b9). Keep the ordinary bite if either action is incomplete."""
    if chair:
        name, meta, spit, take = "chair", 465, (445, 42, 42, [1, 1 << 3]), (677, 42, 44, [1 << 3])
    else:
        name, meta, spit, take = "floor", 352, (349, 3, 3, [1, 1 << 3]), (393, 2, 11, [1 << 2])
    actions = metascripts(sources, (meta, 12, 348))
    voices = vocal_actions(sources, (110, 351))
    if not actions or not voices:
        return []
    groups, variants, events = [], {}, {}
    for action, start, end, masks in (spit, take):
        found = frame_events(action, sources, start, end, cues=(0, 2, 3), layered=True)
        if not found or [mask for _, mask, *_ in found[0] if mask] != masks:
            return []
        frames, commands = found
        prefix = f"{name}-{action}-"
        groups.append((prefix, start, end, frames))
        variants[str(action)] = [prefix]
        events[f"{action}-0"] = commands
    scripts = candidate["chairScripts" if chair else "scripts"]
    scripts["actions"].update(actions)
    scripts["variants"].update(variants)
    candidate["chairVocal" if chair else "vocalActions"].update(voices)
    candidate.setdefault("frameEvents", {}).update(events)
    return groups


def chair_tray_groups(sources, master):
    """The reach to each tray slot (0x55c782-0x55c7fa), the hold, return, throws and taps. Action 451 and
    transition 455 are in eat_held_groups. A throw may play action 109 over its frames without a vocal request.
    The last two scripts of 457 share their frames but both take part in the choice."""
    transitions = (("chair-44-45-", None, 44, 45), ("chair-45-44-", None, 45, 44))
    groups = chair_frames(sources, master, transitions)
    if not groups:
        return [], {}, {}
    variants, events = {}, {}
    for action, start, end in ((446, 42, 44), (447, 42, 44), (448, 42, 44), (449, 44, 44), (450, 44, 42),
                               (452, 44, 42), (453, 44, 42), (454, 44, 42), (457, 45, 45),
                               (506, 42, 44), (507, 42, 44), (508, 42, 44)):
        count = 3 if action == 457 else 1
        if action not in master.actions or len(master.actions[action].scripts) != count:
            return [], {}, {}
        choices = variants[str(action)] = []
        for variant in range(count):
            found = frame_events(action, sources, start, end, variant, cues=HOLD_CUES, layered=True)
            if not found or not found[0]:
                return [], {}, {}
            frames, commands = found
            if action in (446, 447, 448, 506, 507, 508) and not all(
                    any(mask & (1 << cue) for _, mask, *_ in frames) for cue in (2, 3)):
                return [], {}, {}
            if commands:
                events[f"{action}-{variant}"] = commands
            if variant and groups[-1][3] == frames:
                choices.append(choices[-1])
                continue
            prefix = f"chair-{action}-{variant}-" if count > 1 else f"chair-{action}-"
            choices.append(prefix)
            groups.append((prefix, start, end, frames))
    return groups, variants, events


def poop_groups(sources):
    """The poop's groups as chair_frames gives them, the group of each action by action ID, one entry for each script
    when it has several, and the commands between each script's frames by "<action>-<script>", or nothing when one of
    them holds a command the page does not play or the actions of a group show other frames."""
    groups, frames, variants, events = [], {}, {}, {}
    for prefix, actions, state in POOP_GROUPS:
        shown = None
        for action_id in actions:
            matches = [source for _, source in sources if action_id in source.actions]
            count = len(matches[0].actions[action_id].scripts) if len(matches) == 1 else 0
            for variant in range(count):
                found = frame_events(action_id, sources, state, state, variant)
                if found is None or not found[0] or shown not in (None, found[0]):
                    return [], {}, {}, {}
                shown = found[0]
                if found[1]:
                    events[f"{action_id}-{variant}"] = found[1]
            if not count:
                return [], {}, {}, {}
            if count == 1:
                frames[str(action_id)] = prefix
            else:
                variants[str(action_id)] = [prefix] * count
        groups.append((prefix, state, state, shown))
    return groups, frames, variants, events


def fuss_groups(sources, master):
    """Action 644 in state 3. Keep a choice for every script, sharing one group for identical sequences."""
    matches = [source.actions[644] for _, source in sources if 644 in source.actions]
    if len(matches) != 1:
        return [], []
    rows = [(f"fuss-644-{i}-", 644, 3, 3, i) for i in range(len(matches[0].scripts))]
    groups, choices = [], []
    for group in chair_frames(sources, master, rows, cues=(24,)):
        prefix = next((item[0] for item in groups if item[3] == group[3]), None)
        if prefix is None:
            groups.append(group)
            prefix = group[0]
        choices.append(prefix)
    return groups, choices


def cry_groups(sources, master, variants):
    """The cry's groups as chair_frames gives them, the group of each action of one script by action ID, the groups of
    each script of an action of several and the commands between each script's frames by "<action>-<script>", as
    poop_groups gives them, or nothing when one of them holds a command the page does not play, scripts of one group
    show other frames or the transition from state 71 is missing. `variants` holds the groups the page has for the
    follow-up's actions."""
    groups, frames, cry_variants, events = [], {}, {}, {}
    rows = CRY_GROUPS if "390" in variants else (*CRY_GROUPS, CRY_SOBS)
    for action_id, start, end, prefixes in rows:
        matches = [source for _, source in sources if action_id in source.actions]
        if len(matches) != 1 or len(matches[0].actions[action_id].scripts) != len(prefixes):
            return [], {}, {}, {}
        shown = {}
        for variant, prefix in enumerate(prefixes):
            found = frame_events(action_id, sources, start, end, variant, aims=True)
            if found is None or not found[0] or shown.get(prefix, found[0]) != found[0]:
                return [], {}, {}, {}
            if prefix not in shown:
                shown[prefix] = found[0]
                groups.append((prefix, start, end, found[0]))
            if found[1]:
                events[f"{action_id}-{variant}"] = found[1]
        if len(prefixes) == 1:
            frames[str(action_id)] = prefixes[0]
        else:
            cry_variants[str(action_id)] = list(prefixes)
    prefix, start, end = CRY_TRANSITION
    action_id = transition_action(master, start, end)
    found = frame_events(action_id, sources, start, end, aims=True) if action_id is not None else None
    if found is None or not found[0] or found[1]:
        return [], {}, {}, {}
    groups.append((prefix, start, end, found[0]))
    return groups, frames, cry_variants, events


def follow_up_groups(sources, master, follow_up):
    """The groups of the actions a follow-up's scripts play, as chair_frames gives them, and the groups of each of those
    actions' scripts in order by action ID, or nothing when one of them stops before its end."""
    rows = FOLLOW_UP_GROUPS.get(follow_up, ())
    groups = chair_frames(sources, master, rows)
    variants = {}
    for prefix, action, *_ in rows if groups else ():
        if action is not None:
            variants.setdefault(str(action), []).append(prefix)
    return groups, variants


def entry_animation(module: PeFile, executable: bytes, adopted_index: int, load_type: int,
                    *, pose_variant: int | None = None, include_held: bool = False, include_chair: bool = False,
                    include_crib: bool = False, include_reach: bool = False, include_table: bool = False,
                    include_crawl: bool = False, include_tickle: bool = False, include_music: bool = False,
                    include_grab: bool = False, include_books: bool = False, include_tray: bool = False,
                    include_blocks: bool = False, include_slide: bool = False, include_couch: bool = False,
                    include_pillow: bool = False, include_speech: bool = False, include_standing: bool = False,
                    include_greetings: bool = False, include_carry: bool = False, include_voices: bool = False,
                    include_entry_choices: bool = False, decode_poses: bool = True) -> dict:
    """With decode_poses off, retain the same frame numbers with None for each pose, without reading BDT groups."""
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
        if not decode_poses:
            return group, frame - (ends[group - 1] if group else 0), None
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
                    candidate["states"] = (action.start_state, action.end_state)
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
                                # The combined fallback uses script 0. The live house can push the transition
                                # separately and draw any sitting script (entry-alternate- below).
                                rise_start, sitting = PLANNER_STATES
                                rise, complete_rise = held_motion_prefix(transition_action(master, rise_start, sitting),
                                                                         sources, start_state=rise_start,
                                                                         end_state=sitting)
                                sit, complete_sit = held_motion_prefix(2, sources, start_state=sitting,
                                                                       end_state=sitting, variant=0)
                                if complete_rise and complete_sit:
                                    planner = True
                                    # The index of action 2's first frame among them, which the queue aligns.
                                    candidate["plannerSit"] = len(rise)
                                    ids.extend(f"planner-{i}" for i in range(len(rise) + len(sit)))
                                    held.extend(rise + sit)
                            chair = chair_frames(sources, master) if include_chair else []
                            if chair and candidate.get("stateSixPickup"):
                                later = chair_frames(sources, master, CHAIR_IDLE_GROUPS, cues=(6, 24))
                                if later:
                                    variants = {"433": ["chair-sit-"]}
                                    for prefix, action, *_ in CHAIR_IDLE_GROUPS:
                                        if action is not None:
                                            variants.setdefault(str(action), []).append(prefix)
                                    chair = chair[:-1] + later + chair[-1:]
                                    candidate["chairScripts"] = {"variants": variants,
                                                                 "actions": metascripts(sources, (631, 630, 632))}
                                    if candidate["chairScripts"]["actions"]:
                                        candidate["chairVocal"] = vocal_actions(sources, (112, 113))
                            # The spoon's bite and its layered actions join the chair only when all of them play.
                            spoon = chair_frames(sources, master, SPOON_GROUPS) if chair else []
                            layered = layered_actions(sources) if spoon else {}
                            if layered:
                                # The lift stays last: the loop below picks up a state 42 frame with it.
                                chair = chair[:-1] + spoon + chair[-1:]
                                candidate["layeredActions"] = layered
                                candidate.setdefault("chairVocal", {}).update(vocal_actions(sources, (22, 24, 25, 109)))
                                if "chairScripts" in candidate:
                                    candidate["chairScripts"]["actions"].update(metascripts(sources, (464,)))
                                    reactions = food_reaction_groups(sources, candidate, chair=True)
                                    chair = chair[:-1] + reactions + chair[-1:]
                                    gestures = chair_frames(sources, master, REFUSAL_GROUPS, cues=(24,))
                                    refusal = metascripts(sources, (463, 12, 348))
                                    sounds_for_refusal = vocal_actions(sources, (108, 112, 118, 109))
                                    if gestures and refusal and sounds_for_refusal:
                                        chair = chair[:-1] + gestures + chair[-1:]
                                        candidate["chairScripts"]["variants"]["444"] = [row[0] for row in gestures]
                                        candidate["chairScripts"]["actions"].update(refusal)
                                        candidate["chairVocal"].update(sounds_for_refusal)
                            if HAND_BITE[0] in layered and "chairScripts" in candidate:
                                bites, bite_variants, bite_events = eat_held_groups(sources, master, chair=True)
                                chair = chair[:-1] + bites + chair[-1:]
                                candidate["chairScripts"]["variants"].update(bite_variants)
                                candidate.setdefault("frameEvents", {}).update(bite_events)
                                if include_tray and bites and "109" in candidate.get("chairVocal", {}):
                                    tray, tray_variants, tray_events = chair_tray_groups(sources, master)
                                    chair = chair[:-1] + tray + chair[-1:]
                                    candidate["chairScripts"]["variants"].update(tray_variants)
                                    candidate["frameEvents"].update(tray_events)
                                    if tray:
                                        handoff, hand_actions = table_groups(sources, master, {}, CHAIR_HANDOFF_GROUPS,
                                                                             cues=(2, 24))
                                        chair = chair[:-1] + handoff + chair[-1:]
                                        candidate["chairScripts"]["variants"].update(hand_actions)
                            if chair and candidate.get("stateSixPickup"):
                                lift_state = chair[-1][1]
                                candidate["chairGroups"] = {}
                                for prefix, start, end, frames in chair:
                                    # Frames from states 42 to 46 lift with action 442, those in 6 or 16 with 17
                                    # (GetNearestActionForCorePose, 0x5943cb, 0x5944ad).
                                    pickup = chair[-1][0] if end in (lift_state, 43, 44, 45, 46) else candidate["stateSixPickup"]
                                    candidate["chairGroups"][prefix] = {"states": (start, end), "pickup": pickup}
                                    for index, (frame, mask, scuffle, sound) in enumerate(frames):
                                        if sound:
                                            sounds[len(held)] = sound
                                        ids.append(f"{prefix}{index}")
                                        held.append((frame, mask, scuffle))
                            # The crib's and sleep's groups join only when all of them play, and the crib's drop
                            # plays the landing (babyz/sleep.md).
                            wake_layers = {}
                            crib = (chair_frames(sources, master, CRIB_GROUPS, cues=SLEEP_CUES, layered=True,
                                                 gesture_layers=wake_layers)
                                    if (include_crib or include_pillow) and complete_landing
                                    and candidate.get("stateSixPickup") else [])
                            if crib:
                                crib += chair_frames(sources, master, (TUMMY_CRAWL_ALT,), cues=SLEEP_CUES)
                                candidate["cribGroups"] = {}
                                for prefix, start, end, frames in crib:
                                    pickup = CRIB_LIFTS.get(end, candidate["stateSixPickup"])
                                    candidate["cribGroups"][prefix] = {"states": (start, end), "pickup": pickup}
                                    for index, (frame, mask, scuffle, sound) in enumerate(frames):
                                        if sound:
                                            sounds[len(held)] = sound
                                        ids.append(f"{prefix}{index}")
                                        held.append((frame, mask, scuffle))
                            # The changing table's groups join only when all of them play. A frame is picked up by the
                            # state its action starts in, and a lift's frames as the held ones.
                            table, table_actions = (table_groups(sources, master, candidate.get("cribGroups", {}))
                                                    if include_table and candidate.get("stateSixPickup") else ([], {}))
                            if table:
                                candidate["tableActions"] = table_actions
                                candidate["tableGroups"] = {}
                                six, lift = candidate["stateSixPickup"], table_actions["429"][0]
                                for prefix, start, end, frames in table:
                                    candidate["tableGroups"][prefix] = {"states": (start, end),
                                                                        "pickup": six if 6 in (start, end) else lift}
                                    for index, (frame, mask, scuffle, sound) in enumerate(frames):
                                        if sound:
                                            sounds[len(held)] = sound
                                        ids.append(f"{prefix}{index}")
                                        held.append((frame, mask, scuffle))
                            # The cry on the table joins below with the baby's voice.
                            table_cry, table_cry_actions = (
                                table_groups(sources, master, candidate.get("cribGroups", {}), TABLE_CRY_GROUPS)
                                if table else ([], {}))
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
                            # The idle goal's metascripts and groups join the reach when all of them play. A frame is
                            # picked up by the state its action starts in, which the script state holds while the
                            # action's frames show (actionStart1, VA 0x4dd9a8), and a lift's frames as the held ones.
                            scripts = metascripts(sources) if reach else {}
                            idle, sitting, lifts = (idle_groups(sources, master, candidate.get("cribGroups", {}))
                                                    if scripts else ([], {}, {}))
                            if idle:
                                # The live house starts in action 2. Three scripts share the prepared strip.
                                # Keep the fourth as one more group, using the same frame clock and pickup.
                                if include_entry_choices and action_id == 2 and pose_variant == 0:
                                    choices = [motion_frames(source.scripts[i]) for i in source.actions[2].scripts]
                                    if (len(choices) == 4 and choices[0] == choices[1] == choices[2]
                                            and len(choices[3]) == len(choices[0])):
                                        idle += chair_frames(sources, master, [("entry-alternate-", 2, 24, 24, 3)])
                                # BabyGoalPause uses the same sitting groups and eye cues as idle.
                                scripts.update(metascripts(sources, (48,)))
                                candidate["scripts"] = {"actions": scripts, "frames": sitting}
                                # The baby's voice and the entry's follow-up join when all the vocal actions, the
                                # follow-up's metascripts and the groups of the actions its scripts play are there.
                                vocal = vocal_actions(sources)
                                # The actions a blink asks for join the voice where they all play.
                                if vocal:
                                    vocal.update(vocal_actions(sources, BLINK_ACTIONS))
                                    if crib:
                                        vocal.update(vocal_actions(sources, SNORE_ACTIONS))
                                        # Shaking a baby awake uses 111. An already awake baby asks for 681,
                                        # shared with the slide (BabyStateHeld, 0x53a92d–0x53a94d).
                                        vocal.update(vocal_actions(sources, (681,)))
                                follow_up = (metascripts(sources, (VOCAL_METASCRIPT, FOLLOW_UPS[action_id]))
                                             if vocal and action_id in FOLLOW_UPS else {})
                                follow_groups, variants = (follow_up_groups(sources, master, FOLLOW_UPS[action_id])
                                                           if follow_up else ([], {}))
                                if follow_groups:
                                    scripts.update(follow_up)
                                    candidate["scripts"]["followUp"] = FOLLOW_UPS[action_id]
                                    candidate["scripts"]["variants"] = variants
                                    candidate["vocalActions"] = vocal
                                    if crib:
                                        add_gesture_layers(sources, candidate, "wakeLayers", CRIB_GROUPS, wake_layers)
                                    # Only a house with the microphone carries the recordings for whole words.
                                    if include_speech:
                                        speech = vocal_actions(sources, SPEECH_ACTIONS)
                                        if speech:
                                            vocal.update(speech)
                                            candidate["phonemeActions"] = PHONEME_ACTIONS
                                    idle = idle + follow_groups
                                    # The poop joins where the follow-up plays action 46, when its metascripts, groups
                                    # and layered actions are all there. Its transition from state 24 to 3 is the one
                                    # the crib's or the reach's group plays.
                                    poop, poop_frames, poop_variants, events = (
                                        poop_groups(sources) if "46" in variants
                                        and transition_action(master, 24, 3) == POOP_TRANSITION
                                        else ([], {}, {}, {}))
                                    poop_scripts = metascripts(sources, POOP_METASCRIPTS) if poop else {}
                                    poop_vocal = vocal_actions(sources, POOP_LAYERED) if poop_scripts else {}
                                    if poop_vocal:
                                        scripts.update(poop_scripts)
                                        vocal.update(poop_vocal)
                                        rise = ("crib-24-3-" if "crib-24-3-" in candidate.get("cribGroups", {})
                                                else "reach-24-3-")
                                        sitting.update(poop_frames, **{str(POOP_TRANSITION): rise})
                                        variants.update(poop_variants)
                                        candidate.setdefault("frameEvents", {}).update(events)
                                        idle = idle + poop
                                        fuss, choices = fuss_groups(sources, master)
                                        fuss_scripts = metascripts(sources, FUSS_METASCRIPTS) if fuss else {}
                                        fuss_vocal = vocal_actions(sources, (113,)) if fuss_scripts else {}
                                        if fuss_vocal:
                                            scripts.update(fuss_scripts)
                                            vocal.update(fuss_vocal)
                                            variants["644"] = choices
                                            idle = idle + fuss
                                    # The cry joins where its metascripts, groups and the sounds its plan asks for are
                                    # all there (babyz/autonomous-play.md#crying-on-the-pages).
                                    cry, cry_frames, cry_variants, cry_events = cry_groups(sources, master, variants)
                                    cry_scripts = metascripts(sources, CRY_METASCRIPTS) if cry else {}
                                    cry_vocal = vocal_actions(sources, CRY_REQUESTS) if cry_scripts else {}
                                    if cry_vocal:
                                        scripts.update(cry_scripts)
                                        scripts.update(metascripts(sources, INVESTIGATE_METASCRIPTS))
                                        vocal.update(cry_vocal)
                                        sitting.update(cry_frames)
                                        variants.update(cry_variants)
                                        candidate.setdefault("frameEvents", {}).update(cry_events)
                                        idle = idle + cry
                                        # State 23 on the floor uses 279 and 346 instead of the chair bite.
                                        if HAND_BITE[0] in layered and "46" in variants:
                                            snack = chair_frames(sources, master, (("floor-bite-", 279, 3, 3),))
                                            follow = metascripts(sources, (346,))
                                            if snack and follow:
                                                idle += snack
                                                scripts.update(follow)
                                                idle += food_reaction_groups(sources, candidate)
                                    # The tickle joins where the page asks for it, the follow-up plays action 46, the
                                    # poop action 64 and the giggles are among the vocal actions, when all its groups
                                    # play (babyz/autonomous-play.md#tickling).
                                    tickle, tickle_actions = (
                                        tickle_groups(sources, master) if include_tickle and "46" in variants
                                        and "64" in sitting and all(str(action) in vocal for action in TICKLE_GIGGLES)
                                        else ([], {}))
                                    if tickle:
                                        candidate["scripts"]["tickle"] = {"groups": tickle_actions}
                                        idle = idle + tickle
                                    # The cry on the changing table joins where its groups, its metascripts and the
                                    # vocal actions 630 pushes are all there. A frame is picked up as the table's.
                                    table_scripts = (metascripts(sources, TABLE_CRY_METASCRIPTS)
                                                     if table_cry else {})
                                    table_vocal = (vocal_actions(sources, TABLE_CRY_VOCAL)
                                                   if table_scripts and "112" in vocal else {})
                                    if table_vocal:
                                        scripts.update(table_scripts)
                                        if {"23", "24"} <= set(vocal):
                                            scripts.update(metascripts(sources, TABLE_SCRUB_METASCRIPTS))
                                        vocal.update(table_vocal)
                                        candidate["tableActions"].update(table_cry_actions)
                                        lift = candidate["tableActions"]["429"][0]
                                        for prefix, start, end, frames in table_cry:
                                            candidate["tableGroups"][prefix] = {"states": (start, end), "pickup": lift}
                                            for index, (frame, mask, scuffle, sound) in enumerate(frames):
                                                if sound:
                                                    sounds[len(held)] = sound
                                                ids.append(f"{prefix}{index}")
                                                held.append((frame, mask, scuffle))
                                    # The bath joins where the cry on the changing table joined, when its groups and
                                    # its metascripts are all there. A frame is picked up as the state its group ends
                                    # in picks the baby up: with action 442 in state 42, and with action 17 otherwise.
                                    played = {**candidate.get("cribGroups", {}), **candidate.get("chairGroups", {}),
                                              **candidate.get("reachGroups", {})}
                                    bath, bath_actions = (table_groups(sources, master, played, BATH_GROUPS,
                                                                       cues=BATH_CUES)
                                                          if table_vocal else ([], {}))
                                    bath_scripts = metascripts(sources, BATH_METASCRIPTS) if bath else {}
                                    if bath_scripts:
                                        scripts.update(bath_scripts)
                                        # The scrub joins the bath where the follow-up plays action 46 and the poop
                                        # action 64, whose groups and transitions to state 13 and back it plays, and
                                        # the voice holds the vocal actions 23 and 24.
                                        if "46" in variants and "64" in sitting and {"23", "24"} <= set(vocal):
                                            scripts.update(metascripts(sources, BATH_SCRUB_METASCRIPTS))
                                        candidate["bathActions"] = bath_actions
                                        candidate["bathGroups"] = {}
                                        six, lift = candidate["stateSixPickup"], bath_actions["442"][0]
                                        for prefix, start, end, frames in bath:
                                            candidate["bathGroups"][prefix] = {"states": (start, end),
                                                                               "pickup": lift if end == 42 else six}
                                            for index, (frame, mask, scuffle, sound) in enumerate(frames):
                                                if sound:
                                                    sounds[len(held)] = sound
                                                ids.append(f"{prefix}{index}")
                                                held.append((frame, mask, scuffle))
                                # The crawl joins the idle goal where the page asks for it and all its groups play.
                                crawl, crawl_scripts = crawl_groups(sources, master) if include_crawl else ([], {})
                                if crawl:
                                    candidate["scripts"].setdefault("variants", {}).update(crawl_scripts)
                                    candidate["crawl"] = True
                                    idle = idle + crawl
                                    # The spins join the crawl when both play: the page gets each spin's group with
                                    # its aim and pivot commands, and the pivot balls whose points its frames carry.
                                    spins, spin_scripts = spin_groups(sources)
                                    if spins:
                                        candidate["scripts"]["spins"] = spin_scripts
                                        candidate["scripts"]["pivotBalls"] = sorted(
                                            {spin["pivot"][1] for spin in spin_scripts.values()})
                                        idle = idle + spins
                                        # The walk joins the spins when all its groups play: the page gets the group
                                        # of each script of action 432 with its aim commands.
                                        walk, walk_scripts = walk_groups(sources, master)
                                        if walk:
                                            candidate["scripts"]["walk"] = {"groups": walk_scripts}
                                            strides, stride_scripts = target_crawl_groups(sources, master)
                                            candidate["scripts"]["variants"].update(stride_scripts)
                                            idle = idle + walk + strides
                                            # Core pose for script states 23 and 26 while an approached toy is overhead.
                                            wait = chair_frames(sources, master, [("walk-283-", 283, 23, 23)])
                                            if wait:
                                                sitting["283"] = wait[0][0]
                                                idle += wait
                                            # The reaction to clothes joins the walk where the page asks for the
                                            # changing table, whose room holds the clothes, and the cry plays action
                                            # 285, when its groups and metascripts are all there.
                                            clothes = (chair_frames(sources, master, CLOTHES_GROUPS)
                                                       if include_table and "285" in sitting else [])
                                            clothes_scripts = (metascripts(sources, CLOTHES_METASCRIPTS)
                                                               if clothes else {})
                                            if clothes_scripts:
                                                scripts.update(clothes_scripts)
                                                sitting.update({str(action): prefix for prefix, action, *_
                                                                in CLOTHES_GROUPS if action is not None})
                                                idle = idle + clothes
                                            if (include_books and "46" in variants and "390" in variants
                                                    and "64" in sitting and "391" in sitting):
                                                rows = BOOK_GROUPS if clothes_scripts else (*SITTING_52, *BOOK_GROUPS)
                                                book = chair_frames(sources, master, rows)
                                                reactions = metascripts(sources, BOOK_METASCRIPTS) if book else {}
                                                if reactions:
                                                    scripts.update(reactions)
                                                    variants["504"] = [row[0] for row in BOOK_GROUPS]
                                                    sitting["525"] = "clothes-525-"
                                                    idle = idle + book
                                                    # Number Book repeats 478 once per count (0x5bd034–0x5bd08d).
                                                    # The idle and poop scripts already supply 12 and 13. The look
                                                    # and layered sound also play on pages without the music scripts.
                                                    counting = metascripts(sources, (478, 380))
                                                    count_voice = vocal_actions(sources, (379,)) if counting else {}
                                                    if count_voice:
                                                        scripts.update(counting)
                                                        vocal.update(count_voice)
                                            # The pick-up and the swat join the walk, each when all its groups play.
                                            picks, pick_scripts = pick_groups(sources, master)
                                            if picks:
                                                candidate["scripts"]["pickUp"] = {"groups": pick_scripts}
                                                idle = idle + picks
                                                # The play with the held toy and its drop join the pick-up when all
                                                # their groups play and the page holds the baby's voice with the
                                                # layered actions their metascripts push.
                                                holds, hold_actions, drops = hold_groups(sources, master, pick_scripts)
                                                hold_scripts = (metascripts(sources, HOLD_METASCRIPTS)
                                                                if holds and candidate.get("vocalActions") else {})
                                                hold_vocal = (vocal_actions(sources, HOLD_VOCAL)
                                                              if hold_scripts else {})
                                                if hold_vocal:
                                                    scripts.update(hold_scripts)
                                                    candidate["vocalActions"].update(hold_vocal)
                                                    sitting.update(hold_actions)
                                                    candidate["scripts"]["hold"] = {"drop": drops}
                                                    # Transition 592 turns and nods the head before frame 1843.
                                                    # Automatic transitions use their group prefix in the queue.
                                                    back = transition_action(master, 59, HOLD_STATE)
                                                    aims = frame_events(back, sources, 59, HOLD_STATE, aims=True)
                                                    if aims and aims[1]:
                                                        candidate.setdefault("frameEvents", {})["hold-59-7-"] = aims[1]
                                                    # The throw layers 109 one frame before the release cue.
                                                    throw = frame_events(392, sources, *HOLD_STATES[392],
                                                                         cues=HOLD_CUES, layered=True)
                                                    if throw and throw[1]:
                                                        candidate.setdefault("frameEvents", {})["392-0"] = throw[1]
                                                    idle = idle + holds
                                                    if HAND_BITE[0] in layered:
                                                        bites, bite_variants, bite_events = eat_held_groups(sources, master)
                                                        idle += bites
                                                        variants.update(bite_variants)
                                                        candidate.setdefault("frameEvents", {}).update(bite_events)
                                                    if include_grab:
                                                        idle += chair_frames(sources, master, GRAB_GROUPS, cues=(2,))
                                            swats, swat_scripts = swat_groups(sources, master)
                                            if swats:
                                                candidate["scripts"]["swat"] = swat_scripts
                                                idle = idle + swats
                                            # The reaction to music joins the walk where the page asks for it, the
                                            # follow-up plays action 46, the poop action 64 and the bath its
                                            # transition from state 25 to 3, when its groups, those of follow-up 696,
                                            # its metascripts and action 379 are all there
                                            # (babyz/autonomous-play.md#reacting-to-music).
                                            music, music_actions = (
                                                table_groups(sources, master, {}, MUSIC_GROUPS, cues=MUSIC_CUES)
                                                if include_music and "46" in variants and "64" in sitting
                                                and "bath-25-3-" in candidate.get("bathGroups", {}) else ([], {}))
                                            moves, move_actions = (follow_up_groups(sources, master, MUSIC_FOLLOW_UP)
                                                                   if music else ([], {}))
                                            music_scripts = metascripts(sources, MUSIC_METASCRIPTS) if moves else {}
                                            music_vocal = vocal_actions(sources, MUSIC_VOCAL) if music_scripts else {}
                                            if music_vocal:
                                                scripts.update(music_scripts)
                                                # Music supplies the second baby's moves. The first baby's
                                                # follow-up supplies the third baby's moves (46 and 390).
                                                if include_entry_choices:
                                                    scripts.update(metascripts(sources, (696, 697)))
                                                vocal.update(music_vocal)
                                                variants.update(music_actions, **move_actions)
                                                # A throw that hit another baby plays 679 (0x55f5c3). Its two
                                                # scripts pair vocal metascript 676 with the dance's 43 or 60.
                                                if "hold" in candidate["scripts"]:
                                                    scripts.update(metascripts(sources, (676, 679)))
                                                sitting.update({str(action): prefix
                                                                for action, prefix in MUSIC_MOVES.items()})
                                                piano, solo, keys, hits = piano_groups(sources, master)
                                                scripts.update(solo)
                                                sitting.update(keys)
                                                candidate.setdefault("frameEvents", {}).update(hits)
                                                drum, beats, strikes, dock = drum_groups(sources, master)
                                                if drum:
                                                    scripts.update(beats)
                                                    sitting.update(strikes)
                                                    candidate["scripts"]["drum"] = {"align": dock}
                                                # A second baby claps along (0x605a2f). Script 549 uses the
                                                # book's clap and rest and the solo's gaze and blink scripts.
                                                if "504" in variants and "525" in sitting and "547" in scripts:
                                                    scripts.update(metascripts(sources, (549,)))
                                                idle = idle + music + moves + piano + drum
                                # A release at a book or an instrument uses action 538. It shares action 20's
                                # frames and movement sounds, with cue 0 before the frame that starts the glide.
                                if "401" in scripts or "536" in scripts:
                                    drop, complete = held_motion_prefix(538, sources, start_state=LANDING_STATES[0],
                                                                        end_state=LANDING_STATES[1])
                                    cues = [i for i, (_, mask, _) in enumerate(drop) if mask & 1]
                                    if complete and len(cues) == 1 and [
                                            (frame, mask & ~1, scuffle) for frame, mask, scuffle in drop] == landing:
                                        candidate["scripts"]["toyLanding"] = {"cue": cues[0]}
                                # DroppedAtFoodBowl uses the same landing. State 18 scoops, holds and
                                # throws a portion on the floor, then can play the book's reaction 675.
                                if include_tray and "675" in scripts and "hold" in candidate["scripts"]:
                                    rows = (("food-671-", 671, 3, 35), ("food-650-", 650, 35, 35),
                                            ("food-608-", 608, 35, 3))
                                    fight = chair_frames(sources, master, rows, cues=(2, 3), targets=True)
                                    throw = frame_events(608, sources, 35, 3, cues=(3,), layered=True)
                                    if fight and throw and "toyLanding" in candidate["scripts"]:
                                        idle += fight
                                        sitting.update({str(action): prefix for prefix, action, *_ in rows})
                                        candidate.setdefault("frameEvents", {})["608-0"] = throw[1]
                                if include_carry and "hold" in candidate["scripts"]:
                                    carry, spin = carry_groups(sources, master)
                                    if carry and spin["pivot"][1] in candidate["scripts"]["pivotBalls"]:
                                        idle += carry
                                        sitting["384"] = "carry-384-"
                                        candidate["scripts"]["spins"]["584"] = spin
                                if include_greetings and {"536", "479", "66"} <= scripts.keys() and "391" in sitting:
                                    greetings, choices = table_groups(sources, master, {}, GREETING_GROUPS)
                                    programs = metascripts(sources, (664, 665, 666, 667, 668)) if greetings else {}
                                    if programs:
                                        idle += greetings
                                        variants.update(choices)
                                        scripts.update(programs)
                                if include_standing and "walk" in candidate["scripts"] and "vocalActions" in candidate:
                                    standing, choices, programs, practice = standing_groups(
                                        sources, master, playmates="664" in scripts, disco="382" in scripts)
                                    voices = vocal_actions(sources, (22, 108, 109, 110, 111, 361))
                                    if standing and voices:
                                        idle += standing
                                        candidate["scripts"]["standing"] = practice
                                        candidate["scripts"]["variants"].update(choices)
                                        candidate["vocalActions"].update(voices)
                                        scripts.update(programs)
                                        # GetNearestActionForCorePose uses 502 in script state 47 and the lift
                                        # from state 23 in state 48 (0x5944d2, 0x59450a).
                                        lifts.update({47: choices["502"][0], 48: WALK_LIFT})
                                if include_blocks and "hold" in candidate["scripts"]:
                                    blocks, block_frames, block_scripts = block_groups(
                                        sources, master, {row[0] for row in idle})
                                    sitting.update(block_frames)
                                    scripts.update(block_scripts)
                                    idle = idle + blocks
                                if include_grab and "hold" in candidate["scripts"]:
                                    played = {row[0] for row in idle}
                                    rows = [row for row in (*LOW_REACH_TRANSITIONS, *LOW_REACH_GROUPS, *CRAWL_REACH_GROUPS)
                                            if row[0] not in played]
                                    reaches = chair_frames(sources, master, rows, cues=(2, 7))
                                    if reaches:
                                        idle += reaches
                                        idle += chair_frames(sources, master, REPEAT_REACH_TRANSITIONS)
                                        sitting.update({str(n): prefix for prefix, n, *_ in rows if n is not None})
                                if (include_couch and "64" in sitting and {"46", "390"} <= variants.keys()
                                        and "vocalActions" in candidate):
                                    couch_scripts = metascripts(sources, COUCH_METASCRIPTS)
                                    couch_voice = vocal_actions(sources, (113,))
                                    if "bathActions" in candidate:
                                        couch = []
                                        couch_actions = {key: candidate["bathActions"][key] for key in ("294", "535")}
                                    else:
                                        couch, couch_actions = table_groups(sources, master, {}, COUCH_GROUPS,
                                                                            cues=BATH_CUES)
                                    if couch_actions and couch_scripts and couch_voice:
                                        candidate["couchActions"] = couch_actions
                                        scripts.update(couch_scripts)
                                        candidate["vocalActions"].update(couch_voice)
                                        idle += couch
                                # A baby held asleep lands on a pillow with the table's 431 then sleeps on its
                                # tummy. An awake one sits with 577 and can react if the player moves the pillow.
                                # A request to the player uses the same arms-up gesture as the bath and couch.
                                # Standalone rooms with the walk need the postures on either side of it too.
                                if "walk" in candidate["scripts"] and "347" in scripts:
                                    requests = candidate.get("bathActions") or candidate.get("couchActions")
                                    if not requests:
                                        gesture, requests = table_groups(sources, master, {}, REQUEST_GROUPS,
                                                                         cues=BATH_CUES)
                                        idle += gesture
                                    if requests:
                                        variants["294"] = requests["294"]
                                if (include_pillow and crib and "64" in sitting and {"46", "390"} <= variants.keys()
                                        and "vocalActions" in candidate):
                                    pillow_scripts = metascripts(sources, PILLOW_METASCRIPTS)
                                    pillow_voice = vocal_actions(sources, (34, 118))
                                    shared = "table-drop-" in candidate.get("tableGroups", {})
                                    drop = [] if shared else chair_frames(
                                        sources, master, [row for row in TABLE_GROUPS if row[1] == 431])
                                    if (shared or drop) and pillow_scripts and pillow_voice:
                                        candidate["scripts"]["pillow"] = True
                                        scripts.update(pillow_scripts)
                                        candidate["vocalActions"].update(pillow_voice)
                                        idle += drop
                                if include_slide:
                                    played = {row[0] for row in idle} | candidate.get("cribGroups", {}).keys()
                                    rows = [row for row in (*WALK_GROUPS, *CRIB_GROUPS)
                                            if row[0] in ("walk-23-4-", WALK_LIFT) and row[0] not in played]
                                    layers = {}
                                    slide = chair_frames(sources, master, (*SLIDE_GROUPS, *rows), layered=True,
                                                         gesture_layers=layers)
                                    if slide:
                                        idle += slide
                                        lifts[23] = WALK_LIFT
                                        if "vocalActions" in candidate:
                                            if not crib:
                                                candidate["vocalActions"].update(vocal_actions(sources, (681,)))
                                            add_gesture_layers(sources, candidate, "slideLayers", SLIDE_GROUPS, layers)
                                candidate["idleGroups"] = {}
                                six = candidate["stateSixPickup"]
                                # A frame in state 23 or 26 is lifted with the crib's lift from state 23 where the
                                # page holds it, and as a held frame elsewhere.
                                if WALK_LIFT in candidate.get("cribGroups", {}):
                                    lifts = {**lifts, 23: WALK_LIFT, WALK_STATE: WALK_LIFT}
                                for prefix, start, end, frames in idle:
                                    pickup = six if end == 6 else lifts.get(LIFT_STATES.get(start, start), six)
                                    if prefix == "entry-alternate-":
                                        pickup = "held-reference-"
                                        # With transition 286 separate, action 2 can follow it with either strip.
                                        if "crib-3-24-" in candidate.get("cribGroups", {}):
                                            candidate["scripts"].setdefault("variants", {})["2"] = [sitting["2"]] * 3 + [prefix]
                                    # The hand lifts a baby in state 9 or 11 with action 54 (VA 0x594312).
                                    if prefix.startswith(("eat-held-", "reach-9-")):
                                        pickup = lifts[2]
                                    # States 7 and 31 use the same lift as state 4 (VA 0x594362).
                                    if include_carry and start in (7, 31):
                                        pickup = lifts[4]
                                    candidate["idleGroups"][prefix] = {"states": (start, end), "pickup": pickup}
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
                    # State 40 can flex the hand on the floor and in the high chair (0x55e732).
                    if candidate.get("reachGroups") or "460" in candidate.get("chairScripts", {}).get("variants", {}):
                        flex = layered_action(277, sources)
                        if flex and all(count and not sounds for count, sounds in flex):
                            candidate.setdefault("layeredActions", {})["277"] = flex
                    # The frames of the candidate's layered actions and of the baby's animation layers, which a page
                    # that draws the baby live carries with its frames (babyz/live-drawing.md#the-layers).
                    candidate["layerPoses"] = layered_poses(sources, [*candidate.get("layeredActions", {}),
                                                                      *candidate.get("chairVocal", {}),
                                                                      *candidate.get("vocalActions", {})])
                    if include_voices and candidate["layerPoses"]:
                        available = {(r.kind, r.name): r for r in module.resources}
                        base = available.get(("TXT", "CUSND"))
                        names = sound_paths(module, base)[1] if base else []
                        for tag in ("SH", "CR"):
                            listing = available.get(("TXT", tag + "SND"))
                            if ("SCP", tag) in available and listing:
                                child = ScpFile(module.get("SCP", tag), specs)
                                paths = sound_paths(module, listing)[1]
                                same = {i for i, (a, b) in enumerate(zip(names, paths)) if a.casefold() == b.casefold()}
                                add_child_voice(candidate, [("BABY", master), (tag, child)], same)
                    candidate["facePoses"] = face_poses(sources)
            candidates.append(candidate)
    if not candidates:
        raise AssetError(f"Missing baby entry action {action_id}")
    if pose_variant is not None and not 0 <= pose_variant < len(candidates):
        raise AssetError(f"Baby entry action {action_id} has no variant {pose_variant}")
    return {"adoptedIndex": adopted_index, "loadType": load_type, "childScript": child_name,
            "soundList": child_name + "SND", "headerSource": sources[-1][0], "startState": sources[-1][1].start_state,
            "action": action_id, "candidates": candidates}
