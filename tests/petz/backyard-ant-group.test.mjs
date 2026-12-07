import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createBackyardAntGroup,BACKYARD_ANT_SPRAY_DETERRENCE_TICKS} from '../../web/petz/backyard-ant-group.js';
import {createBackyardAntModel} from '../../web/shared/backyard-ant-model.js';

function fixture({width=240,height=180,mouthFor=null}={}){
 const state={room:{left:0,top:0,right:width,bottom:height},floor:20,area:{},tick:0};
 const actors=[],claims=new Map(),moves=[],departures=[],releases=[];
 const rect=actor=>({x:actor.x,y:actor.y,width:actor.width,height:actor.height,left:actor.x-actor.width/2,
  top:actor.y-actor.height/2,right:actor.x+actor.width/2,bottom:actor.y+actor.height/2});
 const food={
  candidates:()=>actors.filter(actor=>!actor.removed&&!actor.held).map(actor=>({actor,kind:actor.kind,...rect(actor)})),
  claim(actor,area){
   if(claims.has(actor)||actor.removed||actor.held||!actor.kind)return null;
   const handle={actor,area,kind:actor.kind};claims.set(actor,handle);return handle;
  },
  valid:handle=>claims.get(handle.actor)===handle&&!handle.actor.removed&&!handle.actor.held,
  bounds(handle){return this.valid(handle)?rect(handle.actor):null;},
  move(handle,x,y){
   if(!this.valid(handle))return false;
   moves.push({actor:handle.actor,tick:state.tick,x,y,modes:group.ants.map(ant=>ant.mode)});
   Object.assign(handle.actor,{x,y});return true;
  },
  release(handle){if(claims.get(handle.actor)===handle){claims.delete(handle.actor);releases.push(handle);}},
  depart(handle){
   if(!this.valid(handle))return false;
   departures.push({actor:handle.actor,...rect(handle.actor),room:{...state.room}});
   handle.actor.removed=true;this.release(handle);return true;
  },
 };
 const mouth=mouthFor??(ant=>({x:Math.cos(ant.heading)*5,y:-3+Math.sin(ant.heading)*2}));
 const group=createBackyardAntGroup({food,bounds:()=>state.room,ground:(x,y)=>typeof state.floor==='function'?state.floor(x,y):state.floor,mouth});
 const add=(kind='small',x=80,y=110,w=12,h=8)=>{const actor={kind,x,y,width:w,height:h};actors.push(actor);return actor;};
 function step(count=1){for(let i=0;i<count;i++){state.tick++;group.update(state.area);assert.ok(group.ants.length===0||group.ants.length===4);}}
 function until(predicate,maximum=1200){for(let i=0;i<maximum&&!predicate();i++)step();assert.ok(predicate(),'condition reached within bounded native updates');}
 return {state,actors,claims,moves,departures,releases,group,add,step,until,mouth};
}

test('exactly four ants spawn after 101 consecutive food updates, with no empty-room or overlapping waves',()=>{
 const f=fixture();f.step(400);assert.equal(f.group.ants.length,0);
 f.add(null);f.step(100);assert.equal(f.group.ants.length,0);f.step();
 assert.deepEqual(f.group.ants.map(ant=>ant.id),[0,1,2,3]);
 const first=f.group.ants.slice();f.step(30);
 for(let i=0;i<4;i++)assert.ok(f.group.ants[i]===first[i]);
 assert.equal(f.claims.size,0);assert.equal(f.moves.length,0);
 f.until(()=>f.group.ants.length===0);assert.equal(f.departures.length,0);
});

