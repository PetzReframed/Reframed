"""sprites kind: SPR resources kept byte for byte, with a PNG contact sheet decoded as the game draws frames."""

import struct
import unittest
import zlib

from tests.petz.asset_kind_modules import KindRoundTrip
from tools.petz.assets.kinds import Entry, roundtrip, sprites


def sequence(name: bytes, bits: int, frames: list) -> bytes:
    """frames: (width, height, encoding, run stream)"""
    records, payload = b"", b""
    for width, height, encoding, stream in frames:
        records += struct.pack("<hhhhHHIII", 0, 0, 0, 0, height, width, len(payload), 0, encoding)
        payload += struct.pack("<I", 4 + len(stream)) + stream if stream else b""
    head = bytes([len(name)]) + (name + b"\0" if name else b"")
    return head + struct.pack("<iI", bits, len(frames)) + records + struct.pack("<i", len(payload)) + payload


def sprite(*sequences: bytes) -> bytes:
    offsets = [sum(map(len, sequences[:index])) for index in range(len(sequences))]
    return struct.pack(f"<I{len(offsets)}I", len(offsets), *offsets) + b"".join(sequences)


def palette_bmp() -> bytes:
    table = b"".join(bytes([index, 255 - index, index * 3 % 256, 0]) for index in range(256))
    dib = struct.pack("<IiiHHIIiiII", 40, 1, 1, 1, 8, 0, 4, 0, 0, 0, 0) + table + bytes(4)
    return struct.pack("<2sIHHI", b"BM", 14 + len(dib), 0, 0, 14 + 40 + 1024) + dib


def module(*items):
    entries = [Entry(kind, name, 1033, 0, data) for kind, name, data in items]
    for entry in entries:
        entry.module_entries = entries
    return entries


def png_pixels(data: bytes) -> tuple[int, int, bytes]:
    """(width, height, RGBA) of an 8-bit RGBA PNG whose rows all use filter 0."""
    width, height = struct.unpack_from(">II", data, 16)
    at, compressed = 8, b""
    while at < len(data):
        size, tag = struct.unpack_from(">I4s", data, at)
        compressed += data[at + 8:at + 8 + size] if tag == b"IDAT" else b""
        at += 12 + size
    rows, stride = zlib.decompress(compressed), width * 4 + 1
    assert all(rows[y * stride] == 0 for y in range(height))
    return width, height, b"".join(rows[y * stride + 1:(y + 1) * stride] for y in range(height))


class SpriteFiles(unittest.TestCase):
    def setUp(self):
        indexed = sequence(b"RestA", 8, [(3, 2, 1, bytes([2, 10, 11, 0x81, 0x81, 2, 12, 13])), (0, 0, 5, b"")])
        blended = sequence(b"", 32, [(2, 1, 3, bytes([0x41, 1, 2, 3, 0xC1, 4, 5, 6]))])
        table = struct.pack("<I", 1) + b"Sprite_Rest_X1".ljust(32, b"\0") + b"Resting Thing".ljust(32, b"\0") \
            + struct.pack("<II", 10010, 3)
        self.entries = module(("SPR", "REST_X1", sprite(indexed, blended)), ("BMP", "PALETTE", palette_bmp()),
                              (10, 1003, table))
        self.sprite = self.entries[0]

    def test_spr_is_the_source_and_the_preview_is_named_in_the_note(self):
        files = sprites.to_files([self.sprite])
        self.assertEqual(sorted(files), ["sprites/REST_X1.preview.png", "sprites/REST_X1.spr"])
        self.assertEqual(files[self.sprite.file], self.sprite.data)
        self.assertEqual(self.sprite.note, {"label": "Resting Thing",
                                            "preview": "sprites/REST_X1.preview.png (all frames, game palette)"})
        self.assertEqual(roundtrip(sprites, [self.sprite]), [])

    def test_a_large_sprite_previews_the_first_frame_of_each_sequence(self):
        frames = [(800, 800, 1, bytes([0x80]) * (800 * 800 // 128))] * 3  # transparent runs of 128 pixels
        [entry] = module(("SPR", "BIG", sprite(sequence(b"A", 8, frames), sequence(b"B", 8, frames[:1]))))
        files = sprites.to_files([entry])
        width, height, _ = png_pixels(files["sprites/BIG.preview.png"])
        self.assertEqual((width, height), (800, 800 + sprites.GAP + 800))
        self.assertIn("first frame of each sequence", entry.note["preview"])

    def test_preview_draws_frames_as_the_game_does(self):
        files = sprites.to_files([self.sprite])
        width, height, rgba = png_pixels(files["sprites/REST_X1.preview.png"])
        self.assertEqual((width, height), (3, 2 + sprites.GAP + 1))
        pixel = lambda x, y: tuple(rgba[(y * width + x) * 4:(y * width + x) * 4 + 4])
        self.assertEqual([pixel(0, 0), pixel(1, 0), pixel(2, 0)],
                         [(30, 245, 10, 255), (33, 244, 11, 255), (0, 0, 0, 0)])
        self.assertEqual([pixel(0, 1), pixel(2, 1)], [(0, 0, 0, 0), (39, 242, 13, 255)])
        self.assertEqual([pixel(0, 4), pixel(1, 4)], [(3, 2, 1, 85), (6, 5, 4, 255)])

    def test_a_sprite_that_does_not_decode_keeps_its_bytes_without_a_preview(self):
        [entry] = module(("SPR", "BROKEN", struct.pack("<II", 1, 0) + b"\x05Br"))
        files = sprites.to_files([entry])
        self.assertEqual(list(files), ["sprites/BROKEN.spr"])
        self.assertTrue(entry.note["preview"].startswith("none: "))
        self.assertEqual(roundtrip(sprites, [entry]), [])


class SpriteRoundTrip(KindRoundTrip, unittest.TestCase):
    kind = sprites


if __name__ == "__main__":
    unittest.main()
