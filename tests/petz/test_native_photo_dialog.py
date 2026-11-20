"""Byte pins for Petz Photo (web/petz/native-photo-dialog.js) and its trigger."""
import hashlib
import os
import struct
import unittest
from pathlib import Path

import capstone
import pefile

GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
EXE = GAME / 'Petz 5.exe'
# Whole bodies: DoPhotoDialog, the dialog 135 procedure, the save (417920), the
# Save file choice, the sprite gathering, the capture, the screen copy with its
# catch funclet, WriteDIB, HandleShlRequest_Photo, the 404310 photo step and the
# Case's camera button arm.
BODIES = {
    (0x418900, 0x419219): '3ffa9c0a9eb47fc1f28610cb417bb5b631835dde8380ef4c49afc86376d85c82',
    (0x417d50, 0x418670): '4668c99c1ed2007ebb40e1602b88751eb2679f3b0a9cab4c6cf9aeeccb261e9a',
    (0x417920, 0x417b2b): 'a1df2a8b62833b8cb7b987d556e139199aea32e6b675a410fddb813fa638ebbd',
    (0x417b30, 0x417d49): 'e8172a47257f79f74d9bd632e34da0a93c488df95fc642b1bec5aa967b45affb',
    (0x418670, 0x4188f2): '3331d9214d2a6bc42a529273b095e2170d8bce0a72b85b5b2850c6e097b20d71',
    (0x48eb40, 0x48ed05): '8cec9d3e8cdb76008f3a1e018198ab7e455c91e0968143339e6264efcc6d653b',
    (0x440750, 0x440a56): 'e1fa898a6e1c529e0a978945afa8af53296040ef97d294bc47627e6ba5e748d5',
    (0x43cd10, 0x43ce02): '6e91b2e5f6d29d1e15680a9800da05b8e09d3b3286ed7cee33f5af29bfbe898b',
    (0x405ac0, 0x405b62): 'cffbfc7e7089428ab0d7eb5970d49f318fb786429c1381676c25e920dfb663af',
    (0x404383, 0x4043c4): '7c2722c13996c872b183addbf8f25ed737c99835216039169e3c253f4a972278',
    (0x501040, 0x50120b): '1eba40c98807d347a53a4c60d0cfbeb80a2a4165d638cb13c1427aa438c00e6b',  # PetSprite::EventCamera (Pet +7a8, event 48)
}


