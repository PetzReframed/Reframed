from dataclasses import asdict
from hashlib import sha256
from pathlib import Path
import os
import struct
import unittest

from petz.assets import AssetError, AssetStore, PeFile
from petz.scp import (
    OPCODE_BASE, Expression, ScpFile, ScriptLibrary, command_table, motion_frames,
)


def descriptors() -> bytes:
    entries = [
        ("startPos", 0, ""), ("actionDone0", 0, ""), ("sequence2", 2, "ss"),
        ("rand2", 2, "##"), ("playAction2", 2, "a#"), ("endPos", 0, ""),
    ]
    result = bytearray(b"synthetic executable padding".ljust(64, b"\0"))
    for name, count, signature in entries:
        result.extend(struct.pack("<I", count))
        result.extend(signature.encode().ljust(10, b"\0"))
        result.extend(name.encode().ljust(34, b"\0"))
    return bytes(result)


START, DONE, SEQUENCE, RANDOM, CALL, END = [OPCODE_BASE + i for i in range(6)]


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


class DescriptorTests(unittest.TestCase):
    def test_descriptors_are_discovered_without_absolute_offsets(self):
        table = command_table(b"prefix" + descriptors())
        self.assertEqual([spec.name for spec in table], ["startPos", "actionDone0", "sequence2", "rand2", "playAction2", "endPos"])
        self.assertEqual(table[2].argument_count, 2)
        self.assertEqual(table[2].type_signature, "ss")
        self.assertEqual(table[2].opcode, SEQUENCE)

    def test_ambiguous_table_rejected(self):
        with self.assertRaisesRegex(AssetError, "uniquely"):
            command_table(descriptors() + descriptors())

    def test_missing_table_rejected(self):
        with self.assertRaises(AssetError):
            command_table(b"unrelated data")

    def test_truncated_table_rejected(self):
        with self.assertRaises(AssetError):
            command_table(descriptors()[:-20])

    def test_type_signature_surplus_is_preserved(self):
        data = bytearray(descriptors())
        data[64 + 2 * 48 + 4:64 + 2 * 48 + 7] = b"ss#"
        table = command_table(data)
        self.assertEqual(table[2].argument_count, 2)
        self.assertEqual(table[2].type_signature, "ss#")


class ScpTests(unittest.TestCase):
    def parse(self, data: bytes) -> ScpFile:
        return ScpFile(data, command_table(descriptors()))

    def test_actions_and_script_boundaries(self):
        scp = self.parse(fixture([[START, SEQUENCE, 2, 4, END], [START, 7, END]]))
        self.assertEqual(len(scp.actions), 2)
        self.assertEqual(len(scp.scripts), 2)
        self.assertEqual(scp.actions[10].scripts, (0,))
        self.assertEqual(scp.actions[11].scripts, (6,))
        self.assertEqual(scp.actions[10].metadata, (65535, 1, 0, 3, 65535, 0))
        script = scp.scripts[0]
        self.assertEqual(script.instructions[1].word_offset, 2)
        self.assertEqual(motion_frames(script), [2, 3, 4])
        self.assertEqual(motion_frames(scp.scripts[6]), [7])

    def test_nested_random_operands_keep_command_alignment(self):
        scp = self.parse(fixture([[START, CALL, 4, RANDOM, 0xFFFFFFEC, RANDOM, 10, 20, END]]))
        script = scp.scripts[0]
        self.assertEqual(len(script.instructions), 3)
        self.assertEqual(script.instructions[1].arguments,
                         (4, Expression("rand2", (-20, Expression("rand2", (10, 20))))))
        self.assertEqual(asdict(script)["instructions"][1]["arguments"][1]["command"], "rand2")

    def test_unknown_opcode_rejected(self):
        with self.assertRaisesRegex(AssetError, "Unknown SCP opcode"):
            self.parse(fixture([[START, OPCODE_BASE + 500, END]]))

    def test_command_cannot_be_used_as_an_operand(self):
        with self.assertRaisesRegex(AssetError, "operand expression"):
            self.parse(fixture([[START, CALL, START, 2, END]]))

    def test_excessive_expression_nesting_rejected(self):
        body = [START, CALL, 1] + [RANDOM, 0] * 18 + [0, END]
        with self.assertRaisesRegex(AssetError, "nested"):
            self.parse(fixture([body]))

    def test_truncated_operands_rejected(self):
        with self.assertRaises(AssetError):
            self.parse(fixture([[START, SEQUENCE, END]]))

    def test_footer_mismatch_rejected(self):
        data = fixture([[START, END]])
        data[-2] ^= 1
        with self.assertRaisesRegex(AssetError, "footer"):
            self.parse(data)

    def test_pool_length_mismatch_rejected(self):
        data = fixture([[START, END]])
        struct.pack_into("<I", data, 114, 999)
        with self.assertRaisesRegex(AssetError, "pool size"):
            self.parse(data)

    def test_bad_action_script_reference_rejected(self):
        data = fixture([[START, END]])
        struct.pack_into("<I", data, 110, 1)
        with self.assertRaisesRegex(AssetError, "non-script boundary"):
            self.parse(data)

    def test_duplicate_action_id_rejected(self):
        data = fixture([[START, END], [START, END]])
        struct.pack_into("<I", data, 114, 10)
        with self.assertRaisesRegex(AssetError, "Duplicate"):
            self.parse(data)

    def test_interior_boundary_marker_rejected(self):
        with self.assertRaisesRegex(AssetError, "boundary markers"):
            self.parse(fixture([[START, END, END]]))

    def test_motion_preview_never_skips_side_effects(self):
        scp = self.parse(fixture([[START, SEQUENCE, 1, 3, CALL, 10, 1, END]]))
        with self.assertRaisesRegex(AssetError, "no commands were skipped"):
            motion_frames(scp.scripts[0])

    def test_random_frame_range_not_evaluated(self):
        scp = self.parse(fixture([[START, SEQUENCE, RANDOM, 1, 2, 3, END]]))
        with self.assertRaises(AssetError):
            motion_frames(scp.scripts[0])

    def test_motion_range_is_bounded(self):
        scp = self.parse(fixture([[START, SEQUENCE, 0, 4096, END]]))
        with self.assertRaisesRegex(AssetError, "limit"):
            motion_frames(scp.scripts[0])

    def test_reverse_range_is_inclusive(self):
        scp = self.parse(fixture([[START, SEQUENCE, 5, 1, END]]))
        self.assertEqual(motion_frames(scp.scripts[0]), [5, 4, 3, 2, 1])

    def test_reverse_range_is_bounded(self):
        scp = self.parse(fixture([[START, SEQUENCE, 4096, 0, END]]))
        with self.assertRaisesRegex(AssetError, "limit"):
            motion_frames(scp.scripts[0])

    def test_empty_motion_rejected(self):
        scp = self.parse(fixture([[START, END]]))
        with self.assertRaisesRegex(AssetError, "no animation"):
            motion_frames(scp.scripts[0])


