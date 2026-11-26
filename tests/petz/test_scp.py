from dataclasses import asdict, replace
from hashlib import sha256
from pathlib import Path
import os
import struct
import tempfile
import unittest
from unittest.mock import Mock, patch

from server.petz.assets import AssetError, AssetStore, PeFile
from server.petz.scp import (
    OPCODE_BASE, Expression, ScpFile, ScriptLibrary, command_table, motion_frames,
)
from tests.petz.fixtures.resource_pe import resource_pe
from tools.petz.assets.kinds import Entry
from tools.petz.assets.pe import read_pe, resource_section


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


class DescriptorTests(unittest.TestCase):
    def test_descriptors_are_discovered_without_absolute_offsets(self):
        table = command_table(b"prefix" + descriptors())
        self.assertEqual([spec.name for spec in table], [
            "startPos", "actionDone0", "sequence2", "rand2", "playAction2", "sequenceToEnd1", "sequenceToStart1", "endPos"])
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


class SecondaryActionTests(unittest.TestCase):
    def test_boundary_sequences_preserve_single_operands_without_inventing_endpoints(self):
        result = self.prepare([[START, 100, TO_END, 101, TO_START, RANDOM, 102, 104, END]], sequence=True)
        self.assertEqual(result["sequenceVariants"], [[100, 0x40000034, 101, 0x40000035, 0x4000002f, 102, 104]])
        with self.assertRaisesRegex(AssetError, "no commands were skipped"):
            self.prepare([[START, TO_END, 101, END]])
        for operand in [[0xffffffff], [RANDOM, RANDOM, 1, 2, 3], [CALL, 1, 2]]:
            with self.subTest(operand=operand), self.assertRaises(AssetError):
                self.prepare([[START, TO_START, *operand, END]], sequence=True)

    def test_boundary_program_import_budget_counts_encoded_not_expanded_words(self):
        result = self.prepare([[START, *([TO_END, 0] * 2048), END]], sequence=True)
        self.assertEqual(len(result["sequenceVariants"][0]), 4096)
        with self.assertRaisesRegex(AssetError, "word import limit"):
            self.prepare([[START, *([TO_START, 0] * 2048), 0, END]], sequence=True)

    def prepare(self, bodies, source="species:CAT", action_id=10, script_count=None, sequence=False):
        scp = ScpFile(fixture(bodies), command_table(descriptors()))
        offsets = tuple(scp.scripts)
        if script_count is not None:
            offsets = (offsets[0],) * script_count
        scp.actions[10] = replace(scp.actions[10], scripts=offsets)
        library = ScriptLibrary(Mock(spec=AssetStore))
        with (patch.object(library, "sources", return_value={"species:CAT": (Path("test.dll"), "CAT")}),
              patch.object(library, "read", return_value=scp) as read):
            prepare = library.secondary_sequence_action if sequence else library.secondary_action
            result = prepare("cat-test", source, action_id)
            read.assert_called_once_with(Path("test.dll"), "CAT")
            return result

    def test_secondary_action_preserves_variant_order_and_inclusive_sequence_direction(self):
        result = self.prepare([[START, SEQUENCE, 4, 2, END], [START, 8, SEQUENCE, 9, 10, 8, END]])
        self.assertEqual(result, {"source": "species:CAT", "id": 10, "variants": [[4, 3, 2], [8, 9, 10, 8]]})

    def test_secondary_action_rejects_any_unsupported_variant_without_filtering(self):
        for body in [[START, DONE, END], [START, CALL, 1, 1, END],
                     [START, SEQUENCE, RANDOM, 1, 2, 3, END], [START, END]]:
            with self.subTest(body=body), self.assertRaisesRegex(AssetError, "action 10 variant 1"):
                self.prepare([[START, 4, END], body])

    def test_secondary_action_total_expansion_has_an_exact_4096_frame_budget(self):
        result = self.prepare([[START, SEQUENCE, 0, 2047, END], [START, SEQUENCE, 2047, 0, END]])
        self.assertEqual([len(variant) for variant in result["variants"]], [2048, 2048])
        self.assertEqual(result["variants"][0][-1], 2047)
        self.assertEqual(result["variants"][1][-1], 0)
        with self.assertRaisesRegex(AssetError, "variant 1.*limit"):
            self.prepare([[START, SEQUENCE, 0, 2047, END], [START, SEQUENCE, 2048, 0, END]])

    def test_secondary_action_variant_count_bounds_and_repeated_records(self):
        result = self.prepare([[START, 7, END]], script_count=256)
        self.assertEqual(len(result["variants"]), 256)
        result["variants"][0][0] = 9
        self.assertEqual(result["variants"][1], [7])
        for count in (0, 257):
            with self.subTest(count=count), self.assertRaisesRegex(AssetError, "1 through 256"):
                self.prepare([[START, 7, END]], script_count=count)

    def test_secondary_action_does_not_fallback_sources_or_action_ids(self):
        for source, action_id in [("breed:CAT", 10), ("species:CAT", 11),
                                  ("species:CAT", -1), ("species:CAT", True)]:
            with self.subTest(source=source, action_id=action_id), self.assertRaises(AssetError):
                self.prepare([[START, 7, END]], source, action_id)

    def test_sequence_action_preserves_literals_and_random_expressions_in_native_word_format(self):
        result = self.prepare([
            [START, SEQUENCE, 4, 2, END],
            [START, SEQUENCE, RANDOM, 10, 12, RANDOM, 20, 22, END],
            [START, SEQUENCE, RANDOM, 0xffffffff, 0x80000000, 1, END],
        ], sequence=True)
        self.assertEqual(result, {"source": "species:CAT", "id": 10, "sequenceVariants": [
            [0x40000033, 4, 2],
            [0x40000033, 0x4000002f, 10, 12, 0x4000002f, 20, 22],
            [0x40000033, 0x4000002f, -1, -0x80000000, 1],
        ]})

    def test_sequence_action_rejects_any_unsupported_variant_without_filtering(self):
        for body in [[START, END], [START, DONE, END],
                     [START, SEQUENCE, 1, 2, DONE, END],
                     [START, RANDOM, RANDOM, 1, 2, 3, END], [START, SEQUENCE, 0xffffffff, 2, END],
                     [START, SEQUENCE, RANDOM, RANDOM, 0, 1, 2, 3, END]]:
            with self.subTest(body=body), self.assertRaisesRegex(AssetError, "action 10 variant 1"):
                self.prepare([[START, SEQUENCE, 1, 2, END], body], sequence=True)

    def test_sequence_action_does_not_evaluate_bounds_or_expand_unselected_sequences(self):
        result = self.prepare([
            [START, SEQUENCE, 0, 4096, END],
            [START, SEQUENCE, RANDOM, 0xffffffff, 0xffffffff, 1, END],
            [START, SEQUENCE, RANDOM, 7, 3, RANDOM, 5, 5, END],
        ], sequence=True)
        self.assertEqual(result["sequenceVariants"], [
            [0x40000033, 0, 4096],
            [0x40000033, 0x4000002f, -1, -1, 1],
            [0x40000033, 0x4000002f, 7, 3, 0x4000002f, 5, 5],
        ])

    def test_sequence_action_preserves_mixed_frames_multiple_sequences_and_duplicates(self):
        result = self.prepare([[START, 9, 9, SEQUENCE, 4, 2, 9,
                                SEQUENCE, RANDOM, 10, 12, RANDOM, 15, 17, 9, END],
                               [START, 7, 7, END]], sequence=True)
        self.assertEqual(result["sequenceVariants"], [
            [9, 9, 0x40000033, 4, 2, 9, 0x40000033, 0x4000002f, 10, 12, 0x4000002f, 15, 17, 9],
            [7, 7],
        ])

    def test_sequence_action_preserves_deferred_random_frames_and_eager_sequence_expressions(self):
        result = self.prepare([[START, RANDOM, 100, 102, SEQUENCE, RANDOM, 200, 202, 203,
                                RANDOM, 5, 0xffffffff, END]], sequence=True)
        self.assertEqual(result["sequenceVariants"], [
            [0x4000002f, 100, 102, 0x40000033, 0x4000002f, 200, 202, 203, 0x4000002f, 5, -1],
        ])
        with self.assertRaisesRegex(AssetError, "cannot execute rand2"):
            self.prepare([[START, RANDOM, 100, 102, END]])

    def test_sequence_action_counts_deferred_runtime_bounds_in_import_budget(self):
        body = [START, *([RANDOM, 100, 102] * 1365), 100, END]
        result = self.prepare([body], sequence=True)
        self.assertEqual(len(result["sequenceVariants"][0]), 4096)
        self.assertEqual(result["sequenceVariants"][0][-4:], [0x4000002f, 100, 102, 100])
        with self.assertRaisesRegex(AssetError, "word import limit"):
            self.prepare([body[:-1] + [100, END]], sequence=True)

    def test_sequence_action_enforces_exact_cumulative_encoded_word_budget(self):
        result = self.prepare([[START, *([7] * 2048), END], [START, *([8] * 2048), END]], sequence=True)
        self.assertEqual(sum(map(len, result["sequenceVariants"])), 4096)
        for bodies in [[[START, *([7] * 4097), END]],
                       [[START, *([7] * 2048), END], [START, *([8] * 2049), END]]]:
            with self.subTest(lengths=list(map(len, bodies))), self.assertRaisesRegex(AssetError, "word import limit"):
                self.prepare(bodies, sequence=True)

    def test_sequence_action_variant_count_and_output_aliasing(self):
        result = self.prepare([[START, SEQUENCE, RANDOM, 1, 3, RANDOM, 5, 7, END]],
                              script_count=256, sequence=True)
        self.assertEqual(len(result["sequenceVariants"]), 256)
        self.assertEqual(sum(map(len, result["sequenceVariants"])), 1792)
        result["sequenceVariants"][0][2] = 999
        self.assertEqual(result["sequenceVariants"][1], [0x40000033, 0x4000002f, 1, 3, 0x4000002f, 5, 7])
        for count in (0, 257):
            with self.subTest(count=count), self.assertRaisesRegex(AssetError, "1 through 256"):
                self.prepare([[START, SEQUENCE, 1, 2, END]], script_count=count, sequence=True)

    def test_sequence_action_does_not_fallback_sources_or_action_ids(self):
        for source, action_id in [("breed:CAT", 10), ("species:CAT", 11),
                                  ("species:CAT", -1), ("species:CAT", True), ("species:CAT", 0x80000000)]:
            with self.subTest(source=source, action_id=action_id), self.assertRaises(AssetError):
                self.prepare([[START, SEQUENCE, 1, 2, END]], source, action_id, sequence=True)