test('both expanded-room edges admit a single file with fixed trail spacing before food is moved',()=>{
 for(const side of ['left','right'])for(const kind of ['small','plate']){
  const f=fixture({width:1200,height:500}),sign=side==='left'?1:-1;
  f.add(kind,side==='left'?80:1120,240,kind==='plate'?70:12,kind==='plate'?36:8);f.step(101);
  assert.deepEqual(f.group.ants.map(ant=>ant.mode),['enter','enter','enter','enter']);
  assert.deepEqual(f.group.ants.map(ant=>ant.phase),[0,4,8,12]);
  assert.equal(f.claims.size,kind==='plate'?1:0);
  let ticks=0;
  while(f.group.ants[0].mode==='enter'&&ticks++<80){
   const before=f.group.ants.map(ant=>({x:ant.x,y:ant.y}));
   f.step();assert.equal(f.moves.length,0);assert.equal(f.group.ants.length,4);
   const line=f.group.ants;
   for(let id=0;id<4;id++){
    assert.equal(line[id].y,line[0].y);assert.ok(Math.hypot(line[id].x-before[id].x,line[id].y-before[id].y)<=2+1e-8);
    assert.equal(line[id].heading,sign===1?0:Math.PI);
    if(id)assert.equal(line[id-1].x-line[id].x,sign*16);
   }
   if(line.some(ant=>ant.x<16||ant.x>1184))assert.ok(line.every(ant=>ant.mode==='enter'));
  }
  assert.ok(ticks<80);assert.ok(f.group.ants.every(ant=>ant.x>=16&&ant.x<=1184));
  assert.ok(f.group.ants.every(ant=>ant.mode!=='enter'));assert.equal(f.moves.length,0);
  f.group.reset();assert.equal(f.claims.size,0);
 }
});

test('a stepped floor horizon keeps the entrance on one safe shared path without positional jumps',()=>{
 const f=fixture();f.state.floor=x=>x<30?20:130;f.add(null,100,110,80,60);f.step(101);
 assert.ok(f.group.ants.every(ant=>ant.y>=132));
 for(let tick=0;tick<80&&f.group.ants[0].mode==='enter';tick++){
  const before=f.group.ants.map(ant=>({x:ant.x,y:ant.y}));f.step();
  for(let id=0;id<4;id++){
   const ant=f.group.ants[id];assert.equal(ant.y,f.group.ants[0].y);
   assert.ok(Math.hypot(ant.x-before[id].x,ant.y-before[id].y)<=2+1e-8);
   assert.ok(ant.y>=f.state.floor(Math.max(0,ant.x))+2);
  }
 }
 assert.ok(f.group.ants.every(ant=>ant.mode!=='enter'));assert.equal(f.moves.length,0);f.group.reset();
});

test('travel, resizing and blocked ground release the entry reservation before any lift',()=>{
 for(const interrupt of [f=>{f.state.area={};},
  f=>{f.state.room={...f.state.room,right:420};},f=>{f.state.floor=NaN;}]){
  const f=fixture();f.add('plate',90,100,70,36);f.step(101);f.step(10);
  assert.equal(f.group.ants.length,4);assert.equal(f.claims.size,1);
  interrupt(f);f.step();assert.equal(f.group.ants.length,0);assert.equal(f.claims.size,0);
  assert.equal(f.moves.length,0);assert.equal(f.departures.length,0);
 }
});

