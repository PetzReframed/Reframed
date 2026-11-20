import copy,json,struct,unittest
from tests.petz.native_back_yard_checkpoint import decode_alpo_info,assert_saved_bijection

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
        from tests.petz.check_browser_native_back_yard_butterfly import CHECKPOINT_STATE,ROOT,checkpoint_state,STATE
        self.assertIn('isNativeHoleTable(p.execution.field0)).map(row)',CHECKPOINT_STATE)
        self.assertIn('rawPath:text(s.field3896)',CHECKPOINT_STATE)
        with self.assertRaises(AssertionError):checkpoint_state(STATE.replace('props:all.filter','props:all.changed'))
        source=(ROOT/'tests/petz/check_browser_native_back_yard_butterfly.py').read_text()
        self.assertLess(source.index("(out/'checkpoint.json').write_text"),source.index("saved=decode_alpo_info"))

    def test_capture_rows_are_detached_and_same_commit_bytes_are_retained(self):
        import subprocess
        from tests.petz.check_browser_native_back_yard_butterfly import checkpoint_observer
        source="""const result={captured:true};if(result.captured)optionCheckpoint.commit();return result;"""
        observed=checkpoint_observer(source).split('\n',1)[1]
        script=r"""
import assert from 'node:assert/strict';
const holeTable={},stockTable={module:{container:'Toyz/Stick.toy'}};
const yardIsNativeHoleTable=t=>t===holeTable;
const text=s=>Uint8Array.from([...s].map(c=>c.charCodeAt(0)).concat(0));
const area={field32a:text('Back Yard')};
const actor=(table,id,name,path)=>{const s={field0:table,field3b64:area,field3694:id,field3696:text(name),field3896:text(path),field399c:-1,field140:1,field144:2,field148:3,field14c:4,flag366a:1};for(let i=0;i<37;i++)s['field'+(0x3ac4+i*4).toString(16)]=i;return{execution:s};};
const hole=actor(holeTable,2000,'Hole',''),stick=actor(stockTable,100,'Stick','stock.toy');
let tick=10,commits=0,reads=0,durable='generation A';
const world={global66a820:area,global66a810:{actors:[hole,stick],actorCount:2},getShlGlobals:()=>({field368:tick})};
const optionCheckpoint={commit(){commits++;return false;}},storageNamespace='test',optionStorage={getItem(key){assert.equal(key,'test:world-checkpoint.v1');reads++;return durable;}};
const capture=()=>{BODY};
assert.deepEqual(capture(),{captured:true});
const first=globalThis.__yardCheckpoint;
assert.equal(first.committed,false);assert.equal(first.checkpoint,'generation A');
assert.equal(first.holes.length,1);assert.equal(first.stock.length,1);
assert.equal(first.tick,10);assert.equal(commits,1);assert.equal(reads,1);
hole.execution.field140=999;hole.execution.field3ac4=999;hole.execution.field3696.fill(120);durable='generation B';tick=20;
assert.equal(first.holes[0].rect[0],1);assert.equal(first.holes[0].properties[0],0);assert.equal(first.holes[0].name,'Hole');assert.equal(first.checkpoint,'generation A');
Object.defineProperty(hole,'execution',{get(){throw Error('freed actor');}});
assert.doesNotThrow(()=>JSON.stringify(first));
world.global66a810.actors=[stick];world.global66a810.actorCount=1;capture();
assert.notEqual(globalThis.__yardCheckpoint,first);assert.equal(globalThis.__yardCheckpoint.checkpoint,'generation B');assert.equal(globalThis.__yardCheckpoint.holes.length,0);
""".replace('BODY',observed)
        run=subprocess.run(['node','--input-type=module','-e',script],text=True,capture_output=True)
        self.assertEqual(run.returncode,0,run.stdout+run.stderr)

    def test_hole_load_observer_preserves_real_call_and_rejects_source_drift(self):
        from tests.petz.check_browser_native_back_yard_hole_checkpoint import load_observer,ROOT
        source=(ROOT/'web/petz/native-host-saved-objects.js').read_text()
        observed=load_observer(source)
        call="use('makeNativeHostSavedHole',(a,p)=>{if(a.field0===NATIVE_AREA_TABLES.root||a.field0===NATIVE_AREA_TABLES.crib)return null;return createNativeSpriteHole(world).makeHoleHere(a,p);},area,point);"
        self.assertEqual(source.count(call),1)
        self.assertEqual(observed.count(call),1)
        self.assertIn('const restored='+call,observed)
        self.assertIn('point:[x,y]',observed)
        self.assertIn('canonical:!!s&&yardIsNativeHoleTable(s.field0)',observed)
        with self.assertRaises(AssertionError):load_observer(observed)
        with self.assertRaises(AssertionError):load_observer(source.replace(call,'sourceDrift();'))

    def test_reload_uses_public_run_and_intro_before_playing(self):
        from types import SimpleNamespace
        from tests.petz.check_browser_native_back_yard_hole_checkpoint import start_reloaded_session
        events=[]
        class Button:
            def __init__(self,name):self.name=name
            def click(self):events.append(self.name)
            def count(self):return 1
            def is_enabled(self):return True
        class Dialog:
            @property
            def last(self):return self
            def count(self):return 1
            def get_attribute(self,name):return 'intro-1'
            def locator(self,selector):return Button(selector)
        class Page:
            def get_by_role(self,role,**kw):
                assert (role,kw)==('button',{'name':'Run','exact':True})
                return Button('Run')
            def locator(self,selector):
                assert selector=='[role=dialog]'
                return Dialog()
            def wait_for_timeout(self,ms):events.append(('wait',ms))
        states=iter([{'phase':'intro','tick':0},{'phase':'intro','tick':0},{'phase':'playing','tick':20}])
        def check():
            self.assertEqual(events[0],'Run')
            return next(states)
        intro=start_reloaded_session(SimpleNamespace(page=Page(),check=check))
        self.assertEqual(intro,['intro-1'])
        self.assertEqual(events.count('[data-native-control-id="10001"]'),1)
        self.assertEqual(events.count('Run'),1)
