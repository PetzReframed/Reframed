import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeSpriteLoading} from '../../web/petz/native-sprite-loading.js';
import {createNativeFilmstripColorRemap} from '../../web/petz/native-filmstrip-color-remap.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeFilmstripCacheDestruction} from '../../web/petz/native-filmstrip-cache-destruction.js';
import {createNativeTextureSprite} from '../../web/petz/native-texture-sprite.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeSpriteColorRemapStackBytes:n=>new Uint8Array(n),getNativeFilmstripCacheDestructionStackBytes:n=>new Uint8Array(n)};
 const allocate=world.allocateNativePetConstruction,loading=createNativeSpriteLoading(world),cache=initializeNativeFilmstripCache(world,heap),bitmaps=createNativeTextureBitmap(world);
 function sprite(name){
  const s=loading.construct(allocate(40));s.field0=8;
  world.freeNativePetConstruction(s.field18);s.field18=allocate(24);s.field1c=s.field20=1;
  const row=heap.bytes(s.field18),descriptor=new DataView(row.buffer,row.byteOffset,row.length);descriptor.setUint32(20,1,true);descriptor.setUint16(8,1,true);descriptor.setUint16(10,7,true);
  const encoded=Uint8Array.from([12,0,0,0,4,29,30,39,40,0x82,1,35]);
  s.field8=allocate(encoded.length);s.field4=encoded.length;heap.bytes(s.field8).set(encoded);
  const label=new TextEncoder().encode(name+'\0');s.field10=allocate(label.length);heap.bytes(s.field10).set(label);
  return s;
 }
 const originals=[sprite('Resting'),sprite('Dropped')],views=createNativeHeapRecordViews(heap,allocate(0x90));views.pointers.add(0x84);
 const shared=views.record(0,0x90);shared.field0=3;shared.field84=heap.pointerWords(allocate(8));shared.field88=shared.field8c=2;
 originals.forEach((s,i)=>{s.field14=i;heap.writePointer(shared.field84,i*4,s);});
 world.freeNativePetConstruction(cache.field0);cache.field0=heap.pointerWords(allocate(4));cache.field4=cache.field8=1;cache.field0[0]=shared;
 const films=Array.from({length:3},()=>{const film=bitmaps.construct(allocate(0x150),null);film.fieldc=1;film.field148=shared;return film;});
 const children=film=>Array.from({length:film.field148.field88},(_,i)=>heap.readPointer(film.field148.field84,i*4));
 const pixels=film=>children(film).map(s=>[...heap.bytes(s.field8)]),baseline=heap.diagnostics().heapAllocations,retired=new Set();
 const destroy=film=>{bitmaps.destroy(film,1);retired.add(film);};
 return{heap,world,cache,bitmaps,shared,originals,films,children,pixels,baseline,destroy,remap:createNativeFilmstripColorRemap(world),close(){for(const film of films)if(!retired.has(film))destroy(film);createNativeFilmstripCacheDestruction(world).destroy(cache);assert.equal(heap.diagnostics().heapAllocations,0);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});}};
}

const remapped=base=>[12,0,0,0,4,29,base,base+9,40,0x82,1,base+5];

