"""Byte evidence for the voice-command port (web/native-voice-*.js).

Petz 4 is read from PETZ4_GAME_DIR (default D:\\Others\\Petz 4) and Petz 5 from
PETZ_GAME_DIR (default D:\\Others\\Petz 5); each class skips when its install is
absent. Nothing is run or changed, and no resource text is written anywhere.
"""
from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

import capstone
import pefile

PETZ4 = Path(os.environ.get('PETZ4_GAME_DIR', r'D:\Others\Petz 4'))
PETZ5 = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
WEB = Path(__file__).resolve().parents[2] / 'web' / 'petz'
CONCEPTS = ['generalSound', 'myName', 'otherName', 'positiveFeedback', 'negativeFeedback',
            'getAttention', 'beQuiet', 'comeHere', 'fetchPrefix', 'sit', 'rollover', 'playDead',
            'hold', 'speak', 'up', 'down', 'hide', 'beg', 'userName', 'ball', 'stick',
            'milkBottle', 'tossToy', 'foodBowl', 'brush', 'chewMan', 'clothes', 'shell',
            *[f'future{i:02d}' for i in range(1, 50)]]
MD = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)


class Image:
    def __init__(self, path):
        self.pe = pefile.PE(str(path))
        self.base = self.pe.OPTIONAL_HEADER.ImageBase
        self.exports = {}
        for symbol in self.pe.DIRECTORY_ENTRY_EXPORT.symbols:
            if symbol.name:
                self.exports.setdefault(self.base + symbol.address, symbol.name.decode())
        self.text = next(s for s in self.pe.sections if s.Name.startswith(b'.text'))

    def data(self, address, size):
        result = self.pe.get_data(address - self.base, size)
        assert len(result) == size
        return result

    def ins(self, address):
        i = next(MD.disasm(self.data(address, 16), address))
        return f'{i.mnemonic} {i.op_str}'

    def dword(self, address):
        return struct.unpack('<I', self.data(address, 4))[0]

    def slot(self, vtable, offset):
        return self.exports[self.dword(vtable + offset)]

    def sweep(self):
        """Linear disassembly of .text (resynchronised after undecodable bytes)."""
        if not hasattr(self, '_sweep'):
            data, start, rows, offset = self.text.get_data(), self.base + self.text.VirtualAddress, [], 0
            while offset < len(data):
                last = offset
                for address, size, mnemonic, operands in MD.disasm_lite(data[offset:], start + offset):
                    rows.append((address, f'{mnemonic} {operands}'))
                    last = address - start + size
                offset = max(last, offset) + (1 if last == offset or last < len(data) else 0)
            self._sweep = rows
        return self._sweep

    def references(self, value):
        token = re.compile(r'(?<![0-9a-fx])%s(?![0-9a-f])' % hex(value))
        return [(a, t) for a, t in self.sweep() if token.search(t)]


def resource(path, kind, name):
    pe = pefile.PE(str(path))
    for entry in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        if str(entry.name) != kind:
            continue
        for item in entry.directory.entries:
            if str(item.name) == name:
                leaf = item.directory.entries[0].data.struct
                return pe.get_data(leaf.OffsetToData, leaf.Size)
    raise KeyError(name)