@unittest.skipUnless(EXE.is_file(), 'original Petz 5.exe required')
class PhotoDialogPins(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(EXE), fast_load=True)
        cls.md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def data(self, start, end):
        return self.pe.get_data(start - 0x400000, end - start)

    def asm(self, start, end):
        return {i.address: f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(self.data(start, end), start)}

    def text(self, address):
        raw = self.pe.get_data(address - 0x400000, 64)
        return raw[:raw.index(0)].decode('latin-1')

    def test_whole_bodies(self):
        for (start, end), digest in BODIES.items():
            self.assertEqual(hashlib.sha256(self.data(start, end)).hexdigest(), digest, hex(start))

    def test_trigger_camera_button_request_five_and_timer_step(self):
        # Sprite_Case::RunClicks 4e17a0: button 2 of the jump table pushes Shell request 5.
        self.assertEqual(struct.unpack('<I', self.data(0x4e1fec + 8, 0x4e1fec + 12))[0], 0x4e1d96)
        a = self.asm(0x4e1d96, 0x4e1da8)
        self.assertEqual(a[0x4e1d9a], 'mov dword ptr [esp + 0x68], 5')
        self.assertEqual(a[0x4e1da3], 'jmp 0x4e1f6a')
        # 404310: DlgGlobals +29, then 418900(+38) unless +28, then +29 cleared unless Shell +3e6.
        t = self.asm(0x404383, 0x4043c4)
        self.assertEqual([t[0x404388], t[0x404394], t[0x4043a0], t[0x4043a4]],
                         ['mov cl, byte ptr [eax + 0x29]', 'mov cl, byte ptr [eax + 0x28]', 'mov ecx, dword ptr [eax + 0x38]', 'call 0x418900'])

    def test_do_photo_dialog_order(self):
        a = self.asm(0x418900, 0x419219)
        self.assertEqual(a[0x418971], 'cmp dword ptr [eax + 0x30], ebp')  # demo build check
        self.assertEqual([a[0x41899a], a[0x41899f], a[0x4189a6]], ['push 0x1ba3', 'push 0x40cb30', 'push 0xac'])
        self.assertEqual([a[0x418a48], a[0x418a59]], ['push 8', 'call 0x41b6b0'])  # pets, PetzMatch flags 8
        self.assertEqual([a[0x418b78], a[0x418b7b]], ['and esi, 0x27', 'add esi, 0x20'])  # 0x20 or 0x47
        self.assertEqual(a[0x418aac], 'push 0x63ac10'); self.assertEqual(self.text(0x63ac10), 'Adoption Center')
        self.assertEqual(a[0x418cde], 'cmp eax, 1')  # type 1: the next pet
        self.assertEqual(a[0x418d51], 'add edi, 0x430')
        self.assertEqual(a[0x418d6a], 'call dword ptr [eax + 0x930]')
        self.assertEqual([a[0x418de9], a[0x418ded]], ['push 0xf', 'call dword ptr [edx + 0x2a8]'])
        self.assertEqual(a[0x418e27], 'cmp eax, 2')  # type 2: every pet
        self.assertEqual([a[0x418ea5], a[0x418eac]], ['call dword ptr [edx + 0x100]', 'call 0x418670'])
        self.assertEqual([a[0x418ed4], a[0x418ee4], a[0x418eea]], ['add eax, 0x3e5', 'mov ecx, dword ptr [0x668e30]', 'call 0x48eb40'])
        self.assertEqual([a[0x418f0e], a[0x418f10]], ['push 0x30', 'call 0x4cefd0'])
        self.assertEqual(a[0x418f84], 'mov cl, byte ptr [eax + 0x3e4]')
        self.assertEqual(self.text(0x63ba4c), '%s\\PetzPix\\.'); self.assertEqual(self.text(0x63ba84), '%s\\PetzPix\\petz%d.bmp')
        self.assertEqual(self.text(0x63b79c), 'rb')
        self.assertEqual([a[0x419022], a[0x419025]], ['mov eax, dword ptr [eax + 0x2c]', 'add eax, 0x32'])
        self.assertEqual([a[0x4190d6], a[0x4190d8]], ['push 0x21', 'call 0x4012c0'])
        self.assertEqual([a[0x41918c], a[0x419191], a[0x4191a2]], ['mov eax, dword ptr [esp + 0x14]', 'push 0x417d50', 'push 0x87'])

    def test_event_camera(self):
        a = self.asm(0x501040, 0x50120b)
        self.assertEqual([a[0x501060], a[0x501065], a[0x50106f]], ['push 9', 'call dword ptr [eax + 0x414]', 'cmp eax, 0x32'])
        self.assertEqual([a[0x50106d], a[0x501072], a[0x501074], a[0x50107b]], ['push 5', 'push 0x4b', 'push 2', 'call dword ptr [edi + 0x410]'])
        self.assertEqual([a[0x501098], a[0x5010b5], a[0x5010c5], a[0x5010fd], a[0x5010ff]], ['push 0x50', 'cmp dword ptr [eax + 0x38], 0x62', 'push 0x202', 'push 0x62', 'push 0x18'])
        self.assertEqual(struct.unpack('<I', self.data(0x5b7e28 + 0x7a8, 0x5b7e28 + 0x7ac))[0], 0x501040)

    def test_capture_and_gathering(self):
        a = self.asm(0x48eb40, 0x48ed05)
        self.assertEqual([a[0x48eca1], a[0x48eca9]], ['push 0xf5', 'call dword ptr [eax + 0x18]'])
        self.assertEqual([a[0x48ecc6], a[0x48ecce]], ['lea eax, [ecx + 0x140]', 'call dword ptr [edx + 0x74]'])
        self.assertEqual([a[0x48ece1], a[0x48ec74]], ['call 0x440a60', 'call 0x440750'])
        g = self.asm(0x418670, 0x4188f2)
        self.assertEqual([g[0x418761], g[0x418778], g[0x41879d]], ['call dword ptr [edx + 0x168]', 'call dword ptr [edx + 0x28]', 'mov eax, dword ptr [esi + 0x17c]'])
        self.assertEqual([g[0x4188aa], g[0x4188c2]], ['and ecx, 0x80000003', 'lea edx, [eax*4 + 4]'])
        s = self.asm(0x440750, 0x440a56)
        self.assertEqual([s[0x440863], s[0x440869], s[0x440877], s[0x44087f]],
                         ['mov edx, dword ptr [eax + 0x290]', 'mov esi, dword ptr [eax + 0x288]', 'mov esi, dword ptr [eax + 0x294]', 'sub esi, dword ptr [eax + 0x28c]'])
        self.assertEqual([s[0x440906], s[0x44090b]], ['add eax, 0x428', 'lea esi, [eax + 0xfa0]'])
        self.assertEqual(s[0x440a50], 'mov eax, 0x4409fe')  # the catch resumes at the unlock tail

    def test_dialog_procedure_and_save(self):
        a = self.asm(0x417d50, 0x418670)
        self.assertEqual([a[0x417f84], a[0x417f9a]], ['push 0x41b', 'push 0x41f'])
        self.assertEqual([a[0x417faf], a[0x417fca], a[0x417fd1]], ['push 0x1b5e', 'mov eax, 0x10624dd3', 'shr edx, 6'])
        self.assertEqual([a[0x418051], a[0x418062]], ['push 0xea', 'call 0x43d350'])
        self.assertEqual(self.text(0x63bae4), 'Photo Dialog Position'); self.assertEqual(self.text(0x63bab8), 'Auto Save Photos'); self.assertEqual(self.text(0x63bacc), 'Photo Has Background')
        self.assertEqual([a[0x41833c], a[0x418349], a[0x418467], a[0x418474], a[0x4185df], a[0x4185ec]],
                         ['mov dword ptr [eax + 0x38], 0', 'push 0', 'mov dword ptr [eax + 0x38], 0', 'push 1', 'mov dword ptr [eax + 0x38], 2', 'push 2'])
        self.assertEqual([a[0x418503], a[0x41850a], a[0x418537], a[0x418560]], ['cmp eax, 0x1b0', 'cmp dword ptr [esp + 0x58], 0x132', 'push 0xe1', 'push 0x20a3'])
        self.assertEqual([a[0x4183e5], a[0x418400]], ['call 0x417b30', 'call 0x417920'])
        s = self.asm(0x417920, 0x417b2b)
        self.assertEqual([s[0x41797e], s[0x417987], s[0x417a7f], s[0x417a98], s[0x417aef], s[0x417a48]],
                         ['cmp eax, 3', 'cmp eax, 4', 'cmp ecx, 0x200', 'shr eax, 0xa', 'push 0x4a', 'push 0x1f'])
        self.assertEqual(self.text(0x63b728), '%d = ')
        f = self.asm(0x417b30, 0x417d49)
        self.assertIn('call 0x59467c', f.values())  # GetSaveFileNameA
        self.assertIn('mov dword ptr [esp + 0x54], 0xe', f.values())  # OFN Flags
        self.assertEqual(self.text(0x63ba9c), 'Select Photo Destination'); self.assertEqual(self.text(0x63ba5c), 'Windows Bitmap')
        self.assertEqual(self.text(0x63b90d), 'bmp')
        w = self.asm(0x43cd10, 0x43ce02)
        self.assertEqual(self.text(0x63e2a0), 'wb')
        self.assertEqual(len([v for v in w.values() if v.endswith(', 0x4d42')]), 1)
        self.assertEqual([w[0x43cd5a], w[0x43cd63]], ['mov word ptr [esp + 0x14], 0x4d42', 'add eax, 0xe'])


if __name__ == '__main__':
    unittest.main()