test('losing entry food turns the same four ants back toward their original edge without a pickup or instant disappearance',()=>{
 for(const side of ['left','right'])for(const kind of [null,'small','plate'])for(const interruption of ['held','removed']){
  const f=fixture({width:1200,height:500}),sign=side==='left'?-1:1;
  const actor=f.add(kind,side==='left'?80:1120,240,kind==='small'?12:70,kind==='small'?8:36);
  f.step(101);f.step(20);
  const visitors=f.group.ants.slice(),before=visitors.map(ant=>({x:ant.x,y:ant.y}));
  assert.equal(visitors.length,4);assert.ok(visitors.every(ant=>ant.mode==='enter'));
  assert.ok(visitors.some(ant=>ant.x>0&&ant.x<1200));assert.ok(visitors.some(ant=>ant.x<0||ant.x>1200));
  actor[interruption]=true;f.step();
  assert.equal(f.group.ants.length,4);assert.equal(f.claims.size,0);assert.equal(f.moves.length,0);
  for(let id=0;id<4;id++){
   const ant=f.group.ants[id];assert.ok(ant===visitors[id]);
   assert.equal(ant.mode,'exit');assert.equal(ant.direction,sign);assert.equal(ant.y,before[id].y);
   assert.ok((ant.x-before[id].x)*sign>=0);assert.ok(Math.abs(ant.x-before[id].x)<=4);
  }
  // A newly available target must not interrupt the group's visible retreat.
  f.add('small',side==='left'?50:1150,240);
  let ticks=0;
  while(f.group.ants.length&&ticks++<80){
   const positions=visitors.map(ant=>({x:ant.x,y:ant.y}));f.step();
   assert.equal(f.claims.size,0);assert.equal(f.moves.length,0);assert.equal(f.departures.length,0);
   for(let id=0;id<4;id++){
    const ant=visitors[id];assert.equal(ant.y,positions[id].y);
    assert.ok((ant.x-positions[id].x)*sign>=0);assert.ok(Math.abs(ant.x-positions[id].x)<=4);
    if(f.group.ants.length){assert.ok(f.group.ants[id]===ant);assert.equal(ant.mode,'exit');}
   }
   if(!f.group.ants.length)assert.ok(visitors.every(ant=>sign<0?ant.x<=-24:ant.x>=1224));
  }
  assert.ok(ticks<80);assert.equal(f.group.ants.length,0);assert.equal(f.claims.size,0);
 }
});

test('each small food item gets one carrier and leaves at its carrier mouth position',()=>{
 const f=fixture(),items=[f.add('small',55),f.add('small',95),f.add('small',140),f.add('small',185)];
 f.step(101);f.until(()=>f.group.ants.every(ant=>ant.mode!=='enter'));f.step();assert.equal(f.claims.size,4);
 f.until(()=>f.moves.length>0);
 for(const ant of f.group.ants.filter(ant=>ant.mode==='carry')){
  const offset=f.mouth(ant),match=f.moves.filter(move=>move.tick===f.state.tick&&Math.abs(move.x-ant.x-offset.x)<1e-8&&Math.abs(move.y-ant.y-offset.y)<1e-8);
  assert.equal(match.length,1);
 }
 f.until(()=>f.departures.length===4);f.until(()=>f.group.ants.length===0);
 assert.equal(f.claims.size,0);assert.equal(new Set(f.departures.map(row=>row.actor)).size,4);
 assert.ok(items.every(actor=>actor.removed));
 for(const departure of f.departures)assert.ok(departure.right<0||departure.left>240);
 for(const actor of items){const ticks=f.moves.filter(move=>move.actor===actor).map(move=>move.tick);assert.equal(new Set(ticks).size,ticks.length);}
});

test('all four ants reach their plate grips before one shared movement per native update',()=>{
 const f=fixture(),plate=f.add('plate',130,105,80,42);f.add('small',45);
 f.step(101);assert.equal(f.claims.size,1);assert.ok(f.claims.has(plate));
 f.step(8);assert.equal(f.moves.length,0);
 f.until(()=>f.moves.length>0);
 assert.deepEqual(f.moves[0].modes,['carry','carry','carry','carry']);
 assert.ok(f.group.ants.every(ant=>ant.mode==='carry'));assert.equal(f.claims.size,1);
 const contacts=f.group.ants.map(ant=>{const offset=f.mouth(ant);return{x:ant.x+offset.x,y:ant.y+offset.y};});
 assert.deepEqual(contacts,[{x:plate.x-39,y:88},{x:plate.x+39,y:88},{x:plate.x-39,y:118},{x:plate.x+39,y:118}]);
 assert.deepEqual(f.group.ants.map(ant=>ant.heading),[0,Math.PI,0,Math.PI]);
 f.until(()=>f.departures.length===1);
 assert.ok(f.departures[0].actor===plate);
 const plateMoves=f.moves.filter(move=>move.actor===plate);assert.equal(new Set(plateMoves.map(move=>move.tick)).size,plateMoves.length);
 assert.ok(plateMoves.every(move=>move.y===103));
 f.until(()=>f.group.ants.length===0);assert.equal(f.claims.size,0);
});

