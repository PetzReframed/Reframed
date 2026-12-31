"""Check the structural reader against Babyz.exe. No installation save is opened."""
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile
from tools.babyz.care_fields import POD_FIELDS, pod_offset
from tools.babyz.clothing import CACHE_END, RECORD_SIZE

GAME_DIR = os.environ.get("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to the Babyz installation to compare the save layout.")
class InstalledSaveLayoutTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = PeFile(Path(GAME_DIR) / "Babyz.exe")

    def read(self, va, size):
        start = self.exe.rva_offset(va - 0x400000, size)
        return self.exe.data[start:start + size]

    def test_stock_cache_writer_places_areas_and_eyes_before_omissions(self):
        # LnzInfo writes its two Linez objects independently. Follow a freshly built cache.
        for at, target in ((0x5e89cf, 0x4ba2de), (0x5e89e1, 0x4ba2de), (0x4ba3a6, 0x4ba42b),
                           (0x4bb449, 0x4f0e8b), (0x4bbe31, 0x4c3193)):
            self.assertEqual(self.read(at, 5), b"\xe8" + struct.pack("<i", target - at - 5))
        self.assertEqual(self.read(0x4ba3ab, 4), bytes.fromhex("c645d800"))  # NUL
        self.assertEqual(self.read(0x4ba3fe, 3), bytes.fromhex("83c001"))  # strlen + 1
        self.assertEqual(self.read(0x4ba415, 7), bytes.fromhex("6a0468f0bd6c00"))
        self.assertEqual(self.read(0x6cbdf0, 4), CACHE_END[1:])
        # References appear in output order, including the two literal zero columns.
        for at, text in (
                (0x4ba4d2, b"[Texture List]"), (0x4bab07, b"[Head Shot]"), (0x4badeb, b"[256 Eyelid Color]"),
                (0x4bae9c, b"[Add Ball]"), (0x4bafdc, b"0 "), (0x4bb11d, b"[Thin/Fat]"),
                (0x4bb223, b"[Move]"), (0x4bb370, b"[Project Ball]"),
                (0x4f0f62, b"[Eyes]"), (0x4f1046, b"[Key Balls]"), (0x4bb45a, b"[Omissions]"),
                (0x4bb50b, b"[Linez]"), (0x4bb6b6, b"[Polygons]"), (0x4bb810, b"[Ballz Info]"),
                (0x4bb8c4, b"0 "), (0x4bb9a3, b"[Eyelash Info]"), (0x4bbd5c, b"[Paint Ballz]")):
            self.assertEqual(self.read(at, 1), b"\x68")
            pointer, = struct.unpack("<I", self.read(at + 1, 4))
            self.assertEqual(self.read(pointer, len(text) + 1), text + b"\0")
        head_balls, = struct.unpack("<I", self.read(0x6cc3f0 + 8 * 8, 4))
        self.assertEqual(self.read(head_balls, 13), b"[Head Balls]\0")

    def test_saved_clothes_and_binary_colors_load_separately_from_the_two_linez_caches(self):
        for at, target in (
            # LnzInfo::StreamIn reads the two caches in order.
            (0x5e84c6, 0x4b9fb3), (0x5e84d8, 0x4b9fb3),
            # LoadClothes loads one ClothingSpec array and copies the clothing to the other form.
            (0x5e933b, 0x4416c9), (0x5e936d, 0x440d2d),
            # UpdateLinezFileStuff averages the forms before applying PetSavedColorInfo.
            (0x58beb4, 0x4c234e), (0x58bf48, 0x4899cf),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, 5), b"\xe8" + struct.pack("<i", target - at - 5))

    def test_stock_linez_reuses_the_seed_and_initializes_empty_garment_slots(self):
        # Load the first form and pass the resolved seed to its [Little one].
        for at, target in ((0x5e903f, 0x4bbee5), (0x5e9057, 0x4b7b20), (0x5e9077, 0x4b7afe),
                           (0x5e9097, 0x4bbee5), (0x5e90a8, 0x4b7afe), (0x5e8a1b, 0x441a26)):
            self.assertEqual(self.read(at, 5), b"\xe8" + struct.pack("<i", target - at - 5))
        for at, expected in (
            # The first form's seed becomes LnzInfo+0x93cf0, written immediately after the caches.
            (0x4b7b0a, "8b88d00a00008b9104010000"), (0x5e90a2, "81c150140300"),
            (0x5e90b3, "8981f03c0900"), (0x5e8a20, "6a048b45e005f03c090050"),
            # Clear the kind and both path buffers in each of the 21 records.
            (0x5e81a1, "c745e015000000c745e4c4000000"),
            (0x5e81c7, "c700000000006a406a00"), (0x5e81e0, "68800000006a00"),
            # SaveClothingSpec copies each worn item's 49 dwords after clearing the slots.
            (0x441a5e, "6a158b4d08518b4d08e8a4690000"), (0x44841c, "69c0c4000000506a008b4d0851e87acb2600"),
            (0x441ae0, "b931000000f3a5"), (0x441b5f, "b931000000f3a5"),
            # The separate vector's count, at +4, starts at zero.
            (0x5e821d, "0518100000"), (0x5e8231, "c7420400000000"),
            (0x5e8a55, "81c118100000894de86a048b55e883c204"),
            # The two remembered names belong to PetzInfo, outside LnzInfo.
            (0x58f7ce, "687c4c7900"), (0x58f7d9, "05e8540900"),
            (0x58f7f9, "68d8697c00"), (0x58f804, "0568550900"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, len(expected) // 2), bytes.fromhex(expected))
        self.assertEqual(self.read(0x794c7c, 13), b"White Diaper\0")

    def test_house_area_and_grandma_are_separate_from_the_body_of_a_baby(self):
        # InitOberon and KillOberon pass the same name and CDataFile to Get/SetInstCString.
        self.assertEqual(self.read(0x6d0f50, 14), b"Oberon's Area\0")
        for call, target in ((0x5f2140, 0x4ca014), (0x5f288f, 0x4ca03b)):
            self.assertEqual(self.read(call - 10, 15),
                             struct.pack("<BIBIBi", 0x68, 0x6d0f50, 0xb9, 0x7c1690, 0xe8, target - call - 5))

        # Commands start at 24000. Pass the selected index, check the dependent and show dialog 161.
        self.assertEqual(self.read(0x50c085, 6), bytes.fromhex("2d c0 5d 00 00 50"))
        for call, target in ((0x50c08b, 0x51721e), (0x517275, 0x6012b4)):
            self.assertEqual(self.read(call, 5), b"\xe8" + struct.pack("<i", target - call - 5))
        self.assertEqual(self.read(0x517303, 5), b"\x68" + struct.pack("<I", 161))
        # The last adopted baby triggers the one-baby warning and returns before SaveAdoptedPets.
        self.assertEqual(self.read(0x517290, 18).hex(), "837dd401751b6a40688915000068ba150000")
        self.assertEqual(self.read(0x5172ac, 5).hex(), "e940030000")
        self.assertEqual(self.read(0x517370, 5), b"\xe8" + struct.pack("<i", 0x5ffb33 - 0x517375))
        # Both directions use MoveFileA. The return dialog checks the room limit before listing files.
        self.assertEqual(self.read(0x517e4a, 9).hex(), "83bdd8fcffff030f8c")
        for send, bring, pattern in (
                (0x78d2ac, 0x78d350, rb"%s\Adopted Babyz\%s.baby"),
                (0x78d2c8, 0x78d334, rb"%s\Grandma's House\%s.baby")):
            for address in (send, bring):
                self.assertEqual(self.read(address, len(pattern) + 1), pattern + b"\0")
        for call in (0x5178a1, 0x517f9d):
            self.assertEqual(self.read(call, 6).hex(), "ff1528816c00")

    def test_new_adoption_uses_the_baby_personality_and_the_defaults_from_loadinfo(self):
        # CreateBaby constructs LoadInfo at EBP - 0x5f0, then copies the personality
        # into +0x102, assigns the session ID and changes the type at +0x310.
        self.assertEqual(self.read(0x60ffe7, 5), b"\xe8" + struct.pack("<i", 0x5ebadf - 0x60ffec))
        self.assertEqual(self.read(0x60fff1, 11).hex(), "68ecd179008d8512fbffff")
        self.assertEqual(self.read(0x79d1ec, 5), b"Baby\0")
        self.assertEqual(self.read(0x610006, 5), b"\x68" + struct.pack("<i", 3000))
        self.assertEqual(self.read(0x610064, 10), b"\xc7\x85" + struct.pack("<ii", 0x310 - 0x5f0, 5))
        for address, offset, default in ((0x5eba51, 0x308, -1), (0x5eba5e, 0x30c, -1),
                                         (0x5eba6b, 0x310, -1), (0x5eba78, 0x314, 0)):
            self.assertEqual(self.read(address + 2, 8), struct.pack("<ii", offset, default))

    def test_new_babies_keep_the_adopted_flag_when_the_original_reads_them_back(self):
        # The first CreateBaby call is unconditional. Twins get another call with the same true argument.
        for address in (0x60fc86, 0x60fcc9):
            self.assertEqual(self.read(address, 2), b"\x6a\x01")
            self.assertEqual(self.read(address + 8, 5), b"\xe8" + struct.pack("<i", 0x60ffb7 - address - 13))
        # CreateBaby copies the argument into LoadInfo at EBP - 0x5f0. StreamOut and StreamIn use one byte.
        self.assertEqual(self.read(0x610088, 9), b"\x8a\x55\x08\x88\x95" + struct.pack("<i", 0x530 - 0x5f0))
        self.assertEqual(self.read(0x5ebce2, 11).hex(), "6a018b4dfc81c130050000")
        self.assertEqual(self.read(0x5ebdaf, 11).hex(), "6a018b4df481c130050000")
        # CheckForAdoptedBabyz skips adopted babies. After accepting a new name it sets the flag.
        self.assertEqual(self.read(0x60f0ee, 13).hex(), "8a840a3005000085c07402ebbe")
        self.assertEqual(self.read(0x60f2e6, 8).hex(), "c684103005000001")

    def test_headshot_dimensions_dib_fields_and_both_portrait_loads(self):
        # CreateHeadShot calls Snapshot, which takes its DIB from MakePictureFromBuffer.
        self.assertEqual(self.read(0x588b9f, 14), b"\xc7\x45\xe8" + struct.pack("<I", 200) +
                         b"\xc7\x45\xec" + struct.pack("<I", 150))
        for at, target in (
            (0x588ecc, 0x490f94), (0x4913e8, 0x47c946),
            (0x5fdcb3, 0x499cde), (0x5fdd0b, 0x499cde),  # XDib::Write for each portrait
            (0x5fd5f6, 0x499b29), (0x5fd778, 0x499b29),  # XDib::Load for each portrait
            (0x499c47, 0x477467), (0x4774e7, 0x477626), (0x4776b4, 0x49a3d3),  # remap, bitmap, palette
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, 5), b"\xe8" + struct.pack("<i", target - at - 5))
        for at, expected in (
            # 40-byte header, one plane, eight bits, uncompressed, height times stride, full palette.
            (0x47cb4f, "c7459828000000"), (0x47cb73, "66c745a4010066c745a60800c745a800000000"),
            (0x47cb92, "0faf4dc0894dac"), (0x47cba7, "c745b800000000c745bc00000000"),
            (0x47cbdc, "c745ec000400008b45ec506840e97b00"),
            # Write the allocation size from GlobalSize, then the complete allocation.
            (0x499d1e, "ff15e8806c008945f0"), (0x499d37, "6a048d4df0518b4d08ff1508836c00"),
            (0x499d46, "8b55f08955e88b45e8508b4df4518b4d08ff1508836c00"),
            # DibNumColors uses biClrUsed when present. Eight bits otherwise imply 256 colours.
            (0x49a430, "8378200074098b4df4668b4120"), (0x49a46b, "837df008740e"), (0x49a47f, "66b80001"),
            # XDib::Load needs a bitmap from CreateDIBitmap. Only version 0x4d3 forgives a failed first load.
            (0x4776ce, "ff15b0806c00"), (0x499c57, "8338007404c645f801"),
            (0x5fd5fb, "8845f08b55f081e2ff00000085d20f85"), (0x5fd6a5, "81b918030000d30400007504c645f001"),
            (0x5fd77d, "8845f08b55f081e2ff00000085d20f85"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, len(expected) // 2).hex(), expected)

    def test_petzinfo_writes_and_reads_the_same_nested_objects_in_order(self):
        # Direct CALL addresses, with the two optional branches before the attitudes.
        for writer, stream_out, reader, stream_in in (
            (0x60136c, 0x603f70, 0x601c38, 0x603f9e),  # PetzInfoPODandThumb
            (0x60138e, 0x5e89b9, 0x601ced, 0x5e84b0),  # LnzInfo
            (0x6013a0, 0x5997dc, 0x601d20, 0x5998c6),  # BabyTalkWordMemory
            (0x60187c, 0x60bd13, 0x602bdc, 0x60bdbf),  # VeterinaryHistory
            (0x60189a, 0x5e0d15, 0x602c44, 0x5e07cc),  # Genome
            (0x6018b9, 0x5e0d15, 0x602cbd, 0x5e07cc),
            (0x6018cb, 0x5e89b9, 0x602d28, 0x5e84b0),
            (0x6018dd, 0x60ca73, 0x602d90, 0x60cc70),  # AncestryInfo
            (0x601934, 0x5ba097, 0x602eae, 0x5ba100),  # Sprite and goal descriptors
            (0x601952, 0x5ba097, 0x602f16, 0x5ba100),
            (0x601970, 0x5ba5f1, 0x602f7e, 0x5ba797),  # AssociationMatrix
        ):
            for at, target in ((writer, stream_out), (reader, stream_in)):
                with self.subTest(address=hex(at)):
                    self.assertEqual(self.read(at, 5), b"\xe8" + struct.pack("<i", target - (at + 5)))

    def test_word_memory_keeps_an_index_strength_and_counted_phonemes_in_each_direction(self):
        for at, expected in (
            # PetzInfo calls both stream methods on the memory at +0x9543c.
            (0x60139a, "81c13c540900"), (0x601d1a, "81c13c540900"),
            # Write token +4 and +0x14, then the count at +0xc and the four-byte entries at +8.
            (0x59982e, "8d440204508b4d08ff1508836c00"), (0x599849, "8d4c0814518b4d08ff1508836c00"),
            (0x599862, "8b54110c"), (0x5998a5, "8b4c08088b55f08d0491"),
            # StreamIn stores the same two values and reads the vector length and entries.
            (0x5999b8, "8d541104528b4d08ff1504836c00"), (0x5999d3, "8d440214508b4d08ff1504836c00"),
            (0x5999e1, "6a048d4df4518b4d08ff1504836c00"), (0x599ae3, "8b4c08088b55f08d0491"),
            # GetStrength and SetStrength match +4 and access +0x14. The setter clamps to 0 through 100.
            (0x599738, "3b5408047511"), (0x599749, "8b440214"),
            (0x599762, "837d0c007d07c7450c00000000837d0c647e07c7450c64000000"),
            (0x5997ad, "3b5408047514"), (0x5997be, "8b4d0c894c0214eb02"),
            # InitBabyTalkWordMemory matches the length and every phoneme before remapping the id.
            # Only an initially empty list gets the default tokens.
            (0x44db2d, "3b45dc0f85cf000000"), (0x44dba2, "3b0cb27404c645d800"),
            (0x44dbfd, "8b54100489540e04"), (0x44dc19, "8b45ec25ff00000085c00f8405030000"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, len(expected) // 2).hex(), expected)

    def test_a_new_object_adds_only_missing_pronunciations_to_the_saved_word_memory(self):
        # PossibleNewObjectWord visits every entry and every talk token of the object's concept.
        for at, expected in (
            (0x435396, "ff92400200008945d4837dd4ff7507"), (0x4353c8, "e89c8f0100"),
            (0x43543c, "3b55a40f8d3a010000"), (0x43546a, "3b4da00f8d07010000"),
            # GetWord looks up token +4 in PetzInfo +0x9543c. A match skips the append.
            (0x4354a5, "8b440204508b4d9c81c13c540900e8e2411600"), (0x4354bd, "85c0754a"),
            # Copy the token to [ebp-0x48], set its strength at +0x14 to zero and call AddWord.
            (0x4354da, "e82ffb0300c745cc00000000"), (0x4354fc, "81c13c540900e8133f1600c645d801"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, len(expected) // 2).hex(), expected)

    def test_the_saved_variation_seed_follows_the_save_time_and_overrides_the_code(self):
        self.assertEqual(pod_offset(0x54), 0x484)
        for at, expected in (
            # PetzInfoPOD writes and reads four bytes each for +0x50, +0x54, then 0x960 bytes for +0x58.
            (0x603ccf, "6a048b45f883c050508b4d08ff1508836c006a048b4df883c154518b4d08ff1508836c0068600900008b55f883c25852"),
            (0x603ece, "6a048b4dec83c150518b4d08ff1504836c006a048b55ec83c254528b4d08ff1504836c0068600900008b45ec83c05850"),
            # LoadLinezFileStuff uses the code seed at +0x46bc only for a negative adopted index.
            (0x58bd6c, "837df4007d0e8b55e48b82bc4600008945dceb1c8b4df4c1e1048b15d8757c00"),
            (0x58bd8c, "8b440a0c8945f08b4df08b51548955dc8b45dc8945fc"),
            (0x58bdb2, "8b45fc508b4d08518b55e4528b4dec81c1b8160000e803cf0500"),
            (0x4bc279, "837d0c00775a"),  # Any unsigned seed above zero skips the fresh draw.
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, len(expected) // 2).hex(), expected)

    def test_newborn_pod_defaults_and_unchanged_colors(self):
        # Each scalar write pushes a byte count and adds a field offset. The stream skips +0x28.
        for i, (offset, width) in enumerate(POD_FIELDS[:-1]):
            instruction = self.read(0x603b8b + 18 * i, 8)
            self.assertEqual((instruction[:2], instruction[7]), (bytes((0x6a, width)), offset))
        for at, expected in (
            # PetzInfoPOD starts with both development counters at zero, eight known brain values,
            # GetNewbornAge for the ninth and a memset of the block from +0x58.
            (0x5fb5c9, "c64004018b4dbcc74108000000008b55bcc7420c00000000"),
            (0x5fb7b5, "6a3233c06bc02c"), (0x5fb7d5, "6a32b801000000"), (0x5fb884, "6a32b802000000"),
            (0x5fb7f8, "6a00b803000000"), (0x5fb81b, "6a00b804000000"), (0x5fb83e, "6a00b805000000"),
            (0x5fb861, "6a00b806000000"), (0x5fb8a7, "6a00b807000000"), (0x5fb8d0, "b9080000006bc92c"),
            (0x5fb8e6, "e81657000050"), (0x601001, "558bec33c05dc3"), (0x5fb8f7, "68600900006a008b45bc83c05850e89e960b00"),
            # InitNewBabySprite calls rand2 three times. rand2 shifts the draw right by two and
            # reduces it over the inclusive interval before adding the lower bound.
            (0x4f9184, "83c601ff152c846c00c1f80299f7fe035508"), (0x58efed, "6a036a01e86fa1f6ff83c4088b55b0894210"),
            (0x58f011, "c742140a000000"), (0x58f02a, "c742180a000000"),
            (0x58f043, "c7421c01000000"), (0x58f05c, "c742200a000000"),
            (0x58f072, "6a326a1ee8eaa0f6ff83c4088b559c894224"), (0x58f0d0, "c7422c65000000"),
            (0x58f093, "6a646a50e8c9a0f6ff83c4088b5598894230"),
            # It clears both flags and gives +0x38, +0x3c and +0x44 the current time.
            (0x58f21f, "c6400400"), (0x58f0fd, "c64234006a00ff151c846c00"),
            (0x58f124, "8950386a00ff151c846c00"), (0x58f14a, "89413cc745e400000000"),
            (0x58f169, "8951406a00ff151c846c00"), (0x58f195, "895044c745dc00000000"),
            (0x58f1ba, "894848c745d800000000"), (0x58f1df, "89514cc745d400000000"),
            (0x58f204, "894250"), (0x590ca2, "e8576ef2ff8b4df4894154"),
            # CreateBaby sets the low counter word, age and starting fatness. The save stamps +0x50.
            (0x6101a3, "8d45e850ff1510816c00"), (0x6101c2, "8b4de88988c4090000"),
            (0x610209, "6a00ba080000006bd22c"), (0x610247, "8b8560ffffff50b9020000006bc92c"),
            (0x5ff689, "8b8dbcfeffff8b550c894a50"), (0x603d45, "6a048b4df881c1c4090000518b4d08ff1508836c00"),
            # Reset both PetSavedColorInfo flags. LoadChangedColors restores base colours then
            # skips the overrides if the second flag is set or the first flag is clear.
            (0x58f23b, "05c8090000"), (0x58f24c, "c64101008b9564ffffffc60200"),
            (0x489a30, "e8fafaffff8b450833c98a480185c90f85380200008b550833c08a0285c00f8429020000"),
            (0x5911bd, "81c2c8090000528b4de0e86c86efff"), (0x48987a, "8b4508c600018b4d08c6410100"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, len(expected) // 2), bytes.fromhex(expected))

    def test_header_and_record_boundaries(self):
        for at, expected in (
            # LoadInfo's prefix and four serialized extension fields.
            (0x5ebc95, "6820030000"), (0x5ebcb6, "6a108b55fc81c220030000"),
            (0x5ebccb, "68000100008b45fc053004000050"), (0x5ebce2, "6a018b4dfc81c130050000"),
            (0x5ebcf7, "6a048b55fc81c234050000"),
            # Nine brains, the three color array sizes, and the cleared thumbnail pointer.
            (0x603d1a, "837dfc09"), (0x489df5, "c745f885020000"), (0x489e3d, "c745f80f000000"),
            (0x489e88, "c745f885020000"), (0x603f83, "6a048b4dfc81c1a8160000"), (0x5fd90e, "c780a816000000000000"),
            # Two cache objects, four skill stages and two 128-byte garment names.
            (0x5e89c9, "81c150140300"), (0x5e89db, "81c1a0280600"), (0x6013b7, "837dfc04"),
            (0x6017a6, "817dfc80000000"), (0x6017dc, "817dfc80000000"),
            # Two triples of chromosomes and the descriptor counts.
            (0x5e0d30, "837dfc03"), (0x5e0d5e, "837dfc03"), (0x5e23f1, "6a2b"),
            (0x5e2589, "6a0a"), (0x5e25eb, "6a19"), (0x5b9118, "6a2b"), (0x5b9488, "6a0a"),
            # The dependent PetzInfo is written via vtable slot 4.
            (0x601aa0, "ff5004"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, len(expected) // 2), bytes.fromhex(expected))
        self.assertEqual(self.read(0x6cbdf0, 4), CACHE_END[1:])
        self.assertEqual(self.read(0x5e8a40, 5), b"\x68" + struct.pack("<I", 21 * RECORD_SIZE))
        self.assertEqual(self.read(0x6d182c, 8), struct.pack("<II", 0x60135c, 0x601c0a))
        for at in (0x603b7b, 0x601371, 0x601800, 0x60190b, 0x601975, 0x5fdc7b):
            self.assertEqual(self.read(at, 3), b"\x6a\x09\x68")
            marker, = struct.unpack("<I", self.read(at + 3, 4))
            expected = {0x601975: b"pfmagic3\0", 0x5fdc7b: b"pfmagic2\0"}.get(at, b"pfmagic1\0")
            self.assertEqual(self.read(marker, 9), expected)

    def test_toy_preferences_keep_the_weight_mode_and_indexed_values(self):
        # Allele streams the weight and mode directly after the mask flag.
        # The two int arrays at +0x24 and +0x30 hold strengths and times respectively.
        for at, code in (
            (0x5e1ee6, "6a048b55fc83c20c52"), (0x5e1ef8, "6a018b45fc83c01050"),
            (0x5ba6d9, "8b51248b45fc8d0c82"), (0x5ba72b, "8b42308b4dfc8d1488"),
            # GetMatrix indexes the value array with each key's index, then divides by the count.
            (0x5b7b16, "8b14888955cc"), (0x5b7b1f, "8b48248b55cc8b45f0"),
            (0x5b7b28, "0304918945f0"), (0x5b7b31, "8b51308b45cc8b0c82"), (0x5b7b64, "f77dd0"),
        ):
            with self.subTest(address=hex(at)):
                self.assertEqual(self.read(at, len(code) // 2).hex(), code)

    def test_the_record_widths_exclude_object_padding(self):
        # Each group supplies the byte counts passed to ostream::write via PUSH imm8.
        for addresses, widths in (
            ((0x5e1ec2, 0x5e1ed4, 0x5e1ee6, 0x5e1ef8, 0x5e1f0a), (8, 1, 4, 1, 1)),  # Allele
            ((0x5e2361, 0x5e2373), (4, 4)),  # DataValue's two extra fields
            ((0x5ba59c, 0x5ba5ab), (16, 2)),  # SpriteIdentifier
            ((0x60aaba, 0x60aacc), (36, 4)),  # BiorhythmInfo
            ((0x60171b, 0x601775, 0x601b31, 0x601b8b, 0x601be5), (24,) * 5),
        ):
            for at, width in zip(addresses, widths, strict=True):
                with self.subTest(address=hex(at)):
                    self.assertEqual(self.read(at, 2), bytes((0x6a, width)))
