"""Compare room toys with the stock modules' initial draws without executing game code.

--json maps each toy name to [adjective, base, count] rows in draw order.
Each value is base + (rand() >> 2) % count. The two rubber balls' separate
friction lottery is outside this sequence (see test_installed_closet_toys).
"""

import argparse
import json
import os
import subprocess
from pathlib import Path


# Main vtable RVAs. Slot +0x3e8 is InitToyExtraCode in each module.
TABLES = {
    "Rubber Ducky": 0x2590, "Stuffed Man": 0x25a0, "Rattle": 0x3600,
    "Sponge": 0x35b4, "Rag": 0x35b4, "Medicine Dropper": 0x25f0,
    "White Pillow": 0x25fc, "Blue Pillow": 0x25fc,
    "Dogz Plush": 0x35dc, "Catz Plush": 0x35dc,
    "Teddy Bear": 0x2644, "Panda Bear": 0x2644, "Clown Doll": 0x2644,
    "Brown Rag Doll": 0x2644, "Pink Rag Doll": 0x2644, "Big Teddy Bear": 0x264c,
    "Firetruck": 0x2594, "Drum": 0x35e0, "Beach Ball": 0x35a4,
    "Rubber Duo Ball": 0x25a0, "Rubber Star Ball": 0x25a0,
}


def draws(game, name, table):
    import capstone
    import pefile

    with pefile.PE(str(game / "Resource/Toyz" / f"{name}.toy")) as module:
        start = module.get_dword_at_rva(table + 0x3e8) - module.OPTIONAL_HEADER.ImageBase
        rand, = (item.address for entry in module.DIRECTORY_ENTRY_IMPORT
                 for item in entry.imports if item.name == b"rand")
        decoder = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        code = list(decoder.disasm_lite(module.get_data(start, 0x200), start))

    rows = []
    loaded = False
    for i, (address, _, op, args) in enumerate(code):
        # Both rubber balls branch on a separate percentage draw after adjective 36.
        if name in ("Rubber Duo Ball", "Rubber Star Ball") and address == 0x1263:
            if (op, args) != ("call", "edi") or not rows or rows[-1][0] != 36:
                raise ValueError(f"{name}: expected the friction draw at {address:#x}")
            return rows
        if op == "ret":
            if rows:
                return rows
            break
        if op == "mov" and args == f"edi, dword ptr [{rand:#x}]":
            loaded = True
        if (op, args) != ("call", "edi"):
            continue
        # The compiler places the 'this' move on either side of the pushes.
        # For adjective 11 it reuses the divisor in ecx as the index.
        body = [(mnemonic, operands) for _, _, mnemonic, operands in code[i + 1:i + 10]
                if (mnemonic, operands) != ("mov", "ecx, esi")]
        match body:
            case [("sar", "eax, 2"), ("cdq", ""), ("mov", divisor), ("idiv", "ecx"),
                  ("add", offset), ("push", "edx"), ("push", index), ("call", setter)] if (
                    loaded and divisor.startswith("ecx, ") and offset.startswith("edx, ") and
                    setter.endswith(" + 0x23c]")):
                count = int(divisor[5:], 0)
                rows.append((count if index == "ecx" else int(index, 0), int(offset[5:], 0), count))
            case _:
                raise ValueError(f"{name}: unrecognized draw at {address:#x}")
    raise ValueError(f"{name}: incomplete InitToyExtraCode at {start:#x}")


def compare(expected):
    from tools.babyz.nursery_browser import TURNING_TOYS, movable_filmstrips
    from tools.babyz.nursery_preview import DOLLS, RESTING_3D_TOYS

    kinds = {name: row[0] for name, row in (movable_filmstrips() | TURNING_TOYS).items()}
    kinds.update({name: RESTING_3D_TOYS[name][1] for name in DOLLS})
    kinds["Medicine Dropper"] = "medicine-dropper"
    samples = {kinds[name]: rows for name, rows in expected.items()}
    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {ballToy, clockWith, keptIn} from "./tests/babyz/toy-fixture.mjs";
import {bindNurseryToy} from "./web/babyz/intercom.mjs";

for (const [kind, rows] of Object.entries(JSON.parse(readFileSync(0, "utf8")))) {
  for (let first = 0; first < 11; first++) {
    const toy = ballToy(kind + "-closet-1", {toyKind: kind, room: "Playroom", toyAdjectives: Array(39).fill(-1).join()});
    toy.setAttribute("transform", "translate(60 100)");
    toy.closest().addEventListener = () => {};
    const word = i => (first + 3 * i) * 4 + (i % 4);
    let draws = 0;
    const {clock} = clockWith(keptIn(new Map()), () => word(draws++) / 32768);
    bindNurseryToy(toy, clock);
    const fields = toy.dataset.toyAdjectives.split(",").map(Number);
    for (const [i, [index, low, count]] of rows.entries()) {
      assert.equal(fields[index], low + (word(i) >> 2) % count, kind + " attribute " + index);
    }
    const ball = kind === "star-ball" || kind === "duo-ball";
    assert.equal(draws, rows.length + (ball ? (word(rows.length) >> 2) % 100 < 5 ? 1 : 2 : 0), kind);
  }
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(samples), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2])
    print(f"Matched {len(samples)} original toy initializers across 11 sequences each.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    parser.add_argument("--json", action="store_true", help="Print draw order and ranges as JSON.")
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    result = {name: draws(args.game_dir, name, table) for name, table in TABLES.items()}
    if args.json:
        print(json.dumps(result))
    else:
        compare(result)
