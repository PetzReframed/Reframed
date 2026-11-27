"""Measure opaque horizontal spans shared by eight rows of the original pump base."""
from itertools import groupby
import json
from pathlib import Path
import struct
import sys
from hashlib import sha256

from server.petz.assets import PeFile


def measure(path):
    module = PeFile(path)
    sprite = module.get('SPR', 'PUMP_X1')
    sequence = 8
    assert sprite[sequence + 1:sequence + 1 + sprite[sequence]] == b'PumpA'
    record = sequence + sprite[sequence] + 10
    left, top, _, _, height, width, offset, _, mode = struct.unpack_from('<hhhhHHIII', sprite, record)
    assert mode == 3
    start = record + 28 + offset
    end = start + struct.unpack_from('<I', sprite, start)[0]
    cursor = start + 4
    mask = bytearray()
    while cursor < end:
        command = sprite[cursor]
        count = command & 63 or 64
        opaque = command >> 6 != 0
        mask.extend(bytes([opaque]) * count)
        cursor += 1 + (3 * count if opaque else 0)
    assert cursor == end and len(mask) == width * height
    spans = []
    for y in range(578, top + height, 8):
        bottom = min(y + 8, top + height)
        columns = (all(mask[(row-top)*width+x] for row in range(y, bottom)) for x in range(width))
        for solid, group in groupby(enumerate(columns), key=lambda entry: entry[1]):
            if solid:
                run = [x for x, _ in group]
                spans.append([left + run[0], y, left + run[-1] + 1, bottom])
    return {'module': sha256(module.data).hexdigest(), 'spans': spans}


if __name__ == '__main__':
    print(json.dumps(measure(Path(sys.argv[1]))))
