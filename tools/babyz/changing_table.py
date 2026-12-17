"""The Clothes Closet's changing table on the prepared pages: the tall ledge the hand lets the baby go over
(babyz/clothing.md#the-changing-table-on-the-pages)."""

from tools.babyz.pose_preview import holds_frames

# Area_ClothesCloset::RealInitArea appends one tall ledge to the Area's table and couch list at offset 0x790 (Clothes
# Closet module RVA 0x26f4-0x2778): the bounds that must hold ball 70 when the hand lets the baby go, and the sit point
# ball 70 glides to. It also keeps the turn the baby sits at, 60 units, action 431 and goal 3, BabyGoalChangingTable.
CHANGING_TABLE = ((0, 0, 265, 235), (80, 187))
TABLE_TURN, TABLE_ACTION, TABLE_GOAL = 60, 431, 3


def table_attribute(room: str, pose_view: str) -> str:
    """The Clothes Closet scene's changing table, its bounds, sit point and turn, when the pose view holds the table's
    frames."""
    if room != "Clothes Closet" or not holds_frames(pose_view, "table-drop-"):
        return ""
    rect, point = CHANGING_TABLE
    return f' data-changing-table="{",".join(map(str, (*rect, *point, TABLE_TURN)))}"'
