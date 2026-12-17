import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_KITCHEN_MODULE_SHA256} from '../../web/petz/native-kitchen-construction.js';
import {createNativeKitchenCabinet} from '../../web/petz/native-kitchen-cabinet.js';
import {initializeNativeFilmstripCache,createNativeFilmstripLoading} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeTextureDrawing} from '../../web/petz/native-texture-drawing.js';
import {createNativeAlpoDrawPoint} from '../../web/petz/native-alpo-draw-point.js';
import {NATIVE_KITCHEN_RESOURCE_INVENTORY} from '../../web/petz/native-kitchen-resource-inventory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomPictureFrame} from '../../web/petz/native-family-room-picture-frame.js';
import {createNativePictureFrameBitmap} from '../../web/petz/native-picture-frame-bitmap.js';
import {wideDoorBounds,prepareWideKitchenDoor} from '../../web/petz/native-wide-kitchen-door.js';
import {wideKitchenDoor} from '../../web/petz/wide-room-geometry.js';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
// Original-game fix (petz/world/bugs/original/cabinet-item-drawn-over-the-open-door.md): Sprite_Cabn::Draw 4e05b0 paints the open
// cabinet's DoorA frame (interior and open door in one picture), then each
// stored toy's AwayA frame (ToySprite::DrawAwayFrameTo 4ebd50) over it, and the
// sprite blit 43a970 does not clip. Cabinet D's and E's ToyzA rectangles, and
// so their cells, reach under the slanted open door. A Candy Hearts box in D's
// lower-left cell was drawn over the door.
// Real Kitchen_CabinetD/E, Candy Hearts and Green Picture Frame AwayA art, the cabinet's
// own FixRects 4e0140 placement (MoreAwayFrameTo 4ebc20) and the real sprite
// blit draw into a bottom-up 24-bit XDrawPort. The door's pixels are found
// from the drawn cabinet frame alone: from the door's outer side, up to the
// transparent seam between the door and the interior.
const W=1024,H=400,NODE='Toyz/';
const resources={};
function add(folder,inventory,name){
 const entry=inventory.resources.find(x=>x.name===name);
 const bytes=readFileSync(new URL('../../resources/petz/'+folder+'/sprites/'+name+'.spr',import.meta.url));
 assert.equal(bytes.length,entry.size,name);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),entry.sha256,name);
 resources[name]=new Uint8Array(bytes);
}
for(const name of ['KITCHEN_CABINETA','KITCHEN_CABINETD','KITCHEN_CABINETE'])add('rooms/Kitchen',NATIVE_KITCHEN_RESOURCE_INVENTORY[0],name);
const TOYS={'Candy Hearts':'TBOX_H1_AWAY','Green Picture Frame':'PICT_D2_AWAY'},row=name=>NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container===NODE+name+'.toy');
for(const [name,away] of Object.entries(TOYS))add('toys/'+name,row(name),away);
const ints=(heap,p,o,n)=>{const b=heap.bytes(p),d=new DataView(b.buffer,b.byteOffset,b.length);return Array.from({length:n},(_,i)=>d.getInt32(o+i*4,true));};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),fills=[],shell={flag2d:1,flag18:0,field38:'',field518:{},field528:[],field52c:0,field51c:[],field520:0};
 const world={...heap.hostServices,getNativeKitchenCabinetStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeFilmstripStackBytes:n=>new Uint8Array(n).fill(0xcc),
  mapNativeLoadInfoId:n=>n,getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},nextRandom:()=>0,
  findResource:(_m,name)=>{const key=String(name).toUpperCase().replace(/^.*\\/,'').replace(/\.SPR$/,'');return resources[key]?{bytes:resources[key]}:null;},sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},
  global6658d0:{},global66a810:{field4c:null,field50:0},global66a094:null,global66a088:{fieldc:null},global66a098:{fieldc:null},getShlGlobals:()=>shell,getNativePictureFrameBitmapStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),
  initNativeKitchenCabinetAlpo4a6e00:(a,info)=>{a.execution.field3694=info.field0;},loadNativeKitchenCabinetSounds(){},addNativeKitchenCabinetAlpo4cdca0(){},
  readNativeShellOption477e40:(_o,_n,out)=>new DataView(out.buffer,out.byteOffset,4).setInt32(0,2,true),
  initNativeKitchenCabinetHost4c0790:(host,type,enabled,count)=>{host.flag109=enabled;host.flag8=1;host.field10c=type;host.field114=count;host.field110=world.allocateNativePetConstruction(count*4);heap.bytes(host.field110).fill(0);},
  loadNativeHostToyz4c15d0(){}};
 // AlpoSprite::Draw 4ac7e0 stands in as the same 435540 draw of the cabinet's current DoorA frame into its draw rect.
 world.drawNativeKitchenCabinetAlpo4ac7e0=(actor,_clip,_bounds,port)=>{const s=actor.execution,r=ints(heap,actor,0x140,4),rect={field0:r[0],field4:r[1],field8:r[2],fieldc:r[3]};createNativeTextureDrawing(world).draw(s.field3c24,(s.field3c24.field112<<16)>>16,port,rect,rect,0xfd);};
 world.invokeNativeToyCasePlacementVirtual=(toy,_t,slot,...a)=>slot===0x2c?createNativeAlpoDrawPoint(toy,world).setDrawRect(...a):undefined;
 const palette=Uint8Array.from({length:1024},(_,i)=>i%4===3?0:(i*37+11)&255);world.getNativeBitmapDibPalette=()=>palette;world.getPaletteEntries=()=>0;world.nativeTextureSpritePalette=palette;
 // Surface fill 43f230 is a GDI FillRect with the palette colour of the index; it paints 0x282828 here.
 world.fillNativeSurface43f230=(port,r,index)=>{fills.push([r.field0,r.field4,r.field8,r.fieldc,index]);const b=heap.bytes(heap.readPointer(port,0x94));for(let y=Math.max(r.field4,0);y<Math.min(r.fieldc,H);y++)for(let x=Math.max(r.field0,0);x<Math.min(r.field8,W);x++)b.set([0x28,0x28,0x28],(H-y-1)*W*3+x*3);};
 initializeNativeFilmstripCache(world,heap);return{heap,world,fills};}