class AuthoredScpResourceTests(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        command_file = root / 'commands.bin'
        command_file.write_bytes(descriptors())
        area = root / 'Resource' / 'Area' / 'Fixture.env'
        area.parent.mkdir(parents=True)
        area.touch()

        template, _ = resource_pe({(10, 1): bytes(1024)})
        module = read_pe(template)
        section = module.sections[module.resource_section]
        scripts = {
            'Catz 5 Rez.dll': [[START, SEQUENCE, 7, 5, 9, END], [START, 61, END]],
            'Catz/Fixture.cat': [[START, 20, SEQUENCE, 21, 23, 20, END]],
        }
        for container, bodies in scripts.items():
            path = root / 'Resource' / container
            path.parent.mkdir(parents=True, exist_ok=True)
            script = Entry('SCP', 'MOTION', 1033, data=bytes(fixture(bodies)), rva=section.rva + 512)
            unrelated = Entry('TXT', 'MOTION', 1033, data=b'Not an animation script', rva=section.rva + 832)
            entries = [script, unrelated]
            image = template[:section.offset] + resource_section(
                entries, section, module.resource_rva, [], {entry: entry.data for entry in entries}
            )
            path.write_bytes(image)

        assets = AssetStore(root, command_file=command_file)
        self.breed = next(iter(assets.breeds))
        self.library = ScriptLibrary(assets)

    def test_species_and_breed_packages_preserve_their_own_frame_program_bytes(self):
        catalog = self.library.describe(self.breed, None, None)
        self.assertEqual(catalog['sources'], [
            {'id': 'species:MOTION', 'container': 'Catz 5 Rez.dll', 'resource': 'MOTION'},
            {'id': 'breed:MOTION', 'container': 'Fixture.cat', 'resource': 'MOTION'},
        ])
        for source, expected in (
            ('species:MOTION', '33000040 07000000 05000000 09000000'),
            ('breed:MOTION', '14000000 33000040 15000000 17000000 14000000'),
        ):
            with self.subTest(source=source):
                result = self.library.secondary_sequence_action(self.breed, source, 10)
                self.assertEqual((result['source'], result['id']), (source, 10))
                self.assertEqual(len(result['sequenceVariants']), 1)
                words = result['sequenceVariants'][0]
                self.assertEqual(struct.pack(f'<{len(words)}I', *words), bytes.fromhex(expected))
                original = words[:]
                words[0] = 0
                self.assertEqual(self.library.secondary_sequence_action(self.breed, source, 10)['sequenceVariants'], [original])

    def test_a_missing_breed_action_does_not_use_the_same_named_species_resource(self):
        self.assertEqual(self.library.secondary_action(self.breed, 'species:MOTION', 11), {
            'source': 'species:MOTION', 'id': 11, 'variants': [[61]],
        })
        with self.assertRaisesRegex(AssetError, 'Unknown action 11 in breed:MOTION; no resource fallback'):
            self.library.secondary_action(self.breed, 'breed:MOTION', 11)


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
        self.assertEqual([(s.name, s.argument_count) for s in specs[52:54]],
                         [("sequenceToEnd1", 1), ("sequenceToStart1", 1)])
        self.assertEqual(specs[47].name, "rand2")
        self.assertEqual(specs[47].argument_count, 2)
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

    def test_real_secondary_actions_prepare_all_variants_from_the_selected_source(self):
        for species, action_id, expected in [
            ("cat", 361, [list(range(514, 529)), list(range(528, 543))]),
            ("dog", 45, [list(range(675, 665, -1)), list(range(695, 701))]),
        ]:
            breed_id = next(key for key, (kind, _) in self.assets.breeds.items() if kind == species)
            source = f"species:{species.upper()}"
            result = self.library.secondary_action(breed_id, source, action_id)
            self.assertEqual(result, {"source": source, "id": action_id, "variants": expected})
            for index, variant in enumerate(expected):
                self.assertEqual(self.library.preview(breed_id, source, action_id, index)["frameIds"], variant)

    def test_real_secondary_sequence_actions_preserve_resource_ranges_and_cached_source(self):
        for species, action_id, ranges in [
            ("cat", 361, [(514, 528), (528, 542)]), ("dog", 45, [(675, 666), (695, 700)]),
        ]:
            breed = next(key for key, (kind, _) in self.assets.breeds.items() if kind == species)
            source = f"species:{species.upper()}"
            expected = {"source": source, "id": action_id,
                        "sequenceVariants": [[0x40000033, start, end] for start, end in ranges]}
            result = self.library.secondary_sequence_action(breed, source, action_id)
            self.assertEqual(result, expected)
            result["sequenceVariants"][0][1] = 0
            self.assertEqual(self.library.secondary_sequence_action(breed, source, action_id), expected)

    def test_real_mixed_frame_programs_preserve_all_source_commands(self):
        for species, action_id, words in [
            ("cat", 147, [10596, 10604, 10609, 10614, 10621]),
            ("cat", 168, [0x40000033, 13112, 13113, 0x40000033, 13114, 13118]),
            ("dog", 8, [0x40000033, 2184, 2191, 0x40000033, 2192, 2197]),
        ]:
            breed = next(key for key, (kind, _) in self.assets.breeds.items() if kind == species)
            result = self.library.secondary_sequence_action(breed, f"species:{species.upper()}", action_id)
            self.assertEqual(result["sequenceVariants"], [words])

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
