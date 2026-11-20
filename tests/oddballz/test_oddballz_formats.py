"""The Oddballz data format readers (BHD/BDT version 11, 16-bit SCP, the text tables, PALT, STBL) and the true
lengths of padded resources, on inputs made here (no disk, no asset tree)."""

import struct
import unittest

from server.oddballz import ballz, scp, tables
from server.oddballz.ne import nametable_bytes
from server.oddballz.win16 import strings_bytes
from tools.oddballz.assets.kinds import true_sizes

TEXT = b"(c) 1996 test\0"


def bdt(frames: list, balls: int) -> tuple[bytes, list]:
    """(a BDT resource, its frame offsets) of frames [(bounds, word, [[x, y, z]], [[ball, change]])]."""
    body, offsets = b"", []
    for bounds, word, positions, changes in frames:
        offsets.append(6 + len(TEXT) + len(body))
        body += struct.pack("<7h", *bounds, word) + b"".join(struct.pack("<3h", *position) for position in positions)
        body += struct.pack("<h", len(changes)) + b"".join(struct.pack("<hh", *change) for change in changes)
    assert all(len(positions) == balls for _, _, positions, _ in frames)
    return struct.pack("<IH", 6 + len(TEXT) + len(body), 11) + TEXT + body, offsets


def bhd(balls: list, animations: list) -> bytes:
    """A BHD resource of ball sizes and, per animation, its frame offsets."""
    offsets = [offset for animation in animations for offset in animation]
    header = bytearray(ballz.HEADER_SIZE)
    struct.pack_into("<5H6h", header, 0, ballz.HEADER_SIZE, 14, 11, len(balls), len(offsets), -5, -6, -7, 5, 6, 7)
    struct.pack_into(f"<{len(balls)}H", header, ballz.SIZES_AT, *balls)
    struct.pack_into(f"<{len(balls)}H", header, ballz.SECOND_AT, *[4] * len(balls))
    ends, total = [], 0
    for animation in animations:
        total += len(animation)
        ends.append(total)
    struct.pack_into(f"<H{len(ends)}H", header, ballz.COUNT_AT, len(ends), *ends)
    header[ballz.ENDS_AT + 2 * len(ends):ballz.ENDS_AT + 2 * len(ends) + 6] = b"stray!"  # unused slots are not data
    return bytes(header) + struct.pack(f"<{len(offsets)}I", *offsets)


FRAMES = [((-1, -2, -3, 1, 2, 3), 0, [[1, 2, 3], [-4, -5, -6], [7, 8, 9]], []),
          ((0, 0, 0, 9, 9, 9), 1, [[0, 0, 0], [1, 1, 1], [2, 2, 2]], [[2, -3], [0, 5]]),
          ((0, 0, 0, 0, 0, 0), 2, [[9, 9, 9], [8, 8, 8], [7, 7, 7]], [[1, 1]])]