@unittest.skipUnless((PETZ4 / 'Petz 4.exe').is_file(), 'Petz 4 installation required')
class Petz4VoiceEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = Image(PETZ4 / 'Petz 4.exe')

    def pins(self, rows):
        for address, text in rows:
            with self.subTest(address=hex(address)):
                self.assertEqual(self.exe.ins(address), text)

    def test_executable_and_function_bodies(self):
        self.assertEqual(sha256((PETZ4 / 'Petz 4.exe').read_bytes()).hexdigest(),
                         '6f492e37b4fb76aff970b80e2fd7ac1e2de01caedd5551ddc505e80ff714bdae')
        for address, size, digest in [
                (0x4b5d30, 320, 'e4bacb2fe540d276d16f81134e5dbb730f8ab75d0d9e181183c83c77c78d223d'),  # tokenizer
                (0x4b5e70, 912, 'b233e759200e6edf1a7601bd23eca5936379a0a2079573ea931882c6b7b3a8cd'),  # parser
                (0x4b6750, 320, 'bbc5b527b28ec53e4d35f2c0e7a7c71d16fd530c8f96f3ffaf326035ca5a84f3'),  # word -> concept
                (0x4b65c0, 400, '63238b304ef4e61226779d96fbac71b84ce24b9da7d2064628e80dcb08fe7acb'),  # concept present
                (0x4ea650, 320, 'b8e83a43626302ced529ac195153ff1282589ae5eba502de03d0e1348af2a789'),  # HandleVoiceRecognition
                (0x4ea790, 4764, 'b2d70f3f576c8151e8a99ad599b6271209997b2e0c9427de7f3c183ce2a89a97'),  # ReactToVoiceInterpretation
                (0x4eba2c, 120, '9538d86a3749cd3feb86a8c1015516cbaac1bac59e99066dd74f9c1b3ed9fe35'),  # its jump table
                (0x4b86a0, 136, 'c23fb934c0d49d9d0504e24e4b89f267ab09343bcf391ac7605f2018eeb2653a')]:  # drama row read
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.exe.data(address, size)).hexdigest(), digest)

    def test_concept_tags_match_the_port(self):
        names = []
        for index in range(77):
            target = self.exe.dword(0x4b6484 + index * 4)
            string = int(next(MD.disasm(self.exe.data(target, 8), target)).op_str.split(', ')[1], 16)
            raw = self.exe.data(string, 64)
            names.append(raw[:raw.index(0)].decode())
        self.assertEqual(names, ['eWordConceptIndex_' + name for name in CONCEPTS])
        self.assertEqual(self.exe.ins(0x4b6204), 'cmp eax, 0x4c')
        source = (WEB / 'native-voice-vocabulary.js').read_text(encoding='utf8')
        listed = re.search(r"NATIVE_VOICE_CONCEPT_NAMES=Object\.freeze\(\[(.*?)\.\.\.", source).group(1)
        self.assertEqual(re.findall(r"'(\w+)'", listed), CONCEPTS[:28])

    def test_text_resources_drop_carriage_returns(self):
        # XReallyLoadFromResource: mode[1] != 'b' counts, then skips, every CR.
        self.assertEqual(self.exe.exports.get(0x439bf0), '?XReallyLoadFromResource@XMemory@@QAE?AW4ErrorType@@PBD0I@Z')
        self.assertEqual([self.exe.ins(a) for a in (0x439ce8, 0x439d6f, 0x439dd2)],
                         ['cmp byte ptr [ecx + 1], 0x62', 'cmp byte ptr [eax + esi], 0xd', 'cmp al, 0xd'])

    def test_jump_table_and_concept_branches(self):
        table = {index - 2: self.exe.dword(0x4eba2c + index * 4) for index in range(30)}
        self.assertEqual(self.exe.ins(0x4eaa44), 'cmp eax, 0x1d')
        self.assertEqual(self.exe.ins(0x4eaa4d), 'jmp dword ptr [eax*4 + 0x4eba2c]')
        nothing, toy = 0x4eb92f, 0x4eb2f7
        self.assertEqual({k: table[k] for k in (-1, 5, 6)}, {-1: nothing, 5: nothing, 6: nothing})
        self.assertEqual(table[-2], table[2])
        self.assertEqual(table[-2], 0x4eaa54)
        self.assertEqual([table[k] for k in (0, 1, 3, 4, 7, 8)],
                         [0x4eabc9, 0x4ead14, 0x4eae7c, 0x4eae7c, 0x4eb6f5, 0x4eb260])
        self.assertEqual([table[k] for k in range(9, 18)],
                         [0x4eb09e, 0x4eb0a5, 0x4eb0bf, 0x4eb0c6, 0x4eb0cd, 0x4eb0d4, 0x4eb0f4, 0x4eb0f4, 0x4eb114])
        self.assertEqual(table[18], 0x4eafec)
        # The toy search serves 19..24, 26 (clothes) and 27; chewMan (25) goes to
        # the default arm with concepts 28 and above.
        self.assertEqual([k for k, v in table.items() if v == toy], [19, 20, 21, 22, 23, 24, 26, 27])
        self.assertEqual(table[25], 0x4eb902)
        self.pins([(0x4eb902, 'cmp edi, 0x13'), (0x4eb91d, 'call dword ptr [edx + 0x194]'),
                   (0x4eb929, 'call dword ptr [eax + 0x42c]')])
        self.assertEqual(self.exe.slot(0x59bc00, 0x194), '?GetWordConceptIndex@AlpoSprite@@UBE?BW4WordConceptIndex@@XZ')
        self.assertEqual(self.exe.slot(0x59bc00, 0x42c), '?GetFreeToAutoLook@CharacterSprite@@UBE?AW4LookMode@@XZ')

    def test_reaction_constants(self):
        self.pins([
            # Active goal flag read once, then the toy-word dictionary test.
            (0x4ea83b, 'mov al, byte ptr [eax + 0x139]'), (0x4ea85c, 'cmp edi, 0x12'), (0x4ea877, 'call 0x4b65c0'),
            # Voice focus: refresh, then non-focused pets hear only their name.
            (0x4ea938, 'mov eax, dword ptr [0x638a28]'), (0x4ea941, 'cmp eax, esi'), (0x4ea945, 'cmp edi, -2'),
            (0x4ea94a, 'cmp edi, ebp'), (0x4ea94e, 'cmp edi, 2'), (0x4ea954, 'mov ecx, 0x638a1c'),
            (0x4ea96a, 'mov dword ptr [0x638a2c], eax'), (0x4ea974, 'cmp edi, 1'), (0x4ea985, 'cmp eax, esi'),
            # -2 and otherName: drama row 1, then +3ea4, reactToSound(76) 400.
            (0x4eaa56, 'lea ecx, [esi + 0x4bd0]'), (0x4eaa5c, 'call 0x4b86a0'), (0x4eaa7c, 'mov al, byte ptr [esi + 0x3ea4]'),
            (0x4eaa92, 'push 0x190'), (0x4eaac8, 'push 0x64'), (0x4eaaca, 'push 0x4c'),
            # myName sets the focus and reacts.
            (0x4ead15, 'mov ecx, 0x638a1c'), (0x4ead44, 'push 0x190'), (0x4ead7b, 'push 0x64'), (0x4ead7d, 'push 0x4c'),
            # Feedback: "no" clears the queue (+34(-1, 0)); reactToYesNo(77) 400, yes flag.
            (0x4eae7c, 'cmp edi, 3'), (0x4eae91, 'push -1'), (0x4eae95, 'call dword ptr [edx + 0x34]'),
            (0x4eaeb5, 'push 0x190'), (0x4eaeeb, 'push 0x64'), (0x4eaeed, 'push 0x4d'),
            # Tricks.
            (0x4eb09e, 'mov eax, 0x1b'), (0x4eb0a7, 'push 0x32'), (0x4eb0b5, 'add eax, 0x229'), (0x4eb0bf, 'mov eax, 0x227'),
            (0x4eb0c6, 'mov eax, 0x185'), (0x4eb0cd, 'mov eax, 0x1cf'), (0x4eb0d6, 'push 1'),
            (0x4eb0da, 'call dword ptr [edx + 0x894]'), (0x4eb0e0, 'cmp dword ptr [eax], 0x69'), (0x4eb0e5, 'mov eax, 0x213'),
            (0x4eb0ec, 'mov eax, dword ptr [eax + 4]'), (0x4eb114, 'mov eax, 0x20d'), (0x4eb119, 'mov cl, byte ptr [esp + 0x13]'),
            (0x4eb15f, 'push 0x64'), (0x4eb161, 'push 0x4c'),
            # Toy words: AdjMatch{2 == 26}, MapTraitToRange(10, 30, 85), adjective 8 < 100.
            (0x4eb307, 'mov dword ptr [esp + 0x78], 0x1a'), (0x4eb318, 'mov dword ptr [eax], 2'),
            (0x4eb344, 'call dword ptr [edx + 0x838]'), (0x4eb3c1, 'push 0x55'), (0x4eb3c3, 'push 0x1e'), (0x4eb3c5, 'push 0xa'),
            (0x4eb3c9, 'call dword ptr [edi + 0x414]'), (0x4eb3d2, 'call dword ptr [edi + 0x2bc]'), (0x4eb3e4, 'push 8'),
            (0x4eb3ee, 'cmp eax, 0x64'), (0x4eb3fd, 'call dword ptr [eax + 0x264]'), (0x4eb414, 'call dword ptr [edx + 0x340]'),
            (0x4eb428, 'push -1'), (0x4eb42a, 'push -1'), (0x4eb45d, 'push 0x64'), (0x4eb45f, 'push 7'),
            (0x4eb4f3, 'push 0x192'), (0x4eb52a, 'push 0x4c'), (0x4eb5be, 'push 0x190'), (0x4eb5f6, 'push 0x4c'),
            # Come here: adjective 1, 50/80 %, 1 or 27, +3e08 / 2, 40 % plan 30 else 2, Cursor twice.
            (0x4eb703, 'push 1'), (0x4eb71a, 'and al, 0xe2'), (0x4eb71c, 'add eax, 0x50'), (0x4eb72c, 'and al, 0xe6'),
            (0x4eb72e, 'add eax, 0x1b'), (0x4eb732, 'mov eax, dword ptr [esi + 0x3e08]'), (0x4eb73b, 'sar eax, 1'),
            (0x4eb740, 'push 0x28'), (0x4eb752, 'and eax, 0x1c'), (0x4eb755, 'add eax, 2'), (0x4eb78c, 'push 0x4c')])
        for slot, name in [(0x2bc, '?percentChance@AlpoSprite@@UBE_NH@Z'),
                           (0x414, '?MapTraitToRange@CharacterSprite@@UAEHW4BehaviorTrait@@HH@Z'),
                           (0x838, '?GenericFindToyMatch@PetSprite@@UAEPAVAlpoSprite@@ABVMatch@@_N@Z'),
                           (0x894, '?GetRandomNewTrickForThisGesture@PetSprite@@UAEPAUTrickMemoryType@@W4GestureType@@@Z'),
                           (0x264, '?AreWeAsleep@CharacterSprite@@UBE_NXZ'),
                           (0x340, '?GetSpriteHoldingSprite1@CharacterSprite@@UBEPAVAlpoSprite@@PAV2@@Z'),
                           (0x348, '?GetSecondsSinceFrame@CharacterSprite@@UBEHJ@Z'),
                           (0x610, '?HandleVoiceRecognition@PetSprite@@UAEXXZ'),
                           (0x614, '?ReactToVoiceInterpretation@PetSprite@@UAEXW4WordConceptIndex@@@Z'),
                           (0x4d8, '?HandleMiscEnvironment@PetSprite@@UAEXXZ')]:
            with self.subTest(slot=hex(slot)):
                self.assertEqual(self.exe.slot(0x59bc00, slot), name)

    def test_word_queue_events_and_frame(self):
        self.pins([
            # RunUpdate: HandleVoiceRecognition just before HandleMiscEnvironment.
            (0x4ce636, 'call dword ptr [edx + 0x610]'), (0x4ce640, 'call dword ptr [eax + 0x4d8]'),
            # DoDrawFrame: word event 0x35, else 0x34 at level >= 3 every 28+ frames; slot reset.
            (0x4ed2a5, 'mov dword ptr [eax + 0x360], ecx'), (0x4ed2c7, 'cmp eax, -1'), (0x4ed2d4, 'push 0x35'),
            (0x4ed2e0, 'cmp ecx, 3'), (0x4ed2f1, 'add ecx, 0x1c'), (0x4ed2f4, 'cmp dword ptr [edx + 0x360], ecx'),
            (0x4ed304, 'push 0x34'), (0x4ed319, 'mov dword ptr [0x639610], ecx'), (0x4ed324, 'call 0x4c9c10'),
            (0x4ed32f, 'mov dword ptr [edx + 0xc], 0xffffffff'),
            # HandleEvents gates and the two voice events.
            (0x4f9d32, 'mov eax, dword ptr [esi + 0x3ee8]'), (0x4f9d40, 'mov al, byte ptr [esi + 0x3e10]'),
            (0x4fa04a, 'mov al, byte ptr [esi + 0x3ea5]'), (0x4fa092, 'cmp ebx, 0x35'), (0x4fa0a3, 'mov eax, dword ptr [ecx + 0xc]'),
            (0x4fa0a6, 'mov ecx, dword ptr [edx + 0x360]'), (0x4fa0b8, 'lea ecx, [esi + 0x4b5c]'), (0x4fa0e6, 'cmp ebx, 0x34'),
            (0x4fa0eb, 'mov byte ptr [esi + 0x4917], 1'),
            # Token record and front insertion.
            (0x4ea4ba, 'mov dword ptr [eax + 4], ecx'), (0x4ea4bd, 'mov dword ptr [eax + 8], edx'), (0x4ea4c6, 'mov byte ptr [eax + 0xc], 0'),
            # HandleVoiceRecognition: 20 s and the three newest, then the noise flag.
            (0x4ea65c, 'mov edi, dword ptr [esi + 0x4b60]'), (0x4ea68e, 'call dword ptr [eax + 0x348]'), (0x4ea694, 'cmp eax, 0x14'),
            (0x4ea69d, 'cmp edi, 3'), (0x4ea731, 'mov al, byte ptr [esi + 0x4917]'), (0x4ea73d, 'push -2'),
            (0x4ea741, 'call dword ptr [edx + 0x614]'), (0x4ea766, 'call 0x4b6750'), (0x4ea781, 'mov byte ptr [eax + ebp + 0xc], 1')])

    def test_noise_flag_is_never_cleared_and_focus_time_never_read(self):
        self.assertEqual(self.exe.references(0x4917), [
            (0x4ccce3, 'mov byte ptr [esi + 0x4917], 0'), (0x4ea731, 'mov al, byte ptr [esi + 0x4917]'),
            (0x4fa0eb, 'mov byte ptr [esi + 0x4917], 1')])
        self.assertEqual(self.exe.exports.get(0x4cc7b0), '?InitPetSprite@PetSprite@@QAEXABVLoadInfo@@W4EChrz@@PAD22_NH@Z')
        self.assertEqual(self.exe.references(0x638a2c), [
            (0x4ea96a, 'mov dword ptr [0x638a2c], eax'), (0x4ead31, 'mov dword ptr [0x638a2c], edx')])

    def test_word_concepts_and_names(self):
        self.pins([(0x4b675a, 'cmp ebp, -2'), (0x4b676c, 'cmp ebp, 0x3e8'), (0x4b6774, 'cmp ebp, 0x2710'),
                   (0x4b6787, 'lea esi, [eax + 0x369a]'), (0x4b6799, 'lea eax, [edx + eax - 0x105b7e]'),
                   (0x4b67c8, 'test eax, eax'), (0x4b6862, 'or eax, 0xffffffff')])

    def test_drama_row_has_no_writer(self):
        self.assertEqual(self.exe.ins(0x4b8797), 'add esi, 0x4bd0')
        users = [(a, t) for a, t in self.exe.references(0x4bd0) if a < 0x580000]
        self.assertEqual([a for a, _ in users], [0x4b8797, 0x4cb941, 0x4cc3fd, 0x4eaa56])
        self.assertEqual(self.exe.ins(0x4cbc90), 'mov byte ptr [ecx + 0x3ea4], 1')
        self.assertEqual(self.exe.exports.get(0x4cbc90), '?ResumeSocialDiversion@PetSprite@@UAEXXZ')

    def test_tokenizer_characters(self):
        # Skip switch up to ';' (0x3b); '"' opens a quoted token; ',' (0x2c) bounds the word switch.
        self.assertEqual([self.exe.ins(a) for a in (0x4b5d44, 0x4b5d71, 0x4b5d7f)],
                         ['cmp ecx, 0x3b', 'cmp dl, 0x22', 'cmp eax, 0x2c'])


