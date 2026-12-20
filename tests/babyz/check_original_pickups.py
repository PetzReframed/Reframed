"""Compare the house's generated pickup and sitting actions with Babyz.exe's core pose selector."""

import argparse
import os
from pathlib import Path
import struct

from server.petz.assets import PeFile
from tests.babyz.test_goal_planner import house_actions


def check(game):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_PROT_READ, UC_PROT_WRITE, UC_PROT_EXEC
    from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

    # GetNearestActionForCorePose and its two jump tables read only the sprite's current state.
    exe = PeFile(game / "Babyz.exe")
    start, end = 0x5942ad, 0x59454b
    offset = exe.rva_offset(start - 0x400000, end - start)
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    cpu.mem_map(0x594000, 4096, UC_PROT_READ | UC_PROT_EXEC)
    cpu.mem_write(start, exe.data[offset:offset + end - start])
    baby, stack, returned = 0x100000, 0x103f00, 0x594000
    cpu.mem_map(baby, 0x4000, UC_PROT_READ | UC_PROT_WRITE)
    choices = sorted(set(house_actions()))
    for state, pose, action in choices:
        cpu.mem_write(baby + 0x36c4, struct.pack("<I", state))
        cpu.mem_write(stack, struct.pack("<II", returned, pose))
        cpu.reg_write(UC_X86_REG_ECX, baby)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(start, returned, timeout=100_000, count=64)
        if cpu.reg_read(UC_X86_REG_EIP) != returned:
            raise RuntimeError("Core pose selection did not finish")
        original = cpu.reg_read(UC_X86_REG_EAX)
        if original != action:
            raise AssertionError(f"State {state}, pose {pose}: house action {action}, original action {original}")
    print(f"Matched {len(choices)} pickup and sitting choices.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    check(args.game_dir)
