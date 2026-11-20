import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readOddballzSpeciesBrain} from '../../web/oddballz/brain.js';

const source=new URL('../../resources/oddballz/eggs/LIPS/odx/text/LP.rdb',import.meta.url);
const activities=new Map([[221,31],[222,32],[223,24]]);

export async function exerciseStockCollectionResponse(hatchFirstRetailEgg,stationary){
 const {w,step}=await hatchFirstRetailEgg('LIPS','LP',1,scene=>{
  const rows=readOddballzSpeciesBrain(readFileSync(source),scene.brainDefaults);
  assert.ok(rows);scene.eggBrainTables=new Map([['LP',{RDB:rows}]]);
 });
 const {cat}=w,row=w.brain.events.subarray(21*20,22*20);
 const words=new DataView(row.buffer,row.byteOffset,row.byteLength);
 assert.deepEqual(Array.from({length:10},(_,i)=>words.getInt16(2*i,true)),
  [75,223,50,100,221,50,100,222,50,100]);
 if(stationary){
  // Same place as the public floor release. One out of every 21 updates
  // finishes the direction block without collecting a cursor coordinate.
  const hand=w.resolveSprite(5),point={...hand.middle};
  for(let tick=0;tick<2800&&!cat.events.includes(21);tick++)step();
  assert.deepEqual(hand.middle,point);
  assert.ok(cat.events.includes(21),'first stationary cursor event, sample '+cat.field93d9);
  assert.equal(cat.field93d9,2520);
 }else{
  assert.ok(cat.field93d9<2520);
  w.event(21);
 }
 // Cursor sampling occurs after queue processing. The next stage update
 // lets the live Brain choose one of the three authored responses.
 step();
 const [who,event,response,,,priority]=cat.responsePacket;
 assert.deepEqual([who,event,priority],[5,21,75]);
 assert.ok(activities.has(response),'Lips collection response '+response);
 const activity=activities.get(response);
 assert.ok(cat.gs.state===activity||cat.gs.history.includes(activity),'selected global '+activity);
 assert.ok(cat.sm.state===69||cat.sm.history.includes(69),'collection decision entered');
 assert.equal(cat.learningPacket[2],response);
}
