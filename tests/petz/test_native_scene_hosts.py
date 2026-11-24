"""Scene host characters: byte evidence for how and when the original makes one.

DownloadArea::CreateHostCharacter (4b0e20, Area +134) is shared by every
scene. Each host scene's own MakeHostCharacter (its Area slot +138) passes the
scene's art folder, a dog breed id, LnZ, banner-event file and data-file key,
then the same for a cat, and its RunUpdate calls +138 every twentieth Shell
tick while it has no host. Not yet ported; these checks pin the traced rules
recorded in petz/world/hosts.md (Scene host characters)."""
import os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

GAME = os.environ.get('PETZ_GAME_DIR', '')
MD = Cs(CS_ARCH_X86, CS_MODE_32)
# scene: (Area root table rva, MakeHostCharacter rva, CreateHostCharacter call rva,
#         [art folder, dog id, dog LnZ, dog banner, dog key, cat id, cat LnZ, cat banner, cat key])
HOSTS = {
    'Back Yard': (0x6a20, 0x3970, 0x39d0, ['\\Art\\Sprites\\Area\\BackYard\\', 0x3fc, 'pg-FantCasthost.lnz', 'BEvent_Dog_pg_fantcasthost.txt', 'FantasyCastle DogHostInfo Key', 0x3fd, 'bn-FantCasthost.lnz', 'BEvent_Cat_bn_fantcasthost.txt', 'FantasyCastle CatHostInfo Key']),
    'Arabia': (0x45b8, 0x1cf0, 0x1d70, ['\\Art\\Sprites\\Area\\Arabia\\', 0x3f5, 'mt-arabhost.lnz', 'BEvent_Dog_Mt_arabhost.txt', 'Arabia DogHostInfo Key', 0x3ec, 'si-arabhost.lnz', 'BEvent_Cat_Si_arabhost.txt', 'Arabia CatHostInfo Key']),
    'Snow Scene': (0x8760, 0x3d80, 0x3dfb, ['\\Art\\Sprites\\Area\\SnowScene\\', 0x3f9, 'sd-snowhost.lnz', 'BEvent_Dog_Sd_snowhost.txt', 'Snow DogHostInfo Key', 0x3ef, 'rd-snowhost.lnz', 'BEvent_Cat_Rd_snowhost.txt', 'Snow CatHostInfo Key']),
}


