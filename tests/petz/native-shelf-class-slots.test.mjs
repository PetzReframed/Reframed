import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseGeometry} from '../../web/petz/native-case-geometry.js';
import {createNativeCircusWagonShelves} from '../../web/petz/native-circus-wagon-shelves.js';
import {initializeNativeFilmstripCache,createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {NATIVE_SURPRISE_CONTAINER} from '../../web/petz/native-surprise.js';
import {gameFile} from './game-files.mjs';
// The Case FixRects 4e26c0 and the Circus Wagon shelves (Circus.env MoveAlpoInside
// 100018f0, FixRects 10001e30, Draw 10002040) ask a stored toy's +1a8, +1cc, +2cc
// and +2d4 and a stacking toy's Host +14 through its vtables (call [eax+slot]),
// like the Kitchen cabinet. The class bodies are the cabinet's audit
// (tests/petz/test_native_kitchen_cabinet_children.py): +2cc Sprite_PCan 49eee0 (AwayB
// while it holds no brush), Sprite_Pres 4a1980 (AwayB when open), Catnip Plant
// 10001370 (Away A..F by growth +3c70); +1a8 GetMoreRoom of the Paint Can 49e300
// (true while empty); +1cc of the Xmas Tree 10002ce0 (puts its ornaments away).
// Before the fix the Case and the Wagon sent +2cc to ToySprite 4ebbe0 (AwayA),
// and the Wagon answered +1a8 false and +1cc RET for these classes.
const WAGON={container:'Area/Circus.env',sha256:'3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768'};
const row=c=>inventory.find(r=>r.container===c),resources={};
for(const[container,names]of[[NATIVE_SURPRISE_CONTAINER,['PRES_W1_AWAY']],['Toyz/Paint Can.toy',['PCAN_X1_AWAY','PBRU_X1_AWAY']],['Toyz/Catnip Plant.toy',['BOWL_N1_AWAY']],['Toyz/Xmas Tree.toy',['XMAS_T1_AWAY']]]){const bytes=gameFile(`Resource/${container}`);for(const name of names){const r=row(container).resources.find(x=>x.name===name);resources[name]=new Uint8Array(bytes.buffer,bytes.byteOffset+r.offset,r.size);}}
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0)}),moves=[],shell={flag18:0,field38:'',field518:{},field528:[],field52c:0,field51c:[],field520:0,flag2d:1,field2f8:-1,field2fc:-1};
 const world={...heap.hostServices,getNativeCircusWagonStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xcc),
  mapNativeLoadInfoId:n=>n,getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},nextRandom:()=>0,getShlGlobals:()=>shell,
  findResource:(_m,name)=>{const key=String(name).toUpperCase().replace(/^.*\\/,'').replace(/\.SPR$/,'');return resources[key]?{bytes:resources[key]}:null;},sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  global6658d0:{},global66a810:{field4c:null,field50:0},global66a088:{fieldc:null},global66a098:{fieldc:null},global66acf8:{empty:true},global66a094:null,
  initializeNativeCircusWagonAlpo:(a,i)=>{a.execution.field3694=i.field0;},registerNativeCircusWagon(){},loadNativeCircusWagonChildren(){},moveNativeCircusWagonHere(){},
  initializeNativeCircusWagonHost(h,type,enabled,count){h.flag8=1;h.flag109=enabled;h.field10c=type;h.field114=count;h.field110=world.allocateNativePetConstruction(count*4);heap.bytes(h.field110).fill(0);},
  moveNativeCircusWagonChild:(_m,a,h,index)=>{moves.push(['cell',a,index]);heap.writePointer(h.field110,index*4,a);a.execution.field3b64=h;},
  moveNativePaintCanChild:(can,child,from)=>{moves.push(['can',can,child,from]);return 1;},
  invokeNativeToyCasePlacementVirtual:(toy,_t,slot,rect)=>{if(slot===0x2c)moves.push(['rect',toy,[rect.field0,rect.field4,rect.field8,rect.fieldc]]);}};
 for(const n of['Surprise','PaintLifecycle','PaintModule','PaintCan','PaintBrush','CatnipPlant','XmasTree'])world['getNative'+n+'StackBytes']=(_a,k)=>new Uint8Array(k).fill(0xa5);
 initializeNativeFilmstripCache(world,heap);
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430)),films=createNativeFilmstripLoading(world);
 const make=(container,selector,adjective,away)=>{heap.bytes(info).fill(0);info.field308=selector;const a=factory.getSprite(row(container),info,null),s=a.execution;s.field3acc=adjective;s.field3b64=null;
  const strip=films.construct(world.allocateNativePetConstruction(0x150),null);films.load(strip,`\\Art\\Sprites\\Toyz\\${away}.spr`);s.field3c60=strip;Object.assign(s,{field140:800,field144:190,field148:820,field14c:210});return a;};
 const wagon=()=>{const api=createNativeCircusWagonShelves(world),actor=api.construct(world.allocateNativePetConstruction(0x3cac),WAGON);api.initialize(actor,3000,{field0:682,field4:130,field8:898,fieldc:230},'Circus_Shelves A',null,4,2);return{api,actor,s:actor.execution,host:actor.execution.field3430};};
 return{heap,world,moves,wagon,
  present:()=>make(NATIVE_SURPRISE_CONTAINER,0,24,'PRES_W1_AWAY'),can:()=>make('Toyz/Paint Can.toy',0,20,'PCAN_X1_AWAY'),brush:()=>make('Toyz/Paint Can.toy',1,19,'PBRU_X1_AWAY'),
  catnip:()=>make('Toyz/Catnip Plant.toy',0,0,'BOWL_N1_AWAY'),tree:()=>make('Toyz/Xmas Tree.toy',0,0,'XMAS_T1_AWAY')};
}
const find=(f,toy,name)=>createNativeFilmstripFrames(f.world).find(toy.execution.field3c60,name);