function cabinet(f,letter,index){
 const raw=f.world.allocateNativePetConstruction(0x3cd4);f.heap.bytes(raw).fill(0);const api=createNativeKitchenCabinet(f.world),actor=api.construct(raw,{container:'Area/Kitchen.env',sha256:NATIVE_KITCHEN_MODULE_SHA256});
 api.initialize(actor,5000+index,`Kitchen_Cabinet ${letter}`,index,null,`\\Art\\Sprites\\Area\\Kitchen\\Kitchen_Cabinet${letter}.spr`,2,2,'\\x.txt');actor.execution.field353c=2;return{api,actor,s:actor.execution};}
// A picture frame is the real Sprite_Pict (0x402c) with a 20x14 picture at +3d7c: its +2d4 4a0080
// draws the away frame, fills a 33x25 rect centred on it with index 40 (the GDI fill stands in
// below) and scales the picture into that rect.
const PICTURE=0x995511;
function toy(f,name){
 const module={container:row(name).container,sha256:row(name).sha256};
 if(name.endsWith('Picture Frame')){const t=createNativeFamilyRoomPictureFrame(f.world).construct(f.world.allocateNativePetConstruction(0x402c),module),s=t.execution,pictures=createNativePictureFrameBitmap(f.world);
  pictures.createBitmap(s.field3d7c,20,14,24);const p=s.field3d7c.field11c.fieldc;for(let i=0;i<p.length;i+=3)p.set([PICTURE&255,PICTURE>>8&255,PICTURE>>16],i);
  const films=createNativeFilmstripLoading(f.world),strip=films.construct(f.world.allocateNativePetConstruction(0x150),null);films.load(strip,'\\Art\\Sprites\\Toyz\\'+TOYS[name]+'.spr');s.field3c60=strip;return t;}
 const t=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c84),'alpo'),s=t.execution;f.heap.bytes(t).fill(0);
 s.field0=nativeFamilyRoomToyTables(module).root;
 const films=createNativeFilmstripLoading(f.world),strip=films.construct(f.world.allocateNativePetConstruction(0x150),null);films.load(strip,'\\Art\\Sprites\\Toyz\\'+TOYS[name]+'.spr');s.field3c60=strip;return t;}
function surface(f){
 const port=f.world.allocateNativePetConstruction(0xac),v=createNativeHeapRecordViews(f.heap,port);f.heap.bytes(port).fill(0);v.pointers.add(0);v.pointers.add(0x94);const r=v.record(0,0xac);
 r.field0={address:0x5aa34c};r.field8=24;r.field14=W;r.field18=H;r.field1c=W*3;const pixels=f.world.allocateNativePetConstruction(W*H*3);f.heap.bytes(pixels).fill(0);r.field94=pixels;return{port,pixels:()=>f.heap.bytes(pixels)};}
const pixel=(bytes,x,y)=>{const at=(H-y-1)*W*3+x*3;return bytes[at]|bytes[at+1]<<8|bytes[at+2]<<16;};
// The toy enters a cell with a chosen horizontal cell offset; the cabinet's own FixRects places it, then Draw paints.
function scene(letter,index,cell,jitter,name){
 const f=fixture(),c=cabinet(f,letter,index),out=surface(f),box=name?toy(f,name):null;
 if(box){f.heap.writePointer(c.s.field3430.field110,cell*4,box);const o=f.heap.bytes(c.s.field3cb4);new DataView(o.buffer,o.byteOffset+cell*8,4).setInt32(0,jitter,true);c.api.fixRects(c.actor,1);}
 c.api.draw(c.actor,null,null,out.port,0);
 return{f,bytes:out.pixels(),rect:box?ints(f.heap,box,0x140,4):null,toyz:ints(f.heap,c.actor,0x3c80,4)};}
