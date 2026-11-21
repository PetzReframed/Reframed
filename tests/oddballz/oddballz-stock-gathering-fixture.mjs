import assert from 'node:assert/strict';
import {setOddballzGlobal} from '../../web/oddballz/states.js';

// GS24 is selected explicitly after the public hatch and pointer release.
// The activity then chooses a target and meeting point with the room's RNG.
export function exerciseStockGathering(makeStage,strokeWhileCarrying=null){
 const {w,pointer,step}=makeStage(),{cat,stage}=w,dropper=w.resolveSprite(23);
 assert.deepEqual([cat.code,cat.inEgg,cat.shown],['WA',0,1]);
 assert.equal(dropper.holder,w.shelf);
 pointer.moveTo(dropper.middle.x,dropper.middle.y);step();
 pointer.leftDown();step();
 assert.deepEqual([dropper.holder,dropper.held],[null,1]);
 pointer.moveTo(Math.trunc(stage.width/8),Math.trunc(stage.height*0.6));step();
 step();step();pointer.leftUp();step();
 assert.deepEqual([dropper.holder,dropper.held,dropper.speed],[null,0,0]);
 pointer.moveTo(8,8);step();

 const floor={...dropper.middle};
 // Directed: Energy is kept under 50. Walking picks a run only at Energy 50 or more (10f0:05e6), and only a run
 // can trip (10f0:3998, local 27: Clumsiness / 20, or 5% for a newly hatched creature, at each stride). A trip
 // ends in navigation and abandons the Gathering walk under test, as it did on one clock's visit.
 const walkOnly=()=>{if(cat.sliders[1].value>=50)cat.sliders[1].setValue(40);};
 walkOnly();
 setOddballzGlobal(w,24);
 const meeting={x:cat.field94ff,y:cat.field9501};
 const distance=p=>Math.hypot(p.x-meeting.x,p.y-meeting.y);
 let approached=false,carried=false,walkedBack=false,returning=false,released=false;
 let closest=Infinity;
 const visits=new Set();
 for(let tick=0;tick<1800;tick++){
  visits.add(cat.gs.state+'/'+cat.sm.state+'/'+cat.field94f9);
  if(cat.gs.state===24){
   if(cat.sm.state===25&&cat.field94f9===69&&cat.field9503===23)approached=true;
   if(cat.attachedType===23){
    assert.equal(cat.attachedBall,7);assert.equal(cat.trackAttachment,1);
    if(strokeWhileCarrying&&cat.sm.state===25)return strokeWhileCarrying({w,pointer,step},dropper);
    carried=true;
    if(cat.field94f9===70&&cat.sm.state===25){
     walkedBack=true;
     assert.deepEqual([cat.field93a5,cat.field93a7],[meeting.x,meeting.y]);
    }
    if(walkedBack)closest=Math.min(closest,distance(dropper.middle));
   }
   if(cat.sm.state===71)returning=true;
   if(returning&&cat.attachedType===0)released=true;
  }
  const slot=cat.field9505.indexOf(23);
  if(slot>=0){
   assert.ok(approached&&carried&&walkedBack&&returning&&released,
    'missing Gathering phase in '+[...visits].join(', '));
   assert.ok(closest<distance(floor),'the attached Dropper moved toward the chosen meeting point');
   assert.deepEqual(Array.from(cat.field9551.subarray(2*slot,2*slot+2)),[dropper.middle.x,dropper.middle.y]);
   assert.deepEqual([dropper.holder,dropper.held,cat.attachedType],[null,0,0]);
   return {w,pointer,step};
  }
  if(cat.gs.state!==24)break;
  walkOnly();step();
 }
 assert.fail('Gathering did not record the released Dropper: '+JSON.stringify({visits:[...visits],
  target:cat.field9503,meeting,floor,toy:dropper.middle,cat:cat.middle,attached:cat.attachedType,closest}));
}