test('the Case FixRects places a Paint Can, an open Surprise and a grown Catnip Plant with their own +2cc bodies',()=>{
 const f=fixture(),geometry=createNativeCaseGeometry(f.world),can=f.can(),present=f.present(),catnip=f.catnip();
 present.execution.field3430.field10c=1;catnip.execution.field3c70=2; //open present; catnip growth row C
 const cell={field0:100,field4:200,field8:140,fieldc:240},point={field0:1,field4:-5};
 for(const[toy,name]of[[can,'AwayB'],[present,'AwayB'],[catnip,'AwayC']]){
  f.moves.length=0;geometry.invoke(toy,toy.execution.field0,0x2cc,4,cell,point);
  assert.equal(toy.execution.field3c60.field112,(find(f,toy,name)+4)<<16>>16,name);
  assert.notEqual(find(f,toy,name),find(f,toy,'AwayA'));
  // ToySprite 4ebc20 places that frame centred on the cell, bottom on the cell plus the point, inside the cell's sides.
  const r=createNativeFilmstripFrames(f.world).rectangle(toy.execution.field3c60,{},toy.execution.field3c60.field112),w=r.field8-r.field0,h=r.fieldc-r.field4,[placed]=f.moves.filter(m=>m[0]==='rect');
  assert.deepEqual([placed[2][2]-placed[2][0],placed[2][3]-placed[2][1],placed[2][3]],[w,h,cell.fieldc+point.field4]);
 }
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('the Circus Wagon shelves FixRects shows each stored class by its own away body',()=>{
 const f=fixture(),w=f.wagon(),can=f.can(),present=f.present(),catnip=f.catnip();
 present.execution.field3430.field10c=1;catnip.execution.field3c70=1;
 for(const[i,toy]of[[0,can],[5,present],[6,catnip]]){f.heap.writePointer(w.host.field110,i*4,toy);toy.execution.field3b64=w.host;}
 w.api.fixRects(w.actor,1);
 // depth: column-major cell index / columns - rows + 5 (four columns, two rows)
 for(const[i,toy,name]of[[0,can,'AwayB'],[5,present,'AwayB'],[6,catnip,'AwayB']])assert.equal(toy.execution.field3c60.field112,(find(f,toy,name)+Math.trunc(i/4)-2+5)<<16>>16,name);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a Paint Brush put on the Wagon shelves goes into a stored empty Paint Can (its +1a8 49e300 and Host +14 49e950)',()=>{
 const f=fixture(),w=f.wagon(),can=f.can(),brush=f.brush();
 f.heap.writePointer(w.host.field110,0,can);can.execution.field3b64=w.host;
 assert.equal(brush.execution.field3670,20);
 assert.equal(w.api.moveInside(w.host,brush,null),1);
 assert.deepEqual(f.moves.filter(m=>m[0]!=='rect').map(m=>m.slice(0,4)),[['can',can,brush,0]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('an Xmas Tree put on the Wagon shelves runs its own +1cc and puts its ornaments away',()=>{
 const f=fixture(),w=f.wagon(),tree=f.tree(),s=tree.execution;
 assert.deepEqual([s.flag3c74,s.flag3c75],[0,0]);
 assert.equal(w.api.moveInside(w.host,tree,null),1);
 assert.deepEqual([s.flag3c74,s.flag3c75],[1,1]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
