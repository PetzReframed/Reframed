import copy,json,subprocess,unittest
from tests.petz.check_browser_native_back_yard_selected_hole import (
    ROOT,BUDGET,load_observer,checkpoint_observer,accept_defaults)

class SelectedHole(unittest.TestCase):
    def test_load_observer_copies_initial_defaults_after_one_original_call(self):
        source=(ROOT/'web/petz/native-host-saved-objects.js').read_text()
        observed=load_observer(source)
        start=observed.index('const restored=')
        end=observed.index('});}',start)+4
        body=observed[start:end]
        script=r"""
import assert from 'node:assert/strict';
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const ansi=s=>Uint8Array.from([...s].map(c=>c.charCodeAt(0)).concat(0));
const table={},area={},point={},x=31,y=42;
const s={field0:table,field3694:2000,field140:26,field144:37,field148:36,field14c:47,
 field3c24:{field148:{name:ansi('\\Art\\Sprites\\Hole\\Hole_G1.spr')},field112:0},field3c78:20};
for(let i=0;i<37;i++)s['field'+(0x3ac4+i*4).toString(16)]=-1;
for(const [i,v]of [[0,4],[2,16],[6,1],[7,-1],[8,-1],[9,0],[25,60]])s['field'+(0x3ac4+i*4).toString(16)]=v;
const heap={bytes:()=>ansi('Back Yard')},yardIsNativeHoleTable=t=>t===table;
let calls=0;const use=(name,f,a,p)=>{assert.equal(name,'makeNativeHostSavedHole');assert.equal(a,area);assert.equal(p,point);calls++;return {execution:s};};
BODY
assert.equal(calls,1);const row=globalThis.__yardHoleLoads[0];
s.field3ae4=80;s.field140=999;s.field3c24.field148.name.fill(0);
assert.equal(row.properties[8],-1);assert.equal(row.rect[0],26);
console.log(JSON.stringify(row));
""".replace('BODY',body)
        result=subprocess.run(['node','--input-type=module','-e',script],capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr)
        row=json.loads(result.stdout);accept_defaults([row])
        for key,value in [('properties',[4]*37),('filmPath','unexpected'),('frame',1),('rect',[0,0,0,0])]:
            bad=copy.deepcopy(row);bad[key]=value
            with self.assertRaises(AssertionError):accept_defaults([bad])
        with self.assertRaises(AssertionError):load_observer(observed)
        with self.assertRaises(AssertionError):load_observer(source.replace("use('makeNativeHostSavedHole'","use('changed'"))

    def test_capture_selection_is_inside_successful_same_generation_record(self):
        source=(ROOT/'web/petz/browser-native-application.js').read_text()
        observed=checkpoint_observer(source)
        self.assertIn('...rows,selected:globalThis.__yardSelectedObserve?.()??null,storageKey:storageNamespace+":world-checkpoint.v1",checkpoint:optionStorage.getItem',observed)
        self.assertEqual(observed.count('selected:globalThis.__yardSelectedObserve'),1)
        with self.assertRaises(AssertionError):checkpoint_observer(observed)
        with self.assertRaises(AssertionError):checkpoint_observer('source drift')

    def test_budget_single_insertion_and_public_pause_guards(self):
        self.assertEqual(BUDGET,{'updates':900,'wallSeconds':90})
        fixture=(ROOT/'tests/petz/native-back-yard-selected-dig-fixture.js').read_text()
        self.assertEqual(fixture.count('.addGoal('),1)
        ordinary=fixture.split('export function selectOnce',1)[1].split('// Deterministic integration setup',1)[0]
        self.assertNotIn('makeHoleHere',ordinary)
        controlled=fixture.split('export function selectControlledOnce',1)[1].split('export function setupState',1)[0]
        self.assertEqual(controlled.count('.makeHoleHere('),1)
        self.assertNotIn('nextRandom(',fixture)
        self.assertIn('goal.field38=100',fixture)
        script="""import assert from 'node:assert/strict';
import {selectOnce,selectControlledOnce} from './tests/petz/native-back-yard-selected-dig-fixture.js';
assert.throws(()=>selectOnce({debugOptions:{status:()=>({paused:false})}},{},1),/Debug pause/);
assert.throws(()=>selectOnce({debugOptions:{status:()=>({paused:true})}},{__yardSelectedSetup:{}},1),/Only one/);
assert.throws(()=>selectControlledOnce({debugOptions:{status:()=>({paused:false})}},{},1),/first public pause/);
assert.throws(()=>selectControlledOnce({debugOptions:{status:()=>({paused:true})}},{__yardSelectedSetup:{}},1),/first public pause/);
"""
        result=subprocess.run(['node','--input-type=module','-e',script],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stderr)

if __name__=='__main__':unittest.main()
