"""Authored action descriptors and script bytes for Petz and Babyz tests."""
import struct

from server.petz.scp import OPCODE_BASE


def descriptors() -> bytes:
    entries = [
        ("startPos", 0, ""), ("actionDone0", 0, ""), ("sequence2", 2, "ss"),
        ("rand2", 2, "##"), ("playAction2", 2, "a#"),
        ("sequenceToEnd1", 1, "s"), ("sequenceToStart1", 1, "s"), ("endPos", 0, ""),
    ]
    result = bytearray(b"synthetic executable padding".ljust(64, b"\0"))
    for name, count, signature in entries:
        result.extend(struct.pack("<I", count))
        result.extend(signature.encode().ljust(10, b"\0"))
        result.extend(name.encode().ljust(34, b"\0"))
    return bytes(result)


START, DONE, SEQUENCE, RANDOM, CALL, TO_END, TO_START, END = [OPCODE_BASE + i for i in range(8)]


def fixture(bodies: list[list[int]]) -> bytearray:
    header = b"PFM_[V2.001] synthetic fixture".ljust(61, b" ") + b"\0"
    result = bytearray(header + struct.pack("<5I", 2, 0, 0, 0, len(bodies)))
    pool = []
    for index, body in enumerate(bodies):
        result.extend(struct.pack("<4I6HI", index + 10, 1, 0, 1, 65535, 1, 0, 3, 65535, 0, len(pool)))
        pool.extend([len(body) + 1, *body])
    result.extend(struct.pack("<I", len(pool)))
    result.extend(struct.pack(f"<{len(pool)}I", *pool))
    result.extend(header)
    return result