test('whole carried bodies cross the actual expanded viewport edge before departure',()=>{
 for(const kind of ['small','plate']){
  const f=fixture({width:1200,height:500}),actor=f.add(kind,1040,240,kind==='plate'?100:18,kind==='plate'?48:10);
  f.step(101);f.until(()=>f.departures.length===1);
  const departed=f.departures[0];assert.ok(departed.actor===actor);assert.ok(departed.left>1200);
  assert.ok(f.moves.some(move=>move.x>1000));assert.equal(f.claims.size,0);
 }
});

test('reset and travel put down the visual lift and release the actual food without consuming it',()=>{
 for(const travel of [false,true]){
  const f=fixture(),actor=f.add('plate',100,100,70,36);f.step(101);f.until(()=>f.moves.length>0);
  const position={x:actor.x,y:actor.y},count=f.moves.length;
  if(travel){f.state.area={};f.step();}else f.group.reset();
  assert.equal(f.group.ants.length,0);assert.equal(f.claims.size,0);assert.equal(f.departures.length,0);
  assert.equal(f.moves.length,count+1);assert.deepEqual({x:actor.x,y:actor.y},{x:position.x,y:position.y+2});
  assert.notEqual(actor.removed,true);
 }
});

test('player or pet pickup abandons the carry without reclaiming or overwriting the item',()=>{
 for(const kind of ['small','plate']){
  const f=fixture(),actor=f.add(kind,90,100,kind==='plate'?70:12,kind==='plate'?36:8);
  f.step(101);f.until(()=>f.moves.length>0);actor.held=true;actor.x=200;actor.y=150;
  const count=f.moves.length;f.step();assert.equal(f.claims.size,0);assert.equal(f.moves.length,count);
  f.until(()=>f.group.ants.length===0);
  assert.deepEqual([actor.x,actor.y],[200,150]);assert.equal(f.departures.length,0);
 }
});

test('viewport changes and invalid ground release reservations and stop carried physics ownership',()=>{
 for(const invalidate of [f=>{f.state.room={...f.state.room,right:420};},f=>{f.state.floor=NaN;},f=>{f.state.floor=900;}]){
  const f=fixture();f.add('plate',110,100,70,36);f.step(101);f.until(()=>f.moves.length>0);
  const before=f.moves.length;invalidate(f);f.step();
  assert.equal(f.group.ants.length,0);assert.equal(f.claims.size,0);assert.equal(f.moves.length,before+1);
  assert.equal(f.actors[0].y,100);
  assert.equal(f.departures.length,0);
 }
});

test('food disappearance during approach releases all claims and sends the whole group away',()=>{
 const f=fixture(),actor=f.add('plate',110,100,70,36);f.step(101);f.step(5);actor.removed=true;
 f.step();assert.equal(f.claims.size,0);assert.equal(f.moves.length,0);
 f.until(()=>f.group.ants.length===0);assert.equal(f.departures.length,0);
});

test('one fright releases every small-food claim and makes all four run to one edge without retargeting',()=>{
 const f=fixture(),items=[f.add('small',55),f.add('small',95),f.add('small',140),f.add('small',185)];
 f.step(101);f.until(()=>f.moves.length>0);assert.equal(f.claims.size,4);
 const positions=items.map(actor=>({x:actor.x,y:actor.y})),count=f.moves.length;
 assert.equal(f.group.flee(),true);assert.equal(f.claims.size,0);assert.equal(f.moves.length,count);
 assert.ok(f.group.ants.every(ant=>ant.mode==='exit'));assert.equal(new Set(f.group.ants.map(ant=>ant.direction)).size,1);
 const before=f.group.ants.map(ant=>({x:ant.x,y:ant.y,phase:ant.phase}));f.step();
 assert.ok(f.group.ants.some((ant,id)=>Math.abs(Math.hypot(ant.x-before[id].x,ant.y-before[id].y)-4)<1e-8));
 assert.ok(f.group.ants.every((ant,id)=>ant.phase===before[id].phase+2));
 assert.equal(f.group.flee(),false);assert.equal(f.claims.size,0);
 f.until(()=>f.group.ants.length===0);assert.equal(f.moves.length,count);assert.equal(f.departures.length,0);
 assert.deepEqual(items.map(actor=>({x:actor.x,y:actor.y})),positions);
 f.step(100);assert.equal(f.group.ants.length,0);f.step();assert.equal(f.group.ants.length,4);f.group.reset();
});

