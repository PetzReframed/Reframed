import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createNativeRuntimeMemory,nativeRuntimeByteDataView} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeReferenceHeadDestruction} from '../../web/petz/native-reference-head-destruction.js';
import {createNativeBackyardAntFood,isNativeBackyardAntCarried} from '../../web/petz/native-backyard-ant-food.js';
import {createBackyardAntGroup} from '../../web/petz/backyard-ant-group.js';
import {createBackyardAntModel} from '../../web/shared/backyard-ant-model.js';
import {blitNativeTextureSpritePixels} from '../../web/petz/native-texture-sprite-pixels.js';
import {createNativeSpriteTreatBox,NATIVE_SPRITE_TREAT_BOX_MODULES} from '../../web/petz/native-sprite-treat-box.js';

const dishes=['Blue Dog Food Bowl','Gray Dog Food Bowl','Green Cat Food Bowl','Red Cat Food Bowl','Plate of Leftovers'];

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const area={field0:NATIVE_AREA_TABLES.root,field110:null,field114:0};
 const shell={flag2c:0,flag2d:1,field30:1,field2f8:-1,field2fc:-1,field2ac:{left:0,top:0,right:800,bottom:600}};
 const world={...heap.hostServices,nextRandom:()=>0,getShlGlobals:()=>shell,getShell:()=>shell,
  getNativeRegionAddStackBytes:n=>new Uint8Array(n),
  getScriptCallbackGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),
  global66a094:null,global66ab54:null,global66a810:{field4c:null,field50:0},global66a338:{},global66a820:area,
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`]};
 const api=createNativeBackyardAntFood(world),construction=createNativeFamilyRoomToyConstruction(world);
 function make(name='Cheese',nested=true,width=12,height=8){
  const row=inventory.find(entry=>entry.container===`Toyz/${name}.toy`);
  assert.ok(row,`canonical toy ${name}`);
  const size=name==='Cheese'?(nested?0x3c7c:0x3c74):name==='Daisy Seeds'?0x3c84:NATIVE_SPRITE_TREAT_BOX_MODULES.includes(row.container)?(nested?(name==='Candy Hearts'?0x3c7c:0x3c74):0x3c84):0x3c94;
  const raw=world.allocateNativePetConstruction(size),actor=construction.construct(raw,{container:row.container,sha256:row.sha256},nested),s=actor.execution;
  createNativeFamilyRoomToyInitialization(world).invoke(actor,s.field0,0x2e4,1,null);
  Object.assign(s,{field3b64:area,field140:100,field144:200,field148:100+width,field14c:200+height,flag3b68:0});
  return actor;
 }
 function rows(actors){
  if(area.field110)world.freeNativePetConstruction(area.field110);
  area.field110=world.allocateNativePetConstruction(Math.max(1,actors.length*4));area.field114=actors.length;
  actors.forEach((actor,i)=>heap.writePointer(area.field110,i*4,actor));
 }
 const head=actor=>world.resolveReferenceLinkHead(actor,actor.execution.field130.field4+0x130);
 function stocked(name){
  const box=make(name,false,80,70),treat=make(name,true),boxes=createNativeSpriteTreatBox(world);
  world.global66a810.field4={fieldc:null};
  world.global66ab54??=make('Beef Treat Box',false);
  treat.execution.field3b64=null;
  boxes.fixRects(box,1);boxes.moveInside(box,treat,null);boxes.fixRects(box,1);
  return{box,treat};
 }
 return{heap,world,area,api,make,rows,head,stocked};
}

test('food attraction uses the Kitchen threshold while carry uses canonical edible classes and body size',()=>{
 const f=fixture(),crumb=f.make(),treat=f.make('Beef Treat Box'),large=f.make('Cheese',false,40,35),low=f.make(),edge=f.make();
 low.execution.field3af4=1;edge.execution.field3af4=2;
 // The grab envelope is unrelated to the rendered food size.
 crumb.execution.field3bb0=0;crumb.execution.field3bb8=300;
 f.rows([crumb,treat,large,low,edge]);
 const rows=f.api.candidates(f.area);
 assert.deepEqual(rows.map(row=>row.kind),['small','small','plate','small']);
 assert.ok(rows[0].actor===crumb);assert.ok(rows[2].actor===large);
 assert.deepEqual([rows[0].x,rows[0].y,rows[0].width,rows[0].height],[106,204,12,8]);
 const handle=f.api.claim(large,f.area);assert.equal(handle.kind,'plate');f.api.release(handle);
});

test('all four food bowls and the plate are cooperative loads; water, empty boxes and empty dishes do not attract',()=>{
 const f=fixture(),filled=dishes.map(name=>f.make(name,false,70,40)),empty=dishes.map(name=>f.make(name,false)),
  noPortions=dishes.map(name=>f.make(name,false)),water=['White Water Bowl','Brown Water Bowl'].map(name=>f.make(name,false)),box=f.make('Beef Treat Box',false);
 for(const actor of empty)actor.execution.field3c6c=0;
 for(const actor of noPortions)actor.execution.field3c68=0;
 // Water has the same edible adjective as a food bowl in the original module.
 for(const actor of water)assert.ok(actor.execution.field3af4>=2);
 box.execution.field3af4=100;
 const excluded=[...empty,...noPortions,...water,box];f.rows([...filled,...excluded]);
 const rows=f.api.candidates(f.area);assert.equal(rows.length,filled.length);
 for(const [index,actor]of filled.entries()){
  assert.ok(rows[index].actor===actor);assert.equal(rows[index].kind,'plate');
  const handle=f.api.claim(actor,f.area);assert.equal(handle.kind,'plate');
  assert.equal(f.api.claim(actor,f.area),null);f.api.release(handle);
 }
 for(const actor of excluded)assert.equal(f.api.claim(actor,f.area),null);
});

test('all eleven canonical food containers use their real edible child instead of the box adjective or rectangle fields',()=>{
 assert.equal(NATIVE_SPRITE_TREAT_BOX_MODULES.length,11);
 for(const module of NATIVE_SPRITE_TREAT_BOX_MODULES){
  const f=fixture(),name=module.slice(5,-4),{box,treat}=f.stocked(name),host=box.execution.field3430,treatTable=treat.execution.field0,crumb=f.make();
  f.rows([box,treat]);assert.ok(box.execution.field3af4<2,'the container itself is not edible');
  assert.equal(host.field114,1);assert.ok(f.heap.readPointer(host.field110,0)===treat);assert.ok(treat.execution.field3b64===host);
  const rows=f.api.candidates(f.area);assert.equal(rows.length,1);assert.ok(rows[0].actor===box);assert.equal(rows[0].kind,'plate');
  const handle=f.api.claim(box,f.area);assert.equal(handle.kind,'plate');assert.equal(f.api.claim(box,f.area),null);f.api.release(handle);
  for(const invalidate of[
   ()=>{treat.execution.flag1c8=1;},
   ()=>{treat.execution.field3af4=1;},
   ()=>{treat.execution.field3b64=f.area;},
   ()=>{treat.execution.field0=crumb.execution.field0;},
  ]){
   invalidate();assert.equal(f.api.claim(box,f.area),null);
   treat.execution.flag1c8=0;treat.execution.field3af4=100;treat.execution.field3b64=host;treat.execution.field0=treatTable;
  }
  const empty=f.make(name,false,80,70);empty.execution.field3af4=100;
  assert.equal(f.api.claim(empty,f.area),null,'empty host stays ineligible even with an edible adjective');
  f.api.dispose();
 }
 const f=fixture(),seedBox=f.make('Daisy Seeds',false,80,70);seedBox.execution.field3af4=100;
 assert.equal(f.api.claim(seedBox,f.area),null,'planting seeds are not a food container');
});

test('carrying a food container moves its native child and grab rectangle in the same update without emptying it',()=>{
 for(const module of NATIVE_SPRITE_TREAT_BOX_MODULES){
  const f=fixture(),{box,treat}=f.stocked(module.slice(5,-4)),s=box.execution,t=treat.execution,host=s.field3430;
  f.rows([box]);const handle=f.api.claim(box,f.area),beforeChild=[t.field140,t.field144,t.field148,t.field14c],beforeGrab=[t.field3bb0,t.field3bb4,t.field3bb8,t.field3bbc];
  const before=f.api.bounds(handle),contents=Uint8Array.from(f.heap.bytes(treat,0x3ac4,36*4));
  assert.equal(f.api.move(handle,before.x+140,before.y+90),true);
  assert.deepEqual([t.field140,t.field144,t.field148,t.field14c],beforeChild.map((value,index)=>value+(index%2?90:140)));
  assert.deepEqual([t.field3bb0,t.field3bb4,t.field3bb8,t.field3bbc],beforeGrab.map((value,index)=>value+(index%2?90:140)));
  assert.equal(host.field114,1);assert.ok(f.heap.readPointer(host.field110,0)===treat);assert.ok(t.field3b64===host);
  assert.deepEqual(Uint8Array.from(f.heap.bytes(treat,0x3ac4,36*4)),contents);assert.equal(t.flag1c8,0);
  f.api.release(handle);assert.equal(isNativeBackyardAntCarried(box),false);assert.ok(t.field3b64===host);
  const departure=f.api.claim(box,f.area);assert.equal(f.api.move(departure,-100,300),true);assert.equal(f.api.depart(departure),true);
  assert.equal(s.flag1c8,1);assert.ok(t.field3b64===host,'the contents remain attached for native deferred teardown');
  assert.equal(host.field114,1);assert.ok(f.heap.readPointer(host.field110,0)===treat);
  assert.equal(f.api.depart(departure),false);assert.equal(isNativeBackyardAntCarried(box),false);
  assert.equal(f.heap.stackDiagnostics().frames,0);f.api.dispose();
 }
});

test('selection excludes nested, held, mounted, deleted, airborne, moving and above-horizon food',()=>{
 const f=fixture(),actors=Array.from({length:9},()=>f.make());
 actors[0].execution.field3b64={};actors[1].execution.field3c38={};actors[2].execution.field3c58={};
 actors[3].execution.field367c=1;actors[4].execution.flag1c8=1;actors[5].execution.flag3b9e=1;
 nativeRuntimeByteDataView(actors[6]).setFloat64(0x3bd0,2,true);
 actors[7].execution.field144=-20;actors[7].execution.field14c=-12;
 actors[8].execution.field0={...actors[8].execution.field0};
 f.rows(actors);assert.deepEqual(f.api.candidates(f.area),[]);
});

test('scene scanning ignores smaller non-food sprites before reading Alpo food or holder fields',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(8),execution={field0:{address:1}};
 for(const key of ['field3af4','field3b64','field3c38'])Object.defineProperty(execution,key,{get:()=>assert.fail('non-food Alpo field read')});
 Object.defineProperty(raw,'execution',{value:execution});f.rows([raw]);
 assert.deepEqual(f.api.candidates(f.area),[]);
});

test('one reservation owns one intrusive reference and only lifted food suppresses normal physics',()=>{
 const f=fixture(),actor=f.make(),head=f.head(actor),before=f.heap.diagnostics(),handle=f.api.claim(actor,f.area);
 assert.ok(handle);assert.ok(handle.actor===actor);assert.notEqual(head.field4,head);
 assert.equal(f.api.claim(actor,f.area),null);assert.equal(isNativeBackyardAntCarried(actor),false);
 assert.equal(f.api.move(handle,180,240),true);assert.equal(isNativeBackyardAntCarried(actor),true);
 assert.deepEqual(f.api.bounds(handle),{x:180,y:240,width:12,height:8,left:174,top:236,right:186,bottom:244});
 assert.ok(actor.execution.field3b64===f.area);assert.equal(actor.execution.flag3c14,1);
 f.api.release(handle);assert.equal(handle.actor,null);assert.equal(isNativeBackyardAntCarried(actor),false);
 assert.equal(head.field4,head);assert.equal(head.field8,head);assert.deepEqual(f.heap.diagnostics(),before);
 f.api.release(handle);assert.equal(f.api.valid(handle),false);
});

test('carrying and dropping each food bowl and plate preserves portions, refill settings and native parent',()=>{
 for(const name of dishes){
  const f=fixture(),actor=f.make(name,false,70,40),s=actor.execution;
  Object.assign(s,{field3c6c:43,field3c70:2,flag3c74:1,field3c78:7,field3c7c:99,field3c80:4,flag3c84:1});
  const before=Uint8Array.from(f.heap.bytes(actor,0x3c68,0x20)),handle=f.api.claim(actor,f.area);
  assert.equal(s.flag136,0);
  assert.equal(handle.kind,'plate');assert.equal(f.api.move(handle,350,390),true);
  assert.equal(isNativeBackyardAntCarried(actor),true);
  assert.deepEqual(Uint8Array.from(f.heap.bytes(actor,0x3c68,0x20)),before);
  assert.ok(s.field3b64===f.area);assert.equal(s.flag1c8,0);
  f.api.release(handle);assert.equal(handle.actor,null);assert.equal(isNativeBackyardAntCarried(actor),false);
  assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[315,370,385,410]);
  assert.deepEqual(Uint8Array.from(f.heap.bytes(actor,0x3c68,0x20)),before);
  assert.equal(s.flag1c8,0);assert.ok(s.field3b64===f.area);
 }
});

test('cursor and pet takeovers, room changes and external movement cancel before the next carry write',()=>{
 for(const interrupt of[
  f=>{f.actor.execution.field3c38=f.world.global66a338;},
  f=>{f.actor.execution.field3b64={field0:{}};},
  f=>{f.actor.execution.field3c58={};},
  f=>{f.world.global66a820={field0:NATIVE_AREA_TABLES.root};},
  f=>{f.actor.execution.field140+=30;f.actor.execution.field148+=30;},
  f=>{f.actor.execution.flag1c8=1;},
  f=>{f.actor.execution.field3af4=0;},
  f=>{nativeRuntimeByteDataView(f.actor).setFloat64(0x3bd0,8,true);},
  f=>{f.actor.execution.field3c10=0;},
 ]){
  const f=fixture();f.actor=f.make();const handle=f.api.claim(f.actor,f.area);
  f.api.move(handle,220,260);interrupt(f);
  const s=f.actor.execution,before=[s.field140,s.field144,s.field148,s.field14c,s.field3b64,s.field3c38,s.field3c58];
  assert.equal(isNativeBackyardAntCarried(f.actor),false);assert.equal(f.api.move(handle,300,400),false);
  for(const [i,value]of[s.field140,s.field144,s.field148,s.field14c,s.field3b64,s.field3c38,s.field3c58].entries())assert.ok(value===before[i]);
  assert.equal(handle.actor,null);
 }
});

test('native destruction clears the retained reference before the allocation can be accessed again',()=>{
 const f=fixture(),actor=f.make(),handle=f.api.claim(actor,f.area);
 f.api.move(handle,220,260);
 createNativeReferenceHeadDestruction(f.world).destroy(f.head(actor));
 assert.equal(handle.actor,null);f.world.freeNativePetConstruction(actor);
 assert.equal(f.api.valid(handle),false);assert.equal(f.api.move(handle,300,400),false);f.api.dispose();
});

test('each food bowl and plate departs through native deferred removal once without freeing the actor',()=>{
 for(const name of dishes){
  const f=fixture(),actor=f.make(name,false,70,40),handle=f.api.claim(actor,f.area),head=f.head(actor),before=f.heap.diagnostics();
  assert.equal(f.api.depart(handle),false);
  f.api.move(handle,-50,260);assert.equal(f.api.depart(handle),true);
  assert.equal(actor.execution.flag1c8,1);assert.equal(actor.execution.field3c6c,100);
  assert.equal(head.field4,head);assert.equal(handle.actor,null);assert.equal(isNativeBackyardAntCarried(actor),false);
  assert.equal(f.api.depart(handle),false);assert.deepEqual(f.heap.diagnostics(),before);
 }
});

test('persistent food follows the native Crib retirement path before the claim is released',()=>{
 const f=fixture(),actor=f.make(),crib={field0:NATIVE_AREA_TABLES.crib},calls=[];
 actor.execution.flag3b68=1;
 f.world.findNativeArea4ced30=(_manager,name)=>{assert.equal(name,'Crib');return crib;};
 f.world.moveNativeActorToArea=(_manager,item,area)=>{assert.ok(item===actor);assert.ok(area===crib);calls.push('move');item.execution.field3b64=area;};
 const handle=f.api.claim(actor,f.area);f.api.move(handle,-20,230);
 assert.equal(f.api.depart(handle),true);assert.deepEqual(calls,['move']);
 assert.ok(actor.execution.field3b64===crib);assert.equal(actor.execution.flag1c8,1);assert.equal(handle.actor,null);
});

const modelPath=new URL('../../resources/shared/backyard-ants/model.json',import.meta.url);
test('four rendered ants naturally enter, lift and carry a native green food bowl beyond a wide room edge',{skip:!existsSync(modelPath)&&'Converted backyard ant model is absent.'},()=>{
 const f=fixture(),actor=f.make('Green Cat Food Bowl',false,70,40),s=actor.execution,
  room={left:-320,top:0,right:960,bottom:600},model=createBackyardAntModel(JSON.parse(readFileSync(modelPath,'utf8')));
 f.world.getShell().field2ac=room;
 Object.assign(s,{field140:-190,field148:-120,field3c6c:43,field3c70:2,flag3c74:1});
 f.rows([actor]);
 const contents=Uint8Array.from(f.heap.bytes(actor,0x3c68,0x20));
 let tick=0,claims=0,moves=0,lastMove=-1,departures=0,entered=false,approached=false,appeared=false;
 const food={...f.api,
  claim(item,area){const handle=f.api.claim(item,area);if(handle)claims++;return handle;},
  move(handle,x,y){
   assert.equal(group.ants.length,4);assert.ok(group.ants.every(ant=>ant.mode==='carry'),'all four reach the load before it moves');
   assert.ok(entered&&approached);assert.notEqual(lastMove,tick,'one shared dish movement per update');
   lastMove=tick;moves++;return f.api.move(handle,x,y);
  },
  depart(handle){assert.ok(f.api.bounds(handle).right<room.left,'the entire bowl crosses the extended edge');departures++;return f.api.depart(handle);},
 };
 const group=createBackyardAntGroup({food,bounds:()=>room,ground:()=>0,mouth:ant=>{
  const image=model.frame(ant.id,{heading:ant.heading,phase:ant.phase,walking:ant.walking,carrying:ant.mode==='carry'});
  return{x:image.mouthX-image.anchorX,y:image.mouthY-image.anchorY};
 }});
 for(;tick<900&&!s.flag1c8;tick++){
  group.update(f.area);
  if(group.ants.length)appeared=true;
  if(appeared)assert.equal(group.ants.length,4,'the entering group reaches pickup without resetting');
  if(group.ants.length===4&&group.ants.every(ant=>ant.mode!=='enter'))entered=true;
  if(group.ants.some(ant=>ant.mode==='approach'))approached=true;
 }
 assert.equal(s.flag1c8,1,'natural approach and carry complete within bounded native updates');
 assert.equal(claims,1);assert.ok(moves>0);assert.equal(departures,1);
 assert.deepEqual(Uint8Array.from(f.heap.bytes(actor,0x3c68,0x20)),contents);
 assert.ok(s.field3b64===f.area);assert.equal(isNativeBackyardAntCarried(actor),false);
 for(let i=0;i<100&&group.ants.length;i++){tick++;group.update(f.area);}
 assert.equal(group.ants.length,0);assert.equal(departures,1);f.api.dispose();
});

test('four ants naturally carry every stocked native food container and its contents through the extended room exit',{skip:!existsSync(modelPath)&&'Converted backyard ant model is absent.'},()=>{
 const model=createBackyardAntModel(JSON.parse(readFileSync(modelPath,'utf8'))),room={left:-320,top:0,right:960,bottom:600};
 for(const module of NATIVE_SPRITE_TREAT_BOX_MODULES){
  const name=module.slice(5,-4),f=fixture(),{box,treat}=f.stocked(name),s=box.execution,t=treat.execution,host=s.field3430;
  f.world.getShell().field2ac=room;Object.assign(s,{field140:-190,field148:-110});
  createNativeSpriteTreatBox(f.world).fixRects(box,1);f.rows([box]);
  const contents=Uint8Array.from(f.heap.bytes(treat,0x3ac4,36*4));
  const nested=()=>{
   assert.ok(t.field3b64===host,`${name} retains its treat host`);assert.equal(host.field114,1);
   assert.ok(f.heap.readPointer(host.field110,0)===treat);assert.equal(t.flag1c8,0);
   assert.deepEqual(Uint8Array.from(f.heap.bytes(treat,0x3ac4,36*4)),contents);
  };
  let tick=0,claims=0,moves=0,lastMove=-1,departures=0,entered=false,approached=false,visitors=null;
  const food={...f.api,
   claim(item,area){const handle=f.api.claim(item,area);if(handle){assert.ok(item===box);claims++;}return handle;},
   move(handle,x,y){
    assert.equal(group.ants.length,4);assert.ok(group.ants.every(ant=>ant.mode==='carry'),`${name} waits for all four carriers`);
    assert.ok(entered&&approached,`${name} completes entry and approach before lifting`);
    assert.notEqual(lastMove,tick,`${name} moves once per update`);lastMove=tick;moves++;
    const before=f.api.bounds(handle),child=[t.field140,t.field144,t.field148,t.field14c],grab=[t.field3bb0,t.field3bb4,t.field3bb8,t.field3bbc];
    assert.equal(f.api.move(handle,x,y),true);
    const after=f.api.bounds(handle),dx=after.x-before.x,dy=after.y-before.y;
    assert.deepEqual([t.field140,t.field144,t.field148,t.field14c],child.map((value,index)=>value+(index%2?dy:dx)),`${name} moves its contents without a frame of lag`);
    assert.deepEqual([t.field3bb0,t.field3bb4,t.field3bb8,t.field3bbc],grab.map((value,index)=>value+(index%2?dy:dx)),`${name} moves the treat grab rectangle with its contents`);
    nested();return true;
   },
   depart(handle){
    assert.ok(f.api.bounds(handle).right<room.left,`${name} fully crosses the extended room edge`);nested();departures++;
    const result=f.api.depart(handle);assert.equal(result,true);assert.equal(s.flag1c8,1);nested();return result;
   },
  };
  const group=createBackyardAntGroup({food,bounds:()=>room,ground:()=>0,mouth:ant=>{
   const image=model.frame(ant.id,{heading:ant.heading,phase:ant.phase,walking:ant.walking,carrying:ant.mode==='carry'});
   return{x:image.mouthX-image.anchorX,y:image.mouthY-image.anchorY};
  }});
  for(;tick<900;tick++){
   group.update(f.area);
   if(!visitors&&group.ants.length)visitors=[...group.ants];
   if(visitors){
    if(!group.ants.length){
     assert.equal(departures,1,`${name} does not reset before departure`);
     assert.ok(visitors.every(ant=>ant.mode==='exit'&&ant.x<=room.left-24),`${name} keeps each ant until it has walked offscreen`);break;
    }
    assert.equal(group.ants.length,4);assert.ok(group.ants.every((ant,index)=>ant===visitors[index]),`${name} keeps the original four visitors`);
   }
   if(group.ants.length===4&&group.ants.every(ant=>ant.mode!=='enter'&&ant.x>=room.left&&ant.x<=room.right))entered=true;
   if(group.ants.some(ant=>ant.mode==='approach'))approached=true;
   nested();
  }
  assert.ok(tick<900,`${name} completes a bounded entry, pickup and exit`);
  assert.equal(claims,1);assert.ok(moves>0);assert.equal(departures,1);assert.equal(group.ants.length,0);
  assert.equal(s.flag1c8,1);assert.ok(s.field3b64===f.area);assert.equal(isNativeBackyardAntCarried(box),false);
  nested();assert.equal(f.heap.stackDiagnostics().frames,0);f.api.dispose();
 }
});

const bowlSprites=[['Green Cat Food Bowl','BOWL_C2'],['Red Cat Food Bowl','BOWL_C1'],['Blue Dog Food Bowl','BOWL_D2'],['Gray Dog Food Bowl','BOWL_D1']]
 .map(([name,file])=>({name,path:new URL(`../../resources/petz/toys/${name}/sprites/${file}.spr`,import.meta.url)}));
const containerSprites=[
 ['Beef Treat Box','TBOX_B1','RestingA'],['Bone Treat Box','TBOX_O1','RestingA'],['Candy Hearts','TBOX_H1','RestingA'],
 ['Chicken Treat Box','TBOX_C1','RestingA'],['Cotton Candy Treat Box','TBOX_C2','RestingA'],['Fish Treat Box','TBOX_F1','RestingA'],
 ['Healthy Treat Box','TBOX_L1','RestingA'],['Olive Treat Dish','TBOX_O2','RestingA'],['Popcorn Treat Box','TBOX_P1','RestingA'],
 ['Bacon Treat Box','TBOX_B2','BaconTreatsBagstill'],['Spider Snacks Box','TBOX_S1','RestingAstill'],['Cheese','FOOD_C1','RestingA'],
].map(([name,file,sequence])=>({name,sequence,path:new URL(`../../resources/petz/toys/${name}/sprites/${file}.spr`,import.meta.url)}));
function restingSequences(bytes,names=['RestingA','RestingB','RestingC','RestingD','RestingE']){
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),count=data.getUint32(0,true),base=4+count*4,result=[];
 for(let i=0;i<count;i++){
  const start=base+data.getUint32(4+i*4,true),length=bytes[start],name=new TextDecoder().decode(bytes.subarray(start+1,start+1+length));
  if(!names.includes(name))continue;
  const header=start+1+(length?length+1:0),frames=data.getUint32(header+4,true),table=header+8,payload=table+24*frames+4;
  result.push({name,sprite:{field1c:frames,field18:bytes.subarray(table,table+24*frames),field8:bytes.subarray(payload,payload+data.getUint32(payload-4,true))}});
 }
 assert.deepEqual(result.map(row=>row.name).sort(),[...names].sort());return result;
}
function frameCoverage(sprite,frame){
 const table=new DataView(sprite.field18.buffer,sprite.field18.byteOffset,sprite.field18.byteLength),width=table.getUint16(frame*24+10,true),height=table.getUint16(frame*24+8,true),stride=(width+2)*3;
 const area={field0:0,field4:0,field8:width,fieldc:height},palette=new Uint8Array(1024).fill(128);
 const views={lock:surface=>surface,stride:()=>stride,origin:(_surface,out)=>Object.assign(out,{field0:0,field4:0}),
  rectangle:(_surface,out)=>Object.assign(out,{field0:0,field4:0,field8:width+2,fieldc:height+2}),bitDepth:()=>24,unlock:()=>{},palette:()=>palette};
 // Equal pixels over opposite backgrounds prove full opacity using the game's
 // own indexed, literal and blended sprite decoding rules.
 const dark=new Uint8Array(stride*(height+2)),light=new Uint8Array(dark.length).fill(255);
 for(const surface of[dark,light])assert.equal(blitNativeTextureSpritePixels(views,sprite,frame,surface,area,null),true);
 return {width,height,solid(x,y){
  if(x<0||x>=width||y<0||y>=height)return false;
  const at=(height+1-y)*stride+x*3;return dark[at]===light[at]&&dark[at+1]===light[at+1]&&dark[at+2]===light[at+2];
 }};
}
test('food bowl contacts follow opaque side edges through every nonempty resting frame and translated scale',{skip:!bowlSprites.every(row=>existsSync(row.path))&&'Converted food bowl sprites are absent.'},()=>{
 for(const {name,path}of bowlSprites){
  const f=fixture(),actor=f.make(name,false),s=actor.execution;f.rows([actor]);
  for(const {name:sequence,sprite}of restingSequences(new Uint8Array(readFileSync(path))))for(let frame=0;frame<sprite.field1c;frame++){
   s.field3c70=sequence.charCodeAt(sequence.length-1)-65;
   const image=frameCoverage(sprite,frame);
   for(const scale of[1,2]){
    const left=-175,top=210;Object.assign(s,{field140:left,field144:top,field148:left+image.width*scale,field14c:top+image.height*scale});
    const row=f.api.candidates(f.area)[0];assert.equal(row.kind,'plate');assert.equal(row.grips.length,4);
    for(const [index,point]of row.grips.entries()){
     const x=Math.round((point.x-left)/scale),y=Math.round((point.y-top)/scale),context=`${name} ${sequence} frame ${frame} contact ${index} scale ${scale}`;
     assert.ok(image.solid(x,y),`${context} touches an opaque bowl pixel`);
     assert.equal(image.solid(x+(index%2===0?-1:1),y),false,`${context} is on the outer side edge`);
    }
   }
  }
  f.api.dispose();
 }
});

test('food container and whole cheese contacts meet opaque resting edges at native and translated scale',{skip:!containerSprites.every(row=>existsSync(row.path))&&'Converted food container sprites are absent.'},()=>{
 for(const {name,path,sequence}of containerSprites){
  const f=fixture(),actor=name==='Cheese'?f.make(name,false):f.stocked(name).box,s=actor.execution;f.rows([actor]);
  for(const {sprite}of restingSequences(new Uint8Array(readFileSync(path)),[sequence]))for(let frame=0;frame<sprite.field1c;frame++){
   const image=frameCoverage(sprite,frame);
   for(const scale of[1,2]){
    const left=-175,top=210;Object.assign(s,{field140:left,field144:top,field148:left+image.width*scale,field14c:top+image.height*scale});
    const row=f.api.candidates(f.area)[0];assert.equal(row.kind,'plate');assert.equal(row.grips.length,4);
    for(const [index,point]of row.grips.entries()){
     const x=Math.round((point.x-left)/scale),y=Math.round((point.y-top)/scale),context=`${name} ${sequence} frame ${frame} contact ${index} scale ${scale}`;
     assert.ok(image.solid(x,y),`${context} touches an opaque food container pixel`);
     assert.equal(image.solid(x+(index%2===0?-1:1),y),false,`${context} is on the outer side edge`);
    }
   }
  }
  f.api.dispose();
 }
});
