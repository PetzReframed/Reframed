import assert from 'node:assert/strict';
import {setOddballzGlobal} from '../../web/oddballz/states.js';

// Continue from the moment GS24 recorded its returned Dropper. GS31 is
// selected explicitly; the floor target, animation variant and impulse come
// from the live stage and its unchanged random stream.
export function exerciseStockGatheringFling({w,step}){
 const {cat}=w,dropper=w.resolveSprite(23),sprite=cat.being.sprite;
 const cap=cat.field94fd;
 assert.ok(cap>=3);assert.ok(cat.field9505.includes(23));
 assert.deepEqual([dropper.holder,dropper.held,cat.attachedType],[null,0,0]);
 setOddballzGlobal(w,31);
 assert.equal(cat.field94fd,cap);assert.equal(cat.field9505.includes(23),false);
 const locals=[];
 let attached=false,flungFrom=null,moved=false,visited=false;
 for(let tick=0;tick<1200;tick++){
  if(cat.gs.state===31&&locals.at(-1)!==cat.sm.state)locals.push(cat.sm.state);
  if(cat.gs.state===31&&cat.attachedType===23){
   assert.deepEqual([cat.attachedBall,cat.trackAttachment,dropper.field5f],[7,1,1]);
   attached=true;
  }
  if(attached&&flungFrom===null&&cat.attachedType===0&&dropper.speed>0){
   assert.ok(sprite.cues&0x70,'action 779 released the Dropper on cue 4, 5 or 6');
   assert.ok(sprite.history.includes(779));
   // Native +184 receives integer components of a 100-pixel impulse.
   assert.ok(dropper.speed>98&&dropper.speed<=100);
   assert.deepEqual([dropper.field5f,dropper.holder,dropper.held],[0,null,0]);
   flungFrom={...dropper.middle};
  }
  if(flungFrom&&(dropper.middle.x!==flungFrom.x||dropper.middle.y!==flungFrom.y))moved=true;
  const slot=cat.field9505.indexOf(23);
  visited||=slot>=0&&cat.field95e9[slot]===1;
  if(visited&&moved)break;
  if(cat.gs.state!==31&&!visited)break;
  step();
 }
 assert.ok(locals.includes(70)&&locals.includes(74)&&attached&&flungFrom&&moved&&visited,
  JSON.stringify({locals,global:cat.gs.state,target:cat.field9503,attached,flungFrom,moved,visited}));
 assert.deepEqual([dropper.holder,dropper.held,cat.attachedType],[null,0,0]);
}
