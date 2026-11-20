"""Byte pins for the Postcards dialog (web/petz/native-postcard-dialog.js) and OpenDIB (web/petz/native-open-dib.js)."""
import hashlib
import os
import struct
import unittest
from pathlib import Path

import capstone
import pefile

GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
EXE = GAME / 'Petz 5.exe'
# Whole bodies: the dialog 225 procedure and its jump/index tables, Browse For
# Picture (416d20), the postcard build (416eb0), the DIB object (constructor,
# destructor, load, clear, place, export), OpenDIB, DibNumColors and PaletteSize.
BODIES = {
    (0x417010, 0x4178f7): '138974628ecf449a1356aaf12e06688e4920da65d914e69d62fc854c899bf023',
    (0x4178f8, 0x41791b): '130dd2020041cef8907a3e2243a44ab48050c6fcadb6a1fffd0db459a05dc8f7',
    (0x416d20, 0x416eac): '65a1fce28566f9c8c8c3ea4fabec7cebd058f358698c920a2820516d4622b591',
    (0x416eb0, 0x41700f): '29bc37156075d99f7ad77b3991fe91acc21ce2dd50a2966a949e10af03e7e03a',
    (0x4396d0, 0x4396ed): 'a99b057c357714e45fc6db83603e4bfabe9c58e3959215cd58a03ac694536c7f',
    (0x4396f0, 0x439721): 'cee298eb621f908849e1cad57d6373e69a05fb4e0c4c6c223b055fd758f1cb01',
    (0x43a330, 0x43a459): 'ebb48a73ee72866256f8510878e249fe5181f192b8aa3e902179d8c859855642',
    (0x43a460, 0x43a491): '1c94cd62660929dafe408eeb0453d11eaef37533877885f428ba34249d692e96',
    (0x43a4a0, 0x43a5b3): '205e4e89a1c8721e72b1479ecf5193a30c547abf28b619cfa21b2d02a85391bf',
    (0x43a5c0, 0x43a6e2): '06d7a7e3bc9c9aa9d4cd4825482faa1b51afe8598a01fe51f2be1f70046c62d9',
    (0x43c990, 0x43cd08): '75490fc4ab3ddf5f1cc7595a1cda668d477c2670adb5d6d21b933c5ea83ff628',
    (0x4600d0, 0x46010f): 'cd1c1eab200d488a4c62692c233b9c56851540a3107edd017a07082f0b071fc0',
    (0x460070, 0x4600c9): '6cf5b3c8eabe93f5a31e0d774af19ad40459036d374f0f73b0862f71183fe75e',
}


