"""The files the Babyz converter can read from the installation."""

from collections import Counter
from hashlib import sha256
import os
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
import unittest

from tools.babyz.assets.source import read_stock, stock


class AssetSourceTests(unittest.TestCase):
    def test_only_the_reference_modules_and_data_are_listed_once(self):
        rows = stock()
        folders = Counter(PurePosixPath(row["install"]).parent.as_posix() for row in rows)
        self.assertEqual(folders, {".": 2, "Resource": 6, "Resource/Area": 7, "Resource/Clothes": 123,
                                   "Resource/ToyChestz": 3, "Resource/Toyz": 67, "Resource/Songz": 15})
        for key in ("install", "tree"):
            self.assertEqual(len({row[key].casefold() for row in rows}), len(rows))
        names = {row["install"]: row["tree"] for row in rows}
        self.assertNotIn("Resource/Toyz/petza.toy", names)
        self.assertEqual(names["Babyz.exe"], "program")
        self.assertEqual(names["baby.dat"], "adoption/baby.txt")
        for row in rows:
            self.assertGreater(row["size"], 0)
            self.assertRegex(row["sha256"], r"^[0-9a-f]{64}$")
            path = PurePosixPath(row["install"])
            self.assertEqual(row.get("origin", "installation"),
                             "reframed" if path.suffix == ".mid" else "installation")
            if path.parent == PurePosixPath("."):
                continue
            folder = {".env": "rooms", ".dll": "library", ".clo": "clothes", ".toy": "toys",
                      ".chest": "chests", ".mid": "songs"}[path.suffix]
            self.assertEqual(row["tree"], f'{folder}/{path.name if folder == "songs" else path.stem}')

    def test_missing_truncated_appended_and_same_length_replacements(self):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            data = b"original"
            row = {"install": "Resource/Toyz/Ball.toy", "size": len(data), "sha256": sha256(data).hexdigest()}
            file = root / row["install"]
            file.parent.mkdir(parents=True)
            with self.assertRaisesRegex(ValueError, "Ball.toy"):
                read_stock(root, row)
            file.write_bytes(data)
            self.assertEqual(read_stock(root, row), data)
            for contents in (data[:-1], data + b"\0", data[::-1]):
                file.write_bytes(contents)
                with self.assertRaisesRegex(ValueError, "Ball.toy"):
                    read_stock(root, row)

    def test_a_path_cannot_leave_the_installation(self):
        with TemporaryDirectory() as folder:
            root = Path(folder) / "game"
            root.mkdir()
            outside = root.parent / "outside"
            outside.write_bytes(b"ab")
            row = {"size": 2, "sha256": sha256(b"ab").hexdigest()}
            for name in ("../outside", r"..\outside", outside.as_posix()):
                with self.assertRaises(ValueError):
                    read_stock(root, {**row, "install": name})

    def test_an_installed_folder_cannot_link_to_an_external_folder(self):
        with TemporaryDirectory() as folder:
            root = Path(folder) / "game"
            root.mkdir()
            external = root.parent / "external"
            external.mkdir()
            (external / "outside").write_bytes(b"ab")
            try:
                (root / "Resource").symlink_to(external, target_is_directory=True)
            except OSError:
                self.skipTest("Creating a directory link is unavailable")
            with self.assertRaises(ValueError):
                read_stock(root, {"install": "Resource/outside", "size": 2, "sha256": sha256(b"ab").hexdigest()})

    @unittest.skipUnless(os.getenv("BABYZ_GAME_DIR"), "Set BABYZ_GAME_DIR to compare the original Babyz files.")
    def test_all_reference_files_match_the_supplied_installation(self):
        root = Path(os.environ["BABYZ_GAME_DIR"])
        for row in stock():
            if row.get("origin") == "reframed":
                continue
            with self.subTest(file=row["install"]):
                read_stock(root, row)
