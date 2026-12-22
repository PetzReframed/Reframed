"""Compare a house update with the original game's minute, day and development checks."""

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


def check(game):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_PROT_READ, UC_PROT_EXEC, UC_PROT_WRITE, UC_HOOK_CODE
    from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_EBP, UC_X86_REG_ESP

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    # RunUpdate's minute check, the development accessors, OutForAtLeast10MinutesToday and rand2.
    for page in (0x587000, 0x44a000, 0x598000, 0x4f9000, 0x6ce000):
        size = 8192 if page == 0x6ce000 else 4096
        offset = exe.rva_offset(page - 0x400000, size)
        cpu.mem_map(page, size, UC_PROT_READ | (0 if page == 0x6ce000 else UC_PROT_EXEC))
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


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    check(args.game_dir)