test('recolored frames retain drawable selection and indexed pixels after repeated choices and owner destruction',()=>{
 const f=fixture(),[first,second,untouched]=f.films,surface={},pixels=new Uint8Array(48),palette=new Uint8Array(1024);
 for(let i=0;i<256;i++)palette.set([i,(i+1)&255,(i+2)&255,0],i*4);
 Object.assign(f.world,{nativeTextureSpritePalette:{},castNativeTextureSpriteSurface:value=>value,getNativeTextureSpritePaletteEntries:()=>0});
 const views={lock:()=>pixels,stride:()=>24,origin:(_surface,out)=>Object.assign(out,{field0:0,field4:0}),rectangle:(_surface,out)=>Object.assign(out,{field0:0,field4:0,field8:8,fieldc:2}),bitDepth:()=>24,unlock(){},palette:()=>palette};
 const sprites=createNativeTextureSprite(f.world,views),area={field0:0,field4:0,field8:7,fieldc:1},point={field0:0,field4:0};
 function draw(film,base){
  for(let frame=0;frame<2;frame++){
   pixels.fill(9);const bounds={},selected=sprites.bounds(film.field148,bounds,frame);
   assert.deepEqual(selected,{index:frame,frame:0});assert.deepEqual(bounds,area);
   sprites.drawClipped(film,frame,surface,area,point,film.field148,selected);
   const expected=new Uint8Array(48).fill(9);
   for(const [x,index]of [[0,29],[1,base],[2,base+9],[3,40],[6,base+5]])expected.set([index,index+1,index+2],24+x*3);
   assert.deepEqual(pixels,expected,`frame ${frame}, palette band ${base}`);
  }
 }
 try{
  draw(untouched,30);
  f.remap.isolatedRemap(first,30,180,10);draw(first,180);draw(untouched,30);
  f.remap.isolatedRemap(first,30,70,10);draw(first,70);
  f.remap.isolatedRemap(second,30,140,10);f.destroy(first);draw(second,140);draw(untouched,30);
 }finally{f.close();}
});

test('RGB paint follows accepted indexed literals through clipping and switches back to ordinary palette colors',()=>{
 const f=fixture(),[first,second,untouched]=f.films,pixels=new Uint8Array(48),palette=new Uint8Array(1024);
 for(let i=0;i<256;i++)palette.set([i,i+1,i+2,0],i*4);
 const views={lock:()=>pixels,stride:()=>24,origin:(_s,out)=>Object.assign(out,{field0:0,field4:0}),rectangle:(_s,out)=>Object.assign(out,{field0:0,field4:0,field8:8,fieldc:2}),bitDepth:()=>24,unlock(){},palette:()=>palette};
 const sprites=createNativeTextureSprite(f.world,views);
 function draw(film,left=0){
  pixels.fill(9);
  sprites.blit(f.children(film)[0],0,{}, {field0:0,field4:0,field8:7-left,fieldc:1},{field0:left,field4:0},true);
  return [...pixels.slice(24,24+(7-left)*3)];
 }
 try{
  // The first two pixels share the same palette index, but only the second is paintable.
  f.heap.bytes(f.originals[0].field8).set([32,32],5);
  f.remap.toyColor(first,30,2);assert.equal(first.field148,f.shared);
  f.remap.toyColor(first,30,0x1123456,(_s,_frame,x)=>x>0);
  const expected=[32,33,34, 86,52,18, 26,16,5, 40,41,42, 9,9,9, 9,9,9, 60,36,13];
  assert.deepEqual(draw(first),expected);
  assert.deepEqual(draw(first,1),expected.slice(3));
  f.remap.toyColor(second,30,0x100ff80);
  assert.deepEqual(draw(second).slice(0,6),[128,255,0,128,255,0]);
  assert.deepEqual(draw(untouched).slice(0,6),[32,33,34,32,33,34]);
  assert.deepEqual(draw(first),expected);
  f.remap.toyColor(first,30,17);
  assert.deepEqual(draw(first).slice(0,6),[182,183,184,182,183,184]);
  assert.deepEqual(draw(second).slice(0,3),[128,255,0]);
 }finally{f.close();}
});