@unittest.skipUnless(os.environ.get("PETZ_INSTALLER_EXTRACT_DIR"),
                     "Set PETZ_INSTALLER_EXTRACT_DIR for the supplied cabinet integration test")
class InstallerScpTests(unittest.TestCase):
    def test_supplied_archive_has_no_back_yard_download_script(self):
        root = Path(os.environ["PETZ_INSTALLER_EXTRACT_DIR"])
        paths = sorted((path for path in root.rglob("*") if path.is_file()),
                       key=lambda path: tuple(part.casefold() for part in path.relative_to(root).parts))
        self.assertEqual(len(paths), 1720)
        self.assertEqual([path for path in paths if path.suffix.lower() == ".scp"], [])
        scene = root / "Area_File_Group" / "Back Yard.env"
        self.assertEqual(sha256(scene.read_bytes()).hexdigest(),
                         "0b1f5bb6861adaca9ed4e721a206ffd60b17682861d34bfc69c842b4bafbe459")
        exclusions = {
            ("Main_Program_Files", "cjpeg.exe"): "Empty PE resource directory",
            ("Main_Program_Files", "MMouse.VxD"): "Invalid PE signature",
        }
        seen_exclusions = set()
        manifest = sha256()
        byte_count = mz_count = pe_count = scp_count = 0
        for path in paths:
            data = path.read_bytes()
            relative = "\\".join(path.relative_to(root).parts)
            manifest.update(f"{relative}\0{len(data)}\0{sha256(data).hexdigest()}\n".encode("utf-8"))
            byte_count += len(data)
            if data[:2] != b"MZ":
                continue
            mz_count += 1
            parts = path.relative_to(root).parts
            with self.subTest(path=relative):
                if parts in exclusions:
                    with self.assertRaisesRegex(AssetError, exclusions[parts]):
                        PeFile(path)
                    seen_exclusions.add(parts)
                    continue
                pe = PeFile(path)
                pe_count += 1
                for resource in pe.resources:
                    if resource.kind.upper() == "SCP":
                        scp_count += 1
                        self.assertNotEqual(resource.name.lower(), "_dog_backyard")
        self.assertEqual(seen_exclusions, set(exclusions))
        self.assertEqual((byte_count, mz_count, pe_count, scp_count), (491951460, 420, 418, 67))
        self.assertEqual(manifest.hexdigest(),
                         "3ccecfab598119981df2a9ded2bf53c459fed22ce959098d9765dbc60cedccaa")


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for SCP integration tests")
class InstalledScpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = AssetStore(Path(os.environ["PETZ_GAME_DIR"]))
        cls.library = ScriptLibrary(cls.assets)

    def test_supplied_back_yard_download_script_is_not_in_resource_bundle(self):
        scene = self.assets.resource_root / "Area" / "Back Yard.env"
        self.assertEqual(sha256(scene.read_bytes()).hexdigest(),
                         "0b1f5bb6861adaca9ed4e721a206ffd60b17682861d34bfc69c842b4bafbe459")
        paths = [path for path in self.assets.resource_root.rglob("*")
                 if path.suffix.lower() in {".dll", ".env", ".cat", ".dog", ".clo", ".toy"}]
        self.assertEqual(len(paths), 399)
        scp_count = 0
        for path in paths:
            for resource in self.assets.pe(path).resources:
                if resource.kind.upper() == "SCP":
                    scp_count += 1
                    self.assertNotEqual(resource.name.upper(), "_DOG_BACKYARD", str(path))
        self.assertEqual(scp_count, 54)
        self.assertFalse(list(self.assets.resource_root.rglob("*.scp")))

    def test_transition_metadata_is_exposed_without_guessing_from_state_changes(self):
        breed = next(key for key, (species, _) in self.assets.breeds.items() if species == "cat")
        summary = self.library.describe(breed, "species:CAT", None)
        actions = {action["id"]: action for action in summary["actions"]}
        self.assertNotEqual(actions[8]["startState"], actions[8]["endState"])
        self.assertFalse(actions[8]["transitionEligible"])
        self.assertTrue(actions[10]["transitionEligible"])
        self.assertEqual(summary["startState"], 79)
        self.assertEqual(summary["headerWords"], (0, 0))

    def test_native_command_descriptor_counts(self):
        specs = self.library.specs()
        self.assertEqual(len(specs), 100)
        self.assertEqual(specs[51].name, "sequence2")
        self.assertEqual(specs[51].argument_count, 2)
        self.assertEqual(specs[55].argument_count, 5)
        self.assertEqual(specs[55].type_signature, "f#####")

    def test_all_species_and_breed_scripts(self):
        seen = set()
        actions = scripts = 0
        for breed_id in self.assets.breeds:
            for path, name in self.library.sources(breed_id).values():
                if (path, name) in seen:
                    continue
                seen.add((path, name))
                with self.subTest(container=path.name, resource=name):
                    scp = self.library.read(path, name)
                    self.assertTrue(scp.actions)
                    self.assertEqual(sum(len(action.scripts) for action in scp.actions.values()), len(scp.scripts))
                    for script in scp.scripts.values():
                        self.assertEqual(script.instructions[0].command, "startPos")
                        self.assertEqual(script.instructions[-1].command, "endPos")
                    actions += len(scp.actions)
                    scripts += len(scp.scripts)
        self.assertEqual(len(seen), 34)
        self.assertEqual(actions, 6118)
        self.assertEqual(scripts, 16021)

    def test_real_motion_trace_matches_script(self):
        breed_id = next(key for key, (species, _) in self.assets.breeds.items() if species == "cat")
        detail = self.library.describe(breed_id, "species:CAT", 10)
        self.assertTrue(detail["motionPreview"]["available"])
        model = self.library.preview(breed_id, "species:CAT", 10, 0)
        self.assertEqual(model["frameIds"], list(range(15258, 15266)))
        self.assertEqual(len(model["frames"]), 8)
        self.assertIsNone(model["animation"])

    def test_trace_crosses_animation_boundaries_without_reordering(self):
        breed_id = next(iter(self.assets.breeds))
        first = self.assets.model(breed_id, 0)
        second = self.assets.model(breed_id, 1)
        boundary = len(first["frames"])
        trace = self.assets.model(breed_id, frame_ids=[boundary - 1, boundary, 0])
        self.assertEqual(trace["frames"], [first["frames"][-1], second["frames"][0], first["frames"][0]])

    def test_unavailable_additional_frame_rejected(self):
        with self.assertRaisesRegex(AssetError, "additional breed frames"):
            self.assets.model(next(iter(self.assets.breeds)), frame_ids=[1000000])

    def test_empty_and_oversized_traces_rejected(self):
        for frame_ids in ([], [0] * 4097):
            with self.subTest(length=len(frame_ids)), self.assertRaises(AssetError):
                self.assets.model(next(iter(self.assets.breeds)), frame_ids=frame_ids)


if __name__ == "__main__":
    unittest.main()