class BallzTests(unittest.TestCase):
    def test_header_and_frames(self):
        frames, offsets = bdt(FRAMES, 3)
        header = bhd([31, 91, 10], [offsets[:2], [], offsets[2:]])
        found = ballz.header(header + bytes(50))
        self.assertEqual((found["version"], found["balls"], found["frames"]), (11, 3, 3))
        self.assertEqual((found["sizes"], found["second"], found["bounds"]), ([31, 91, 10], [4, 4, 4], [-5, -6, -7, 5, 6, 7]))
        self.assertEqual(found["animations"], [offsets[:2], [], offsets[2:]])
        self.assertEqual(ballz.header_size(header + bytes(50)), len(header))
        self.assertEqual(ballz.frames_size(frames + bytes(99)), len(frames))
        read = ballz.frames(frames, offsets, 3)
        self.assertEqual(read["text"], "(c) 1996 test")
        self.assertEqual([frame["word"] for frame in read["frames"]], [0, 1, 2])
        self.assertEqual(read["frames"][1], {"bounds": [0, 0, 0, 9, 9, 9], "word": 1, "balls": [[0, 0, 0], [1, 1, 1], [2, 2, 2]],
                                             "sizeChanges": [[2, -3], [0, 5]]})
        # A frame is 14 bytes, 6 per ball, a count and 4 per size change: no rotation as in Petz 5's 10-byte balls.
        self.assertEqual([b - a for a, b in zip(offsets, offsets[1:] + [len(frames)])], [14 + 18 + 2, 14 + 18 + 2 + 8, 14 + 18 + 2 + 4])

    def test_an_animation_without_frames(self):
        frames, offsets = bdt([], 3)
        self.assertEqual(ballz.frames(frames, offsets, 3), {"text": "(c) 1996 test", "frames": []})

    def test_refuses_other_versions_and_damage(self):
        frames, offsets = bdt(FRAMES, 3)
        header = bhd([31, 91, 10], [offsets])
        for at, value in ((4, 15), (0, 38), (2, 10), (6, 0), (6, 351), (ballz.COUNT_AT, 0), (ballz.COUNT_AT, 1201),
                          (ballz.ENDS_AT, 2), (ballz.ENDS_AT, 9)):
            damaged = bytearray(header)
            struct.pack_into("<H", damaged, at, value)
            with self.subTest(at=at, value=value), self.assertRaises(ballz.BallzError):
                ballz.header(bytes(damaged))
        with self.assertRaises(ballz.BallzError):
            ballz.header(header[:-1])
        with self.assertRaises(ballz.BallzError):
            ballz.header(bhd([1, 2], [[1, 2], [1]])[:ballz.ENDS_AT] + struct.pack("<HH", 2, 1) + header[ballz.ENDS_AT + 4:])
        for damaged, use in ((frames + b"\0", offsets), (frames[:-1], offsets), (frames, offsets[:-1]),
                             (frames, [offsets[0] + 2] + offsets[1:]), (frames[:4] + b"\x0f\0" + frames[6:], offsets)):
            with self.assertRaises(ballz.BallzError):
                ballz.frames(damaged, use, 3)
        with self.assertRaises(ballz.BallzError):
            ballz.frames(frames, offsets, 4)
        bad_ball, bad_offsets = bdt([((0,) * 6, 0, [[0, 0, 0]] * 3, [[3, 1]])], 3)
        with self.assertRaises(ballz.BallzError):
            ballz.frames(bad_ball, bad_offsets, 3)


def library(actions: list, scripts: list, states=(5, 4, 0)) -> bytes:
    """An SCP resource of actions [(script count, start, end, three words, pool offset)] and scripts [[word, ...]]."""
    pool = [word for script in scripts for word in [len(script) + 1, *script]]
    return (b"(c) test\0" + struct.pack("<4H", *states, len(actions))
            + b"".join(struct.pack("<6HI", count, start, end, *words, offset) for count, start, end, words, offset in actions)
            + struct.pack(f"<I{len(pool)}H", len(pool), *pool))


SCRIPTS = [[30000, 30064], [30000, 30012, 0, 30031, 2416, 30064], [30000, 7, 30064]]
ACTIONS = [(1, 4, 4, (67, 0, 0), 0), (2, 3, 1, (67, 0, 1), 3), (0, 0, 0, (68, 0, 0), 0)]


