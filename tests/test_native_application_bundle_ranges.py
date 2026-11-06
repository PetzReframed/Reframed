import base64,copy,json,subprocess,tempfile,unittest
from hashlib import sha256
from pathlib import Path
from unittest.mock import patch

import petz.native_application_bundle as C

ROOT=Path(__file__).resolve().parents[1]
enc=lambda b:base64.b64encode(b).decode()

def fixture():
    data=bytes(range(256))*4
    resource=data[137:649]
    row={'offset':137,'size':len(resource),'sha256':sha256(resource).hexdigest(),'encoded':enc(resource)}
    module={'container':'Area/Test.env','size':len(data),'sha256':sha256(data).hexdigest(),'resources':[row]}
    return {'family':{'modules':[module]},'files':[{'path':'C:/Petz/Resource/Area/Test.env','encoded':enc(data)}]}

def read(root,manifest):
    table=b''.join((root/p['file']).read_bytes() for p in manifest.get('bytes',{}).get('parts',[]))
    strings=json.loads((root/manifest['strings']['file']).read_bytes())
    packets={e['key']:json.loads((root/e['file']).read_bytes()) for e in manifest['entries']}
    def restore(x):
        if isinstance(x,dict):
            if '$nativeBytes' in x:
                o,n=x['$nativeBytes'];assert 0<=o<o+n<=len(table)
                return enc(table[o:o+n])
            if '$nativeString' in x:return strings[x['$nativeString']]
            return {k:restore(v) for k,v in x.items()}
        return [restore(v) for v in x] if isinstance(x,list) else x
    return table,packets,restore(packets)

