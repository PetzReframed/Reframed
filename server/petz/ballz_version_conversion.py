"""Version-14 Ballz frames (BHD/BDT) converted to version 15 (bug fix, owner decision 2026-11-03).

Petz 4 and 5 load only version-15 frame files (_LoadBallzHeader 451ae5,
GetRawFramePtr 452242). Petz 3's files are version 14. Every shipped file was
converted for Petz 4 except the Music Box's dog dance frames, so dogs never
dance. The conversion is the one the shipped files show (every Petz 3 / Petz 5
pair that differs only by format): the BHD version word becomes 15 and each
nonzero frame offset grows by 32. The BDT's 0x34-byte header becomes the
0x54-byte version-15 header, with its size grown by 32. The frame data is
unchanged.
"""

import struct
from server.petz.assets import AssetError

CONVERSION = 'bhd14-to-bhd15-v1'
BHD_TABLE = 0xc66
V14_TEXT = b'PFM_[V3.014] (c) 1997 PF.Magic Inc. (Hi Mom!)\x00'
V15_TEXT = b'PFM_[V4.015] (c) 1999 The Learning Company Properties, Inc. (Hi Mom, indeed!)\x00'
GROWTH = len(V15_TEXT) - len(V14_TEXT)


def ballz_version15(kind: str, data: bytes) -> bytes:
    """Return the version-15 bytes of one version-14 BHD or BDT resource."""
    if kind == 'BHD':
        if len(data) < BHD_TABLE or struct.unpack_from('<3h', data, 0) != (BHD_TABLE, 14, 14):
            raise AssetError('Ballz conversion requires a version-14 BHD')
        frames = struct.unpack_from('<i', data, 0xc)[0]
        if frames < 0 or len(data) != BHD_TABLE + frames * 4:
            raise AssetError('Ballz conversion requires an exact BHD frame table')
        out = bytearray(data)
        struct.pack_into('<h', out, 4, 15)
        for offset in range(BHD_TABLE, len(out), 4):
            value = struct.unpack_from('<i', out, offset)[0]
            if value:
                struct.pack_into('<i', out, offset, value + GROWTH)
        return bytes(out)
    if kind == 'BDT':
        header = 6 + len(V14_TEXT)
        if len(data) < header or struct.unpack_from('<ih', data, 0) != (len(data), 14) or data[6:header] != V14_TEXT:
            raise AssetError('Ballz conversion requires a version-14 BDT')
        return struct.pack('<ih', len(data) + GROWTH, 15) + V15_TEXT + data[header:]
    raise AssetError('Ballz conversion covers BHD and BDT only')
