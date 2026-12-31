"""The house can prepare a baby and the Baby Book from rebuilt data without Babyz.exe."""

from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from server.petz.assets import PeFile
from server.petz.scp import command_table
from tests.babyz.test_baby_book import book_executable
from tests.babyz.test_baby_drawing import COLORS, write_baby
from tools.babyz.baby_book import BOOK_BITMAPS, book_artwork
from tools.babyz.pose_preview import entry_pose_view
from tools.babyz.program import EXECUTABLE


class RebuiltProgramTests(unittest.TestCase):
    def test_entry_pose_uses_the_same_commands_without_the_program(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            write_baby(root)
            original = entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True)
            data = (root / EXECUTABLE).read_bytes()
            specs = command_table(data)
            (root / "program").mkdir()
            (root / "program/script commands.bin").write_bytes(data[specs[0].file_offset - 14:specs[-1].file_offset + 34])
            (root / EXECUTABLE).unlink()
            self.assertEqual(entry_pose_view(root, COLORS, 0, 0, 0, room_pose=True, interactive=True), original)

    def test_book_artwork_uses_the_same_bitmap_payloads_without_the_program(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            (root / EXECUTABLE).write_bytes(book_executable())
            original = book_artwork(root)
            program = PeFile(root / EXECUTABLE)
            folder = root / "program/bitmaps"
            folder.mkdir(parents=True)
            for number in BOOK_BITMAPS:
                (folder / f"{number}.dib").write_bytes(program.get("2", str(number)))
            (root / EXECUTABLE).unlink()
            self.assertEqual(book_artwork(root), original)
