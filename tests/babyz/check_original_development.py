"""Compare the house with the original game's development and return checks."""

import argparse
import json
import os
from pathlib import Path
import struct
import subprocess

from server.petz.assets import PeFile


def cases():
    for frame in (839, 840, 841, 1680):
        for minutes in (3, 4, 5):
            yield frame, minutes, 2, (0, 1, 6, 4), (4, 0)
    for days in range(11):
        for stages in ((0, 0, 0, 0), (1, 1, 4, 1), (1, 4, 7, 4), (4, 0, 2, 7), (4, 7, 1, 7)):
            for draws in ((0, 4), (4, 0), (8, 32767)):
                yield 840, 4, days, stages, draws


def return_cases():
    for minutes in (180, 181):
        for fullness, dirty, level, fever in ((9, 0, 0, 0), (10, 0, 0, 0), (9, 1, 0, 0),
                                               (40, 1, 0, 0), (40, 0, 1, 1), (18, 0, 2, 0)):
            for spots, pox in ((0, 0), (17, 0), (17, 49), (17, 50), (17, 51), (17, 99), (17, 100)):
                for draw in ((0, 1, 24, 25, 74, 75, 94, 95) if minutes > 180 else (0,)):
                    yield minutes, fullness, dirty, level, fever, spots, pox, (4 * draw, 4 * (99 - draw), 4 * draw, 4 * (99 - draw))


def check(game):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_PROT_READ, UC_PROT_EXEC, UC_PROT_WRITE, UC_HOOK_CODE
    from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_EBP, UC_X86_REG_ESP

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    # RunUpdate's minute check, the development accessors, OutForAtLeast10MinutesToday and rand2.
    for page in (0x587000, 0x44a000, 0x598000, 0x4f9000, 0x6ce000,
                 0x58c000, 0x492000, 0x493000, 0x411000, 0x6c8000):
        size = 8192 if page == 0x6ce000 else 4096
        offset = exe.rva_offset(page - 0x400000, size)
        cpu.mem_map(page, size, UC_PROT_READ | (0 if page >= 0x6c8000 else UC_PROT_EXEC))
        cpu.mem_write(page, exe.data[offset:offset + size])

    def put(address, *words):
        cpu.mem_write(address, struct.pack(f"<{len(words)}I", *words))

    def get(address, count):
        return struct.unpack(f"<{count}I", cpu.mem_read(address, count * 4))

    sprite, info, stack, shell = 0x1000000, 0x1100000, 0x1208000, 0x1300000
    for base, size in ((sprite, 0x8000), (info, 0x96000), (stack - 0x8000, 0x9000), (shell, 4096), (0x7c4000, 4096)):
        cpu.mem_map(base, size, UC_PROT_READ | UC_PROT_WRITE)
    put(sprite, 0x6ce744)  # BabySprite's XSound vtable
    put(sprite + 0x7560, info)
    put(stack - 0x4e4, sprite + 0x3b50)  # RunUpdate receives the AlpoSprite subobject.
    put(0x7c4858, shell)

    def draw(machine, address, size, _):
        # Supply only the CRT rand result. Let rand2 choose the actual threshold.
        machine.reg_write(UC_X86_REG_EAX, remaining.pop(0))
        machine.reg_write(UC_X86_REG_EIP, address + size)

    cpu.hook_add(UC_HOOK_CODE, draw, begin=0x4f9187, end=0x4f9187)
    rows = []
    for tick, minutes, days, stages, words in cases():
        remaining = list(words)
        put(shell + 0x67c, tick)
        put(info + 8, minutes, days)
        put(info + 0x95448, *stages)
        cpu.reg_write(UC_X86_REG_EBP, stack)
        cpu.reg_write(UC_X86_REG_ESP, stack - 0x600)
        cpu.emu_start(0x587553, 0x587652, timeout=100_000, count=900)
        if cpu.reg_read(UC_X86_REG_EIP) != 0x587652:
            raise RuntimeError("Development check did not finish")
        after = (*get(info + 8, 2), *get(info + 0x95448, 4), len(remaining))
        rows.append((tick, minutes, days, stages, words, after))

    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {bindBabyPicking, createBabyState} from "./web/babyz/entry-playback.mjs";