@unittest.skipUnless((PETZ4 / 'Petz 4.exe').is_file() and (PETZ5 / 'Petz 5.exe').is_file(),
                     'Petz 4 and Petz 5 installations required')
class Petz5VoiceTargets(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p4 = Image(PETZ4 / 'Petz 4.exe')
        cls.p5 = Image(PETZ5 / 'Petz 5.exe')

    def test_original_vocabulary_resources_are_shared(self):
        petz4 = resource(PETZ4 / 'Resource' / 'Petz 4 Rez.dll', 'TXT', 'VOICEREC_GLOBAL')
        for path in [PETZ5 / 'Resource' / 'Petz 5 Rez.dll', PETZ5 / 'PetzPlayer' / 'Resource' / 'Petz 5 Rez.dll']:
            if path.is_file():
                self.assertEqual(resource(path, 'TXT', 'VOICEREC_GLOBAL'), petz4)
        self.assertEqual(sha256(petz4).hexdigest(), '3fcf02ed135027ad1cd05e58857847bfd5e8e22e958390580244c8446bcd6b1e')
        milk = resource(PETZ5 / 'Resource' / 'Toyz' / 'Milk Bottle.toy', 'TXT', 'VOICEREC_MILK_X1')
        self.assertEqual(milk, resource(PETZ4 / 'Resource' / 'Toyz' / 'Milk Bottle.toy', 'TXT', 'VOICEREC_MILK_X1'))
        self.assertEqual(sha256(milk).hexdigest(), 'af9718501c839c59ed44919f2ac328f923b48e94ee5a9d52727094a9dbf0b1a3')
        self.assertEqual(sha256((PETZ5 / 'Petz 5.exe').read_bytes()).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')

    def test_petz5_has_no_voice_code(self):
        self.assertFalse([n for n in self.p5.exports.values() if 'Voice' in n or 'WordConcept' in n])

    def test_vtable_slots(self):
        for p4, p5, name in [(0x2bc, 0x2b8, 'percentChance@AlpoSprite'), (0x414, 0x410, 'MapTraitToRange@CharacterSprite'),
                             (0x838, 0x83c, 'GenericFindToyMatch@PetSprite'),
                             (0x894, 0x898, 'GetRandomNewTrickForThisGesture@PetSprite'),
                             (0x18c, 0x18c, 'GetAdjValue@AlpoSprite'), (0x264, 0x260, 'AreWeAsleep@CharacterSprite'),
                             (0x340, 0x33c, 'GetSpriteHoldingSprite1@CharacterSprite'),
                             (0x348, 0x344, 'GetSecondsSinceFrame@CharacterSprite'), (0x780, 0x794, 'HandleEvents@PetSprite')]:
            with self.subTest(name=name):
                self.assertEqual(self.p4.slot(0x59bc00, p4), self.p5.slot(0x5b7e28, p5))
                self.assertIn(name, self.p5.slot(0x5b7e28, p5))

    def test_shifted_fields(self):
        p5 = self.p5
        # HandleEvents gates (Petz 4 +3ee8, +3e10, +3ea5).
        self.assertEqual(p5.ins(0x500034), 'mov eax, dword ptr [esi + 0x3ee4]')
        self.assertEqual(p5.ins(0x500042), 'mov al, byte ptr [esi + 0x3e0c]')
        self.assertEqual(p5.ins(0x500231), 'mov al, byte ptr [esi + 0x3ea1]')
        self.assertEqual(self.p4.ins(0x4fa058), p5.ins(0x50023f))
        # The +3e10 gate is GetIsBehindPetDoor (Petz 5 +3e0c): pets outside hear nothing.
        for image, address, offset in [(self.p4, 0x4cbc50, 0x3e10), (p5, 0x4cfe50, 0x3e0c)]:
            self.assertEqual(image.exports.get(address), '?GetIsBehindPetDoor@PetSprite@@UBE_NXZ')
            self.assertEqual(image.ins(address), f'mov al, byte ptr [ecx + {hex(offset)}]')
        # ResumeSocialDiversion (Petz 4 +3ea4).
        self.assertEqual(p5.ins(0x4cfe70), 'mov byte ptr [ecx + 0x3ea0], 1')
        self.assertEqual(p5.exports.get(0x4cfe70), '?ResumeSocialDiversion@PetSprite@@UAEXXZ')
        # The same HandleEvents comparison reads Petz 4 +3e08 and Petz 5 +3e04.
        self.assertEqual(self.p4.ins(0x4f9da3), 'mov ecx, dword ptr [esi + 0x3e08]')
        self.assertEqual(p5.ins(0x5000a9), 'mov ecx, dword ptr [esi + 0x3e04]')
        self.assertEqual(self.p4.ins(0x4f9d92), 'call dword ptr [edx + 0x3a4]')
        self.assertEqual(p5.ins(0x500098), 'call dword ptr [eax + 0x3a0]')
        # Drama manager (Petz 4 +4bd0) and its unused row 1 (period 240, rand2(5, 8)).
        self.assertEqual(p5.ins(0x4bc1c7), 'add esi, 0x4bc0')
        self.assertEqual([p5.ins(a) for a in (0x4bc237, 0x4bc240, 0x4bc249)],
                         ['mov dword ptr [edx + 0x34], 0xf0', 'mov dword ptr [ecx + 0x38], 5', 'mov dword ptr [edx + 0x3c], 8'])
        self.assertEqual([a for a, _ in p5.references(0x4bc0) if a < 0x590000], [0x4bc1c7, 0x4cfb0c, 0x4d066d])
        # GetSecondsSinceFrame: (ShlGlobals+368 - frame) / 20.
        self.assertEqual([p5.ins(a) for a in (0x4b5fa5, 0x4b5fb1, 0x4b5fba)],
                         ['mov ecx, dword ptr [eax + 0x368]', 'mov eax, 0x66666667', 'sar eax, 3'])
        # Adopt Now copies the adopted name into the sprite name at +3696 (Petz 4 +369a).
        code = p5.data(0x4de7a0, 0x4deb4c - 0x4de7a0)
        self.assertIn('0x3696', ' '.join(i.op_str for i in MD.disasm(code, 0x4de7a0)))

    def test_trick_tables_and_plan_ids(self):
        def rows(image, address, count):
            return [struct.unpack('<5i', image.data(address + i * 20, 20)) for i in range(count)]
        for p4, p5, count in [(0x625250, 0x652050, 3), (0x625290, 0x652090, 11), (0x625500, 0x652300, 5)]:
            with self.subTest(table=hex(p5)):
                old, new = rows(self.p4, p4, count), rows(self.p5, p5, count)
                self.assertEqual([(r[0] - 1 if r[0] in (103, 105) else r[0], *r[1:]) for r in old], new)

    def test_actions_exist_with_identical_scripts(self):
        from server.petz.scp import ScpFile, command_table
        ids = [27, 389, 400, 401, 402, 403, 463, 510, 525, 531, 551, 552, 553]
        specs4 = command_table((PETZ4 / 'Petz 4.exe').read_bytes())
        specs5 = command_table((PETZ5 / 'Petz 5.exe').read_bytes())
        for species, name in [('Catz', 'CAT'), ('Dogz', 'DOG')]:
            new = ScpFile(resource(PETZ5 / 'Resource' / f'{species} 5 Rez.dll', 'SCP', name), specs5)
            old = ScpFile(resource(PETZ4 / 'Resource' / f'{species} 4 Rez.dll', 'SCP', name), specs4)
            actions5, actions4 = new.actions, old.actions
            for action in ids:
                with self.subTest(species=species, action=action):
                    a, b = actions5[action], actions4[action]
                    self.assertEqual((a.start_state, a.end_state, a.metadata), (b.start_state, b.end_state, b.metadata))
                    self.assertEqual([new.scripts[s].instructions for s in a.scripts], [old.scripts[s].instructions for s in b.scripts])


if __name__ == '__main__':
    unittest.main()