test('a frightened plate group puts down only its two-pixel lift before running away',()=>{
 const f=fixture(),actor=f.add('plate',110,100,70,36);f.step(101);f.until(()=>f.moves.length>0);
 const x=actor.x,count=f.moves.length;assert.equal(actor.y,98);
 assert.equal(f.group.flee(),true);assert.deepEqual([actor.x,actor.y],[x,100]);
 assert.equal(f.claims.size,0);assert.equal(f.moves.length,count+1);
 f.until(()=>f.group.ants.length===0);assert.equal(f.moves.length,count+1);
 assert.equal(f.departures.length,0);assert.notEqual(actor.removed,true);
});

test('a spray hit keeps food untouched for one minute after the same four ants retreat, then restarts the food delay',()=>{
 for(const kind of ['small','plate']){
  const f=fixture(),actor=f.add(kind,110,100,kind==='plate'?70:12,kind==='plate'?36:8);
  f.until(()=>f.moves.length>0);const visitors=f.group.ants.slice(),sprayedAt=f.state.tick;
  assert.equal(f.group.spray(),true);assert.equal(f.claims.size,0);
  const position={x:actor.x,y:actor.y},moveCount=f.moves.length;
  assert.ok(f.group.ants.every((ant,index)=>ant===visitors[index]&&ant.mode==='exit'));
  f.until(()=>f.group.ants.length===0);
  f.step(BACKYARD_ANT_SPRAY_DETERRENCE_TICKS-(f.state.tick-sprayedAt));
  assert.equal(f.group.ants.length,0);assert.equal(f.claims.size,0);assert.equal(f.departures.length,0);
  assert.equal(f.moves.length,moveCount);assert.deepEqual({x:actor.x,y:actor.y},position);
  f.step(100);assert.equal(f.group.ants.length,0);f.step();assert.equal(f.group.ants.length,4);
  assert.ok(f.group.ants.every(ant=>ant.mode==='enter'&&!visitors.includes(ant)));f.group.reset();
 }
});

test('further spray hits renew deterrence during retreat but spraying an absent group does not delay a visit',()=>{
 const f=fixture();f.add('plate',110,100,70,36);
 assert.equal(f.group.spray(),false);f.step(101);assert.equal(f.group.ants.length,4);f.step(20);
 assert.equal(f.group.spray(),true);f.step(3);assert.equal(f.group.spray(),true);
 const renewedAt=f.state.tick;f.until(()=>f.group.ants.length===0);
 assert.equal(f.group.spray(),false);
 f.step(BACKYARD_ANT_SPRAY_DETERRENCE_TICKS-(f.state.tick-renewedAt)+100);
 assert.equal(f.group.ants.length,0);assert.equal(f.moves.length,0);assert.equal(f.departures.length,0);
 f.step();assert.equal(f.group.ants.length,4);f.group.reset();
});

test('spray deterrence survives group resets and resizing while native updates outside the yard count toward expiry',()=>{
 const f=fixture();f.add('plate',110,100,70,36);f.step(101);f.step(20);assert.equal(f.group.spray(),true);
 f.group.reset();f.state.area=null;f.step(400);f.group.reset();
 f.state.area={};f.state.room={...f.state.room,right:420};
 f.step(BACKYARD_ANT_SPRAY_DETERRENCE_TICKS-400+100);
 assert.equal(f.group.ants.length,0);assert.equal(f.claims.size,0);assert.equal(f.moves.length,0);
 f.step();assert.equal(f.group.ants.length,4);f.group.reset();
});

