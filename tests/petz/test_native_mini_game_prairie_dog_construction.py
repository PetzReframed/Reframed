"""Complete original Prairie Dog construction and five child initialization evidence."""
from hashlib import sha256
import json,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BODIES={
    0x5eaf10:(28,"8ad99a43561d749898dc71108b954f705cc855b858b486274fbd55abe699461f"),
    0x5eaf30:(40,"d50d9d48d5c73988b5bb14a4ddc60390e1bbf2a3d3e5b3108b46dd102117f369"),
    0x5a61c0:(11,"5e966657da32114f7f4f4417456d3a2e4e555ea79e256299ed552d2f882b937f"),
    0x5a61cb:(11,"5d445757288ede40491a9795b68b0e65ee2c591176a2fa868249185589591a0a"),
    0x5a61d6:(11,"61eab095f78487c535927a9a403967b3b8b3db2812629a49865a05ccb0d42b85"),
    0x5a61e1:(11,"3fcc93dc0d1d0c7df2decc097b2dad087d4ef64a98a4c308e66f2ae2b37f5a6a"),
    0x5a61ec:(11,"63d2b15023b3c9d3a8c51eda9490fe630eb91c3ea97b745771e632c97a254f50"),
    0x5909a0:(640,"fc77ae76fd59b82785d681f0c8909a95df606b23bcdab3bf6623aa1f1b71c8ab"),
    0x590c20:(41,"a08a12bf826e9fab216cbeb242c74337fca37fb4b455302a2f1bbb8b91f42175"),
    0x590c50:(285,"8b8795fb3f8e9e670557ac082cb213843ef20a92232a340b55016c45e72a674a"),
    0x590d70:(544,"cc28ec2bbce556ed1cee2907d3ee597da6ef57d7cbe8268a9ced61a4358e7584"),
    0x590f90:(29,"c69a28a9f8dcbfa8aa649921f87ae34b4f57e7ddc5c8af745d333cb802baf167"),
    0x591090:(58,"2f2c0e37101aecc815b7cb2b3579264d3d27088c7acbca0484057bbec66fffbd"),
    0x589c90:(195,"530054ecbe666a6829fac0778ba735efe420faaeb5a7ad24ab74b383d6c744f8"),
    0x589d60:(41,"68d30ff5dceb648c80276c3e7f2bb750c65af0601a8f13c1a851ec901b7207a7"),
    0x589d90:(51,"6da640216421fee45eaabdfd9655296ee480a6aa66a9fe1c3a15f5643274888b"),
    0x589dd0:(298,"4d6e4638e39304656ed3f9f08b3b1709dce54480cb47dd9ca84d9a8172fccf3b"),
    0x58a230:(218,"be8235187825edb17d90284c05e44f4dc45f529bd0db37c3fb5c2fac4195cb02"),
    0x58a310:(41,"ab2aa8d936ba7e6a0d32c925bc4e4f0ce1d76a0dab1e6edf128a203b51bbfb97"),
    0x58a340:(51,"5416b4a1622f4de3960d9c222f0ee0e3de7f01bf7f5807558c98e22c7a1e2530"),
    0x58a380:(334,"e52733f87c8540dcadfe417fbc411ddbcb445a79b05432e942c71a54e8b2dcbe"),
    0x58a610:(212,"f01aa8705ee5d219bcf89e32366f6f9f8e8feeeee1e74d7e169bcf1724dc55b5"),
    0x58a6f0:(41,"bb4216ab1b82c8c7542b078e9a9b951776455989979ffb258f6d8050d16b80cf"),
    0x58a720:(51,"5b8309d0f523af76ef4f2e0fff2b7251cc065047c2c2b54bad31500580059eee"),
    0x58a760:(231,"4390ccd93b7b73cc9f33a22067ce98ac4800ec506dc25363ba04181c7c99a6e4"),
    0x58a9c0:(245,"3827091f6baa05e51abce3182741df4aa3f57240c521dba83624b87f703f7ea4"),
    0x58aac0:(41,"d126b514937ae6900d427e796a3529fa61598dfc4325bbbffd9e9750eaed5662"),
    0x58aaf0:(51,"54e3dfc452f8e450d4864759c252059e2d9380bf3c247d75f75156d921401901"),
    0x58ab30:(211,"ab021f50feafca348947adb64eb5a62fa721ddccba1caedd375f0f0480e56aef"),
    0x58ac04:(36,"a66c8b3ab9802a09e81143103fdd5adc5b38ff9ff413769553facfff48840bfc"),
    0x58ac30:(353,"c6941eebb3760214545bffa6df5a5368b7fdce311be51d8dd57541489b750714"),
    0x58aea0:(218,"d920d3e1f7785ebef6bd3a1bd2781c6077cc21a4e959597064daed1f53b22b09"),
    0x58af80:(41,"8e80212c0e21d70f113e697940faff1c98970f5eed97f418916583a99c2cda3d"),
    0x58afb0:(51,"163223e5b6f43cd1286f3a81fec3fbee556fafcd4d338442e540635189414960"),
    0x58aff0:(344,"d68c10efb7e2dcbba51ff68a68a6d321f08db09ba14f31804ef51032320391dc"),
    0x5ea5c8:(28,"18ee670a2cf9630ef54fcf81542febb136228683369c647efc18ad2ce29acee6"),
    0x5ea5e8:(8,"78fedaf4067be18fde6a2402de43a7916e86ab9188201b8034653bad4f75b05e"),
    0x5a5900:(29,"c198c3088739ac54d69cc3661fed528ead178ce329066acc108b5e726fba6b57"),
    0x5ea5f0:(28,"1ef98be96cb902c2754c587ce5b492cc9a02742fd239f26b9663205f6ecd6c0b"),
    0x5ea610:(8,"9328436eaaf3671cdd1e8f82570bdb45a8dce3584af24b8d9a862b57f37416aa"),
    0x5a5930:(14,"2bfe7694798b98b062af9fdc3e4315720b005217a97cfb55c8c636c90b7f7b2d"),
    0x5ea618:(28,"c218c35016034c5d7fdceddd772b076eb014683bcd0652de062d082c3ffe5427"),
    0x5ea638:(8,"5f0b368c5f26ad6bd09d5bc95970281878de32cabd2bac39c4b3ef8a8225bcaf"),
    0x5a5950:(29,"8e1cc1d1e18c20f4aac56fc34a12be1b47dff274d32ceecfad3d8a74fe0d02a6"),
    0x5ea640:(28,"8eec56f7b6608e4826e40277a838ab1012b5d583971576f4d67b26211536781e"),
    0x5ea660:(8,"44ba9dbf7b5fc76a89f70861afeff967d24b1898e2f202de3afd79edac930e3a"),
    0x5a5980:(14,"d259fced61aa1a4b25dc6887734483f68a2968b107d628aad6dd5e0b8bb3ae00"),
    0x5ea668:(28,"802b9aeb2a2bf4a59babb3d07cff37a14e9a4c4e827be6f3d2cf3f065f2236cc"),
    0x5ea688:(8,"7030d818d8c6fa2cc39aef6385b83e0e39f1cd52fc56d1661344c511d58d5153"),
    0x5a59a0:(29,"08eee51589987300b366bda97871ea20d0b50adb04e539a3f0c2a6fcae375bcd"),
    0x5ea690:(28,"cc63669c56624866479525e0096e0575a37e199e3fbc6e68847452a5975b0f87"),
    0x5ea6b0:(8,"bf1efaa87ef1cc9a1e92105bb56a4c43f26987c082504fa89396a231a73679ca"),
    0x5a59d0:(14,"edf8fd920e080e3fddecad7b5b05894e200a1872635e184dcc1e5ee2d08414d6"),
    0x5ea6b8:(28,"6d177b0a0ed59d00fd6f50e6168177a1c71e9d73fa2fceb93c58a178ecbe4395"),
    0x5ea6d8:(16,"17a71970d68ff52226a6e437dc8cd2a2d2a3ca3a1c5aec003c277c0867338e59"),
    0x5a59f0:(29,"cc56808c843ce2a03267cc1cdfb0c5fd23bb34dc4804dcb5c2ae57c7a0f8b9e1"),
    0x5a5a0d:(8,"8c1350fe56fd2875de1edc4790f4c53980494737a3038d2dba62cb86082ca8d3"),
    0x5ea6e8:(28,"c4543463e0d35910100e8fda18c959f3fe56ad2a68e994e23da0666dfe7458e8"),
    0x5ea708:(8,"62fc7f245fc2eb8859cbb3fd5d6fe2fb2ef87c3396a337bb538fbe1a73d1b1a2"),
    0x5a5a20:(14,"695639e7dcbfd4201b94e5d310797c51b708e037809a54ac52dcc9646f65fb50"),
    0x5ea710:(28,"82e698aa7803a161513c60e49499c1852db7ce4cc08c98c6b656d1f27321adbe"),
    0x5ea730:(8,"173e5299994058f915ce7374dc58549b60aafa3fb1689842310d2242d4e00af1"),
    0x5a5a40:(29,"6d4090885e0b4f40b04710d9f1fdae6c1f29c4a3d9298e8a5e8ea2f96b53d9cd"),
    0x5ea738:(28,"f2989b01274f2ab5bbebe6993be109d863757081ad2b56b4ca96c531482a9f9d"),
    0x5ea758:(8,"2e155766360bc5ff9d645e7e3fac9c9164b4c110307fe9631a327b76c70fbd32"),
    0x5a5a70:(14,"01b7958f5e89c9d5d06692df50e131ab467b08622db114549fa178606b780a95"),
    0x5eaec0:(28,"8425088fb92020eb1800514953a31eeba4840876ae40ca12bd7651b7e63b2e28"),
    0x5eaee0:(8,"adc678ada667726f60a908e2b5a0f554f7194887b80f88eb231c06f8054b83cb"),
    0x5a6170:(29,"1fc1d11813b27459b46775aff1ebee028b63d8dc21eb13deae16291ac0c79741"),
    0x5eaee8:(28,"592ae9a87a6743ef4293cca067692f39224ac863d485dcfac35783dc815ef0ed"),
    0x5eaf08:(8,"181e0dd732bf5682459e271f30b0efcc9bfd730de5f74f302e0728e19206d39d"),
    0x5a61a0:(8,"5f4357c83b9936a69e8d9f87342ca83bb310cb8e2aea2245c89a33712ef882c4"),
}
class NativePrairieDogConstructionEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Petz 5.exe'
        if not path.is_file(): raise unittest.SkipTest('Original executable required')
        cls.pe=pefile.PE(str(path));cls.ops={}
        for a,(n,_) in BODIES.items():cls.ops.update({i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(cls.pe.get_data(a-0x400000,n),a)})
    def words(self,a,n):return struct.unpack('<'+'I'*n,self.pe.get_data(a-0x400000,n*4))
    def test_complete_class_and_child_bodies_with_all_ownership_eh_metadata(self):
        for a,(n,digest) in BODIES.items():self.assertEqual(sha256(self.pe.get_data(a-0x400000,n)).hexdigest(),digest,hex(a))
    def test_exact_all_borrowed_string_tables_and_resource_names(self):
        source=(Path(__file__).parents[2]/'web/petz/native-mini-game-prairie-dog-child-data.js').read_text()
        rows=json.loads(source.split('Object.freeze(',1)[1].rsplit(');',1)[0])
        self.assertEqual({k:len(v) for k,v in rows.items()},{'0x655f30':8,'0x656154':18,'0x6563ec':2,'0x65658c':9,'0x6565b0':9,'0x65684c':9})
        for a,items in rows.items():
            self.assertEqual(self.words(int(a,16),len(items)),tuple(i[0] for i in items))
            for pointer,text in items:self.assertEqual(self.pe.get_string_at_rva(pointer-0x400000),text.encode('ascii'))
    def test_child_exact_vtables_moved_heads_and_inherited_geometry(self):
        rows=[(0x5c4300,0x589d60,0x58a0d0,0x5c45e4,0x3b30),(0x5c4668,0x58a310,0x58b180,0x5c4948,0x3b40),(0x5c49c8,0x58a6f0,0x58cc20,0x5c4cb0,0x3b38),(0x5c4d30,0x58aac0,0x58b180,0x5c5010,0x3b40),(0x5c5090,0x58af80,0x58b180,0x5c5370,0x3b38)]
        for root,deleting,draw,vb,delta in rows:
            self.assertEqual(self.words(root,1),(deleting,));self.assertEqual(self.words(root+0x74,1),(draw,));self.assertEqual(self.words(vb,2),(0xfffffed0,delta))
            for slot,body in [(0x28,0x420c10),(0x2c,0x4a8040),(0x48,0x4207b0),(0x188,0x584210),(0x1ac,0x4ad580),(0x1f4,0x4a6e00),(0x1f8,0x4a7f70)]:self.assertEqual(self.words(root+slot,1),(body,))
        self.assertEqual(self.words(0x5c4300+0x2d8,1),(0x589dd0,))
        self.assertEqual(self.words(0x5c80d0+0x318,3),(0x591090,0x5910d0,0x590d70))
    def test_critical_live_reads_and_distinct_initialization_capture_order(self):
        expected={0x58b027:('call','dword ptr [0x5a7324]'),0x58b034:('mov','edi, dword ptr [esi]'),0x58acb8:('mov','edx, dword ptr [esi + 0x3c60]'),0x58ad35:('mov','eax, dword ptr [esi + 0x3c60]'),0x58ad4e:('mov','edx, dword ptr [esi + 0x3c60]'),0x589ea1:('mov','edi, dword ptr [0x655f34]'),0x589ea9:('call','0x435b00'),0x590ec1:('push','0x3c6c'),0x590ef7:('mov','edi, dword ptr [eax]'),0x590f10:('mov','ecx, dword ptr [esi + 0x4280]'),0x590f1a:('call','dword ptr [edi + 0x2d8]')}
        for a,op in expected.items():self.assertEqual(self.ops[a],op,hex(a))

    def test_game_children_five_eh_states_free_only_shared_pending_argument(self):
        self.assertEqual(self.words(0x5eaf10,7),(0x19930520,5,0x5eaf30,0,0,0,0))
        self.assertEqual(self.words(0x5eaf30,10),(0xffffffff,0x5a61c0,0xffffffff,0x5a61cb,0xffffffff,0x5a61d6,0xffffffff,0x5a61e1,0xffffffff,0x5a61ec))
        for a in [0x5a61c0,0x5a61cb,0x5a61d6,0x5a61e1,0x5a61ec]:self.assertEqual(self.ops[a],('mov','eax, dword ptr [ebp - 0x10]'));self.assertEqual(self.ops[a+4],('call','0x463fe0'))
