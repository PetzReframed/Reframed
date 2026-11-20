"""Focused observer oracles; no browser or native gameplay mutation."""
import copy,json,struct,unittest
from tests.petz.check_browser_native_circus_shelf_rearrangement import layout,exact_saved,EXPECTED

def fixture():
    rows=[]
    for i,(slot,module) in enumerate(EXPECTED.items()):
        name=module.removeprefix('Toyz/').removesuffix('.toy')
        rows.append(dict(slot=slot,token=100+i,id=500+i,parent=55,attachment=55,held=0,module=module,
                         rawPath='\\Resource\\'+module.replace('/','\\'),name=name,selector=0,rect=[slot*54,130,slot*54+20,150],properties=list(range(37))))
    return dict(host=55,hostName='Circus_Shelves A',rows=rows,stockOwners=[r['token'] for r in rows])

def checkpoint(live):
    payload=bytearray()
    for r in live['rows']:
        raw=bytearray(0x2b4)
        for offset,key in [(0,'rawPath'),(0x104,'name')]:
            b=r[key].encode('latin1')+b'\0';raw[offset:offset+len(b)]=b
        struct.pack_into('<iH',raw,0x208,r['selector'],r['id']);struct.pack_into('<4i',raw,0x210,*r['rect']);struct.pack_into('<37i',raw,0x220,*r['properties']);payload.extend(raw)
    values=[{'name':f"Host {live['hostName']}'s ListSize".upper(),'type':3,'bytes':list(struct.pack('<i',len(live['rows'])))},
            {'name':f"Host {live['hostName']}'s AlpoInfo".upper(),'type':3,'bytes':list(payload)}]
    return json.dumps({'entries':[['petz-native.application.v1:80000002:SOFTWARE\\STUDIOMYTHOS\\PETZ 5\\4.00.00',json.dumps({'values':values})]]})

class ObserverTests(unittest.TestCase):
    def test_full_saved_five_rows_decode_and_match(self):
        live=fixture();layout(live);rows=exact_saved(checkpoint(live),live);self.assertEqual(len(rows),5);self.assertEqual(rows[0]['properties'],list(range(37)))
    def test_wrong_cell_host_or_duplicate_owner_cannot_pass(self):
        for mutation in [lambda d:d['rows'][0].update(slot=2),lambda d:d['rows'][0].update(parent=99),lambda d:d['rows'][0].update(attachment=99),lambda d:d['rows'][0].update(held=999),lambda d:d['stockOwners'].append(999),lambda d:d['rows'][1].update(id=500)]:
            live=fixture();mutation(live)
            with self.assertRaises(AssertionError):layout(live)
    def test_every_saved_identity_and_state_field_is_compared(self):
        for key,value in [('rawPath','wrong'),('name','wrong'),('selector',1),('id',700),('rect',[1,2,3,4]),('properties',[1]*37)]:
            live=fixture();saved=copy.deepcopy(live);saved['rows'][0][key]=value
            with self.assertRaises(AssertionError,msg=key):exact_saved(checkpoint(saved),live)
    def test_missing_extra_and_duplicate_rows_fail(self):
        for count in [4,6]:
            live=fixture();saved=copy.deepcopy(live);saved['rows']=(saved['rows']+[saved['rows'][0]])[:count]
            with self.assertRaises(AssertionError):exact_saved(checkpoint(saved),live)
        live=fixture();saved=copy.deepcopy(live);saved['rows'][1]=copy.deepcopy(saved['rows'][0])
        with self.assertRaises(AssertionError):exact_saved(checkpoint(saved),live)

if __name__=='__main__':unittest.main()