@unittest.skipUnless(EXE.is_file(), 'original Petz 5.exe required')
class PostcardDialogPins(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(EXE), fast_load=True)
        cls.md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
        cls.pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_IMPORT']])
        cls.imports = {i.address: (e.dll.decode(), (i.name or b'').decode()) for e in cls.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}

    def data(self, start, end):
        return self.pe.get_data(start - 0x400000, end - start)

    def asm(self, start, end):
        return {i.address: f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(self.data(start, end), start)}

    def text(self, address, size=64):
        raw = self.pe.get_data(address - 0x400000, size)
        return raw[:raw.index(0)].decode('latin-1')

    def api(self, address):
        return self.imports[address][1]

    def test_whole_bodies(self):
        for (start, end), digest in BODIES.items():
            self.assertEqual(hashlib.sha256(self.data(start, end)).hexdigest(), digest, hex(start))

    def test_message_dispatch_and_command_table(self):
        a = self.asm(0x417010, 0x4178f7)
        # 0x1c WM_ACTIVATEAPP, 2 WM_DESTROY, 0xf WM_PAINT, 0x10 WM_CLOSE, 0x2b WM_DRAWITEM, 0x110, 0x111.
        self.assertEqual([a[0x41701a], a[0x41702d], a[0x417032], a[0x417037], a[0x4171c1], a[0x4171ca], a[0x4171d5]],
                         ['cmp eax, 0x1c', 'sub eax, 2', 'sub eax, 0xd', 'dec eax', 'sub eax, 0x2b', 'sub eax, 0xe5', 'dec eax'])
        # WM_CLOSE shows the photo dialog (DlgGlobals +24) and destroys this one, then runs the WM_DESTROY body.
        self.assertEqual([a[0x41703e], a[0x417045], a[0x417049], a[0x417057]], ['push 1', 'mov eax, dword ptr [eax + 0x24]', 'call dword ptr [0x5a75e4]', 'call dword ptr [0x5a7574]'])
        self.assertEqual([self.api(0x5a75e4), self.api(0x5a7574)], ['ShowWindow', 'DestroyWindow'])
        # Command ids: 2..3 Cancel, 4 Save, 0x4f4 >, 0x517 <, 0x518 Browse, 0x519/0x51a choices, then 0x51b..0x525.
        self.assertEqual([a[0x4171e8], a[0x4171f9], a[0x41720a], a[0x417215], a[0x41721e], a[0x4172b2], a[0x417334]],
                         ['cmp eax, 0x51a', 'cmp eax, 0x517', 'cmp eax, 4', 'cmp eax, 2', 'cmp eax, 3', 'cmp eax, 0x4f4', 'sub eax, 0x518'])
        self.assertEqual([a[0x417497], a[0x41749c], a[0x4174a7], a[0x4174ad]],
                         ['add eax, 0xfffffae5', 'cmp eax, 0xa', 'mov dl, byte ptr [eax + 0x417910]', 'jmp dword ptr [edx*4 + 0x4178f8]'])
        index = list(self.data(0x417910, 0x41791b))
        table = struct.unpack('<6I', self.data(0x4178f8, 0x417910))
        self.assertEqual(index, [0, 5, 5, 5, 5, 5, 5, 1, 2, 3, 4])
        # 0x51b: choice index+1; 0x522 Up y+4; 0x523 Right x+4; 0x524 Left x-4; 0x525 Down y-4; else return.
        self.assertEqual([table[index[n - 0x51b]] for n in (0x51b, 0x522, 0x523, 0x524, 0x525, 0x51c)],
                         [0x4174b4, 0x4174d9, 0x41764a, 0x4175b9, 0x417557, 0x4176f1])
        self.assertEqual([a[0x4174e4], a[0x417655], a[0x4175c4], a[0x417562]], ['add edx, 4', 'add edx, 4', 'sub edx, 4', 'sub edx, 4'])
        self.assertEqual([a[0x4174d9], a[0x41764a], a[0x4175b9], a[0x417557]],
                         ['mov edx, dword ptr [0x659774]', 'mov edx, dword ptr [0x659770]', 'mov edx, dword ptr [0x659770]', 'mov edx, dword ptr [0x659774]'])

    def test_strip_choices_and_move_limits(self):
        a = self.asm(0x417010, 0x4178f7)
        # < and > clamp the strip index 6590c0 to 1..2.
        self.assertEqual([a[0x4172cf], a[0x4172d4], a[0x41730b], a[0x417310], a[0x417311], a[0x4172e3]],
                         ['mov eax, dword ptr [0x6590c0]', 'inc eax', 'mov eax, dword ptr [0x6590c0]', 'dec eax', 'mov ebx, 1', 'mov dword ptr [0x6590c0], 2'])
        # The choices take pictures index-1 (658ac8+4i), index (658acc+4i) and index+1 (658ad0+4i).
        self.assertEqual([a[0x417353], a[0x417467], a[0x4174c7]],
                         ['mov eax, dword ptr [edx*4 + 0x658ac8]', 'mov eax, dword ptr [edx*4 + 0x658acc]', 'mov ecx, dword ptr [eax*4 + 0x658ad0]'])
        # x within +-(0xd4 - width/2), y within +-(0x95 - height/2).
        self.assertEqual([a[0x417507], a[0x417508], a[0x417510], a[0x417512], a[0x417524], a[0x417544], a[0x417636]],
                         ['cdq', 'sub eax, edx', 'sar eax, 1', 'lea ecx, [eax - 0xd4]', 'mov ecx, 0xd4', 'lea ecx, [eax - 0x95]', 'mov ecx, 0x95'])
        self.assertEqual(a[0x4176d8], 'mov byte ptr [0x63b474], 1')

    def test_browse_save_and_size_limit(self):
        a = self.asm(0x417010, 0x4178f7)
        self.assertEqual([a[0x417265], a[0x417283]], ['call 0x417b30', 'call 0x417920'])  # Save: the photo destination and save
        self.assertEqual([a[0x417393], a[0x4173ab], a[0x4173b3]], ['call 0x416d20', 'call 0x43c990', 'mov dword ptr [0x659768], eax'])
        self.assertEqual([a[0x4173d2], a[0x4173d9]], ['cmp eax, 0x1b0', 'cmp dword ptr [esp + 0x70], 0x132'])
        self.assertEqual([a[0x4173ea], a[0x4173f0]], ['mov byte ptr [0x63b474], bl', 'mov byte ptr [0x65976c], bl'])
        self.assertEqual([a[0x417410], a[0x417415], a[0x417424], a[0x417426], a[0x41742a], a[0x417437]],
                         ['push 0x20a3', 'call 0x441950', 'push 0x30', 'push 0', 'call dword ptr [0x5a7520]', 'call dword ptr [0x5a71d0]'])
        self.assertEqual([self.api(0x5a7520), self.api(0x5a71d0)], ['MessageBoxA', 'GlobalFree'])
        b = self.asm(0x416d20, 0x416eac)
        self.assertEqual(self.text(0x63ba74), 'Select Photo')
        self.assertEqual(self.data(0x63ba5c, 0x63ba5c + 24), b'Windows Bitmap\0*.bmp;\0\0\0')
        self.assertEqual(self.text(0x63ba4c), '%s\\PetzPix\\.')
        self.assertEqual([b[0x416e95], b[0x416e9d]], ['mov dword ptr [esp + 0x50], 0xe', 'call 0x594676'])
        self.assertEqual(self.data(0x594676, 0x59467c), bytes.fromhex('ff2538765a00'))
        self.assertEqual(self.imports[0x5a7638], ('comdlg32.dll', 'GetOpenFileNameA'))

    def test_initialization_pictures_box_and_starting_postcard(self):
        a = self.asm(0x417010, 0x4178f7)
        self.assertEqual([struct.unpack('<H', self.data(0x63b478 + 4 * i, 0x63b47a + 4 * i))[0] for i in range(4)], [230, 229, 227, 228])
        self.assertEqual(self.data(0x63b474, 0x63b475), b'\x01')  # 63b474 loads as 1
        self.assertEqual([a[0x417700], a[0x41770d], a[0x417729], a[0x41773d], a[0x417748]],
                         ['mov edi, dword ptr [0x5a75c4]', 'mov dword ptr [0x6590c0], ebx', 'mov ax, word ptr [esi + 0x63b478]', 'call edi', 'cmp esi, 0x10'])
        self.assertEqual(self.api(0x5a75c4), 'LoadBitmapA')
        # SetWindowPos(box 0x51c, 0, 15, 150, 432, 306, SWP_FRAMECHANGED).
        self.assertEqual([a[0x417766], a[0x417768], a[0x41776d], a[0x417772], a[0x417779], a[0x41777b], a[0x41777d]],
                         ['push 0x20', 'push 0x132', 'push 0x1b0', 'push 0x96', 'push 0xf', 'push ebp', 'call dword ptr [0x5a75dc]'])
        self.assertEqual(self.api(0x5a75dc), 'SetWindowPos')
        self.assertEqual([a[0x41778f], a[0x4177ac], a[0x4177ba], a[0x4177c4], a[0x4177df], a[0x4177e4]],
                         ['push 0xf8', 'mov edx, dword ptr [0x668e30]', 'mov ecx, dword ptr [edx + 0xc]', 'call dword ptr [eax + 0x18]', 'call 0x440a60', 'mov dword ptr [0x659760], eax'])
        self.assertEqual([a[0x4177ef], a[0x417800], a[0x417808], a[0x417813]], ['push 0xe9', 'call 0x43d350', 'mov dword ptr [0x659420], eax', 'mov byte ptr [eax + 0x28], bl'])

    def test_paint_and_owner_drawn_choices(self):
        a = self.asm(0x417010, 0x4178f7)
        self.assertEqual([a[0x4170c1], a[0x4170f4], a[0x4170fc]], ['mov al, byte ptr [0x63b474]', 'call 0x416eb0', 'mov byte ptr [0x63b474], 0'])
        self.assertEqual([a[0x41717d], a[0x417189], a[0x417193], a[0x41719b]], ['call 0x41a390', 'mov edx, dword ptr [0x659420]', 'push 0x51f', 'call 0x41a0a0'])
        # WM_DRAWITEM: hwndItem +14 against 0x519 (index-1) and 0x51a (index), else index+1; StretchBlt SRCCOPY.
        self.assertEqual([a[0x417835], a[0x417841], a[0x417852], a[0x417861], a[0x41785c], a[0x41787c]],
                         ['call dword ptr [0x5a70ac]', 'push 0x519', 'cmp dword ptr [esi + 0x14], eax', 'push 0x51a', 'lea ebx, [eax - 1]', 'lea ebx, [ecx + 1]'])
        self.assertEqual([a[0x41788e], a[0x417891], a[0x4178a9], a[0x4178d8], a[0x4178df], a[0x4178e8]],
                         ['push 0x18', 'call dword ptr [0x5a70b8]', 'push 0xcc0020', 'call dword ptr [0x5a7074]', 'call dword ptr [0x5a70b4]', 'mov eax, 1'])
        self.assertEqual([self.api(x) for x in (0x5a70ac, 0x5a70b8, 0x5a7074, 0x5a70b4)], ['CreateCompatibleDC', 'GetObjectA', 'StretchBlt', 'DeleteDC'])
        # WM_DESTROY: DeleteObject the four pictures when the first is loaded, then free the postcard.
        self.assertEqual([a[0x41705d], a[0x417066], a[0x41707f], a[0x417095]], ['mov eax, dword ptr [0x658acc]', 'mov edi, dword ptr [0x5a70bc]', 'cmp esi, 0x658adc', 'call dword ptr [0x5a71d0]'])
        self.assertEqual(self.api(0x5a70bc), 'DeleteObject')

    def test_postcard_build_and_dib_object(self):
        b = self.asm(0x416eb0, 0x41700f)
        self.assertEqual([b[0x416ef8], b[0x416f0c], b[0x416f11], b[0x416f1c], b[0x416f25], b[0x416f2e]],
                         ['mov eax, dword ptr [0x65975c]', 'call 0x43a330', 'mov ecx, dword ptr [0x659760]', 'call 0x43a330', 'call 0x43a460', 'call 0x43a460'])
        self.assertEqual([b[0x416f3c], b[0x416f57], b[0x416f59], b[0x416f5b], b[0x416f5e]], ['je 0x416f4c', 'push 0', 'push 0x18', 'push 0', 'call 0x43d030'])
        self.assertEqual([b[0x416f72], b[0x416f78], b[0x416f7f], b[0x416f84], b[0x416f89], b[0x416f9a], b[0x416fb1]],
                         ['push 0', 'push 0', 'call 0x43a4a0', 'mov eax, dword ptr [0x659774]', 'mov ecx, dword ptr [0x659770]', 'call 0x43a4a0', 'call 0x43a5c0'])
        p = self.asm(0x43a4a0, 0x43a5b3)
        # 43a4a0: the column (half the width difference + x) times the bit depth is shifted unsigned, with no
        # bounds check: an offset outside the postcard writes outside its pixels (the port clips: bug fix).
        self.assertEqual([p[0x43a4ce], p[0x43a4e6], p[0x43a515], p[0x43a52b], p[0x43a53e], p[0x43a548], p[0x43a54c], p[0x43a54e], p[0x43a563]],
                         ['cmp byte ptr [edx + 0x20], 1', 'cmp eax, edi', 'mov dword ptr [esp + 0x14], esi', 'cmp edi, edx', 'sub eax, edx', 'sar ebx, 1', 'add ebx, edx', 'imul ebx, dword ptr [ecx + 8]', 'shr ebx, 3'])
        e = self.asm(0x43a5c0, 0x43a6e2)
        self.assertEqual([e[0x43a5e7], e[0x43a5ed], e[0x43a5f1], e[0x43a613]], ['and ebx, 0xfffffffc', 'add eax, 0x28', 'push 0x42', 'mov dword ptr [edx], 0x28'])
        c = self.asm(0x43a460, 0x43a491)
        self.assertEqual([c[0x43a46d], c[0x43a471], c[0x43a479], c[0x43a481]], ['imul ecx, dword ptr [edx + 4]', 'imul ecx, dword ptr [edx]', 'shr ecx, 3', 'rep stosd dword ptr es:[edi], eax'])

    def test_open_dib(self):
        o = self.asm(0x43c990, 0x43cd08)
        self.assertEqual(self.data(0x63b79c, 0x63b79f), b'rb\0')
        self.assertEqual([o[0x43c9a1], o[0x43c9ca], o[0x43c9e8], o[0x43c9ff], o[0x43ca19]],
                         ['push 0x63b79c', 'call dword ptr [0x5a73e0]', 'push 0xe', 'cmp word ptr [esp + 0x30], 0x4d42', 'push 0x28'])
        self.assertEqual([self.api(x) for x in (0x5a7394, 0x5a73e0, 0x5a73b8, 0x5a73d8, 0x5a738c, 0x5a7128)], ['fopen', 'ftell', 'fread', 'fseek', 'fclose', 'GlobalReAlloc'])
        self.assertEqual([o[0x43ca43], o[0x43ca4c], o[0x43ca91], o[0x43cb27], o[0x43cb63], o[0x43cb69]],
                         ['cmp eax, 0xc', 'cmp eax, 0x28', 'push -0x1c', 'push 0x42', 'cmp eax, 0xc', 'lea eax, [ebp + ebp*2]'])
        self.assertEqual([o[0x43cbca], o[0x43cbda], o[0x43cc84], o[0x43cc88], o[0x43ccd2]],
                         ['mov eax, dword ptr [esp + 0x3a]', 'add eax, ecx', 'push 0x42', 'call dword ptr [0x5a7128]', 'mov cx, word ptr [esi]'])

    def test_no_printing_or_mail_imports(self):
        names = {n.lower() for _, n in self.imports.values()}
        dlls = {d.lower() for d, _ in self.imports.values()}
        self.assertFalse({'mapi32.dll', 'winspool.drv'} & dlls, dlls)
        self.assertFalse([n for n in names if n.startswith(('mapi', 'startdoc', 'printdlg', 'startpage', 'enddoc'))])


if __name__ == '__main__':
    unittest.main()