for (const [frame, minutesOut, daysOut, development, draws, expected] of JSON.parse(readFileSync(0, "utf8"))) {
  const doc = {getElementById: id => id === "baby-touch" ? {} : null, addEventListener() {}};
  const scene = {dataset: {}, addEventListener() {}};
  const pose = {dataset: {}, closest: () => scene};
  const baby = createBabyState(doc, () => 0, () => null);
  const clock = {Math: {random() { assert.ok(draws.length); return draws.shift() / 32768; }}};
  const binding = bindBabyPicking(doc, pose, null, clock, null, null, null, null, baby);
  const context = JSON.stringify({frame, minutesOut, daysOut, development, draws});
  Object.assign(baby, {development, minutesOut, daysOut, developmentTicks: frame - 1});
  binding.update();
  assert.deepEqual([baby.minutesOut, baby.daysOut, ...baby.development, draws.length], expected, context);
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(rows), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15)
    print(f"Matched {len(rows)} development updates including random draw counts.")

    # Enter LoadBabyBiorhythms with the whole minutes in eax and the normal game shell.
    # The clock in entry-playback draws the diaper interval separately, so reserve
    # the first two native draws for that interval on long returns.
    brains = info + 0x1000
    put(shell + 0x594, 1)
    put(stack - 0xe0, sprite)
    put(info + 0x9b8, brains)
    cpu.hook_add(UC_HOOK_CODE, draw, begin=0x4113d7, end=0x4113d7)
    rows = []
    for minutes, fullness, dirty, level, fever, spots, pox, words in return_cases():
        remaining = [0, 0, *words] if minutes > 180 else list(words)
        values = [19, fullness, 48, 3, 4, level, pox, 7, 12]
        for index, value in enumerate(values):
            put(brains + 0x2c * index, 0x6c8784, value)
        put(info + 0x9545c, dirty)
        put(info + 0x95468, spots)
        put(info + 0x95480, fever)
        cpu.reg_write(UC_X86_REG_EBP, stack)
        cpu.reg_write(UC_X86_REG_ESP, stack - 0x600)
        cpu.reg_write(UC_X86_REG_EAX, minutes)
        cpu.emu_start(0x58c427, 0x58cb90, timeout=100_000, count=1600)
        if cpu.reg_read(UC_X86_REG_EIP) != 0x58cb90:
            raise RuntimeError("Return check did not finish")
        after = [get(brains + 0x2c * index + 4, 1)[0] for index in range(7)]
        after += [get(info + 0x95480, 1)[0], len(remaining)]
        rows.append((minutes, values, dirty, fever, spots, words, after))

    script = """
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {authoredBaby} from "./tests/babyz/kept-baby-fixture.mjs";
import {bindBabyzStorage} from "./web/babyz/storage-page.mjs";
import {encodeBabySave} from "./web/babyz/storage.mjs";
for (const [minutes, brains, dirty, fever, spots, draws, expected] of JSON.parse(readFileSync(0, "utf8"))) {
  const context = JSON.stringify({minutes, brains, dirty, fever, spots, draws});
  const data = {room: "Nursery", diaperStatus: String(dirty), initialSick: String(fever), initialSpots: "0".repeat(spots)};
  const saved = 1000000000;
  const save = encodeBabySave(authoredBaby({brains, saved}));
  const button = {addEventListener() {}};
  const nodes = {"babyz-storage": {dataset: data}, "babyz-storage-status": {},
    "babyz-back-up": button, "babyz-restore": button, "babyz-restore-file": button,
    "babyz-saved-baby": {textContent: JSON.stringify({id: "0".repeat(64), save})}};
  const doc = {getElementById: id => nodes[id], addEventListener() {}};
  bindBabyzStorage(doc, {getStorage: () => null, getSession: () => null, now: () => saved + minutes * 60,
    random: () => { assert.ok(draws.length, context); return draws.shift(); }});
  const fields = ["energy", "fullness", "fatness", "brain3", "brain4", "brain5", "brain6", "sick"];
  assert.deepEqual([...fields.map(key => Number(data[key])), draws.length], expected, context);
}
"""
    subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(rows), text=True, check=True,
                   cwd=Path(__file__).resolve().parents[2], timeout=15)
    print(f"Matched {len(rows)} returns including illness draws.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    check(args.game_dir)
