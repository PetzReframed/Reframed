"""All32 actual module450 overrides, operation tables and species14/18 bodies."""
from hashlib import sha256
import json
import os
from pathlib import Path
import struct
import unittest
from tests.petz import test_native_breed_startup_values as breed_evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeBreedGenomeEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        breed_evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=breed_evidence.NativeBreedStartupValuesTests()
        source=Path('web/petz/native-breed-genome.js').read_text()
        cls.rows=json.loads(source.split('Object.freeze(',1)[1].split('.map(row',1)[0])
    def test_all32_complete_450_bodies_and_actual_species_targets(self):
        self.assertEqual(len(self.rows),32)
        for entry,(row,pe,_raw) in zip(self.rows,self.audit.modules()):
            with self.subTest(module=row['name']):
                self.assertEqual(entry['name'],row['name'])
                self.assertEqual(struct.unpack('<I',pe.get_data(row['vtableRva']+0x450,4))[0],0x10000000+entry['rva'])
                body=pe.get_data(entry['rva'],entry['size'])
                self.assertEqual(sha256(body).hexdigest(),entry['sha256']);self.assertEqual(body[-3:],b'\xc2\x04\x00')
                imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
                for name,slot in [('cat',0x14),('dog',0x18)]:
                    address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0]
                    raw=pe.get_data(address-0x10000000,6)
                    if raw[:2]==b'\xff\x25':
                        target=self.audit.exports[imports[struct.unpack('<I',raw[2:])[0]]][1]
                        self.assertEqual(target,entry[name+'Target'])
                        expected=b'\xb0\x01\xc3' if entry[name] else b'\x32\xc0\xc3'
                        self.assertEqual(self.audit.exe.get_data(target-0x400000,3),expected)
                    else:
                        self.assertEqual(entry[name],0);self.assertEqual(raw[:3],b'\x32\xc0\xc3')
                        self.assertEqual(address-0x10000000,entry[name+'Target'])
    def test_every_literal_gene_call_and_captured_chance_selection(self):
        for entry,(row,pe,_raw) in zip(self.rows,self.audit.modules()):
            instructions=list(self.audit.dis.disasm(pe.get_data(entry['rva'],entry['size']),0x10000000+entry['rva']))
            previous=0;operations=[]
            for index,ins in enumerate(instructions):
                if ins.mnemonic!='call':continue
                if '+ 0x970]' in ins.op_str or '+ 0x974]' in ins.op_str:
                    pushes=[x.op_str for x in instructions[previous:index] if x.mnemonic=='push']
                    category=0 if '974' in ins.op_str else 1
                    if pushes[0]=='eax':
                        operations.append([16,{'chance':25 if row['name']=='Calico.cat' else 50},category])
                        self.assertEqual(ins.op_str,'dword ptr [ebx + 0x970]')
                        self.assertIn(('and','eax, 5'),[(x.mnemonic,x.op_str) for x in instructions[previous:index]])
                    else: operations.append([int(pushes[1],0),int(pushes[0],0),category])
                previous=index+1
            self.assertEqual(operations,entry['ops'],row['name'])
    def test_imported_base_and_copied_mask_additions(self):
        for entry,(row,pe,_raw) in zip(self.rows,self.audit.modules()):
            imports={x.address:self.audit.exports.get(x.ordinal,(x.name,0))[1] for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
            instructions=list(self.audit.dis.disasm(pe.get_data(entry['rva'],entry['size']),0x10000000+entry['rva']))
            regs={};previous=0;calls=[];copying=False;added=[]
            for index,ins in enumerate(instructions):
                if ins.mnemonic=='mov' and ', dword ptr [0x' in ins.op_str:
                    reg,operand=ins.op_str.split(', ');address=int(operand.split('[')[1][:-1],16)
                    if address in imports:regs[reg]=imports[address]
                if ins.mnemonic!='call':continue
                target=regs.get(ins.op_str)
                if ins.op_str.startswith('dword ptr [0x'):target=imports.get(int(ins.op_str.split('[')[1][:-1],16))
                calls.append(target)
                if target==0x4bdbe0:copying=True
                elif copying and target==0x4bdc40:
                    pushes=[x.op_str for x in instructions[previous:index] if x.mnemonic=='push']
                    added.append(int(pushes[-1],0))
                elif copying and '+ 0x2b8]' in ins.op_str:copying=False
                previous=index+1
            self.assertEqual(calls[0],0x4bed10,row['name'])
            if 'copyStates' in entry:self.assertEqual(added,entry['copyStates'],row['name'])

    def test_actual_color_and_conditional_gene_probability_immediates(self):
        for entry,(row,pe,_raw) in zip(self.rows,self.audit.modules()):
            instructions=list(self.audit.dis.disasm(pe.get_data(entry['rva'],entry['size']),0x10000000+entry['rva']))
            previous=0;chances=[]
            for index,ins in enumerate(instructions):
                if ins.mnemonic!='call':continue
                if '+ 0x2b8]' in ins.op_str:
                    pushes=[x.op_str for x in instructions[previous:index] if x.mnemonic=='push']
                    chances.append(int(pushes[-1],0))
                previous=index+1
            if entry.get('colorTail'):
                expected=[entry['colorTail'],50,90]
                if row['name']=='Calico.cat':expected.insert(0,25)
            elif row['name']=='Tabby.cat':expected=[50]
            elif row['name']=='Poodle.dog':expected=[70,50,50]
            else:expected=[]
            self.assertEqual(chances,expected,row['name'])
