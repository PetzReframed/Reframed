"""Bounded original CRT initializer reader; no game execution or asset writes."""
from pathlib import Path
import pefile,struct,json
from fractions import Fraction
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from capstone.x86 import X86_OP_REG,X86_OP_IMM,X86_OP_MEM
def read_motion_tables(pe):
 mem=bytearray(pe.get_memory_mapped_image())+bytearray(0x300000);base=0x10000000
 md=Cs(CS_ARCH_X86,CS_MODE_32);md.detail=True
 for start,size in [(0x1110,0x20f),(0x1320,0x20b),(0x1530,1278),(0x1a30,485)]:
  regs={'esp':base+0x200000,'ebp':base+0x200000};st=[]
  def addr(o):return o.mem.disp+regs.get(md.reg_name(o.mem.base),0)+regs.get(md.reg_name(o.mem.index),0)*o.mem.scale-base
  def read(o):
   if o.type==X86_OP_IMM:return o.imm
   if o.type==X86_OP_REG:return regs.get(md.reg_name(o.reg),0)
   return int.from_bytes(mem[addr(o):addr(o)+o.size],'little')
  def write(o,v):
   if o.type==X86_OP_REG:regs[md.reg_name(o.reg)]=v&0xffffffff
   else:mem[addr(o):addr(o)+o.size]=(v&((1<<(o.size*8))-1)).to_bytes(o.size,'little')
  def ix(o):return int(md.reg_name(o.reg).replace('st','').strip('()'))
  def flt(o):
   if o.type==X86_OP_REG:return st[ix(o)]
   return Fraction.from_float(struct.unpack('<d',mem[addr(o):addr(o)+8])[0])
  for i in md.disasm(pe.get_data(start,size),base+start):
   op=i.operands;m=i.mnemonic
   if m=='mov':write(op[0],read(op[1]))
   elif m=='xor':write(op[0],read(op[0])^read(op[1]))
   elif m=='and':write(op[0],read(op[0])&read(op[1]))
   elif m=='sub':write(op[0],read(op[0])-read(op[1]))
   elif m=='push':regs['esp']-=4;mem[regs['esp']-base:regs['esp']-base+4]=struct.pack('<I',read(op[0]))
   elif m=='pop':write(op[0],struct.unpack('<I',mem[regs['esp']-base:regs['esp']-base+4])[0]);regs['esp']+=4
   elif m=='fld':st.insert(0,flt(op[0]))
   elif m in ('fst','fstp'):
    assert abs(st[0].numerator).bit_length()<=64, 'initializer exceeds exact x87 significand'
    mem[addr(op[0]):addr(op[0])+8]=struct.pack('<d',float(st[0]))
    if m=='fstp':st.pop(0)
   elif m=='fchs':st[0]=-st[0]
   elif m=='fadd':st[0]+=flt(op[-1])
   elif m=='fmul':st[0]*=flt(op[-1])
   elif m=='fxch':n=ix(op[0]);st[0],st[n]=st[n],st[0]
   elif m in ('ret','nop'):pass
   else:raise ValueError((hex(i.address),m,i.op_str))
 rows={name:[list(struct.unpack_from('<dd',mem,rva+n*16)) for n in range(count)] for name,rva,count in [('BankUpA',0x6440,24),('BankDownA',0x65c0,24),('LoopA',0x6740,43),('UTurnA',0x6040,25)]}
 return rows