class ScpTests(unittest.TestCase):
    def test_reads_actions_and_scripts(self):
        data = library(ACTIONS, SCRIPTS)
        found = scp.read(data + bytes(300))
        self.assertEqual((found["text"], found["states"], found["startState"], found["word"]), ("(c) test", 5, 4, 0))
        self.assertEqual((found["size"], found["endPos"]), (len(data), 30064))
        self.assertEqual(found["scripts"], {0: 3, 3: 7, 10: 4})
        self.assertEqual(found["actions"], [{"scripts": [0], "start": 4, "end": 4, "words": [67, 0, 0]},
                                            {"scripts": [3, 10], "start": 3, "end": 1, "words": [67, 0, 1]},
                                            {"scripts": [], "start": 0, "end": 0, "words": [68, 0, 0]}])
        self.assertEqual(found["pool"][3:10], (7, 30000, 30012, 0, 30031, 2416, 30064))

    def test_refuses_damage(self):
        data = library(ACTIONS, SCRIPTS)
        for damaged in (data[:-1], data[:30], b"no terminator", library(ACTIONS, [[30001, 30064]] + SCRIPTS[1:]),
                        library(ACTIONS, [[30000, 30064], [30000, 30063]]), library([(1, 0, 0, (0, 0, 0), 1)], SCRIPTS),
                        library([(4, 0, 0, (0, 0, 0), 0)], SCRIPTS), library(ACTIONS, [[30000]]),
                        b"x\0" + struct.pack("<4H", 1, 1, 0, 9000)):
            with self.assertRaises(scp.ScpError):
                scp.read(damaged)


class TableTests(unittest.TestCase):
    def test_text_tables(self):
        pad = bytes(40)
        self.assertEqual(tables.tag(b"Dynaroo\r\n1 8\r\n" + pad), {"name": "Dynaroo", "tray": 1, "slot": 8})
        self.assertEqual(tables.tips(b"[ODDBALLZ]\r\nstring0=Hop = joy.\r\nstring1=Second\r\n\r\n" + pad), ["Hop = joy.", "Second"])
        self.assertEqual(tables.sound_list(b"Sounds root path=.\r\nSOUNDS\\BB_FDIN1.WAV\r\nBOGUS.WAV\r\n" + pad),
                         {"root": ".", "sounds": ["SOUNDS\\BB_FDIN1.WAV", "BOGUS.WAV"]})
        self.assertTrue(tables.is_sound_list(b"Sounds root path=Sounds\r\n"))
        table = b"DTB Section 1:\r\n\r\n\t   4   75  198\r\n\t   5   -1    0\r\n\r\nDTB Section 2:\r\n\r\n\r\nDTB Section 3:\r\n\t1\r\nEnd of DTB\r\n"
        self.assertEqual(tables.brain_table(table + pad), [[[4, 75, 198], [5, -1, 0]], [], [[1]]])
        listing = b"// Oddballz Palette\r\n23329 PAL BEGIN\r\n  '00 03 00 00'\r\n  'FF 00 80 00'\r\nEND;\r\n\r\n"
        self.assertEqual(tables.palette_text(listing + pad), {"id": 23329, "bytes": bytes.fromhex("00030000ff008000")})
        self.assertEqual(tables.lines(b"caf\xe9\r\n\x93q\x94" + pad), ["caf\xe9", "“q”"])  # Windows-1252
        self.assertEqual(tables.text_size(b"abc\r\n" + pad), 5)

    def test_text_tables_refuse_other_shapes(self):
        for reader, data in ((tables.tag, b"Dynaroo\r\n"), (tables.tag, b"Dynaroo\r\n1 x\r\n"), (tables.tips, b"string0=a\r\n"),
                             (tables.tips, b"[ODDBALLZ]\r\nstring1=a\r\n"), (tables.sound_list, b"SOUNDS\\A.WAV\r\n"),
                             (tables.brain_table, b"DTB Section 1:\r\n 1 2\r\n"), (tables.brain_table, b" 1 2\r\nEnd of DTB\r\n"),
                             (tables.brain_table, b"DTB Section 2:\r\nEnd of DTB\r\n"),
                             (tables.brain_table, b"DTB Section 1:\r\n 1 two\r\nEnd of DTB\r\n"),
                             (tables.palette_text, b"1 PAL BEGIN\r\n'0G'\r\nEND;\r\n"), (tables.palette_text, b"1 PAL BEGIN\r\n'00'\r\n")):
            with self.subTest(reader=reader.__name__, data=data), self.assertRaises(tables.TableError):
                reader(data)

    def test_palette_and_state_names(self):
        colours = bytes.fromhex("000000800000ffffff")
        self.assertEqual(tables.palette_size(colours + bytes(503)), 9)
        self.assertEqual(tables.palette_size(bytes.fromhex("0000008000") + bytes(507)), 6)  # whole colours
        self.assertEqual(tables.palette(colours), ["#000000", "#800000", "#ffffff"])
        self.assertEqual(tables.palette_bytes(tables.palette(colours)), colours)
        for damaged in (b"", colours[:-1], bytes(771)):
            with self.assertRaises(tables.TableError):
                tables.palette(damaged)
        names = b"eCatState_NOTASTATE\0==========eMouseState_waitInHole\0"
        self.assertEqual(tables.state_names_size(names + bytes(300)), len(names) + 1)
        self.assertEqual(tables.state_names(names + bytes(300)), ["eCatState_NOTASTATE", "==========eMouseState_waitInHole"])
        self.assertEqual(tables.state_names(bytes(8)), [])
        with self.assertRaises(tables.TableError):
            tables.state_names_size(b"one\0two")