test('isolated recolors keep cached pixels and other film instances unchanged across repeated choices',()=>{
 const f=fixture(),[first,second,untouched]=f.films,original=f.pixels(untouched);
 f.remap.isolatedRemap(first,30,180,10);const firstPrivate=first.field148;
 assert.notEqual(firstPrivate,f.shared);assert.equal(f.shared.field0,3);
 assert.deepEqual(f.pixels(first),[remapped(180),remapped(180)]);
 assert.deepEqual(f.pixels(second),original);assert.deepEqual(f.pixels(untouched),original);
 for(const [i,sprite]of f.children(first).entries()){
  assert.notEqual(sprite,f.originals[i]);assert.notEqual(sprite.field8,f.originals[i].field8);assert.notEqual(sprite.field18,f.originals[i].field18);assert.notEqual(sprite.field10,f.originals[i].field10);
  assert.deepEqual(f.heap.bytes(sprite.field10),f.heap.bytes(f.originals[i].field10));
 }
 f.remap.isolatedRemap(second,30,160,10);assert.notEqual(second.field148,firstPrivate);
 f.remap.isolatedRemap(first,30,130,10);assert.equal(first.field148,firstPrivate);
 assert.deepEqual(f.pixels(first),[remapped(130),remapped(130)]);assert.deepEqual(f.pixels(second),[remapped(160),remapped(160)]);assert.deepEqual(f.pixels(untouched),original);
 const retired=f.children(first).map(s=>s.field8);f.bitmaps.reset(first);
 assert.equal(first.field148,null);assert.equal(f.shared.field0,2);
 for(const pixels of retired)assert.throws(()=>f.heap.bytes(pixels),/freed|retired|released/);
 assert.deepEqual(f.pixels(second),[remapped(160),remapped(160)]);assert.deepEqual(f.pixels(untouched),original);
 f.bitmaps.reset(second);assert.equal(f.shared.field0,1);assert.equal(f.heap.diagnostics().heapAllocations,f.baseline);
 assert.deepEqual(f.pixels(untouched),original);f.close();
});

test('a recolor mask uses frame-local coordinates across transparent runs and restores excluded pixels',()=>{
 const f=fixture(),film=f.films[0],seen=[];
 f.remap.isolatedRemap(film,30,180,10,(sprite,frame,x,y,pixel)=>{seen.push([sprite.field14,frame,x,y,pixel]);return x===6;});
 assert.deepEqual(seen,[[0,0,1,0,30],[0,0,2,0,39],[0,0,6,0,35],[1,0,1,0,30],[1,0,2,0,39],[1,0,6,0,35]]);
 for(const pixels of f.pixels(film))assert.deepEqual(pixels,[12,0,0,0,4,29,30,39,40,0x82,1,185]);
 f.remap.isolatedRemap(film,30,70,10,(_sprite,_frame,x)=>x===1);
 for(const pixels of f.pixels(film))assert.deepEqual(pixels,[12,0,0,0,4,29,70,39,40,0x82,1,35]);
 f.close();
});

test('destroying a privately recolored bitmap releases only its own clone and reference',()=>{
 const f=fixture(),[first,second,untouched]=f.films,original=f.pixels(untouched);
 f.remap.isolatedRemap(first,30,150,10);f.remap.isolatedRemap(second,30,180,10);
 const privateEntry=first.field148,privateSprites=f.children(first);
 f.destroy(first);
 assert.throws(()=>f.heap.bytes(first),/freed|retired|released/);assert.equal(f.shared.field0,2);assert.throws(()=>f.heap.bytes(privateEntry),/freed|retired|released/);
 for(const sprite of privateSprites)assert.throws(()=>f.heap.bytes(sprite),/freed|retired|released/);
 assert.deepEqual(f.pixels(second),[remapped(180),remapped(180)]);assert.deepEqual(f.pixels(untouched),original);
 f.close();
});

test('clone allocation failures retire every partial copy and leave the original shared strip selected',()=>{
 // Two named sprites require ten allocations before either remap backup exists.
 for(let failAt=1;failAt<=10;failAt++){
  const f=fixture(),film=f.films[0],original=f.pixels(film),allocate=f.world.allocateNativePetConstruction,error=Object.assign(Error('allocation'),{nativeCode:8});let calls=0;
  f.world.allocateNativePetConstruction=n=>{if(++calls===failAt)throw error;return allocate(n);};
  assert.throws(()=>f.remap.isolatedRemap(film,30,180,10),e=>e===error);
  assert.equal(film.field148,f.shared);assert.equal(f.shared.field0,3);assert.deepEqual(f.pixels(film),original);
  assert.equal(f.heap.diagnostics().heapAllocations,f.baseline);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
  f.world.allocateNativePetConstruction=allocate;f.close();
 }
});
