"""Execute exact transformed InitTemp with bounded callbacks, no assets/browser."""
import json,subprocess,unittest
from pathlib import Path
from tests.petz.native_arabia_contained_source import sources
class OriginalSelection(unittest.TestCase):
 def test_exact_original_selection_and_position_calls_with_and_without_control(self):
  source=sources()['native-arabia-lifecycle.js'];start=source.index(' function initTemp(area){');end=source.index(' //Oberon::MoveAlpoToHere',start);body=source[start:end]
  module=(Path(__file__).parent/'native-arabia-contained-control.mjs').resolve().as_uri()
  script=r"""
import assert from 'node:assert/strict';
const source=BODY,moduleURL=MODULE;
for(const [i,theme]of [null,'Olive Treat Dish','Genie Lamp'].entries()){
 const p=await import(moduleURL+'?source='+i),world={},owner={},actor={execution:{field0:{module:{container:''}},field3694:131,field399c:0}},area={fieldc98:{fieldc:null}},R={owners:{world,heap:{token:()=>9,owner:()=>owner}}},calls=[],values=[4,7,9];let drawn=0;
 const TOYS=['Olive Treat Dish','Blue Tasselled Pillow','Genie Lamp','Snake Basket','Nest Bed'];
 const init=new Function('frame','shell','invoke','rand','TOYS','world','loadToy','cstring','assign','nil','toyVirtual','createNativeSceneMembership','observeArabiaInit','observeArabiaDraw',source+';return initTemp;')(
  (a,n,f)=>f({},null,{record:()=>({})}),()=>({field2ac:0,field2b0:0,field2b4:1024,field2b8:768}),()=>0,()=>{calls.push('rand');return values[drawn++];},TOYS,world,
  (h,path)=>{calls.push('load:'+path);actor.execution.field0.module.container='Toyz/'+(theme??'Nest Bed')+'.toy';return actor;},x=>x,(link,toy)=>link.fieldc=toy,x=>x==null,
  (a,slot,...args)=>{calls.push('virtual:'+slot);},()=>({addToCurrent:()=>calls.push('membership')}),p.observe,p.draw);
 if(theme)p.arm(R,theme);init(area);
 assert.equal(drawn,3);assert.deepEqual(calls,['rand','load:'+PREFIX+(theme??'Nest Bed')+'.toy','virtual:728','rand','rand','virtual:56','membership']);
 assert.equal('forceNativeArabiaThemedToy'in world,false);
 if(theme){assert.equal(p.read().row.draw.drawn,4);assert.equal(p.read().row.draw.index,TOYS.indexOf(theme));assert.equal(p.read().row.completed,true);}else assert.equal(p.read(),null);
}
console.log('Exact transformed InitTemp: no override + both eligible controls PASS');
""".replace('BODY',json.dumps(body)).replace('MODULE',json.dumps(module)).replace('PREFIX',json.dumps('\\Resource\\Toyz\\'))
  result=subprocess.run(['node','--input-type=module','-e',script],capture_output=True,text=True,timeout=15)
  self.assertEqual(result.returncode,0,result.stdout+result.stderr)
if __name__=='__main__':unittest.main()
