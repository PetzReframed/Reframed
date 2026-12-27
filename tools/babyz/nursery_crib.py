"""The parts of the prepared Nursery that put the baby to bed: the crib's three places on the scene and the energy the
page shows below the room (babyz/sleep.md)."""

from tools.babyz.pose_preview import holds_frames

# Area_Nursery::RealInitArea appends three tall ledges to the Area's table and couch list at offset 0x790 (Nursery
# module RVA 0x1a29-0x1c58): the bounds that must hold ball 70 when the hand lets the baby go, and the sit point ball 70
# glides to. BabyStateHeld tests them in this order (BabySprite::GetTableCouchNearby, Babyz.exe VA 0x592a56). Each ledge
# also keeps the turn the baby sits at, 2, -7 and 7 units, and action 20 and goal 15, BabyGoalInCrib, the same for all
# three.
CRIB_LEDGES = (((715, 0, 880, 250), (785, 285)), ((595, 0, 790, 250), (675, 285)), ((785, 0, 980, 250), (900, 285)))
CRIB_TURNS, CRIB_ACTION, CRIB_GOAL = (2, -7, 7), 20, 15
# Five updates before the drop's glide ends the crib plays slot rand() % 7 of its sound list,
# Sounds_Area_Nursery_Crib.txt, whose slots 0 to 6 name CRIB1 to CRIB7 (BabyStateDroppedOntoTableCouch::Execute,
# VA 0x5c372c-0x5c3778).
CRIB_SOUNDS = {"crib": range(7)}
# Without a save the page starts from the values that PetzInfoPOD::PetzInfoPOD gives a new baby over the 50 with which
# XBrain::XBrain starts every brain value (VA 0x492f1b): the energy stays at 50, as the meals do, and brain value 3
# becomes 0 (VA 0x5fb7b5, 0x5fb7f8).
FRESH_BRAIN = 50
FRESH_BRAIN3 = 0


def crib_toy_attribute(front: dict) -> str:
    """Sprite_Crib::FixRects grows the top by 150 and trims 25 from the bottom (0x671759, 0x671777)."""
    x, y = front["left"], front["top"]
    return f' data-crib-drop="{x},{y - 150},{x + front["width"]},{y + front["height"] - 25}"'


def crib_attribute(pose_view: str) -> str:
    """The scene's crib places, each with its bounds, sit point and turn, when the pose view holds the crib's frames."""
    if not holds_frames(pose_view, "crib-sit-"):
        return ""
    places = ";".join(",".join(map(str, (*rect, *point, turn)))
                      for (rect, point), turn in zip(CRIB_LEDGES, CRIB_TURNS))
    return f' data-crib-ledges="{places}"'


def energy_output(save: bytes | None = None) -> str:
    """The energy the crib and the hand change and brain value 3, which a shake of the hand tests, from `save` when one
    is given (babyz/sleep.md#what-sleep-changes)."""
    if save is None:
        energy, third = FRESH_BRAIN, FRESH_BRAIN3
    else:
        # The care-field reader takes the save readers of the Nursery's page, which imports this module.
        from tools.babyz.care_fields import read_care_fields

        brains = read_care_fields(save).brains
        energy, third = brains[0], brains[3]
    return (f'<output id="baby-energy" aria-live="polite" data-energy="{energy}" data-brain3="{third}">'
            f'Energy: {energy}</output>')
