import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenCabinet,nativeKitchenCabinetTables,isNativeKitchenCabinetTable,isNativeKitchenCabinetHostTable,NATIVE_KITCHEN_CABINET_TABLES} from '../../web/petz/native-kitchen-cabinet.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {NATIVE_KITCHEN_RESOURCE_INVENTORY} from '../../web/petz/native-kitchen-resource-inventory.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
// Sprite_Cabn 4df240..4e0811 as Kitchen.env 10002dd0 builds its cabinets.
// Initialization reads the original Kitchen_CabinetA filmstrip (DoorA, ToyzA,
// OpenA, ShutA) from the imported Kitchen.env.
const module=()=>({container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256});
const env=gameFile('Resource/Area/Kitchen.env');
const sprite=name=>{const r=NATIVE_KITCHEN_RESOURCE_INVENTORY[0].resources.find(x=>x.name===name);return new Uint8Array(env.buffer,env.byteOffset+r.offset,r.size);};
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),events=[],randoms=[];let draw=0;
 const world={...heap.hostServices,getNativeKitchenCabinetStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xcc),
  mapNativeLoadInfoId:n=>n,getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},nextRandom:()=>{const v=randoms.length?randoms.shift():draw++*4;return v;},
  findResource:(_m,name)=>({bytes:sprite('KITCHEN_CABINETA')}),sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  global6658d0:{},global66a810:{},global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:{empty:true}};
 const resourceModule={},shell={flag18:0,field38:'',field518:resourceModule,field528:[],field52c:0,field51c:[],field520:0,flag2da:0,flag2db:0,field2f8:0,field2fc:0,field514:0};
 Object.assign(world,{getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>({field24:7}),postMessageA:(...a)=>events.push(['post',...a]),
  initNativeKitchenCabinetAlpo4a6e00:(a,info,n)=>{events.push(['alpo',info.field0,n]);a.execution.field3694=info.field0;a.execution.field3696.set(new TextEncoder().encode('Kitchen_Cabinet A\0'));},
  loadNativeKitchenCabinetSounds:(a,p)=>events.push(['sounds',p]),addNativeKitchenCabinetAlpo4cdca0:a=>events.push(['add']),
  readNativeShellOption477e40:(_o,name,out,n,type,flag)=>{events.push(['read',new TextDecoder().decode(name).split('\0')[0],n,type,flag]);new DataView(out.buffer,out.byteOffset,4).setInt32(0,shell.saved??0,true);},
  writeNativeShellOption477ab0:(_o,name,src,n,type)=>events.push(['write',new TextDecoder().decode(name).split('\0')[0],new DataView(src.buffer,src.byteOffset,4).getInt32(0,true),n,type]),
  initNativeKitchenCabinetHost4c0790:(host,type,enabled,count)=>{events.push(['host',type,enabled,count]);host.flag109=enabled;host.flag8=1;host.field10c=type;host.field114=count;host.field110=world.allocateNativePetConstruction(count*4);heap.bytes(host.field110).fill(0);},
  loadNativeHostToyz4c15d0:()=>events.push(['load']),playNativeKitchenCabinetSound4a8c90:(a,out,id,...r)=>{events.push(['sound',id,...r]);return out;},
  notifyNativeKitchenCabinetEvent4cefd0:(...a)=>events.push(['event',...a])});
 initializeNativeFilmstripCache(world,heap);return{heap,world,events,shell,randoms};}
function built(f,saved=0){const raw=f.world.allocateNativePetConstruction(0x3cd4);f.heap.bytes(raw).fill(0);f.shell.saved=saved;const api=createNativeKitchenCabinet(f.world),actor=api.construct(raw,module());
 api.initialize(actor,5000,'Kitchen_Cabinet A',0,null,'\\Art\\Sprites\\Area\\Kitchen\\Kitchen_CabinetA.spr',3,3,'\\Art\\Sprites\\Area\\Kitchen\\Sounds_Area_Kitchen_Fridge.txt');return{api,actor,s:actor.execution,raw};}
const ints=(heap,p,o,n)=>{const b=heap.bytes(p),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:n},(_,i)=>d.getInt32(o+i*4,true));};