class NativeApplicationBundleRangeTests(unittest.TestCase):
    def export(self,payload):
        tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup);root=Path(tmp.name)
        manifest=C.export_application_bundle(payload,root)
        table,packets,restored=read(root,manifest)
        self.assertEqual(restored,payload)
        return root,manifest,table,packets

    def test_exact_subrange_dedup_cross_part_and_determinism(self):
        p=fixture();p['familyToys']=copy.deepcopy(p['family'])
        p['files'].append(copy.deepcopy(p['files'][0]))
        with patch.object(C,'BYTE_PART_SIZE',200):
            root,m,table,packets=self.export(p)
            self.assertEqual(len(table),1024)
            marker={'$nativeBytes':[137,512]}
            self.assertEqual(packets['family']['modules'][0]['resources'][0]['encoded'],marker)
            self.assertEqual(packets['familyToys']['modules'][0]['resources'][0]['encoded'],marker)
            self.assertEqual([x['size'] for x in m['bytes']['parts']],[200]*5+[24])
            self.assertEqual(C.export_application_bundle(p,root),m)
            oldfiles={e['file'] for e in m['entries']}
            (root/m['bytes']['parts'][0]['file']).write_bytes(b'damaged')
            self.assertEqual(C.export_application_bundle(p,root),m)
            self.assertEqual(read(root,m)[2],p)
            C.export_application_bundle({'family':{}},root)
            self.assertTrue(all((root/f).exists() for f in oldfiles))

    def test_distinct_modules_share_first_verified_resource_range(self):
        p=fixture();resource=base64.b64decode(p['family']['modules'][0]['resources'][0]['encoded'])
        data=b'Z'*200+resource+b'Q'*100
        other=copy.deepcopy(p['family']['modules'][0]);other.update(container='Toyz/Other.toy',size=len(data),sha256=sha256(data).hexdigest())
        other['resources'][0]['offset']=200
        p['familyToys']={'modules':[other]}
        p['files'].append({'path':'C:/Petz/Resource/Toyz/Other.toy','encoded':enc(data)})
        root,m,table,packets=self.export(p)
        self.assertEqual(len(table),1024+len(data))
        self.assertEqual(packets['files'][1]['encoded'],{'$nativeBytes':[1024,len(data)]})
        self.assertEqual(packets['familyToys']['modules'][0]['resources'][0]['encoded'],{'$nativeBytes':[137,512]})
        self.assertEqual(C.export_application_bundle(p,root),m)

    def test_invalid_or_derived_metadata_falls_back_without_rejecting(self):
        cases={
          'module hash':lambda p:p['family']['modules'][0].update(sha256='0'*64),
          'module size':lambda p:p['family']['modules'][0].update(size=1023),
          'declared file size':lambda p:p['files'][0].update(size=1023),
          'declared file hash':lambda p:p['files'][0].update(sha256='0'*64),
          'boolean size':lambda p:p['family']['modules'][0]['resources'][0].update(size=True),
          'wrong path':lambda p:p['files'][0].update(path='C:/Petz/Resource/Area/Other.env'),
          'conflicting path':lambda p:p['files'].append(dict(p['files'][0],encoded=enc(bytes(1024)))),
          'conflicting module':lambda p:p['family']['modules'].append(dict(p['family']['modules'][0],size=1023)),
          'negative offset':lambda p:p['family']['modules'][0]['resources'][0].update(offset=-1),
          'boolean offset':lambda p:p['family']['modules'][0]['resources'][0].update(offset=True),
          'out of bounds':lambda p:p['family']['modules'][0]['resources'][0].update(offset=900),
          'wrong range':lambda p:p['family']['modules'][0]['resources'][0].update(offset=138),
          'row size':lambda p:p['family']['modules'][0]['resources'][0].update(size=511),
          'row hash':lambda p:p['family']['modules'][0]['resources'][0].update(sha256='0'*64),
          'converted':lambda p:p['family']['modules'][0]['resources'][0].update(conversion='flh101-flm-to-spr-v1'),
          'port':lambda p:p['family']['modules'][0]['resources'][0].update(port=True),
          'restored':lambda p:p['family'].update(restored=p['family'].pop('modules')),
          'unsupported file':lambda p:p['family']['modules'][0].update(container='Area/Test.dll'),
          'tiny':lambda p:p['family']['modules'][0]['resources'][0].update(size=1,encoded=enc(b'x'),sha256=sha256(b'x').hexdigest()),
          'noncanonical':lambda p:p['family']['modules'][0]['resources'][0].update(encoded=p['family']['modules'][0]['resources'][0]['encoded'][:-2]+'B='),
        }
        for name,change in cases.items():
            with self.subTest(name=name):
                p=fixture();change(p);self.assertEqual(list(C.verified_module_ranges(p)),[])
                self.export(p)

    def test_existing_loader_copies_overlapping_ranges_privately(self):
        keys='breeds case family adoption nursery enchantedBox commands familyToys adoptionToys sounds application media files gotoIcons intro editor suitcase mouse icon ui splash palette fonts cursor clothes'.split()
        p={key:None for key in keys};p.update(fixture());p['familyToys']=copy.deepcopy(p['family'])
        root,m,table,packets=self.export(p)
        script=r"""
import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {webcrypto} from 'node:crypto';
import {loadNativeApplicationPayload} from './web/native-application-loader.js';
const root=process.argv[1];
const payload=await loadNativeApplicationPayload({manifestUrl:'/bundle/manifest.json',cryptoImpl:webcrypto,
 fetchImpl:async url=>{const b=await readFile(root+'/'+url.split('/').at(-1));return {ok:true,json:async()=>JSON.parse(b),arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};}});
const whole=payload.files[0].encoded,a=payload.family.modules[0].resources[0].encoded,b=payload.familyToys.modules[0].resources[0].encoded;
assert.deepEqual(a,whole.slice(137,649));assert.equal(a,b);assert.notEqual(a.buffer,whole.buffer);
const original=whole[137];a[0]^=255;assert.equal(whole[137],original);assert.equal(b[0],a[0]);
whole[138]^=255;assert.notEqual(whole[138],a[1]);
"""
        result=subprocess.run(['node','--input-type=module','-e',script,str(root)],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr)

if __name__=='__main__':unittest.main()
