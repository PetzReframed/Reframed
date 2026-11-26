import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeWildWestAreaTables,NATIVE_WILD_WEST_MODULE_SHA256,NATIVE_WILD_WEST_PUMP_BASE_BANDS,constrainNativeWildWestPumpToy} from '../../web/petz/native-wild-west-area-construction.js';
import {nativeWildWestPumpTables} from '../../web/petz/native-wild-west-pump.js';
import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeAlpoPhysics} from '../../web/petz/native-alpo-physics.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';

function fixture(rect=[50,580,70,600],speed=100,kind='pillow'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n),module={container:'Area/Wild West.env',sha256:NATIVE_WILD_WEST_MODULE_SHA256};
 const scene=createNativeAreaStorage(heap,alloc(0xcb0),'wildWest');scene.field0=nativeWildWestAreaTables(module).root;scene.field110=null;scene.field114=0;scene.flag8=1;
 const pump=createNativeActorStorage(heap,alloc(0x3c84),'alpo');pump.execution.field0=nativeWildWestPumpTables(module).pump.root;pump.execution.field3b64=scene;[pump.execution.field140,pump.execution.field144,pump.execution.field148,pump.execution.field14c]=[81,385,329,690];scene.fieldc88=pump;
 const surface=alloc(32),sv=createNativeHeapRecordViews(heap,surface);for(const o of[8,24,28])sv.pointers.add(o);const sm=sv.record(0,32);sm.field14=8;sm.field10=128;sm.fieldc=96;sm.field8=alloc(128*96);sm.field18=alloc(128*4);const horizons=new DataView(heap.bytes(sm.field18).buffer);for(let i=0;i<128;i++)horizons.setInt32(i*4,344,true);scene.fieldc28=surface;
 const actor=kind==='ball'?createNativeAdoptionBallConstruction(world).construct(alloc(0x3c7c),'star',NATIVE_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/Rubber Star Ball.toy')):createNativeActorStorage(heap,alloc(0x3c74),'alpo'),s=actor.execution;if(kind!=='ball')s.field0=nativeFamilyRoomToyTables(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/White Pillow.toy')).root;s.field3b64=scene;s.field3c38=null;s.field3c48=null;s.field367c=null;s.field3c10=1;s.flag3664=1;s.field3c18=alloc(80);s.field3c1c=5;
 [s.field140,s.field144,s.field148,s.field14c]=rect;const bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);data.setFloat64(0x3bd0,speed,true);data.setFloat64(0x3bd8,0,true);
 world.global66a820=scene;world.global66a338=null;world.global66ab54=null;world.global6658d0=alloc(0x3000);world.nextRandom=()=>0;world.getNativeAlpoPhysicsStackBytes=(_a,n)=>new Uint8Array(n);world.getNativeAlpoPhysicsAreaStackBytes=(_a,n)=>new Uint8Array(n);world.getNativeWildWestLifecycleStackBytes=(_a,n)=>new Uint8Array(n);world.getShlGlobals=()=>({field2ac:{field0:0,field4:0,field8:1024,fieldc:768},flag3f1:0});
 // Platform-facing virtuals are isolated; native motion, surface lookup, candidate
 // collection, references and final position commit all execute normally.
 const properties=new Map([[21,50]]);
 world.invokeNativeAlpoPhysicsVirtual=(a,_t,slot,...args)=>{assert.equal(a,actor);if(slot===0x28)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};if(slot===0x2c){[s.field140,s.field144,s.field148,s.field14c]=['field0','field4','field8','fieldc'].map(k=>args[0][k]);return;}if(slot===0x18c)return properties.get(args[0])??0;if(slot===0x1d4)return 0;if(slot===0x228)return {field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};if(slot===0x2a8)return;throw Error('unexpected physics virtual '+slot.toString(16));};
 return {heap,world,actor,s,scene,pump,data,properties,run:()=>createNativeAlpoPhysics(world).run(actor,0)};
}
test('Wild West pump collision: native rolling toy stops at the authored pump base instead of crossing it',()=>{const f=fixture();f.run();assert.ok(f.s.field148<=108,'right edge stops before the lower stones');assert.equal(f.data.getFloat64(0x3bd0,true),0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Wild West pump collision: native rolling toy behind the base ignores overlap of its upper graphic',()=>{const f=fixture([50,450,70,570]);f.run();assert.equal(f.s.field140,150);assert.equal(f.s.field14c,570);});
test('Wild West pump collision: bouncy ball reflects the contact normal using live native restitution and friction',()=>{
 const f=fixture([50,580,70,600],100,'ball');f.properties.set(26,90);f.properties.set(10,20);f.run();assert.ok(f.s.field148<=108);assert.ok(Math.abs(f.data.getFloat64(0x3bd0,true)-72)<1e-8,'100 speed × .8 native friction × .9 rebound');assert.ok(Math.cos(f.data.getFloat64(0x3bd8,true))<0,'ball rebounds left');const x=f.s.field140;f.run();assert.ok(f.s.field140<x,'next tick moves away from the base');
});
test('Wild West pump collision: nonball contact preserves tangential sliding and uses its own restitution',()=>{
 const f=fixture([50,580,70,600],Math.hypot(100,10));f.data.setFloat64(0x3bd8,Math.atan2(10,100),true);f.properties.set(26,25);f.properties.set(10,10);f.run();const speed=f.data.getFloat64(0x3bd0,true),angle=f.data.getFloat64(0x3bd8,true);assert.ok(Math.abs(Math.cos(angle)*speed+22.5)<1e-8);assert.ok(Math.abs(Math.sin(angle)*speed-9)<1e-8,'tangent retains normal rolling friction, not a hard stop');
});
test('Wild West pump collision: corner normals remain unit length and material scales native rebound',()=>{
 const corner=fixture([97,530,117,550],Math.hypot(100,100),'ball');corner.properties.set(26,90);corner.properties.set(10,10);corner.data.setFloat64(0x3bd8,Math.PI/4,true);
 const normal={},projected=box(197,630,217,650);assert.equal(constrainNativeWildWestPumpToy(corner.scene,corner.actor,box(97,530,117,550),projected,normal),true);assert.ok(Math.abs(Math.hypot(normal.x,normal.y)-1)<1e-12);assert.ok(normal.x<0&&normal.y<0);
 corner.run();const speed=corner.data.getFloat64(0x3bd0,true),angle=corner.data.getFloat64(0x3bd8,true);assert.ok(Math.abs(Math.cos(angle)*speed+81)<1e-8);assert.ok(Math.abs(Math.sin(angle)*speed+81)<1e-8);
 const softGround=fixture([50,580,70,600],100,'ball');softGround.properties.set(26,90);softGround.properties.set(10,20);softGround.heap.bytes(softGround.heap.readPointer(softGround.scene.fieldc28,8)).fill(1);softGround.run();assert.ok(Math.abs(softGround.data.getFloat64(0x3bd0,true)-36)<1e-8,'surface material .5 multiplies native .9 restitution after .8 friction');
});
test('Wild West pump collision: native falling toy stops on the base and clears projected falling momentum',()=>{
 const f=fixture([190,550,210,570],20);f.s.field3c10=0;f.data.setFloat64(0x3bd8,Math.PI/2,true);f.data.setFloat64(0x3bf0,100,true);f.data.setFloat64(0x3bf8,5,true);
 // Physical airborne position projects down to the lower room's pump base.
 for(const [offset,value]of[[0x3c00,307],[0x3c04,280],[0x3c08,327],[0x3c0c,300]])f.data.setInt32(offset,value,true);
 f.run();assert.ok(f.s.field14c<=585,'descending foot stops at the first occupied lower row');assert.equal(f.s.field3c10,1);for(const offset of[0x3bd0,0x3be0,0x3be8,0x3bf0,0x3bf8])assert.equal(f.data.getFloat64(offset,true),0);
 assert.deepEqual([0x3c00,0x3c04,0x3c08,0x3c0c].map(o=>f.data.getInt32(o,true)),[f.s.field140,f.s.field144,f.s.field148,f.s.field14c]);
 const settled=[f.s.field140,f.s.field144,f.s.field148,f.s.field14c];f.run();assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],settled,'next tick does not resume the fall');
});
test('Wild West pump collision: falling bouncy ball rebounds upward without discarding its native depth trajectory',()=>{
 const f=fixture([190,550,210,570],20,'ball');f.properties.set(26,90);f.s.field3c10=0;f.data.setFloat64(0x3bd8,Math.PI/2,true);f.data.setFloat64(0x3bf0,100,true);f.data.setFloat64(0x3bf8,5,true);
 for(const [offset,value]of[[0x3c00,307],[0x3c04,280],[0x3c08,327],[0x3c0c,300]])f.data.setInt32(offset,value,true);
 f.run();const bottom=f.s.field14c;assert.ok(bottom<=585);assert.equal(f.s.field3c10,0);assert.equal(f.data.getFloat64(0x3bf0,true),105);assert.equal(f.data.getFloat64(0x3bf8,true),-4.5);assert.ok(Math.sin(f.data.getFloat64(0x3bd8,true))<0);
 f.run();assert.ok(f.s.field14c<bottom,'next native update carries the rebounding ball away from the top');
});
const box=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
test('Wild West pump collision: swept base contact handles both sides, front and top without tunnelling',()=>{
 for(const [old,next,edge,limit]of[
  [[0,580,20,600],[400,580,420,600],'field8',108],
  [[400,580,420,600],[0,580,20,600],'field0',313],
  [[185,690,205,710],[185,500,205,520],'fieldc',690],
  [[150,530,170,550],[150,690,170,710],'fieldc',577],
 ]){const f=fixture(),a=box(...old),b=box(...next);assert.equal(constrainNativeWildWestPumpToy(f.scene,f.actor,a,b),true);assert.equal(b[edge],limit);}
});
test('Wild West pump collision: row boundaries remain solid, and transparent upper-left space remains open',()=>{
 for(const bottom of[586,594,602,610,618,626,634,642,650]){const f=fixture(),a=box(0,bottom-20,20,bottom),b=box(400,bottom-20,420,bottom);assert.equal(constrainNativeWildWestPumpToy(f.scene,f.actor,a,b),true,'row '+bottom);assert.ok(b.field8<150);}
 const f=fixture(),a=box(50,550,70,570),b=box(100,560,120,580);assert.equal(constrainNativeWildWestPumpToy(f.scene,f.actor,a,b),false,'empty upper-left corner is not a rectangle wall');
});
test('Wild West pump collision: held toys, supported toys, pets and other rooms keep their existing geometry',()=>{
 for(const setup of[f=>{f.s.field3c38=f.pump;},f=>{f.s.field3c10=2;},f=>{f.s.field0={address:0x5b7e28};},f=>{f.scene.field0={...f.scene.field0};},f=>{f.s.field3b64=null;},f=>{f.scene.fieldc88=null;}]){const f=fixture();setup(f);const a=box(0,580,20,600),b=box(400,580,420,600),before={...b};assert.equal(constrainNativeWildWestPumpToy(f.scene,f.actor,a,b),false);assert.deepEqual(b,before);}
});
test('Wild West pump collision: a release inside the union resolves once to an open boundary and follows translated pump geometry',()=>{
 const f=fixture(),a=box(150,590,170,610),b={...a};assert.equal(constrainNativeWildWestPumpToy(f.scene,f.actor,a,b),true);const next={...b};assert.equal(constrainNativeWildWestPumpToy(f.scene,f.actor,b,next),false);assert.deepEqual(next,b);
 f.pump.execution.field140+=300;f.pump.execution.field148+=300;f.pump.execution.field144-=100;f.pump.execution.field14c-=100;
 const start=box(300,480,320,500),end=box(700,480,720,500);assert.equal(constrainNativeWildWestPumpToy(f.scene,f.actor,start,end),true);assert.equal(end.field8,408);
});
test('every solid band is contained in the original lower pump artwork',{skip:!process.env.PETZ_GAME_DIR},()=>{
 const py=String.raw`import os,json,struct,hashlib
from pathlib import Path
from server.petz.assets import PeFile
p=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Wild West.env';b=PeFile(p).get('SPR','PUMP_X1');start=8;n=b[start];rec=start+n+10
l,t,_,_,h,w,off,raw,mode=struct.unpack_from('<hhhhHHIII',b,rec);pos=rec+28+off;end=pos+struct.unpack_from('<I',b,pos)[0];pos+=4;mask=[]
while pos<end:
 c=b[pos];pos+=1;count=(c&63) or 64;op=c>>6;mask.extend([bool(op)]*count)
 if op:pos+=count*3
print(json.dumps(dict(sha=hashlib.sha256(p.read_bytes()).hexdigest(),left=l,top=t,width=w,height=h,mode=mode,mask=mask)))`;
 const result=spawnSync('.venv/Scripts/python.exe',['-c',py],{encoding:'utf8',maxBuffer:1024*1024});assert.equal(result.status,0,result.stderr);const source=JSON.parse(result.stdout);assert.equal(source.sha,NATIVE_WILD_WEST_MODULE_SHA256);assert.equal(source.mode,3);assert.equal(source.mask.length,source.width*source.height);
 for(const [l,t,r,b]of NATIVE_WILD_WEST_PUMP_BASE_BANDS){assert.ok(t>=578);for(let y=t;y<b;y++)for(let x=l;x<r;x++)assert.equal(source.mask[(y-source.top)*source.width+x-source.left],true,`solid band must not occupy transparent artwork at ${x},${y}`);}
});
