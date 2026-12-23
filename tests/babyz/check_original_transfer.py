"""Compare generated adoption transfers with the original Babyz streams in an isolated CPU."""

import argparse
from io import BytesIO
import os
from pathlib import Path
import struct

from server.petz.assets import PeFile
from tests.babyz.test_adoption_transfer import AdoptionTransferTests
from tests.babyz.test_installed_adoption import stock_headshot
from tools.babyz.adoption import APPEARANCES
from tools.babyz.care_fields import BODY, BRAIN_COUNT, read_care_fields
from tools.babyz.nursery_browser import saved_body_and_portraits, saved_header_checksum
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

    # Pages reached by LoadAPet, LoadInfo, PetzInfo and their nested records. No Windows process or disk I/O.
    for page in (0x405, 0x412, 0x42f, 0x430, 0x432, 0x433, 0x474, 0x489, 0x493, 0x4a0, 0x4b9, 0x4ba, 0x599,
                 0x57d, 0x5a8, 0x5b6, 0x5b8, 0x5b9, 0x5ba, 0x5bb, 0x5dc, 0x5df, 0x5e0, 0x5e1, 0x5e2, 0x5e8,
                 0x5eb, 0x5fb, 0x5fc, 0x5fd, 0x601, 0x602, 0x603, 0x604, 0x60a, 0x60b, 0x60c, 0x68a, 0x6b4):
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
    # gcount at +8 and the virtual base containing the stream flags are distinct.
    store(file, file + 32, 0, 0)
    store(file + 32, 0, 16)
    store(file + 20, file + 64, 0)
    table = allocate(12)
    store(table, 0, 0x60135c, 0x601c0a)  # PetzInfo stream writer and reader.

    def prepare(baby, arg=None):
        brains = allocate(0x2c * BRAIN_COUNT)
        store(baby, table)
        store(baby + 0x9b8, brains)
        for index in range(BRAIN_COUNT):
            store(brains + index * 0x2c, 0x6c8784, 0xffffffff)
        store(baby + 0x16b8 + 0x93cf4, allocate(0x1028))
        # PetzInfo::StreamIn links the dependent back to the first record.
        for offset in (0x16ac, 0x95428):
            link = baby + offset
            store(link, 0x6cd9b4, link, link)
        return baby

    prepare(info)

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
        store(this + 8, arg(2))
        return this

    # LoadAPet reserializes each record to a separate checksum stream. Model
    # std::ostream and the full 512-byte blocks (0x5fb4d6). The game sums the
    # last block itself (0x5fb484) and compares both sums to the header.
    records = {}

    def output(this, arg):
        if word(this) != 0x6d1840 or arg(1) != this + 8:
            raise AssertionError("Unexpected checksum stream")
        records[this] = bytearray()
        return this

    def write(this, arg):
        data = cpu.mem_read(arg(1), arg(2))
        if this == file:
            stream.write(data)
            return this
        records[this].extend(data)
        buf = this + 8
        pos, limit = word(buf + 0x1c), word(buf + 0x20)
        while data:
            if pos == limit:
                pos = word(buf + 0x18)
                store(buf + 0x24c, word(buf + 0x24c) + sum(cpu.mem_read(pos, 512)))
            if not 0 < limit - pos <= 512:
                raise AssertionError("Invalid checksum buffer")
            size = min(len(data), limit - pos)
            cpu.mem_write(pos, bytes(data[:size]))
            data = data[size:]
            pos += size
        store(buf + 0x1c, pos)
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
    stub(0x5fbe93, 0, prepare)  # Same preallocated members on the nested PetzInfo.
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

    imported(0x6c827c, 2, output)
    for routine in (0x6c82d8, 0x6c8280, 0x6c8284, 0x6c82fc, 0x6c8244):
        imported(routine, 0, lambda t, a: t)  # Stream base construction and destruction.

    # With the clock held at the saved time, difftime returns zero on the x87
    # stack. The original divides by the length of a day and calls _ftol.
    def elapsed(this, arg):
        if arg(1) != now or arg(2) != now:
            raise AssertionError("Unexpected time away during import")

    imported(0x6c8420, 0, elapsed)
    cpu.mem_write(word(0x6c8420), bytes.fromhex("d9 ee c3"))  # fldz, ret
    store(0x6c8424, stop + 0x424)
    cpu.mem_write(word(0x6c8424), bytes.fromhex("db 5c 24 fc 8b 44 24 fc c3"))  # fistp [esp-4], mov eax,[esp-4], ret

    def run(start, end, limit):
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.emu_start(start, stop, count=limit, timeout=2400000)
        pc = cpu.reg_read(UC_X86_REG_EIP)
        if pc != stop:
            raise AssertionError(f"Stream {start:#x} stopped at instruction {pc:#x}")
        if not cpu.reg_read(UC_X86_REG_EAX) & 255:
            raise AssertionError(f"Stream {start:#x} rejected the transfer at byte {stream.tell()}")
        if stream.tell() != end:
            raise AssertionError(f"Stream {start:#x} stopped at byte {stream.tell()}, expected {end}")

    checkpoints = {0x601c3d: "appearanceAndClothing", 0x601cf2: "words", 0x601d25: "development",
                   0x602a83: "history", 0x602be1: "genome", 0x602f83: "textAndComments"}
    observed = {}

    def record(machine, address, size, data):
        key = checkpoints[address]
        observed[("dependent." if key in observed else "") + key] = stream.tell()

    for address in checkpoints:
        cpu.hook_add(UC_HOOK_CODE, record, begin=address, end=address)
    end = layout["portraits"].start
    # XDib::Load reads a length-prefixed picture after the marker. Its display copy
    # remaps index 253 to 243. XDib::Write must still write the untouched allocation.
    for page in (0x477, 0x499, 0x49a):
        original(page << 12, 4096, UC_PROT_READ | UC_PROT_EXEC)
    if save[end:end + 9] != b"pfmagic2\0":
        raise AssertionError("Missing portrait marker")
    _, portraits = saved_body_and_portraits(save)
    dib_size = 31064
    for dib in portraits:
        if len(dib) != dib_size or struct.unpack_from("<IiiHHII", dib) != (40, 200, 150, 1, 8, 0, 30000):
            raise AssertionError("Expected a 200 by 150 adoption portrait")
    cpu.mem_map(0x7be000, 4096, UC_PROT_READ | UC_PROT_WRITE)  # Saved cursor and palette.
    # Use a distinct game palette to tell the two sources apart. The original
    # copies just the destination index from the game palette (0x4773e4–0x4773f7).
    palette = b"".join(bytes((37, i, 137, 0)) for i in range(256))
    cpu.mem_write(0x7be940, palette)
    pending = iter(portraits)
    sizes = {}

    def global_alloc(this, arg):
        size = arg(2)
        if size != dib_size:
            raise AssertionError("Unexpected portrait allocation")
        handle = allocate(size)
        sizes[handle] = size
        return handle

    def duplicate(this, arg):
        if arg(3) != dib_size:
            raise AssertionError("Unexpected display copy length")
        cpu.mem_write(arg(1), bytes(cpu.mem_read(arg(2), arg(3))))
        return arg(1)

    def create_bitmap(this, arg):
        dib = next(pending)
        display = bytearray(dib)
        display[40 + 243 * 4:40 + 244 * 4] = palette[243 * 4:244 * 4]
        display[1064:] = dib[1064:].replace(b"\xfd", b"\xf3")
        # Check the complete display buffer at the Windows GDI boundary.
        if (arg(2) != arg(5) or arg(3) != 4 or arg(4) != arg(2) + 1064 or arg(6) != 0 or
                cpu.mem_read(arg(2), len(dib)) != display):
            raise AssertionError("Unexpected CreateDIBitmap arguments or pixels")
        return 1

    imported(0x6c82ac, 1, lambda t, a: 0x40)  # setmode
    imported(0x6c82a8, 0, lambda t, a: t)  # flush
    imported(0x6c81a4, 2, global_alloc)
    imported(0x6c81a8, 1, lambda t, a: a(1))  # GlobalLock
    imported(0x6c81b0, 1, lambda t, a: 0)
    imported(0x6c80e8, 1, lambda t, a: sizes[a(1)])
    imported(0x6c80f0, 1, lambda t, a: 0)
    imported(0x6c865c, 2, lambda t, a: 0)  # LoadCursor
    imported(0x6c8660, 1, lambda t, a: 0)
    imported(0x6c86a0, 1, lambda t, a: 1)  # GetDC
    imported(0x6c86a4, 2, lambda t, a: 1)
    imported(0x6c80b0, 6, create_bitmap)
    stub(0x6b4fea, 0, duplicate)
    missing = allocate(4)
    store(stack, stop, file, header, info, 0, 0, missing)
    run(0x5fcf9b, len(save), 2300000 * len(portraits))
    if observed != {key: section.start for key, section in layout.items()
                    if key.removeprefix("dependent.") in checkpoints.values()}:
        raise AssertionError(f"Original reader disagrees with the record boundaries: {observed}")
    # LoadAPet clears the header sum before writing the header to the checksum stream.
    if list(records.values()) != [save[:0x31c] + bytes(2) + save[0x31e:BODY], save[BODY:end]]:
        raise AssertionError("Original writer changed the generated header or body")
    dependent = word(info + 0x95434)
    if word(missing) or bool(dependent) != (len(portraits) == 2) or next(pending, None) is not None:
        raise AssertionError("Original loader did not restore all babies and portraits")
    stream = BytesIO()
    for baby in (info, dependent) if dependent else (info,):
        bitmap = word(baby + 0x16a8)
        if not bitmap or not word(bitmap):
            raise AssertionError("Missing portrait")
        store(file + 8, 0)
        store(stack, stop, file)
        cpu.reg_write(UC_X86_REG_ECX, bitmap)
        run(0x499cde, stream.tell() + dib_size + 4, 250000)
    if stream.getvalue() != save[end + 9:]:
        raise AssertionError("Original writer changed the portraits")
    if save[0xe10]:
        # Feed the original reader's PetSavedColorInfo to XBallz::_loadColorInfo.
        # A nonzero stored fill on an unmarked ball must leave its Linez color alone.
        balls, sprite, linez = allocate(0x9940), allocate(0x188), allocate(0x1e280)
        store(balls + 0xc, sprite)
        store(sprite + 0x184, linez)
        store(linez + 0x1d860, 52, 67)
        store(stack, stop, info + 0x9c8)
        cpu.reg_write(UC_X86_REG_ESP, stack)
        cpu.reg_write(UC_X86_REG_ECX, balls)
        cpu.emu_start(0x4896ed, stop, count=50000, timeout=400000)
        if cpu.reg_read(UC_X86_REG_EIP) != stop:
            raise AssertionError("The original color reader did not finish")
        colors = (word(linez + 0x42a0), word(linez + 0x1d860), word(linez + 0x1d864), word(balls + 0x98f4 + 14 * 4))
        if colors != (8, 22, 67, 9):
            raise AssertionError(f"The original reader disagrees on eyelid, ball or paint colors {colors}")
    return len(save)


