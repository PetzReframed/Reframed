"""Authored clothing modules for the tests of the garments (babyz/clothing.md#the-clothing-modules)."""
from collections.abc import Iterable
from pathlib import Path

from tests.babyz.test_kitchen_scene import filmstrip, string_block
from tests.babyz.test_room_inventory import catalogue
from tests.petz.fixtures.resource_pe import resource_pe

# The groups of a garment's filmstrip that the hand shows, and the dirty diaper's.
GROUPS, DIRTY_GROUPS = ("DroppedA", "GrabbedA", "RestingA"), ("DroppedDirty", "GrabbedDirty", "RestingDirty")


def write_garment(game_dir: Path, name: str, art: str, kind: str, balls: Iterable[str], textures: Iterable[str] = (),
                  paints: Iterable[str] = (), *, section: str = "[Flat Clothing]", number: int = 15001,
                  flags: int = 0x2003, groups: tuple[str, ...] = GROUPS) -> None:
    """Writes the module `name` of a garment of `kind` with the art name `art`: its description with a comment in each
    part, its catalogue record, its filmstrip of 6 by 4 pixels with `groups`, a diaper's with the dirty ones too, and
    its away frame."""
    parts = ((textures, "textures"), (balls, "ballinfo"), (paints, "paintballs"), ((), "linez"))
    text = f"{section} ; {name}\r\n; kind: Diaper,Coveralls\r\n{kind}\r\n" + "".join(
        f"; {part}\r\n" + "".join(f"{row}\r\n" for row in rows) + f"end ; {part}\r\n" for rows, part in parts)
    groups += DIRTY_GROUPS if kind == "Diaper" else ()
    (game_dir / "Resource/Clothes").mkdir(parents=True, exist_ok=True)
    (game_dir / f"Resource/Clothes/{name}.clo").write_bytes(resource_pe({
        (10, 1003): catalogue((f"Sprite_{art}", number, flags)), (6, 63): string_block(art),
        ("CLZ", art.upper()): text.encode("cp1252"),
        **filmstrip(art.upper(), tuple((group, (0, 0, 6, 4), 70 + index) for index, group in enumerate(groups))),
        **filmstrip(art.upper() + "_AWAY", (("AwayA", (0, 0, 4, 3), 90),))})[0])