test('constructor publishes the EXE vbtables, empty pfvectors and the Kitchen tables',()=>{
 const f=fixture(),m=module(),raw=f.world.allocateNativePetConstruction(0x3cd4);f.heap.bytes(raw).fill(0xa5);const actor=createNativeKitchenCabinet(f.world).construct(raw,m),s=actor.execution,t=nativeKitchenCabinetTables(m);
 assert.equal(s.field0,t.root);assert.ok(isNativeKitchenCabinetTable(s.field0));assert.ok(isNativeKitchenCabinetTable(NATIVE_KITCHEN_CABINET_TABLES.root));assert.equal(isNativeKitchenCabinetTable({...t.root}),false);
 assert.ok(isNativeKitchenCabinetHostTable(s.field3430.field0));assert.equal(s.field364c.field0,t.member);assert.equal(s.field3cc8.field0,t.head);assert.equal(s.field3cc8.field4,s.field3cc8);
 assert.equal(s.field130.field4+0x130,0x3cc8);assert.equal(s.field3434.field4+0x3434,0x3cc8);
 assert.equal(s.field3cac,0);assert.equal(s.field3cb0,0);assert.equal(s.field3cb8,0);assert.notEqual(s.field3ca8,null);assert.notEqual(s.field3cb4,null);
 for(let o=0x3c80;o<=0x3ca0;o+=4)assert.equal(s['field'+o.toString(16)],0);for(const o of[0x3665,0x3667,0x3668,0x3669,0x366a])assert.equal(s['flag'+o.toString(16)],0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('InitCabn loads the original cabinet art, sizes its grid and reads the saved openness',()=>{
 const f=fixture();f.randoms.push(...[0,4,8,12,16,20,24,28,32].map(x=>x*1));const {s}=built(f,2);
 assert.equal(s.field3cc0,0);assert.equal(s.field3b6c,-50000);assert.equal(s.flag3b78,1);assert.equal(s.flag136,1);
 assert.deepEqual([s.field3c90,s.field3c94,s.field3c98],[3,3,9]);assert.ok(s.field3c9c>0&&s.field3ca0>0);
 assert.equal(s.field3cac,9);assert.equal(s.field3cb0,9);assert.equal(s.field3cb8,9);assert.equal(s.field3cbc,9);
 const offsets=ints(f.heap,s.field3cb4,0,18);for(let i=0;i<9;i++){assert.equal(offsets[i*2],((i*4)>>2)%6-3);assert.equal(offsets[i*2+1],-5);}
 // FixRects(1) placed the door, open and shut rects relative to the draw rect, and the cells inside ToyzA.
 const cells=ints(f.heap,s.field3ca8,0,36);assert.deepEqual(cells.slice(0,4),[s.field3c80,s.field3c84,s.field3c80+s.field3c9c,s.field3c84+s.field3ca0]);
 assert.deepEqual(cells.slice(32),[s.field3c80+2*s.field3c9c,s.field3c84+2*s.field3ca0,s.field3c80+3*s.field3c9c,s.field3c84+3*s.field3ca0]);
 assert.ok(s.field3c68>s.field3c60&&s.field3c78>s.field3c70);
 assert.deepEqual(f.events.find(e=>e[0]==='read'),['read',"Kitchen_Cabinet A 5000's Openness",4,3,0]);assert.deepEqual(f.events.find(e=>e[0]==='host'),['host',2,1,9]);
 assert.equal(s.flag353a,1);assert.deepEqual(f.events.filter(e=>['alpo','sounds','add','read','host','load'].includes(e[0])).map(e=>e[0]),['alpo','sounds','add','read','host','load']);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('RunClicks opens on the shut door and shuts on the open door, with events and foley',()=>{
 const f=fixture(),{api,actor,s}=built(f,0);f.world.runNativeKitchenCabinetBaseInput=()=>{};f.events.length=0;
 f.shell.flag2da=1;f.shell.field2f8=s.field3c60;f.shell.field2fc=s.field3c64;api.clicks(actor,()=>{});
 assert.equal(s.field353c,2);assert.equal(f.shell.field514,10);assert.ok(f.events.some(e=>e[0]==='post'&&e[2]===0x85d));assert.ok(f.events.some(e=>e[0]==='event'&&e[1]===0x11&&e[2]===actor));
 assert.ok(f.events.some(e=>e[0]==='sound'&&e[1]>=0&&e[1]<=3));f.events.length=0;
 f.shell.field2f8=s.field3c70;f.shell.field2fc=s.field3c74;api.clicks(actor,()=>{});assert.equal(s.field353c,0);assert.ok(f.events.some(e=>e[0]==='event'&&e[1]===0x12));assert.ok(f.events.some(e=>e[0]==='sound'&&e[1]>=4&&e[1]<=6));
 f.events.length=0;f.shell.flag2db=1;api.clicks(actor,()=>{});assert.equal(s.field353c,0);assert.equal(f.events.length,0);
 f.shell.flag2db=0;f.shell.field2f8=s.field3c60-1;api.clicks(actor,()=>{});assert.equal(f.events.length,0);
});

function toyFixture(f,kind,x,y){const toy={execution:{field0:{kind},flag1c8:0,flag365d:1,field3670:-1,field3674:-1,field3acc:0,field3430:{field0:{address:1}}},x,y};return toy;}
function childVirtuals(f,seen){f.world.invokeNativeKitchenCabinetChildVirtual=(toy,_t,slot,...a)=>{seen.push([toy,slot,...a]);const s=toy.execution;if(slot===0x68)return s.flag1c8;if(slot===0x20)return 1;if(slot===0x144)return s.flag365d;if(slot===0x210)return 0;if(slot===0x18c)return s.field3acc;if(slot===0x1a8)return 0;if(slot===0x34){a[0].field0=toy.x;a[0].field4=toy.y;return a[0];}if(slot===0x2cc||slot===0x2d4||slot===0x1cc)return;assert.fail('slot '+slot);};}

test('GetDropTest takes toys into an open cabinet\'s toy rect and otherwise defers to its Area host',()=>{
 const f=fixture(),{api,actor,s}=built(f,0),seen=[];childVirtuals(f,seen);const toy=toyFixture(f,'bowl',s.field3c80+1,s.field3c84+1);
 s.field3b64=null;assert.equal(api.dropTest(actor,toy),0);s.field353c=2;assert.equal(api.dropTest(actor,toy),2);
 toy.execution.flag365d=0;assert.equal(api.dropTest(actor,toy),0);toy.x=-5000;toy.y=-5000;assert.equal(api.dropTest(actor,toy),0);
});

test('MoveAlpoInside uses the nearest free cell, randomizes its offset and places the toy',()=>{
 const f=fixture(),{api,actor,s}=built(f,0),seen=[],moves=[];childVirtuals(f,seen);f.world.moveNativeAlpoToHost4cdf00=(m,a,host,slot)=>{moves.push([a,host,slot]);f.heap.writePointer(host.field110,slot*4,a);};
 const cells=ints(f.heap,s.field3ca8,0,36),center=i=>[Math.trunc((cells[i*4]+cells[i*4+2])/2),Math.trunc((cells[i*4+1]+cells[i*4+3])/2)];
 const toy=toyFixture(f,'bowl',...center(4)),cursor={cursor:true};s.flag3ca4=1;f.events.length=0;f.randoms.push(4,20);
 assert.equal(api.moveInside(s.field3430,toy,cursor),1);assert.deepEqual(moves,[[toy,s.field3430,4]]);assert.ok(f.events.some(e=>e[0]==='event'&&e[1]===1&&e[2]===toy&&e[3]===cursor));
 assert.ok(f.events.some(e=>e[0]==='sound'&&e[1]===7+((4>>2)%2)));assert.deepEqual(ints(f.heap,s.field3cb4,32,2),[((20>>2)%6)-3,-5]);
 const place=seen.find(e=>e[1]===0x2cc);assert.equal(place[2],1-3+5);assert.ok(seen.some(e=>e[1]===0x1cc));
 const second=toyFixture(f,'bowl',...center(4));assert.equal(api.moveInside(s.field3430,second,null),1);assert.notEqual(moves[1][2],4);
});

test('FixRects places stored toys by row depth and Draw paints an open cabinet\'s toys',()=>{
 const f=fixture(),{api,actor,s}=built(f,0),seen=[];childVirtuals(f,seen);const toy=toyFixture(f,'bowl',0,0);f.heap.writePointer(s.field3430.field110,7*4,toy);
 api.fixRects(actor,1);const place=seen.find(e=>e[1]===0x2cc&&e[0]===toy);assert.equal(place[2],2-3+5);assert.equal(place[3].field0,ints(f.heap,s.field3ca8,7*16,1)[0]);
 const draws=[];f.world.drawNativeKitchenCabinetAlpo4ac7e0=(...a)=>draws.push(a);seen.length=0;api.draw(actor,1,2,'port',0);assert.equal(draws.length,0);assert.equal(seen.length,0);
 s.field353c=2;api.draw(actor,1,2,'port',0);assert.equal(draws.length,1);assert.deepEqual(seen.filter(e=>e[1]===0x2d4).map(e=>[e[0],e[2]]),[[toy,'port']]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('RealFillOnce fills each original cabinet by index, mode and first-fill flag',()=>{
 const f=fixture(),{api,s}=built(f,0),calls=[];f.world.fillNativeKitchenCabinetToy4c09c0=(_h,name,sel,slot)=>calls.push([name,sel,slot]);
 const run=(index,mode,explicit)=>{calls.length=0;s.field3cc0=index;api.fillOnce(s.field3430,mode,explicit);return calls.map(c=>c[0]+'@'+c[2]);};
 assert.deepEqual(run(0,0,0),['Plate of Leftovers@4','Milk Bottle@0','Cheese@2']);assert.deepEqual(run(0,1,1),[]);assert.deepEqual(run(1,2,0),['Flea Spray Bottle@0']);
 assert.deepEqual(run(2,2,0),[]);assert.deepEqual(run(3,1,0),['Bone@1']);assert.deepEqual(run(4,2,0),['Fish Treat Box@2','Chicken Treat Box@1']);assert.deepEqual(run(4,0,1),['Fish Treat Box@2']);
});

test('deleting a cabinet saves its openness, frees both vectors and the allocation',()=>{
 const f=fixture(),{api,actor,s,raw}=built(f,0),destroyed=[];f.world.destroyNativeKitchenCabinetAlpo4a6bf0=a=>destroyed.push([a,a.execution.field0,a.execution.field3cb4,a.execution.field3ca8]);s.field353c=2;f.events.length=0;const rects=s.field3ca8,offsets=s.field3cb4;
 api.deleteActor(actor,1);assert.deepEqual(f.events.find(e=>e[0]==='write'),['write',"Kitchen_Cabinet A 5000's Openness",2,4,3]);assert.deepEqual(destroyed,[[actor,NATIVE_KITCHEN_CABINET_TABLES.root,null,null]]);
 for(const p of[rects,offsets,raw])assert.throws(()=>f.heap.bytes(p),/freed/);
});

test('shared dispatch reaches the cabinet bodies: drop test, delete, class ID, draw point and Host +14',async()=>{
 const {createNativeAlpoDropTargets}=await import('../../web/petz/native-alpo-drop-targets.js'),{createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js'),{createNativeGoalTargetTypes}=await import('../../web/petz/native-goal-target-types.js'),{isNativeAlpoDrawPointTable}=await import('../../web/petz/native-alpo-draw-point.js');
 const f=fixture(),{actor,s}=built(f,0),seen=[];childVirtuals(f,seen);const toy=toyFixture(f,'bowl',s.field3c80+1,s.field3c84+1);s.field353c=2;s.field3b64=null;
 assert.equal(createNativeAlpoDropTargets(f.world).invoke(actor,s.field0,0x1a4,toy),2);
 assert.equal(createNativeGoalTargetTypes(f.world).invoke(actor,s.field0,0x188),0xd1);assert.ok(isNativeAlpoDrawPointTable(s.field0));
 const destroyed=[];f.world.destroyNativeKitchenCabinetAlpo4a6bf0=a=>destroyed.push(a);createNativeActorDeletion(f.world).invoke(actor,s.field0,0,1);assert.deepEqual(destroyed,[actor]);
});


import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {gameFile} from './game-files.mjs';
test('cabinet tests a released actual suitcase through inherited center and admission byte',()=>{
 const f=fixture();Object.assign(f,built(f));const s=f.actor.execution,box=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));
 delete f.world.invokeNativeKitchenCabinetChildVirtual;
 Object.assign(s,{field140:0,field144:0,field148:200,field14c:200,field353c:2,field3b64:null});
 Object.assign(box.execution,{field140:20,field144:20,field148:80,field14c:80,flag365d:0});
 const before=f.heap.diagnostics();assert.equal(f.api.dropTest(f.actor,box),0);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('MoveAlpoInside captures child center before predicate callbacks enumerate cabinet contents',()=>{
 const f=fixture(),{api,s}=built(f,0),seen=[],moves=[];childVirtuals(f,seen);
 const cells=ints(f.heap,s.field3ca8,0,36),center=i=>[Math.trunc((cells[i*4]+cells[i*4+2])/2),Math.trunc((cells[i*4+1]+cells[i*4+3])/2)];
 const toy=toyFixture(f,'bowl',...center(4)),existing=toyFixture(f,'bowl',...center(8));f.heap.writePointer(s.field3430.field110,8*4,existing);
 const dispatch=f.world.invokeNativeKitchenCabinetChildVirtual;let enumerated=false;
 f.world.invokeNativeKitchenCabinetChildVirtual=(a,t,slot,...args)=>{if(a===existing&&slot===0x68){enumerated=true;[toy.x,toy.y]=center(0);}return dispatch(a,t,slot,...args);};
 f.world.moveNativeAlpoToHost4cdf00=(_m,_a,_h,slot)=>moves.push(slot);
 assert.equal(api.moveInside(s.field3430,toy,0),1);assert.equal(enumerated,true);assert.deepEqual(moves,[4]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

// "ShelfSprite::MoveAlpoInside() - No available spot": a basket-like source (+240) makes the refused toy
// SpurtFromShelf4a9950 out (+1f0, ordinal 6351 in every toy module). The toy's vtable is read before rand.
test('a full cabinet spurts a refused real toy through the shared SpurtFromShelf body',()=>{
 const f=fixture(),{api,s}=built(f,0),seen=[],physics=[];childVirtuals(f,seen);for(let i=0;i<s.field3c98;i++)f.heap.writePointer(s.field3430.field110,i*4,toyFixture(f,'bowl',0,0));
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Gold Hoop.toy'),hoop=createNativeAdoptionBallConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),'hoop',module),root=hoop.execution.field0;
 Object.assign(hoop,{x:0,y:0});hoop.execution.field3670=-1;hoop.execution.field3674=-1;
 const basket={execution:{field0:Object.freeze({address:0x5abcd0})}};
 f.world.invokeNativeKitchenCabinetPhysics=(a,captured,slot,arg)=>{const b=f.heap.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.byteLength);physics.push([a,captured,slot,arg,d.getFloat64(0x3bd0,true),d.getFloat64(0x3bd8,true)]);};
 f.randoms.push(1020);assert.equal(api.moveInside(s.field3430,hoop,basket),0);
 assert.deepEqual(physics,[[hoop,root,0x2c0,1,30,127]]);assert.equal(seen.some(e=>e[1]===0x1f0),false);assert.equal(f.heap.stackDiagnostics().frames,0);
});

// MoveAlpoInside 4dfc00 ends with the placed toy's +1cc. The fill toys import the RET 4098f0, but
// Sprite_Bask (Wicker Basket, Nest Bed) has PutStuffInShelf 493560 there: with its Host on (+8) it
// lists its own children (GetHostList 4c0c90, Match, flags 0) and moves each into the Case or the Area.
// A basket is caseable (Sprite_Bask 4931e0 sets +365d) and holds no pet here, so an open cabinet
// takes it (GetDropTest 4dfa90 answers 2). The cabinet's own strip stands in for the basket's AwayA.
test('a basket placed in a cabinet cell runs its +1cc PutStuffInShelf 493560 on its own children',async()=>{
 const [{nativeFamilyRoomToyTables},{NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY},{createNativeActorStorage}]=await Promise.all([import('../../web/petz/native-family-room-toy-construction.js'),import('../../web/petz/native-family-room-toy-resource-inventory.js'),import('../../web/petz/native-actor-storage.js')]);
 const f=fixture(),{api,actor,s}=built(f,0),moves=[],listed=[];s.field353c=2;
 f.world.moveNativeAlpoToHost4cdf00=(_m,a,host,slot)=>{moves.push(slot);f.heap.writePointer(host.field110,slot*4,a);};
 f.world.getNativeSpriteBaskStackBytes=(_a,n)=>new Uint8Array(n);f.world.enumerateNativeSpriteBaskChildren4c0c90=(host,_v,_p,flags)=>listed.push([host,flags]);
 f.world.invokeNativeToyCasePlacementVirtual=()=>{};
 const cells=ints(f.heap,s.field3ca8,0,36);
 for(const container of['Toyz/Wicker Basket.toy','Toyz/Nest Bed.toy']){
  const row=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container===container),basket=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c84),'alpo'),b=basket.execution;
  Object.assign(b,{field0:nativeFamilyRoomToyTables({container,sha256:row.sha256}).root,flag365d:1,field3670:-1,field3674:-1,field3c60:s.field3c24});b.field3430.flag8=1;b.field3430.field114=0;
  const d=new DataView(f.heap.bytes(basket).buffer,f.heap.bytes(basket).byteOffset,0x150);[cells[16],cells[17],cells[18],cells[19]].forEach((v,i)=>d.setInt32(0x140+i*4,v,true));
  assert.equal(api.dropTest(actor,basket),2,container);
  assert.equal(api.moveInside(s.field3430,basket,null),1,container);
  assert.deepEqual(listed.at(-1),[b.field3430,0],container);
 }
 assert.equal(moves.length,2);assert.equal(listed.length,2);assert.equal(f.heap.stackDiagnostics().frames,0);
});
