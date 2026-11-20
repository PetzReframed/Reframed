import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenCabinet,nativeKitchenCabinetChildBody} from '../../web/petz/native-kitchen-cabinet.js';
import {initializeNativeFilmstripCache,createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {NATIVE_KITCHEN_RESOURCE_INVENTORY} from '../../web/petz/native-kitchen-resource-inventory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyTables,nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_SURPRISE_CONTAINER,nativeSurpriseKind} from '../../web/petz/native-surprise.js';
import {gameFile} from './game-files.mjs';
// Owner report RF-1367A169 (worker, Kitchen): "Native Kitchen cabinet requires
// invokeUnknownNativeKitchenCabinetChildVirtual", from MoveAlpoInside 4dfc00
// asking the dropped toy's +1a8. Only four classes set the stacking keys
// (AlpoSprite 4a69a2 leaves -1): the Paint Brush +3670 20 (49d472), the Paint
// Can +3674 19 (49e2b0), the Surprise lid +3670 24 (4a0a09) and the present
// +3674 25 (4a0b93). A present or a can dropped into an open cabinet asked its
// own +1a8 (GetMoreRoom 4a0bd0 / 49e300), which the cabinet did not route.
// The real Kitchen_CabinetA, the real Surprise and Paint Can objects from their
// modules with their away art; +2e4 sets adjective 2 (can 20, brush 19,
// present 24, lid 25: Paint 10001xxx and Surprise 10002410/100022e0).
const env=gameFile('Resource/Area/Kitchen.env');
const resources={KITCHEN_CABINETA:(()=>{const r=NATIVE_KITCHEN_RESOURCE_INVENTORY[0].resources.find(x=>x.name==='KITCHEN_CABINETA');return new Uint8Array(env.buffer,env.byteOffset+r.offset,r.size);})()};
const row=c=>inventory.find(r=>r.container===c);
for(const[container,names]of[[NATIVE_SURPRISE_CONTAINER,['PRES_W1_AWAY','PRES_W2_AWAY']],['Toyz/Paint Can.toy',['PCAN_X1_AWAY','PBRU_X1_AWAY']]]){const bytes=gameFile(`Resource/${container}`);for(const name of names){const r=row(container).resources.find(x=>x.name===name);resources[name]=new Uint8Array(bytes.buffer,bytes.byteOffset+r.offset,r.size);}}
const ints=(heap,p,o,n)=>{const b=heap.bytes(p),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:n},(_,i)=>d.getInt32(o+i*4,true));};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0)}),moves=[],events=[];
 const shell={flag18:0,field38:'',field518:{},field528:[],field52c:0,field51c:[],field520:0,flag2d:1};
 const world={...heap.hostServices,getNativeKitchenCabinetStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xcc),
  mapNativeLoadInfoId:n=>n,getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},nextRandom:()=>0,getShlGlobals:()=>shell,
  findResource:(_m,name)=>{const key=String(name).toUpperCase().replace(/^.*\\/,'').replace(/\.SPR$/,'');return resources[key]?{bytes:resources[key]}:null;},sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  global6658d0:{},global66a810:{field4c:null,field50:0},global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:{empty:true},global66a094:null,
  initNativeKitchenCabinetAlpo4a6e00:(a,info)=>{a.execution.field3694=info.field0;},loadNativeKitchenCabinetSounds(){},addNativeKitchenCabinetAlpo4cdca0(){},
  readNativeShellOption477e40:(_o,_n,out)=>new DataView(out.buffer,out.byteOffset,4).setInt32(0,2,true),
  initNativeKitchenCabinetHost4c0790:(host,type,enabled,count)=>{host.flag109=enabled;host.flag8=1;host.field10c=type;host.field114=count;host.field110=world.allocateNativePetConstruction(count*4);heap.bytes(host.field110).fill(0);},
  loadNativeHostToyz4c15d0(){},playNativeKitchenCabinetSound4a8c90:(a,out,id)=>{events.push(['sound',id]);return out;},notifyNativeKitchenCabinetEvent4cefd0:(...a)=>events.push(['event',...a]),
  // Oberon::MoveAlpoToHost 4cdf00 into a cabinet cell, and the Paint Can's own placement of a child (49e950 tail).
  moveNativeAlpoToHost4cdf00:(_m,a,host,slot)=>{moves.push(['cell',a,slot]);heap.writePointer(host.field110,slot*4,a);a.execution.field3b64=host;},
  moveNativePaintCanChild:(can,child,from)=>{moves.push(['can',can,child,from]);return 1;},
  // The toys' +2c/+1ac after their away frame (ToySprite 4ebc20) are the placement's own concern here.
  invokeNativeToyCasePlacementVirtual:(toy,_t,slot,rect)=>{if(slot===0x2c)moves.push(['rect',toy,[rect.field0,rect.field4,rect.field8,rect.fieldc]]);}};
 for(const n of['Surprise','PaintLifecycle','PaintModule','PaintCan','PaintBrush'])world['getNative'+n+'StackBytes']=(_a,k)=>new Uint8Array(k).fill(0xa5);
 initializeNativeFilmstripCache(world,heap);
 const raw=world.allocateNativePetConstruction(0x3cd4),api=createNativeKitchenCabinet(world),cabinet=api.construct(raw,{container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256});
 api.initialize(cabinet,5000,'Kitchen_Cabinet A',0,null,'\\Art\\Sprites\\Area\\Kitchen\\Kitchen_CabinetA.spr',3,3,'\\x.txt');cabinet.execution.field353c=2;
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430)),films=createNativeFilmstripLoading(world);
 const make=(container,selector,adjective,away)=>{heap.bytes(info).fill(0);info.field308=selector;const a=factory.getSprite(row(container),info,null),s=a.execution;s.field3acc=adjective;s.field3b64=null;
  const strip=films.construct(world.allocateNativePetConstruction(0x150),null);films.load(strip,`\\Art\\Sprites\\Toyz\\${away}.spr`);s.field3c60=strip;return a;};
 const cells=ints(heap,cabinet.execution.field3ca8,0,36),center=i=>[(cells[i*4]+cells[i*4+2])>>1,(cells[i*4+1]+cells[i*4+3])>>1];
 const at=(toy,i)=>{const[x,y]=center(i),s=toy.execution;Object.assign(s,{field140:x-10,field144:y-10,field148:x+10,field14c:y+10});return toy;};
 const store=(toy,i)=>{heap.writePointer(cabinet.execution.field3430.field110,i*4,toy);toy.execution.field3b64=cabinet.execution.field3430;return toy;};
 const stored=()=>Array.from({length:9},(_,i)=>heap.readPointer(cabinet.execution.field3430.field110,i*4));
 return{heap,world,api,cabinet,host:cabinet.execution.field3430,moves,events,make,at,store,stored,
  present:()=>make(NATIVE_SURPRISE_CONTAINER,0,24,'PRES_W1_AWAY'),lid:()=>make(NATIVE_SURPRISE_CONTAINER,1,25,'PRES_W2_AWAY'),
  can:()=>make('Toyz/Paint Can.toy',0,20,'PCAN_X1_AWAY'),brush:()=>make('Toyz/Paint Can.toy',1,19,'PBRU_X1_AWAY')};
}
// The away frame a toy shows in a cell: its named group plus the row depth (row - rows + 5, 4e0140/4dfc00).
const frame=(f,toy,name,cell)=>(createNativeFilmstripFrames(f.world).find(toy.execution.field3c60,name)+Math.trunc(cell/3)-3+5)<<16>>16;

