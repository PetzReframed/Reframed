"""Compare generated meals with Babyz.exe's care reader, feeding and writer in an isolated CPU."""

import argparse
from base64 import b64decode, b64encode
from io import BytesIO
import json
import os
from pathlib import Path
import struct
import subprocess

from server.petz.assets import PeFile
from tests.babyz.baby_fixture import body, framed
from tools.babyz.care_fields import BODY, BRAINS, BRAIN_COUNT, fed_copy

# Initial fullness and fatness, flavor, random word, final fullness and fatness.
# The same observations run in source CI without an installation or emulator.
MEALS = (
    (47, 50, 5, 199, 51, 51),
    (47, 50, 5, 200, 51, 50),
    (0, 0, 5, 400, 4, 1),
    (99, 100, 5, 0, 100, 100),
    (98, 99, 0, 0, 100, 100),
    (0, 0, 2, 0, 4, 3),
    (97, 96, 1, 0, 100, 99),
)
NOW = 1_800_000_000
CARE_END = BRAINS + BRAIN_COUNT * 4


def browser_meals():
    """Apply the house's meal and save writers to one generated baby per observation."""
    rows = []
    for index, (fullness, fatness, flavor, draw, _, _) in enumerate(MEALS):
        dependent = body() if index % 2 else b""
        source = framed(body(dependent=dependent), 2 if dependent else 1)
        save = fed_copy(source, fullness=fullness, fatness=fatness, last_meal_time=NOW - 300)
        rows.append([b64encode(save).decode("ascii"), flavor, draw, NOW + index])
    script = """
import {readFileSync} from "node:fs";
import {readCareFields, editCareFields} from "./web/babyz/care-fields.mjs";
import {babyJustAteSomething} from "./web/babyz/meals.mjs";
const after = JSON.parse(readFileSync(0, "utf8")).map(([data, flavor, draw, now]) => {
  const save = new Uint8Array(Buffer.from(data, "base64"));
  const fields = babyJustAteSomething(readCareFields(save), flavor, () => draw, now);
  const changed = editCareFields(save, fields);
  readCareFields(changed);
  return Buffer.from(changed).toString("base64");
});
console.log(JSON.stringify(after));
"""
    result = subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(rows),
                            cwd=Path(__file__).resolve().parents[2], text=True, stdout=subprocess.PIPE,
                            check=True, timeout=15)
    for index, ((save, flavor, draw, now), encoded) in enumerate(zip(rows, json.loads(result.stdout), strict=True)):
        before, after = b64decode(save), b64decode(encoded)
        fullness, fatness = MEALS[index][-2:]
        if after != fed_copy(before, fullness=fullness, fatness=fatness, last_meal_time=now):
            raise AssertionError(f"Browser meal {index} changed the wrong save bytes")
        yield before, after, flavor, draw, now


def check(game):
    # Optional local dependency. Neither the executable nor a snapshot of it goes in the house.
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE, UC_PROT_READ, UC_PROT_WRITE, UC_PROT_EXEC
    from unicorn.x86_const import UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP, UC_X86_REG_EAX

    exe = PeFile(game / "Babyz.exe")
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    # Only the meal, flavor, chance, XBrain and fixed save fields are mapped. No OS or filesystem.
    for page in (0x40f000, 0x411000, 0x492000, 0x493000, 0x5a1000, 0x603000):
        cpu.mem_map(page, 4096, UC_PROT_READ | UC_PROT_EXEC)
    for start, end in ((0x40f340, 0x40f35a), (0x4113d0, 0x4113f6), (0x492f81, 0x49311b),
                       (0x493426, 0x493464), (0x5a19e4, 0x5a1ac6), (0x603b72, 0x603d45),
                       (0x603d72, 0x603f44)):
        offset = exe.rva_offset(start - 0x400000, end - start)
        cpu.mem_write(start, exe.data[offset:offset + end - start])
    # Read the virtual slots and stream marker from the same program.
    cpu.mem_map(0x6c8000, 0x13000, UC_PROT_READ)
    for address, size in ((0x6d17f0, 9), (0x6c8784, 0x40), (0x6ce744, 0x660), (0x6da504, 0x23c)):
        offset = exe.rva_offset(address - 0x400000, size)
        cpu.mem_write(address, exe.data[offset:offset + size])
    baby, food, info, brains, stack = 0x100000, 0x108000, 0x10d000, 0x10e000, 0x10ff00
    cpu.mem_map(baby, 0x10000, UC_PROT_READ | UC_PROT_WRITE)

    def store(at, *values):
        cpu.mem_write(at, struct.pack(f"<{len(values)}I", *values))

    store(baby, 0x6ce744)
    store(baby + 0x7560, info)
    store(food, 0x6da504)
    store(info + 0x9b8, brains)
    store(brains + 0x2c + 0x1c, 2)
    store(brains + 0x58 + 0x1c, 1)
    # Replace only the stream, clock and random imports with deterministic in-memory calls.
    read, write, time, rand, returned = range(0x200000, 0x200050, 16)
    cpu.mem_map(read, 4096, UC_PROT_READ | UC_PROT_EXEC)
    for pointer, target in ((0x6c8304, read), (0x6c8308, write), (0x6c841c, time), (0x6c842c, rand)):
        store(pointer, target)
        cpu.mem_write(target, b"\xc2\x08\x00" if target in (read, write) else b"\xc3")

    def transfer(machine, address, _size, _data):
        if address in (rand, time):
            machine.reg_write(UC_X86_REG_EAX, draw if address == rand else now)
            return
        pointer, length = struct.unpack("<II", machine.mem_read(machine.reg_read(UC_X86_REG_ESP) + 4, 8))
        if not 0 < length <= 0x960:
            raise ValueError("Unexpected care field width")
        if address == read:
            machine.mem_write(pointer, stream.read(length))
        else:
            stream.write(machine.mem_read(pointer, length))
        machine.reg_write(UC_X86_REG_EAX, length)

    cpu.hook_add(UC_HOOK_CODE, transfer, begin=read, end=rand)

    def call(start, end, this, argument):
        cpu.reg_write(UC_X86_REG_ECX, this)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        store(stack, returned, argument)
        cpu.emu_start(start, end, timeout=100_000, count=2000)
        if cpu.reg_read(UC_X86_REG_EIP) != end:
            raise RuntimeError(f"Care routine {start:#x} did not finish")

    for index, (before, after, flavor, draw, now) in enumerate(browser_meals()):
        store(food + 0x4364, flavor)
        for file, feed in ((before, True), (after, False)):
            # Load a clean set of fields. Stop either stream before it reaches the appearance cache.
            cpu.mem_write(info, bytes([0xff]) * 0x9b8)
            for slot in range(BRAIN_COUNT):
                store(brains + slot * 0x2c, 0x6c8784, 0xffffffff)
            stream = BytesIO(file[BODY:CARE_END])
            call(0x603d72, 0x603f44, info, 0)
            if stream.tell() != CARE_END - BODY:
                raise AssertionError("Unexpected end of the fixed care block")
            if feed:
                call(0x5a19e4, returned, baby, food)
            stream = BytesIO()
            call(0x603b72, 0x603d45, info, 0)
            if stream.getvalue() != after[BODY:CARE_END]:
                raise AssertionError(f"Original meal {index} differs during {'feeding' if feed else 'reload'}")
    print(f"Matched {len(MEALS)} meals and reloaded every browser care block.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    check(args.game_dir)