def paired(primary, dependent):
    """Exercise the original dependent branch using two independently generated saves."""
    layout = save_layout(primary)
    second = save_layout(dependent)
    body = (primary[BODY:layout["dependentFlag"].start] + b"\x01" +
            dependent[BODY:second["portraits"].start] + primary[layout["tail"]])
    header = bytearray(primary[:BODY])
    struct.pack_into("<H", header, 0x31e, sum(body) & 0xffff)
    struct.pack_into("<H", header, 0x31c, saved_header_checksum(header))
    return bytes(header) + body + primary[layout["portraits"]] + dependent[second["portraits"].start + 9:]


def check(game, all_forms=False):
    exe = PeFile(game / "Babyz.exe")
    module = PeFile(game / "Resource/BabyzRez.dll")
    model, _, _ = stock_headshot(game, module)
    forms = APPEARANCES if all_forms else (APPEARANCES[0], APPEARANCES[-1])
    transfers = []
    for index, form in enumerate(forms):
        words = [[7, [3, 5], 90], [9, [3], 20]] if index % 2 else []
        original, changed = AdoptionTransferTests().check_transfer(module, form, words, model=model)
        transfers.append((original, changed))
        print(f"{form} matched {compare(exe, original)} bytes before import "
              f"and {compare(exe, changed)} after play and a retake.")
    # Retakes have a different picture, body length and time of last play.
    # Exercise both the two-retake case and a dependent with an older save.
    pairs = [(transfers[0][1], transfers[-1][1])]
    if all_forms:
        pairs = [(after, before) for (_, after), (before, _) in zip(transfers[::2], transfers[1::2], strict=True)]
        pairs.extend((a[1], b[1]) for a, b in zip(transfers[::4], transfers[::-4], strict=True))
    for first, second in pairs:
        print(f"Two babies and portraits matched {compare(exe, paired(first, second))} bytes.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--game-dir", default=os.environ.get("BABYZ_GAME_DIR"), type=Path)
    parser.add_argument("--all-forms", action="store_true", help="Compare every stock adoption form")
    args = parser.parse_args()
    if not args.game_dir:
        raise SystemExit("Set BABYZ_GAME_DIR to the original Babyz installation.")
    check(args.game_dir, args.all_forms)
