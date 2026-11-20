"""The 16-bit NE module reader and the 16-bit resource templates, on inputs made here (no disk, no asset tree)."""

import struct
import unittest

from server.oddballz import win16
from server.oddballz.ne import Module, NeError, nametable, nametable_bytes
from tests.oddballz.oddballz_fixtures import ne_module

NAMES = [(0xFF01, 0x8001, "WAV", "BIRD2"), (0xFF01, 0x8002, "WAV", "AN_PAIN2"), (0xFF02, 0x03E8, "STBL", "")]
RESOURCES = [(15, 1, nametable_bytes(NAMES)), (0x7F01, 1, b"RIFF" + bytes(40)), (0x7F01, 2, b"x" * 512),
             (0x7F02, 1000, b"one\0two\0\0"), (6, 4, b"\0\0\x02DI" + bytes(13)), ("TEXT", "HELLO", b"named"),
             (0x7F03, 7, b"unnamed")]


class ModuleTests(unittest.TestCase):
    def test_reads_segments_and_resources(self):
        data = ne_module(RESOURCES, segments=(b"\xcb" * 20, b"data" * 300))
        module = Module(data)
        self.assertEqual((module.name, module.description, module.shift, module.resource_shift), ("TESTMOD", "", 9, 9))
        self.assertEqual([(segment.number, segment.size) for segment in module.segments], [(1, 20), (2, 1200)])
        self.assertEqual(data[module.segments[1].offset:module.segments[1].offset + 8], b"datadata")
        self.assertTrue(all(segment.offset % 512 == 0 for segment in module.segments))
        found = {(resource.type, resource.name): resource for resource in module.resources}
        # The NAMETABLE names the numbered custom resources; an empty name leaves the number; others keep theirs.
        self.assertEqual(list(found), [(15, 1), ("WAV", "BIRD2"), ("WAV", "AN_PAIN2"), ("STBL", 1000), (6, 4),
                                       ("TEXT", "HELLO"), (0x7F03, 7)])
        self.assertEqual(module.names, NAMES)
        self.assertEqual((found[("WAV", "BIRD2")].type_id, found[("WAV", "BIRD2")].name_id), (0xFF01, 0x8001))
        self.assertEqual(found[("WAV", "BIRD2")].flags, 0x0C30)

    def test_resources_are_padded_to_the_alignment_unit(self):
        module = Module(ne_module(RESOURCES))
        found = {(resource.type, resource.name): resource for resource in module.resources}
        bird, pain, text = found[("WAV", "BIRD2")], found[("WAV", "AN_PAIN2")], found[("TEXT", "HELLO")]
        self.assertEqual((bird.size, pain.size, text.size), (512, 512, 512))
        self.assertEqual(module.resource_bytes(bird), b"RIFF" + bytes(508))
        self.assertEqual(module.resource_bytes(pain), b"x" * 512)  # already a whole unit: no padding
        self.assertEqual(module.resource_bytes(text), b"named" + bytes(507))
        self.assertTrue(all(resource.offset % 512 == 0 for resource in module.resources))
        other = Module(ne_module(RESOURCES, shift=4, padding=b"\xee"))
        self.assertEqual(other.resource_bytes(other.resources[5]), b"named" + b"\xee" * 11)

    def test_module_without_resources(self):
        module = Module(ne_module([]))
        self.assertEqual((module.resources, module.names, len(module.segments)), ([], [], 1))

    def test_refuses_what_is_not_an_ne_module(self):
        data = ne_module(RESOURCES)
        for damaged in (b"", b"MZ", b"ZM" + data[2:], data[:0x40] + b"PE" + data[0x42:], data[:0x60],
                        data[:0x3C] + struct.pack("<I", len(data)) + data[0x40:]):
            with self.assertRaises(NeError):
                Module(damaged)

    def test_refuses_tables_that_point_outside_the_module(self):
        data = ne_module(RESOURCES)
        module = Module(data)
        last = module.resources[-1]
        with self.assertRaises(NeError):
            Module(data[:last.offset + 100])  # the last resource is cut off
        with self.assertRaises(NeError):
            Module(data[:module.segments[0].offset + 5])
        base = 0x40
        with self.assertRaises(NeError):
            Module(data[:base + 0x1C] + struct.pack("<H", 300) + data[base + 0x1E:])  # more segments than accepted

    def test_nametable_round_trip_and_damage(self):
        blob = nametable_bytes(NAMES)
        self.assertEqual(nametable(blob + bytes(100)), NAMES)  # padding after the closing zero is ignored
        self.assertEqual(blob[:16], b"\x10\x00\x01\xff\x01\x80WAV\0BIRD2\0")  # the length counts the whole record
        with self.assertRaises(NeError):
            nametable(blob[:10])
        with self.assertRaises(NeError):
            nametable(struct.pack("<HHH", 9, 1, 1) + b"A\0B")  # the second name is not closed