test('a closed Surprise present dropped into an open cabinet takes the nearest free cell with its own away frame',()=>{
 const f=fixture(),present=f.at(f.present(),4);
 assert.equal(present.execution.field3674,25);assert.equal(nativeSurpriseKind(present.execution.field0),'surprise');
 assert.equal(f.api.moveInside(f.host,present,null),1);
 assert.deepEqual(f.moves.filter(m=>m[0]==='cell').map(m=>[m[1],m[2]]),[[present,4]]);assert.equal(f.stored()[4],present);
 // Sprite_Pres +2cc 4a1980: a closed present (Host type 0) shows AwayA of its away film.
 assert.equal(present.execution.field3c60.field112,frame(f,present,'AwayA',4));
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('an empty Paint Can dropped into an open cabinet asks its own GetMoreRoom and shows AwayB',()=>{
 const f=fixture(),can=f.at(f.can(),2);
 assert.equal(can.execution.field3674,19);assert.equal(nativeFamilyRoomToyKind(can.execution.field0),'paintcan');
 assert.equal(f.api.moveInside(f.host,can,null),1);assert.equal(f.stored()[2],can);
 assert.equal(can.execution.field3c60.field112,frame(f,can,'AwayB',2)); //Sprite_PCan +2cc 49eee0: AwayB while it holds no brush
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a Paint Brush dropped on a cabinet holding an empty Paint Can goes into the can (its Host +14 49e950)',()=>{
 const f=fixture(),can=f.store(f.can(),0),brush=f.at(f.brush(),4);
 assert.equal(brush.execution.field3670,20);
 assert.equal(f.api.moveInside(f.host,brush,null),1);
 assert.deepEqual(f.moves.filter(m=>m[0]!=='rect').map(m=>m.slice(0,4)),[['can',can,brush,0]]);assert.equal(f.stored()[4],null);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a Paint Can dropped on a cabinet holding its brush takes the brush, then takes the brush\'s cell',()=>{
 const f=fixture(),brush=f.store(f.brush(),6),can=f.at(f.can(),0);
 assert.equal(f.api.moveInside(f.host,can,null),1);
 assert.deepEqual(f.moves.filter(m=>m[0]!=='rect').map(m=>m.slice(0,4)),[['can',can,brush,0],['cell',can,6]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a Surprise lid dropped on a cabinet holding a closed present takes a free cell (GetMoreRoom 4a0bd0 is false)',()=>{
 const f=fixture(),present=f.store(f.present(),0),lid=f.at(f.lid(),1);
 assert.equal(lid.execution.field3670,24);assert.equal(present.execution.field3430.field10c|0,0);
 assert.equal(f.api.moveInside(f.host,lid,null),1);assert.deepEqual(f.moves.filter(m=>m[0]==='cell').map(m=>[m[1],m[2]]),[[lid,1]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('FixRects places each stored class with its own away body',()=>{
 const f=fixture(),present=f.store(f.present(),0),can=f.store(f.can(),1),brush=f.store(f.brush(),2);
 f.api.fixRects(f.cabinet,1);
 assert.equal(present.execution.field3c60.field112,frame(f,present,'AwayA',0));assert.equal(can.execution.field3c60.field112,frame(f,can,'AwayB',1));assert.equal(brush.execution.field3c60.field112,frame(f,brush,'AwayA',2));
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

// The class bodies the cabinet routes, for every toy class the port builds from a Petz 5 module:
// the classes (module:AlpoSprite vtable rva) whose own +1a8/+1cc/+2cc/+2d4 the audit
// (tests/petz/test_native_kitchen_cabinet_children.py) lists; every other toy class inherits 4b2670,
// 4098f0, ToySprite 4ebbe0 and ToySprite 4ebd50. The Bacon Treat Box, Scarecrow Ragdoll and
// Unicorn +2cc copies are 4ebbe0 instruction for instruction.
const keys=(...a)=>new Set(a.flatMap(([c,...r])=>r.map(n=>`Toyz/${c}.toy:0x${n.toString(16)}`)));
const OWN={0x1a8:keys(['Beef Treat Box',0x3870],['Bone Treat Box',0x3870],['Candy Hearts',0x3870],['Chicken Treat Box',0x3870],['Fish Treat Box',0x3870],['Healthy Treat Box',0x3870],
  ['Bacon Treat Box',0x3880],['Cotton Candy Treat Box',0x3880],['Popcorn Treat Box',0x3880],['Spider Snacks Box',0x3880],['Olive Treat Dish',0x3888],['Carrot Seeds',0x3964],
  ['Carnation Seeds',0x38c0],['Daisy Seeds',0x38c0],['Rose Seeds',0x38c0],['Tulip Seeds',0x38c0],['Violet Seeds',0x38c0],['Coal Bag',0x48f0],['Marble Vase',0x34b0],
  ['Nest Bed',0x24fc],['Wicker Basket',0x24ac],['Paint Can',0x38cc],['Surprise',0x5038],['Xmas Light Box',0x5fec],['Xmas Ornament Box',0x4fd0]),
 0x1cc:keys(['Marble Vase',0x34b0],['Nest Bed',0x24fc],['Surprise',0x5038],['Wicker Basket',0x24ac],['Xmas Tree',0x4560]),
 0x2cc:keys(['Catnip Plant',0x24b4],['Enchanted Box',0x65a8],['Flowers',0x5980],['Haunted Box',0x696c],['Paint Can',0x38cc],['Surprise',0x5038]),
 0x2d4:keys(...['Blue','Brown','Green','Red','Yellow'].map(c=>[c+' Picture Frame',0x249c]))};
const INHERITED={0x1a8:0x4b2670,0x1cc:0x4098f0,0x2cc:0x4ebbe0,0x2d4:0x4ebd50};
test('every toy class built from a Petz 5 module answers the audited cabinet child bodies',async()=>{
 const [{existsSync},{nativePictureFrameTables,NATIVE_PICTURE_FRAME_MODULES},{nativeEnchantedBoxTables},{nativeSurpriseTables,NATIVE_SURPRISE_KINDS},{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}]=await Promise.all([import('node:fs'),import('../../web/petz/native-family-room-picture-frame.js'),import('../../web/petz/native-enchanted-box-construction.js'),import('../../web/petz/native-surprise.js'),import('../../web/petz/native-enchanted-box-resource-inventory.js')]);
 const game=process.env.PETZ_GAME_DIR,seen=new Set();let checked=0;
 for(const r of[...inventory,...NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY]){if(game&&!existsSync(`${game}/Resource/${r.container}`))continue; //the legacy Petz 3/4 candidates are outside the audit
  const tables=[];for(const get of[()=>nativeFamilyRoomToyTables(r).root,()=>nativeFamilyRoomToyTables(r,true).root,()=>nativePictureFrameTables(r).root,()=>nativeEnchantedBoxTables(r).root,...NATIVE_SURPRISE_KINDS.map(k=>()=>nativeSurpriseTables(r)[k].root)]){try{tables.push(get());}catch{}}
  for(const t of tables){const key=`${r.container}:0x${t.rva.toString(16)}`;if(seen.has(key))continue;seen.add(key);checked++;
   for(const slot of[0x1a8,0x1cc,0x2cc,0x2d4]){const body=nativeKitchenCabinetChildBody(t,slot),expected=OWN[slot].has(key)?(slot===0x2d4?0x4a0080:'own'):INHERITED[slot];assert.equal(body,expected,`${key} +${slot.toString(16)}`);}
  }}
 for(const slot of[0x1a8,0x1cc,0x2cc,0x2d4])for(const key of OWN[slot])assert.ok(seen.has(key),key);
 assert.ok(checked>=140,checked);
});

// The same drop by hand (a source, the cursor) into the fridge (cabinet A, drop-sound byte +3ca4 set
// by Kitchen 0x2dc): PlaySoundIndex 4a8c90 gets the 20-byte sound handle of MoveAlpoInside's own
// frame (4dff3f lea [esp+2c]). It must be frame storage the sound body can address (heap.bytes).
test('a toy put into the fridge by hand plays its drop sound into the frame\'s own sound handle',()=>{
 const f=fixture(),present=f.at(f.present(),5),handles=[];f.cabinet.execution.flag3ca4=1;
 f.world.playNativeKitchenCabinetSound4a8c90=(a,out,id,...rest)=>{handles.push([a,f.heap.bytes(out,0,20).length,id,...rest]);return out;};
 assert.equal(f.api.moveInside(f.host,present,{cursor:true}),1);
 assert.deepEqual(handles,[[f.cabinet,20,7,0,100,0,0]]);assert.ok(f.events.some(e=>e[0]==='event'&&e[1]===1&&e[2]===present));
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

// Found by the browser check: a Paint Brush released over a Paint Can on the floor. The can's
// GetDropTest (Sprite_PCan, its mouth rect +3c68) asks the dropped toy's +150, which every toy
// class keeps as AlpoSprite 4205e0 (byte +365f; only the brush sets it).
test('a Paint Can asks a dropped real brush its +150 through the shared toy route',async()=>{
 const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
 const f=fixture(),can=f.can(),brush=f.brush(),present=f.present(),v=createNativeToyUpdateVirtuals(f.world),s=can.execution;
 Object.assign(s,{field3c68:0,field3c6c:0,field3c70:100,field3c74:100});f.at(brush,0);Object.assign(brush.execution,{field140:10,field144:10,field148:30,field14c:30});Object.assign(present.execution,{field140:10,field144:10,field148:30,field14c:30});
 assert.equal(v(brush,brush.execution.field0,0x150),1);assert.equal(v(present,present.execution.field0,0x150),0);
 assert.equal(v(can,s.field0,0x1a4,brush),2);assert.equal(f.heap.stackDiagnostics().frames,0);
});

// Found by the browser check: a Coal Bag taken out of the cabinet. A container's Host +28/+2c ends in
// AlpoSprite 4a7e00, which calls the container's parent's +1ac FixRects(1); the Coal Bag module makes
// that call through the shared toy route, which must reach Sprite_Cabn FixRects 4e0140.
test('the shared toy route reaches the cabinet\'s FixRects for a stored container\'s parent call',async()=>{
 const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
 const f=fixture(),present=f.store(f.present(),3);present.execution.field3c60.field112=-1;
 createNativeToyUpdateVirtuals(f.world)(f.cabinet,f.cabinet.execution.field0,0x1ac,1);
 assert.equal(present.execution.field3c60.field112,frame(f,present,'AwayA',3));assert.equal(f.heap.stackDiagnostics().frames,0);
});