function doorPixels(empty,doorLeft,toyz){
 const door=[];for(let y=toyz[1];y<toyz[3];y++){
  let seen=false;for(let i=0;i<60;i++){const x=doorLeft?toyz[0]-30+i:toyz[2]+29-i,p=pixel(empty,x,y);if(p!==0)seen=true;else if(seen)break;if(seen)door.push([x,y]);}}
 return door;}
const CASES=[['Candy Hearts','lower-left cell of cabinet D','D',3,2,true],['Candy Hearts','upper-left cell of cabinet D','D',3,0,true],['Green Picture Frame','lower-right cell of cabinet E','E',4,3,false]];
for(const [name,label,letter,index,cell,doorLeft] of CASES){
 test(`a ${name} in the ${label} is drawn behind the open door, at every cell offset`,()=>{
  const covered=[],reached=[];
  for(const jitter of[-3,-2,-1,0,1,2]){ //MoveAlpoInside 4dfc00: rand()%6-3
   const empty=scene(letter,index,cell,jitter,null),full=scene(letter,index,cell,jitter,name);
   const door=doorPixels(empty.bytes,doorLeft,empty.toyz).filter(([x,y])=>x>=full.rect[0]&&x<full.rect[2]&&y>=full.rect[1]&&y<full.rect[3]);
   reached.push(door.length);covered.push(door.filter(([x,y])=>pixel(full.bytes,x,y)!==pixel(empty.bytes,x,y)).length);
   let shown=0;for(let y=full.rect[1];y<full.rect[3];y++)for(let x=full.rect[0];x<full.rect[2];x++)if(pixel(full.bytes,x,y)!==pixel(empty.bytes,x,y))shown++;
   assert.ok(shown>500,`the ${name} is still drawn inside the cabinet (${shown} pixels, offset ${jitter})`);
   if(name.endsWith('Picture Frame')){const r=full.rect,cx=Math.trunc((r[0]+r[2])/2),cy=Math.trunc((r[1]+r[3])/2),fill=[cx-16,cy-12,cx+17,cy+13,40];assert.deepEqual(full.f.fills,[fill]);
    let picture=0;for(let y=fill[1];y<fill[3];y++)for(let x=fill[0];x<fill[2];x++)if(pixel(full.bytes,x,y)===PICTURE)picture++;assert.ok(picture>300,`the picture is drawn into its rect (${picture} pixels)`);}
   assert.equal(full.f.heap.stackDiagnostics().frames,0);
  }
  assert.ok(reached.filter(n=>n>0).length>=3,`the ${name}'s rect reaches the door at most offsets (${reached})`);
  assert.deepEqual(covered,[0,0,0,0,0,0],'door pixels covered at cell offsets -3..2');
 });
}

// The stock picture is 261 x 366 over a 236-column DoorA, the restored one 236 x 397 over a 222-column DoorA.
for(const [key,width,height,left] of [['kitchen',261,366,25],['p4-kitchen',236,397,14]])test(`the wide open refrigerator replaces DoorA at cabinet depth and repaints a wing-only clip (${key})`,()=>{
 const f=fixture(),c=cabinet(f,'A',0),out=surface(f),rgba=new Uint8Array(width*height*4);
 const original={field0:0,field4:0,field8:width-left,fieldc:height};
 // The native client origin is offset on a wide surface. The opaque test pixels straddle world x=0.
 new DataView(f.heap.bytes(out.port).buffer,f.heap.bytes(out.port).byteOffset).setInt32(12,30,true);
 const offset=(4*width+left-1)*4;
 rgba.set([90,60,30,85, 0,0,0,255, 12,34,56,255],offset);
 const replacement=prepareWideKitchenDoor(rgba,wideKitchenDoor(key));
 f.world.wideKitchenDoorFor=actor=>actor===c.actor?replacement:null;
 const bounds=wideDoorBounds(f.world,c.actor,original),paper=0x151515;
 assert.deepEqual(bounds,{field0:-left,field4:0,field8:width-left,fieldc:height});
 assert.equal(original.field0,0);
 assert.equal(wideDoorBounds(f.world,{},original),original);
 out.pixels().fill(21);
 c.s.field353c=0;c.api.draw(c.actor,bounds,bounds,out.port,0);
 assert.equal(pixel(out.pixels(),30,4),paper);
 c.s.field353c=2;c.api.draw(c.actor,bounds,bounds,out.port,0);
 assert.equal(pixel(out.pixels(),29,4),0x2c2218);
 assert.equal(pixel(out.pixels(),30,4),0,'opaque black outline replaces the stock border');
 assert.equal(pixel(out.pixels(),31,4),0x0c2238);
 assert.equal(pixel(out.pixels(),32,4),paper,'transparent span reveals the backdrop');
 out.pixels().fill(21);
 const clip={field0:-1,field4:4,field8:0,fieldc:5};
 c.api.draw(c.actor,clip,bounds,out.port,0);
 assert.equal(pixel(out.pixels(),29,4),0x2c2218);
 assert.equal(pixel(out.pixels(),30,4),paper,'a nearer sprite outside the dirty region keeps its pixels');
});
