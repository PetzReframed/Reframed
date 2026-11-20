import json
import os
from pathlib import Path
from hashlib import sha256
import unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from capstone.x86_const import X86_OP_REG,X86_OP_IMM,X86_OP_MEM


def recover_table(pe):
    p=pe;m=Cs(CS_ARCH_X86,CS_MODE_32);m.detail=True
    r={'esp':0x10000};mem={}
    def reg(n):return r.get('e'+n[0]+'x',0)&(255 if n.endswith('l') else 65535) if n in ('al','ax','bx','cx','dx') else r.get(n,0)
    def addr(o):return reg(m.reg_name(o.mem.base))+reg(m.reg_name(o.mem.index))*o.mem.scale+o.mem.disp
    def read(o):
     if o.type==X86_OP_IMM:return o.imm
     if o.type==X86_OP_REG:return reg(m.reg_name(o.reg))
     a=addr(o)
     return int.from_bytes(p.get_data(a-0x400000,o.size),'little') if a>=0x400000 else sum(mem.get(a+j,0)<<(8*j) for j in range(o.size))
    def write(o,v):
     if o.type==X86_OP_REG:
      name=m.reg_name(o.reg); mask=(1<<(8*o.size))-1; base=('e'+name[0]+'x') if name in ('al','ax','bl','bx','cl','cx','dl','dx') else name;r[base]=(r.get(base,0)&~mask)|(v&mask)
     else:
      for j in range(o.size):mem[addr(o)+j]=(v>>(8*j))&255
    for i in m.disasm(p.get_data(0xc28f0,0x8e6),0x4c28f0):
     o=i.operands
     if i.mnemonic=='sub':write(o[0],read(o[0])-read(o[1]))
     elif i.mnemonic=='push':r['esp']-=4
     elif i.mnemonic=='mov':write(o[0],read(o[1]))
     elif i.mnemonic=='xor':write(o[0],read(o[0])^read(o[1]))
     elif i.mnemonic=='lea':write(o[0],addr(o[1]))
     elif i.mnemonic in ('rep stosd','stosb','stosw'):
      n=4 if i.mnemonic=='rep stosd' else 1 if i.mnemonic=='stosb' else 2;count=r['ecx'] if n==4 else 1
      for k in range(count):
       for j in range(n):mem[r['edi']+j]=(r['eax']>>(8*j))&255
       r['edi']+=n
      if n==4:r['ecx']=0
     else:raise ValueError(i.mnemonic)
    return bytes(mem[r['esp']+16+j] for j in range(2000))


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class NativeLegacyBreedNameEvidence(unittest.TestCase):
    def test_complete_body_table_and_species_mapping(self):
        pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
        self.assertEqual(sha256(pe.get_data(0xc28f0,2427)).hexdigest(),'6b1e59af215a9e4986165bff8b9e95d0b022e8f2a602638d4b91adbd830e3272')
        table=recover_table(pe)
        source=(Path(__file__).parents[2]/'web/petz/native-legacy-breed-name.js').read_text()
        names=json.loads(source.split('Object.freeze(',1)[1].split(');',1)[0])
        self.assertEqual(len(names),40)
        self.assertEqual(table,b''.join(name.encode('latin1').ljust(50,b'\0') for name in names))
        md=Cs(CS_ARCH_X86,CS_MODE_32)
        asm={(i.address):(i.mnemonic,i.op_str) for i in md.disasm(pe.get_data(0xc31d6,0x95),0x4c31d6)}
        for address,instruction in [(0x4c31df,('test','eax, eax')),(0x4c31e1,('jne','0x4c31e8')),(0x4c31e3,('mov','esi, 0x14')),(0x4c3204,('call','dword ptr [0x5a7350]')),(0x4c3228,('mov','ecx, 5')),(0x4c322e,('idiv','ecx')),(0x4c3233,('add','edx, esi')),(0x4c3255,('rep movsd','dword ptr es:[edi], dword ptr [esi]')),(0x4c325e,('rep movsb','byte ptr es:[edi], byte ptr [esi]'))]:
            self.assertEqual(asm[address],instruction)
        imports={symbol.address:symbol.name for dll in pe.DIRECTORY_ENTRY_IMPORT for symbol in dll.imports}
        self.assertEqual(imports[0x5a7350],b'_stricmp')