test('fright reverses an entering single file toward its original edge without lifting food',()=>{
 for(const side of ['left','right']){
  const f=fixture({width:1200,height:500}),sign=side==='left'?-1:1;
  f.add('plate',side==='left'?80:1120,240,70,36);f.step(101);f.step(20);
  assert.ok(f.group.ants.every(ant=>ant.mode==='enter'));const before=f.group.ants.map(ant=>({x:ant.x,y:ant.y}));
  assert.equal(f.group.flee(),true);assert.equal(f.claims.size,0);assert.equal(f.moves.length,0);
  assert.ok(f.group.ants.every(ant=>ant.mode==='exit'&&ant.direction===sign));
  f.step();
  for(let id=0;id<4;id++){
   const ant=f.group.ants[id];assert.equal(ant.y,before[id].y);assert.ok((ant.x-before[id].x)*sign>=0);
   assert.ok(Math.abs(ant.x-before[id].x)<=4);
  }
  f.until(()=>f.group.ants.length===0);assert.equal(f.moves.length,0);assert.equal(f.departures.length,0);
 }
});

test('a frightened spread group uses the other edge if its nearest edge has no walkable floor',()=>{
 const f=fixture();f.add(null,80,110,40,30);f.step(101);f.until(()=>f.group.ants.every(ant=>ant.mode!=='enter'));
 f.state.floor=x=>x===0?900:20;
 assert.equal(f.group.flee(),true);assert.ok(f.group.ants.every(ant=>ant.direction===1));
 f.until(()=>f.group.ants.length===0);assert.equal(f.moves.length,0);
});

const modelPath=new URL('../../resources/shared/backyard-ants/model.json',import.meta.url);
test('rendered Zott mouth contacts stay attached through actual carry animation frames',{skip:!existsSync(modelPath)&&'Converted backyard ant model is absent.'},()=>{
 const model=createBackyardAntModel(JSON.parse(readFileSync(modelPath,'utf8')));
 const mouthFor=ant=>{const frame=model.frame(ant.id,{heading:ant.heading,phase:ant.phase,walking:ant.walking,carrying:ant.mode==='carry'});return{x:frame.mouthX-frame.anchorX,y:frame.mouthY-frame.anchorY};};
 for(const kind of ['small','plate']){
  const f=fixture({mouthFor}),actor=f.add(kind,100,100,kind==='plate'?64:12,kind==='plate'?36:8);
  f.step(101);f.until(()=>f.group.ants.every(ant=>ant.mode!=='enter'));
  // Place the approaching visitors at their contact points to keep this
  // integration check focused on gait attachment, not long path traversal.
  const contacts=kind==='plate'?[{x:69,y:88},{x:131,y:88},{x:69,y:112},{x:131,y:112}]:[{x:100,y:100}];
  for(let i=0;i<contacts.length;i++){
   const ant=f.group.ants[i];ant.heading=kind==='plate'&&i%2===0?0:Math.PI;ant.walking=false;
   const offset=mouthFor(ant);ant.x=contacts[i].x-offset.x;ant.y=contacts[i].y-offset.y;
  }
  for(let i=0;i<8;i++){
   f.step();const carriers=f.group.ants.filter(ant=>ant.mode==='carry');assert.equal(carriers.length,kind==='plate'?4:1);
   const expected=kind==='plate'?[{x:actor.x-31,y:actor.y-12},{x:actor.x+31,y:actor.y-12},{x:actor.x-31,y:actor.y+12},{x:actor.x+31,y:actor.y+12}]:[{x:actor.x,y:actor.y}];
   for(let n=0;n<carriers.length;n++){
    const ant=carriers[n],offset=mouthFor(ant);
    assert.ok(Math.abs(ant.x+offset.x-expected[n].x)<1e-8);assert.ok(Math.abs(ant.y+offset.y-expected[n].y)<1e-8);
   }
  }
  f.group.reset();assert.equal(f.claims.size,0);
 }
});
