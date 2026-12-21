"""Compare generated adoption transfers with the original Babyz streams in an isolated CPU."""

import argparse
from io import BytesIO
import os
from pathlib import Path
import struct

from server.petz.assets import PeFile
from tests.babyz.test_adoption_transfer import AdoptionTransferTests
from tools.babyz.adoption import APPEARANCES
from tools.babyz.care_fields import BODY, BRAIN_COUNT, read_care_fields
from tools.babyz.save_layout import save_layout


def compare(exe, save):
    from unicorn import Uc, UC_ARCH_X86, UC_MODE_32, UC_HOOK_CODE, UC_PROT_READ, UC_PROT_WRITE, UC_PROT_EXEC
    from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_ECX, UC_X86_REG_EIP, UC_X86_REG_ESP

    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    layout = save_layout(save)
    now = read_care_fields(save).saved_time
    stream = BytesIO(save)

    def original(address, size, access):
        start = exe.rva_offset(address - 0x400000, size)
        cpu.mem_map(address, size, access)
        cpu.mem_write(address, exe.data[start:start + size])

    # Pages reached by LoadInfo, PetzInfo and their nested records. No Windows process or disk I/O.
    for page in (0x412, 0x42f, 0x430, 0x432, 0x433, 0x474, 0x489, 0x493, 0x4a0, 0x4b9, 0x4ba, 0x599,
                 0x5a8, 0x5b6, 0x5b8, 0x5b9, 0x5ba, 0x5bb, 0x5dc, 0x5df, 0x5e0, 0x5e1, 0x5e2, 0x5e8,
                 0x5eb, 0x601, 0x602, 0x603, 0x604, 0x60a, 0x60b, 0x60c, 0x68a, 0x6b4):
        original(page << 12, 4096, UC_PROT_READ | UC_PROT_EXEC)
    original(0x6c8000, 0xb0000, UC_PROT_READ)
    cpu.mem_map(0x7c7000, 4096, UC_PROT_READ)  # Empty download catalogue for the visual breed lookup.
    cpu.mem_map(0, 4096, UC_PROT_WRITE | UC_PROT_READ)  # Thread exception chain.
    cpu.mem_map(0x100000, 0x200000, UC_PROT_WRITE | UC_PROT_READ)
    info, header, stack, file, heap = 0x100000, 0x1a0000, 0x1aff00, 0x1b0000, 0x1b0100
    stop = 0x300000
    cpu.mem_map(stop, 4096, UC_PROT_READ | UC_PROT_EXEC)

    def word(address):
        return struct.unpack("<I", cpu.mem_read(address, 4))[0]

    def store(address, *values):
        cpu.mem_write(address, struct.pack(f"<{len(values)}I", *values))

    def allocate(size):
        nonlocal heap
        address = heap
        heap += (size + 15) & ~15
        if heap >= stop:
            raise MemoryError("Original transfer exceeded its scratch space")
        return address

    # Only the preallocated members used before the reader constructs the rest of the baby.
    store(file, file, 0, 0)
    brains = allocate(0x2c * BRAIN_COUNT)
    store(info + 0x9b8, brains)
    for index in range(BRAIN_COUNT):
        store(brains + index * 0x2c, 0x6c8784, 0xffffffff)
    store(info + 0x16b8 + 0x93cf4, allocate(0x1028))

    def stub(address, popped, callback):
        def invoke(machine, pc, size, data):
            sp = cpu.reg_read(UC_X86_REG_ESP)
            result = callback(cpu.reg_read(UC_X86_REG_ECX), lambda i: word(sp + 4 * i))
            if result is not None:
                cpu.reg_write(UC_X86_REG_EAX, result)
        cpu.mem_write(address, b"\xc2" + struct.pack("<H", popped * 4))
        cpu.hook_add(UC_HOOK_CODE, invoke, begin=address, end=address)

    def imported(slot, popped, callback):
        address = stop + slot - 0x6c8000
        store(slot, address)
        stub(address, popped, callback)

    def take(size):
        data = stream.read(size)
        if len(data) != size:
            raise EOFError("Original reader passed the end of the generated file")
        return data

    def read(this, arg):
        cpu.mem_write(arg(1), take(arg(2)))
        return this

    def write(this, arg):
        stream.write(cpu.mem_read(arg(1), arg(2)))
        return this

    # Each Linez object gets its own C++ string stream with a NUL-terminated cache.
    buffers = {}

    def cache(this, arg):
        buf = allocate(16)
        store(buf, file, buf, 0)
        store(this + 0xad4, buf)

    def until(this, arg):
        end = save.index(bytes([arg(2)]), stream.tell())
        buffers[arg(1)] = take(end - stream.tell())
        return this

    def put(this, arg):
        buffers[this] += bytes([arg(1) & 255])
        return this

    def string(this, arg):
        address = allocate(len(buffers[this]))
        cpu.mem_write(address, buffers[this])
        return address

    def copy(this, arg):
        name = bytes(cpu.mem_read(arg(2), 256)).split(b"\0", 1)[0]
        cpu.mem_write(arg(1), name + b"\0")
        return arg(1)

    def fill(this, arg):
        if arg(3) > 0x100000:
            raise MemoryError("Excessive fill in transfer")
        cpu.mem_write(arg(1), bytes([arg(2) & 255]) * arg(3))
        return arg(1)

    def cast(this, arg):
        # The three checked downcasts from Chromosome to sprite, behavior and looks.
        tables = {0x79a740: 0x6d07d0, 0x79a6f8: 0x6d07dc, 0x79a6d8: 0x6d07e8}
        if arg(3) != 0x79a720 or word(arg(1)) != tables[arg(4)]:
            raise AssertionError("Unexpected chromosome type")
        return arg(1)

    stub(0x4a0ca4, 0, lambda t, a: allocate(a(1)))
    stub(0x4a0cb5, 0, lambda t, a: None)
    stub(0x4b9e48, 0, cache)
    stub(0x6b4ff0, 0, lambda t, a: int(cpu.mem_read(a(1), a(3)) != cpu.mem_read(a(2), a(3))))
    imported(0x6c8304, 2, read)
    imported(0x6c8308, 2, write)
    imported(0x6c8294, 2, until)
    imported(0x6c82a4, 0, lambda t, a: take(1)[0])
    imported(0x6c829c, 1, put)
    imported(0x6c82a0, 0, string)
    imported(0x6c839c, 0, fill)
    imported(0x6c8400, 0, copy)
    imported(0x6c8404, 0, lambda t, a: cpu.mem_read(a(1), 0x10000).index(b"\0"))
    imported(0x6c8418, 0, cast)
    imported(0x6c841c, 0, lambda t, a: now)

    def call(start, this, end):
        store(stack, stop, file)
        cpu.reg_write(UC_X86_REG_ECX, this)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(start, stop, count=250000, timeout=1200000)
        if cpu.reg_read(UC_X86_REG_EIP) != stop or stream.tell() != end:
            raise AssertionError(f"Stream {start:#x} stopped at byte {stream.tell()}, expected {end}")

    checkpoints = {0x601c3d: "appearanceAndClothing", 0x601cf2: "words", 0x601d25: "development",
                   0x602a83: "history", 0x602be1: "genome", 0x602f83: "textAndComments"}
    observed = {}

    def record(machine, address, size, data):
        observed[checkpoints[address]] = stream.tell()

    for address in checkpoints:
        cpu.hook_add(UC_HOOK_CODE, record, begin=address, end=address)
    end = layout["portraits"].start
    call(0x5ebd12, header, BODY)
    call(0x601c0a, info, end)
    if observed != {key: layout[key].start for key in checkpoints.values()}:
        raise AssertionError(f"Original reader disagrees with the record boundaries: {observed}")
    stream = BytesIO()
    call(0x5ebc8e, header, BODY)
    call(0x60135c, info, end)
    if stream.getvalue() != save[:end]:
        raise AssertionError("Original writer changed the generated header or body")
    return end


def check(game):
    exe = PeFile(game / "Babyz.exe")
    module = PeFile(game / "Resource/BabyzRez.dll")
    for form, words in ((APPEARANCES[0], []), (APPEARANCES[-1], [[7, [3, 5], 90], [9, [3], 20]])):
        original, changed = AdoptionTransferTests().check_transfer(module, form, words)
        print(f"Matched {compare(exe, original)} bytes before import and {compare(exe, changed)} after play.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    check(args.game_dir)