def pe(name):
    return pefile.PE(os.path.join(GAME, name))


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class CreateHostCharacterEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.exe = pe('Petz 5.exe')

    def asm(self, start, end):
        return [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(self.exe.get_data(start - 0x400000, end - start), start)]

    def test_export_and_gate(self):
        names = {e.address + 0x400000: e.name for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(names[0x4b0e20], b'?CreateHostCharacter@DownloadArea@@UAEPAVPetSprite@@PADF000_NF0001@Z')
        text = self.asm(0x4b0ec2, 0x4b0fad)
        # General Options "No Host Characters in Scene": Shell +3f0 set returns null at once.
        self.assertIn('mov cl, byte ptr [eax + 0x3f0]', text)
        # Pets in the current Area (66a820, PetzMatch 5a76e0): more than two blocks a host.
        self.assertIn('mov dword ptr [ebp - 0x30], 0x5a76e0', text)
        self.assertIn('mov eax, dword ptr [0x66a820]', text)
        self.assertIn('cmp eax, 2', text)
        # Two CRT draws, each (rand()>>2)%100 >= 85: a 15% x 15% = 2.25% chance per call.
        self.assertEqual(text.count('cmp edx, 0x55'), 2)
        # Dog when Shell +278 == 1 (Dogz), or when it is 2 (both) and a third draw is below 50; else cat.
        self.assertIn('cmp dword ptr [eax + 0x278], 1', text)
        self.assertIn('cmp dword ptr [eax + 0x278], 2', text)
        self.assertIn('cmp edx, 0x32', text)

    def test_host_setup(self):
        text = self.asm(0x4b1090, 0x4b12a4)
        # +464 initializes the breed with the scene LnZ; +3e14 and +490f are set; the pig (3fc) and
        # bunny (3fd) ids skip Oberon::MoveAlpoToHere; +91c follows; a banner event is posted (85d).
        for line in ['mov byte ptr [ebx + 0x3e14], 1', 'call dword ptr [eax + 0x464]', 'mov byte ptr [ebx + 0x490f], 1',
                     'cmp word ptr [ebp + 0xc], 0x3fc', 'cmp word ptr [ebp + 0x20], 0x3fd', 'call 0x4cdec0',
                     'call dword ptr [eax + 0x91c]', 'push 0x84a50000', 'push 0x85d']:
            self.assertIn(line, text, line)


    def test_ported_host_details(self):
        # Trait 8 (+9b0 vector +160) set to 100 before and after +464; the session id is
        # GetNewSessionID(3000); the banner is +c18 virtual 8 into the pet's +3650; one
        # of its +3654 events (0x240 bytes each) is copied to s_BEvent 647d28.
        text = self.asm(0x4b0fa9, 0x4b1262)
        for line in ['mov eax, dword ptr [eax + 0x9b0]', 'lea ecx, [eax + 0x160]', 'push 0x64', 'push 0xbb8', 'call 0x4ac930',
                     'call 0x46cfa0', 'call 0x463600', 'lea edi, [ebx + 0x3650]', 'mov eax, dword ptr [edx + 0xc18]', 'call dword ptr [eax + 8]',
                     'call dword ptr [eax + 0x2c]', 'or ch, 2', 'mov esi, dword ptr [ebx + 0x3654]', 'mov ecx, 0x90', 'mov edi, 0x647d28']:
            self.assertIn(line, text, line)
        # GetBreedClassLoadInfo 4bb900 walks s_DownloadedPetz (66a598, count 66a59c) by the
        # class id WORD at LoadInfo +0 (_MatchByClassID::IsEqual 4bb8e0).
        self.assertIn('cmp ax, word ptr [ecx]', self.asm(0x4bb8e0, 0x4bb8f1))
        self.assertIn('mov dword ptr [esp + 0x10], 0x5b67f0', self.asm(0x4bb900, 0x4bb953))


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class SceneHostCallEvidence(unittest.TestCase):
    def test_scene_make_host_arguments_and_slots(self):
        for scene, (root, make, call, args) in HOSTS.items():
            env = pe(os.path.join('Resource', 'Area', scene + '.env'))
            self.assertEqual(struct.unpack('<I', env.get_data(root + 0x138, 4))[0], 0x10000000 + make, scene)
            code = list(MD.disasm(env.get_data(make, call - make + 6), 0x10000000 + make))
            self.assertEqual(code[-1].op_str, 'dword ptr [edx + 0x134]', scene)
            pushes = [i.op_str for i in code if i.mnemonic == 'push' and i.op_str.startswith('0x')][-9:]
            values = []
            for p in reversed(pushes):
                v = int(p, 16)
                values.append(env.get_data(v - 0x10000000, 64).split(b'\0')[0].decode() if v > 0x10000000 else v)
            self.assertEqual(values, args, scene)

    def test_run_update_calls_make_host_every_twentieth_tick_after_fifty(self):
        for scene, start, end in [('Back Yard', 0x26c2, 0x26fc), ('Snow Scene', 0x26fe, 0x271d), ('Arabia', 0x16a9, 0x16dc)]:
            env = pe(os.path.join('Resource', 'Area', scene + '.env'))
            text = [f'{i.mnemonic} {i.op_str}' for i in MD.disasm(env.get_data(start, end - start), 0x10000000 + start)]
            self.assertIn('call dword ptr [eax + 0x138]' if scene == 'Snow Scene' else 'call dword ptr [edx + 0x138]', text)
            self.assertTrue(any('+ 0x368], 0x32' in t for t in text), scene)


if __name__ == '__main__':
    unittest.main()
