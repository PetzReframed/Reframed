
import re,subprocess,tempfile,unittest
from pathlib import Path
from tests.petz.native_snow_selected_slide_source import sources,source_path,ROOT
HERE=Path(__file__).resolve().parent
class ScriptGenerated(unittest.TestCase):
 def test_actual_mapping_and_stored_queue_suites_with_active_probe(self):
  with tempfile.TemporaryDirectory(prefix='snow-script-') as tmp:
   folder=Path(tmp);mapping=sources();pattern=r"(from\s*['\"])([^'\"]+)(['\"])"
   def rewrite(s,origin):
    def sub(m):
     name=m[2]
     if name.startswith('node:'):return m[0]
     # A page-absolute import names its folder below web/ (/petz/<name>, /shared/<name>); a relative one resolves from
     # the importing file's folder. An import of the original of a patched module goes to its patched copy.
     path=HERE/'native-snow-selected-slide-observer.mjs' if name=='/__snow-slide/observer.mjs' else (ROOT/'web'/name[1:]).resolve() if name.startswith('/') else (origin/name).resolve()
     if path.name in mapping and path==source_path(path.name):path=folder/path.name
     return m[1]+path.as_uri()+m[3]
    return re.sub(pattern,sub,s)
   for name,s in mapping.items():
    (folder/name).write_text(rewrite(s,source_path(name).parent),encoding='utf8')
    r=subprocess.run(['node','--check',str(folder/name)],capture_output=True,text=True,encoding="utf8");self.assertEqual(r.returncode,0,r.stderr)
   path=ROOT/'tests/petz/native-pet-action-mapping.test.mjs';(folder/'mapping.test.mjs').write_text(rewrite(path.read_text(),path.parent))
   direct="""import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetStateLedgeEntry} from './native-pet-state-ledge-entry.js';
import {createProbe} from OBS;
test('actual species direct branch records raw460 and fallback without mapped-query replay',()=>{for(const requested of[460,9999]){const actor={execution:{field0:{address:0x5b88c0},field339c:2000,field33b0:0,field3ac8:1,field33c4:null}},calls=[],world={invokeNativePetActionMappingVirtual(a,t,slot,...args){calls.push([slot,...args]);if(slot===0x18c)return 1;if(slot===0xac)return 17;assert.fail('unexpected native provider');}},p=globalThis.__snowSlideProbe=createProbe(world,actor,{});p.scriptEnabled=true;try{assert.equal(createNativePetStateLedgeEntry(world).invoke(actor,actor.execution.field0,0x8c4,requested),-1);assert.deepEqual(calls,[]);assert.equal(p.rows[0].kind,'script-direct');assert.equal(p.rows[0].input.resolved,requested===460?460:305);assert.equal(p.rows[0].completed,true);assert.equal(p.error,null);}finally{delete globalThis.__snowSlideProbe;}}});
""".replace('OBS',repr((HERE/'native-snow-selected-slide-observer.mjs').as_uri()))
   (folder/'direct.test.mjs').write_text(direct)
   path=ROOT/'tests/petz/native-stored-actions.test.js';s=path.read_text()
   needle='    return { actor, execution, records, own, reference, main, other, world, events, queue,'
   assert s.count(needle)==1
   s=s.replace(needle,"    const probe=globalThis.__snowSlideProbe=createProbe(world,actor,{});probe.scriptEnabled=true;\n"+needle)
   s="import {createProbe} from "+repr((HERE/'native-snow-selected-slide-observer.mjs').as_uri())+";\n"+rewrite(s,path.parent)
   (folder/'stored.mjs').write_text(s)
   (folder/'stored.test.mjs').write_text("import test from 'node:test';import assert from 'node:assert/strict';import suite from './stored.mjs';await suite(async(name,f)=>test(name,async()=>{try{await f();const p=globalThis.__snowSlideProbe;if(p)assert.equal(p.error,null);}finally{delete globalThis.__snowSlideProbe;}}),assert.equal,assert.ok);")
   r=subprocess.run(['node','--test',str(folder/'mapping.test.mjs'),str(folder/'stored.test.mjs'),str(folder/'direct.test.mjs')],cwd=ROOT,capture_output=True,text=True,encoding="utf8",timeout=35)
   (folder/'script-generated-results.txt').write_text(r.stdout+r.stderr,encoding="utf8")
   self.assertEqual(r.returncode,0,r.stdout+r.stderr)
if __name__=='__main__':unittest.main()
