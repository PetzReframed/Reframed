import copy,json,struct,unittest
from tests.native_back_yard_checkpoint import decode_alpo_info,assert_saved_bijection

def checkpoint(rows,count=None):
    values=[{'name':"HOST BACK YARD'S ALPOINFO",'type':3,'bytes':list(b''.join(rows))},
            {'name':"HOST BACK YARD'S LISTSIZE",'type':3,'bytes':list(struct.pack('<i',len(rows) if count is None else count))}]
    return json.dumps({'entries':[['x:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',json.dumps({'values':values})]]})

def row(name,path,id):
    data=bytearray(0x2b4)
    data[:len(path)]=path.encode('latin1');data[0x104:0x104+len(name)]=name.encode('latin1')
    struct.pack_into('<iH',data,0x208,-1,id);data[0x20e:0x210]=b'\xa5\x7f'
    struct.pack_into('<4i',data,0x210,-5,-7,2,4);struct.pack_into('<37i',data,0x220,*range(37))
    return data

class BackYardCheckpoint(unittest.TestCase):
    def test_lossless_exe_hole_and_dll_stock(self):
        raw=[row('Watering Can',r'\Resource\Toyz\Watering Can.toy',100),row('Hole','',2000)]
        decoded=decode_alpo_info(checkpoint(raw),'Back Yard')
        self.assertEqual(decoded[1]['rawPath'],'');self.assertEqual(decoded[1]['name'],'Hole')
        self.assertEqual(decoded[1]['bytes'],list(raw[1]));self.assertEqual(decoded[1]['selector'],-1)
        live=[dict(r,registered=True,inArea=True,saveable=True,canonicalHole=i==1) for i,r in enumerate(decoded)]
        assert_saved_bijection(decoded,live[:1],live[1:])
        for mutation in ['unknown','duplicate','missing','wrongName','wrongPath','wrongRect','wrongProperty']:
            bad=copy.deepcopy(decoded)
            if mutation=='unknown':bad.append(dict(bad[1],id=2001))
            elif mutation=='duplicate':bad[1]=copy.deepcopy(bad[0])
            elif mutation=='missing':bad.pop()
            elif mutation=='wrongName':bad[1]['name']='Unknown'
            elif mutation=='wrongPath':bad[1]['rawPath']='Hole.toy'
            elif mutation=='wrongRect':bad[1]['rect'][0]+=1
            else:bad[1]['properties'][2]+=1
            with self.subTest(mutation=mutation),self.assertRaises(AssertionError):assert_saved_bijection(bad,live[:1],live[1:])
        live[1]['canonicalHole']=False
        with self.assertRaises(AssertionError):assert_saved_bijection(decoded,live[:1],live[1:])
    def test_count_truncation_and_unterminated_text_fail(self):
        raw=row('Hole','',2000)
        for value in [checkpoint([raw],2),checkpoint([raw[:-1]]),checkpoint([bytearray(b'x'*260)+raw[260:]])]:
            with self.assertRaises(AssertionError):decode_alpo_info(value,'Back Yard')
    def test_canonical_hole_observer_and_raw_capture_before_assertion(self):
        from tests.check_browser_native_back_yard_butterfly import CHECKPOINT_STATE,ROOT,checkpoint_state,STATE
        self.assertIn('isNativeHoleTable(p.execution.field0)).map(row)',CHECKPOINT_STATE)
        self.assertIn('rawPath:text(s.field3896)',CHECKPOINT_STATE)
        with self.assertRaises(AssertionError):checkpoint_state(STATE.replace('props:all.filter','props:all.changed'))
        source=(ROOT/'tests/check_browser_native_back_yard_butterfly.py').read_text()
        self.assertLess(source.index("(out/'checkpoint.json').write_text"),source.index("saved=decode_alpo_info"))