class TrueSizeTests(unittest.TestCase):
    def test_each_format_gives_its_own_length(self):
        def padded(data: bytes) -> bytes:
            return data + bytes(-len(data) % 512 or 512)

        wave = b"RIFF" + struct.pack("<I", 40) + b"WAVEfmt " + bytes(32)
        bitmap = b"BM" + struct.pack("<I", 70) + bytes(64)
        dib = struct.pack("<IiiHHIIiiII", 40, 3, 2, 1, 8, 0, 0, 0, 0, 2, 0) + bytes(8) + b"\1\2\3\0\4\5\6\0"
        frames, offsets = bdt(FRAMES, 3)
        flh = struct.pack("<IHHHH", 101, 2, 0, 0, 0) + b"".join(
            struct.pack("<4h28xI", 0, 0, width, 2, offset) for width, offset in ((5, 0), (2, 16)))
        group = struct.pack("<HHH", 0, 1, 1) + struct.pack("<BBBBHHIH", 32, 32, 16, 0, 1, 4, 300, 7)
        names = nametable_bytes([(0xFF01, 0x8001, "WAV", "A")])
        script = library(ACTIONS, SCRIPTS)
        strings = strings_bytes(["Load Error"] + [""] * 15)
        resources = [("WAV", "A", wave), ("BMP", "B", bitmap), (2, 21, dib), ("BDT", "ODD0", frames),
                     ("BHD", "ODD", bhd([1, 2, 3], [offsets])), ("FLH", "DI", flh), ("FLM", "DI", bytes(range(24))),
                     (14, 1, group), (3, 7, bytes(range(1, 255)) + bytes(range(1, 47))), (15, 1, names), ("SCP", "DI", script),
                     (6, 1, strings), ("LNZ", "DI", b";dynaroo\r\n[Ballz Info]\r\n"), ("TAG", "DI", b"Dynaroo\r\n1 8\r\n"),
                     ("PALT", 10016, bytes.fromhex("000000ffffff")), ("STBL", 1000, b"a\0b\0\0"), ("XYZ", 5, b"unknown")]
        sizes = true_sizes([(kind, name, padded(data)) for kind, name, data in resources])
        self.assertEqual(sizes[:-1], [len(data) for _, _, data in resources[:-1]])
        self.assertEqual(sizes[-1], 512)  # no reader for the type: the padded length stays
        # Padding that is not zeros (the startup libraries have such) does not change the length.
        stray = [(kind, name, data + b"\x8b\x44\x24" * 40) for kind, name, data in resources[:-1] if kind not in ("LNZ", "TAG", "PALT")]
        self.assertEqual(true_sizes(stray), [len(data) - 120 for _, _, data in stray])

    def test_a_resource_that_is_not_its_format_keeps_its_padded_length(self):
        junk = b"\x01" * 1024
        self.assertEqual(true_sizes([(kind, 1, junk) for kind in ("WAV", "BMP", "BHD", "FLM", 3, 5, 16)]), [1024] * 7)


if __name__ == "__main__":
    unittest.main()