class TemplateTests(unittest.TestCase):
    def test_string_block(self):
        values = [""] * 16
        values[2], values[5], values[15] = "DI", "Copyright \xa9 1996", {"hex": "8141"}
        blob = win16.strings_bytes(values)
        self.assertEqual(blob[:6], b"\0\0\x02DI\0")
        self.assertEqual(win16.strings(blob + bytes(300)), (values, len(blob)))
        with self.assertRaises(ValueError):
            win16.strings(blob[:-1])
        with self.assertRaises(ValueError):
            win16.strings_bytes(["x" * 256] + [""] * 15)

    def test_dialog(self):
        value = {"caption": "Name Your Oddballz", "x": 3, "y": 12, "width": 78, "height": 311, "style": "0x80C800C0",
                 "menu": "", "class": "", "font": {"size": 8, "face": "MS Sans Serif"},
                 "controls": [
                     {"id": 100, "class": "Static", "text": "Name:", "x": 2, "y": 5, "width": 74, "height": 8, "style": "0x50000000"},
                     {"id": 101, "class": "Edit", "text": "", "x": 2, "y": 15, "width": 74, "height": 12, "style": "0x50810080"},
                     {"id": 65535, "class": "Static", "text": 2100, "x": 0, "y": 0, "width": 16, "height": 16, "style": "0x50000003"},
                     {"id": 1, "class": {"name": "BorBtn"}, "text": "OK", "x": 5, "y": 40, "width": 30, "height": 14,
                      "style": "0x50010001", "data": "0102"},
                     {"id": 2, "class": 0x8A, "text": "", "x": 0, "y": 0, "width": 1, "height": 1, "style": "0x00000000"}]}
        blob = win16.dialog_bytes(value)
        self.assertEqual(win16.dialog(blob + bytes(77)), (value, len(blob)))
        self.assertEqual(blob[4], 5)  # the control count is one byte
        plain = dict(value, style="0x80C80080", controls=[])
        del plain["font"]
        self.assertEqual(win16.dialog(win16.dialog_bytes(plain)), (plain, 4 + 9 + 3 + len("Name Your Oddballz")))
        named = dict(plain, menu=1000)
        self.assertEqual(win16.dialog(win16.dialog_bytes(named))[0]["menu"], 1000)
        for cut in (3, 12, 40, len(blob) - 1):
            with self.assertRaises(ValueError):
                win16.dialog(blob[:cut])

    def test_menu(self):
        value = {"items": [
            {"flags": "0x0010", "text": "&File", "items": [
                {"flags": "0x0000", "id": 110, "text": "&Activate Screen Saver Now"},
                {"flags": "0x0080", "id": 109, "text": "E&xit"}]},
            {"flags": "0x0090", "text": "&Help", "items": [
                {"flags": "0x0000", "id": 0, "text": ""},
                {"flags": "0x0090", "text": "More", "items": [{"flags": "0x0088", "id": 7, "text": "Checked"}]}]}]}
        blob = win16.menu_bytes(value)
        self.assertEqual(blob[:10], b"\0\0\0\0\x10\0&Fil")
        self.assertEqual(win16.menu(blob + bytes(40)), (value, len(blob)))
        with self.assertRaises(ValueError):
            win16.menu(blob[:-3])
        with self.assertRaises(ValueError):
            win16.menu(b"\1\0\0\0" + blob[4:])

    def test_version(self):
        value = {"key": "VS_VERSION_INFO", "value": "bd04effe" + "00" * 48, "children": [
            {"key": "StringFileInfo", "children": [{"key": "040904E4", "children": [
                {"key": "CompanyName", "text": "PF. Magic", "open": True},
                {"key": "FileDescription", "text": "Feature reduced trial egg"},
                {"key": "LegalCopyright", "text": "Copyright \xa9 1996 PF. Magic"}]}]},
            {"key": "VarFileInfo", "children": [{"key": "Translation", "value": "0904e404"}]}]}
        blob = win16.version_bytes(value)
        self.assertEqual(struct.unpack_from("<HH", blob), (len(blob), 52))
        self.assertEqual(win16.version(blob + bytes(200)), (value, len(blob)))
        company = blob.index(b"CompanyName\0")
        self.assertEqual(struct.unpack_from("<HH", blob, company - 4), (4 + 12 + 9, 9))  # no closing NUL in its length
        self.assertEqual((company - 4) % 4, 0)
        with self.assertRaises(ValueError):
            win16.version(blob[:60])


if __name__ == "__main__":
    unittest.main()
