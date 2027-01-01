import {fillNativePaletteSpan,copyNativeTextureSpan,copyNativeTextureSpanAt,withNativeTransparentPalette,selectNativePartPalette} from '../../web/petz/native-palette-spans.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {PET_PALETTE_LIMITS,PetPaletteError,petPaletteName,readPetPaletteFile,createNativePetPalettes} from '../../web/petz/native-pet-palettes.js';
import {inspectCustomBreedFile} from '../../web/petz/custom-breed-file.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativeBallzLineDrawing} from '../../web/petz/native-ballz-line-drawing.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView} from '../../web/petz/native-lnz-clothing-construction.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {makeHexedBreed,recolourBallz,paletteBitmap} from './custom-breed-fixture.mjs';
import {gameFile,gameFilesAvailable} from './game-files.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url)),refusal=(run,code)=>assert.throws(run,error=>error instanceof PetPaletteError&&error.code===code,code);
const colours=Array.from({length:256},(_,i)=>[i,255-i,i*7&255]);

test('a palette file is an uncompressed 8-bit bitmap with all 256 colours; its table is read, its picture is not',()=>{
 const file=paletteBitmap(colours),table=readPetPaletteFile(file);
 assert.equal(table.length,1024);
 for(let i=0;i<256;i++)assert.deepEqual([...table.subarray(i*4,i*4+4)],[colours[i][2],colours[i][1],colours[i][0],0],String(i));
 // The fourth byte of an entry is never taken from the file, and the picture may be anything.
 const noisy=file.slice();for(let i=0;i<256;i++)noisy[54+i*4+3]=0xaa;noisy.fill(0xee,54+1024);assert.deepEqual(readPetPaletteFile(noisy),table);
 assert.deepEqual(readPetPaletteFile(paletteBitmap(colours,{width:960,height:40})),table);
 const edit=(offset,size,value)=>{const copy=file.slice(),view=new DataView(copy.buffer);if(size===2)view.setUint16(offset,value,true);else if(size===4)view.setUint32(offset,value,true);else copy[offset]=value;return copy;};
 refusal(()=>readPetPaletteFile('BM'),'palette-file');
 refusal(()=>readPetPaletteFile(file.slice(0,54+1023)),'palette-size');
 refusal(()=>readPetPaletteFile(new Uint8Array(PET_PALETTE_LIMITS.fileBytes+1)),'palette-size');
 refusal(()=>readPetPaletteFile(edit(0,1,0x50)),'palette-format');       //not BM
 refusal(()=>readPetPaletteFile(edit(14,4,124)),'palette-format');       //another header
 refusal(()=>readPetPaletteFile(edit(28,2,24)),'palette-format');        //24-bit: no colour table
 refusal(()=>readPetPaletteFile(edit(28,2,4)),'palette-format');         //16 colours
 refusal(()=>readPetPaletteFile(edit(30,4,1)),'palette-format');         //run-length encoded
 refusal(()=>readPetPaletteFile(edit(46,4,16)),'palette-colours');       //fewer than 256 colours
 refusal(()=>readPetPaletteFile(edit(10,4,54+512)),'palette-colours');   //the picture starts inside the table
 refusal(()=>readPetPaletteFile(edit(10,4,0x7fffffff)),'palette-colours');
 assert.equal(petPaletteName('Festive.bmp'),'Festive');assert.equal(petPaletteName('my palette.BMP'),'my palette');
 for(const name of ['Festive','Festive.png','..\\x.bmp','a:b.bmp',' x.bmp','x'.repeat(97)+'.bmp','fé.bmp',null])refusal(()=>petPaletteName(name),'palette-name');
});

test('the game palette of the original has the form a palette file must have',context=>{
 const path=`${root}/build/resources/petz/native-application`;if(!existsSync(path)){context.skip('Imported resources unavailable');return;}
 // \Art\palette.bmp, as the importer carries it (23 x 23, 256 colours).
 const header=Uint8Array.from(atob('Qk1eBgAAAAAAADYEAAAoAAAAFwAAABcAAAABAAgAAAAAACgCAAASCwAAEgsA'),c=>c.charCodeAt(0)),view=new DataView(header.buffer);
 assert.deepEqual([view.getUint32(10,true),view.getUint32(14,true),view.getUint16(28,true),view.getUint32(30,true)],[54+1024,40,8,0]);
});

test('one draw runs with the palette of its pet’s breed and the game palette is back afterwards',()=>{
 const game=new Uint8Array(1024).fill(1),world={global662cd8:game},stored=[],heap={registerStaticStorage:bytes=>{stored.push(bytes);return bytes;},bytes:(storage,offset,size)=>storage.subarray(offset,offset+size)};
 const palettes=createNativePetPalettes({world,heap}),first={},second={},plain={},pet=module=>({execution:{field0:{module,rva:1}}});
 palettes.assign(first,new Uint8Array(1024).fill(2));palettes.assign(second,new Uint8Array(1024).fill(3));
 assert.throws(()=>palettes.assign(first,new Uint8Array(100)),/1024-byte colour table/);
 const seen=[];
 assert.equal(palettes.around(pet(plain),()=>{seen.push(world.global662cd8[0]);return 'drawn';}),'drawn');
 palettes.around({},()=>seen.push(world.global662cd8[0]));palettes.around(null,()=>seen.push(world.global662cd8[0]));
 palettes.around(pet(first),()=>{
  seen.push(world.global662cd8[0]);
  palettes.around(pet(second),()=>seen.push(world.global662cd8[0]));   //a pet drawn inside another's draw (carried)
  palettes.around(pet(plain),()=>seen.push(world.global662cd8[0]));    //and one without a palette: the game's
  palettes.around(pet(first),()=>seen.push(world.global662cd8[0]));
  seen.push(world.global662cd8[0]);
 });
 assert.deepEqual(seen,[1,1,1,2,3,1,2,2]);assert.equal(world.global662cd8,game);
 assert.throws(()=>palettes.around(pet(second),()=>{throw Error('draw failed');}),/draw failed/);assert.equal(world.global662cd8,game);
 // A table the game changes in place (system colours) is still the game's.
 const other=new Uint8Array(1024).fill(9);world.global662cd8=other;palettes.around(pet(first),()=>palettes.around(pet(plain),()=>seen.push(world.global662cd8[0])));assert.equal(seen.at(-1),9);assert.equal(world.global662cd8,other);
});

test('the Ballz draw goes through the palettes only while a palette is in use',()=>{
 const calls=[],world={};
 const drawing=createNativeBallzDrawing(world);
 // Without world.nativePetPalettes the draw is the original coordinator: it asks for its receiver's storage first.
 assert.throws(()=>drawing.draw({},{},{},{},{}),/actual Ballz receiver/);
 world.nativePetPalettes={around(actor,draw){calls.push(actor);return draw();}};
 const actor={};assert.throws(()=>drawing.draw(actor,{},{},{},{}),/actual Ballz receiver/);assert.deepEqual(calls,[actor]);
 assert.equal(drawing.hostServices.drawNativeBallz459140,drawing.draw);
});

test('a breed file names its palette in its adult definition',context=>{
 if(!gameFilesAvailable){context.skip('Imported resources unavailable');return;}
 const calico=gameFile('Resource/Catz/Calico.cat'),made=section=>makeHexedBreed(calico,{parentName:'Calico',name:'Hexcat',id:21001,lnz:{CA:text=>recolourBallz(text,145)+section}});
 assert.equal(inspectCustomBreedFile('Hexcat.cat',made('')).palette,null);
 assert.equal(inspectCustomBreedFile('Hexcat.cat',made('\r\n[Palette]\r\nFestive\r\n')).palette,'Festive');
 assert.equal(inspectCustomBreedFile('Hexcat.cat',made('\r\n[palette]\r\n  my palette.bmp   ;the file\r\n')).palette,'my palette.bmp'); //the line as written: PetzA looks the name up as it stands
 assert.equal(inspectCustomBreedFile('Hexcat.cat',made('\r\n[Palette]\r\n..\\secret\r\n')).palette,null);
 assert.equal(inspectCustomBreedFile('Hexcat.cat',made('\r\n[Palette]\r\n\r\nFestive\r\n')).palette,null);
});

test('Hex palette choices distinguish saved pets, breed declarations, defaults and non-pet draws',()=>{
 const files=new Map(['breed','own','fallback','petz'].map((name,i)=>[name,new Uint8Array(1024).fill(i+1)]));
 const heap={registerStaticStorage:bytes=>bytes,bytes:storage=>storage};
 const options={enablePaletteSwaps:true,defaultPalette:'fallback'},world={global662cd8:new Uint8Array(1024),nativeHexOptions:options};
 const tables=createNativePetPalettes({world,heap,palette:name=>files.get(name)});
 const pet=()=>({execution:{field0:{module:{}}}}),stock=pet(),custom=pet(),missing=pet(),toy=pet();
 tables.assign(stock.execution.field0.module,null);
 tables.assign(custom.execution.field0.module,files.get('breed'),'breed');
 tables.assign(missing.execution.field0.module,null,'absent');
 const color=actor=>tables.around(actor,()=>world.global662cd8[0]);
 assert.deepEqual([stock,custom,missing,toy].map(color),[3,1,0,0]);
 tables.setPetPalette(custom,'own');
 assert.equal(color(custom),2);
 options.enablePaletteSwaps=false;
 assert.deepEqual([stock,custom,missing,toy].map(color),[0,0,0,0]);
 options.unlockPalette=true;
 assert.deepEqual([stock,custom,missing,toy].map(color),[4,4,4,0]);
 options.enablePaletteSwaps=true;
 assert.deepEqual([stock,custom,missing,toy].map(color),[3,2,4,0]);
 tables.setPetPalette(custom,'absent');assert.equal(color(custom),4);
 tables.setPetPalette(custom,null);assert.equal(color(custom),1);
 world.nativeHexForPet=actor=>actor===custom?{...options,petPalette:'fallback'}:options;
 assert.equal(color(custom),3);
 world.nativeHexForPet=actor=>actor===custom?{...options,petPalette:''}:options;
 assert.deepEqual([stock,custom,toy].map(color),[3,0,0]);
});

function itemDrawing(){
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)});
 const game=new Uint8Array(1024).fill(1),world={...heap.hostServices,global662cd8:game};
 const items=new Map(),files=new Map(['Blue','Gold'].map((key,i)=>[key,new Uint8Array(1024).fill(i+2)]));
 const tables=createNativePetPalettes({world,heap,items:()=>items,palette:key=>files.get(key)});
 const loose=path=>{
  const raw=world.allocateNativePetConstruction(0x3ca0);
  raw.set(new TextEncoder().encode(path),0x3896);
  return createNativeActorStorage(heap,raw,'alpo');
 };
 return {tables,world,items,game,loose,heap};
}

test('loose Ballz toys and garments never read the pet clothing manager when any palette is assigned',()=>{
 const {tables,world,items,game,loose}=itemDrawing();
 const tug=loose('Toyz/Tug Toy.toy'),hat=loose('Clothes/Antlers.clo');
 const model={field150:2,field10c0:1,field184:{field37d0:0}};
 const color=actor=>tables.around(actor,()=>world.global662cd8[0],model);
 items.set('toyz/tennis ball.toy','Blue');
 assert.equal(color(tug),1);
 items.set('toyz/tug toy.toy','Gold');items.set('clothes/antlers.clo','Blue');
 assert.equal(color(tug),3);assert.equal(color(hat),2);
 assert.equal(world.global662cd8,game);
});

test('the Addballz palette affects only extra balls and their connections on a loose item',()=>{
 const {tables,world,items,game,loose}=itemDrawing(),tug=loose('Toyz/Tug Toy.toy');
 const model={field150:2,field10c0:2,field184:{field37d0:2,field37d4:[0,1,0,0,0,-1,0,0,0,0,2,3,0,0,0,-1]}};
 items.set('toyz/tug toy.toy','Blue');
 const draw=()=>tables.around(tug,()=>{
  const parts=tables.parts;
  return [parts?.balls[0],parts?.balls[2],parts?.lines[0],parts?.lines[1]].map(table=>(table??world.global662cd8)[0]);
 },model);
 assert.deepEqual(draw(),[2,2,2,2]);
 items.set('addballz/toyz/tug toy.toy','Gold');
 assert.deepEqual(draw(),[2,3,2,3]);
 items.set('addballz/toyz/tug toy.toy','');
 assert.deepEqual(draw(),[2,1,2,1]);
 const key='toyz/tug toy.toy',blue=new Uint8Array(1024).fill(5);
 const restore=tables.trialItems(new Map([[key,{palette:blue}]]));
 assert.deepEqual(draw(),[5,5,5,5]);
 restore();
 const restoreExtra=tables.trialItems(new Map([[key,{addballz:blue}]]));
 assert.deepEqual(draw(),[2,5,2,5]);
 world.nativeHexOptions={enablePaletteSwaps:false};
 assert.deepEqual(draw(),[1,5,1,5]);
 restoreExtra();
 assert.deepEqual(draw(),[1,1,1,1]);
 assert.equal(world.global662cd8,game);
});

test('a flat sweater colors inherited lines while a worn accessory uses its own Addballz choice',()=>{
 const {tables,world,items,game,heap}=itemDrawing(),alloc=n=>world.allocateNativePetConstruction(n);
 const api=createNativeLnzClothingConstruction(world),c=nativeLnzClothingAllocationView(alloc(0x218));
 const model=createNativeLnzStorage(heap,alloc(0x1e274)),ballz=prepareNativeBallzStorage(heap,alloc(0xb220));
 model.field3218=c;model.field37d0=5;
 ballz.field150=60;ballz.field10c0=4;ballz.field184=model;ballz.fieldc=ballz;
 const pet={execution:{field0:{module:{}},field4b64:{field462c:c}}};
 tables.assign(pet.execution.field0.module,new Uint8Array(1024).fill(7));
 const flat=api.appendVector(c,0,'flat'),added=api.appendVector(c,12,'added');
 flat.fieldc8=added.fieldc8=ballz;
 flat.field8.set(new TextEncoder().encode('Gray Sweater.clo'));
 added.field8.set(new TextEncoder().encode('Antlers.clo'));
 for(const index of [18,42])api.appendVector(flat,0xe0,'part').field0=index;
 added.field10c=2;added.field110=2;added.field120=4;added.field124=1;
 [[18,42,-1],[1,18,-2],[1,18,-1],[1,2,42],[62,63,42]].forEach(([a,b,color],i)=>model.field37d4.set([a,b,0,0,0,color],i*10));
 items.set('clothes/gray sweater.clo','Blue');
 items.set('clothes/antlers.clo','Blue');
 items.set('addballz/clothes/antlers.clo','Gold');
 // Draw the first inherited sweater line through the native pen.
 const record=n=>createNativeHeapRecordViews(heap,alloc(n)).record(0,n);
 const frame=record(0x550),shell=record(8),points=alloc(60*10);
 Object.defineProperty(frame,'field544',{value:points});
 ballz.field10dc=alloc(64*4);
 points[42*10]=7;
 for(const index of [18,42])heap.bytes(frame)[0x144+index*2]=3;
 model.field37d4.set([100,100],3);
 model.field87d4[18*10]=1;
 world.nativePetPalettes=tables;
 world.getShell=()=>shell;
 world.getNativeBallzLineDrawingStackBytes=n=>new Uint8Array(n);
 const pens=[];
 world.drawNativeSurfaceLine4684a0=()=>pens.push(world.global662cd8[0]);
 tables.around(pet,()=>{
  const {balls,lines,base}=tables.parts;
  assert.deepEqual([18,42,61,62,63].map(i=>(balls[i]??base)[0]),[2,2,7,3,3]);
  assert.deepEqual([0,1,2,3,4].map(i=>(lines[i]??base)[0]),[2,2,7,7,3]);
  createNativeBallzLineDrawing(world).lines(pet,ballz,{},null,frame,alloc(512),18,{field0:0,field4:0});
  assert.deepEqual(pens,[2]);
 },ballz);
 const draw=()=>tables.around(pet,()=>{
  const {balls,lines,base}=tables.parts;
  return [base,balls[18],lines[0],balls[62],lines[4]].map(table=>table[0]);
 },ballz);
 const restore=tables.trialItems(new Map([
  ['clothes/gray sweater.clo',{palette:null}],
  ['clothes/antlers.clo',{addballz:new Uint8Array(1024).fill(5)}]
 ]));
 assert.deepEqual(draw(),[7,1,1,5,5]);
 restore();
 assert.deepEqual(draw(),[7,2,2,3,3]);
 assert.equal(world.global662cd8,game);
 assert.equal(tables.parts,null);
});

test('Hex transparency keeps the underlay at palette index 253 for flat and shifted texture spans',()=>{
 const palette=new Uint8Array(1024).fill(88),pixels=new Uint8Array(24).fill(19);
 const texture=Uint8Array.of(5,252,253,254,0,4);
 assert.throws(()=>withNativeTransparentPalette(palette,()=>{
  fillNativePaletteSpan(pixels,palette,0,2,253);
  copyNativeTextureSpan(pixels,palette,6,texture,1,3,true,2);
  copyNativeTextureSpanAt(pixels,palette,15,texture,1,4,0,3,false,1);
  throw Error('stop');
 }),/stop/);
 assert.deepEqual([...pixels], [19,19,88,19,88,19,88,88].flatMap(c=>[c,c,c]));
 fillNativePaletteSpan(pixels,palette,0,1,253);
 assert.equal(pixels[0],88);
});

test('custom palette draws use an identity color translation map and keepItemSystemColors preserves outline and system slots',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)});
 const game=new Uint8Array(1024);
 for(let i=0;i<256;i++)game.set([i,10,20,0],i*4);
 // Stock translation maps index 244 (black outline) to 247 when both are RGB(0,0,0) in the game palette.
 const stockMapBytes=Uint8Array.from({length:256},(_,i)=>i===244?247:i);
 const stockMap=heap.bytes(heap.registerStaticStorage(stockMapBytes),0,256);
 const pink=new Uint8Array(1024);
 for(let i=0;i<256;i++)pink.set([200,150,255,0],i*4);
 pink.set([80,60,220,0],244*4); // over-colored pink outline at 244
 pink.set([180,105,255,0],247*4); // hot-pink Windows system slot at 247
 pink.set([197,244,211,0],204*4); // mint iris at 204
 const items=new Map([['toyz/cat doll.toy','Pink'],['addballz/toyz/cat doll.toy','Pink']]);
 const options={enablePaletteSwaps:true,keepItemSystemColors:false};
 const world={...heap.hostServices,global662cd8:game,global663388:stockMap,nativeHexOptions:options};
 const tables=createNativePetPalettes({world,heap,items:()=>items,palette:name=>name==='Pink'?pink:null});
 const raw=world.allocateNativePetConstruction(0x3ca0);
 raw.set(new TextEncoder().encode('Toyz/Cat Doll.toy'),0x3896);
 const doll=createNativeActorStorage(heap,raw,'alpo');
 const model={field150:1,field10c0:1,field184:{field37d0:0}};

 // With keepItemSystemColors off, custom draws still use an identity 663388 map (244 -> 244, never 247).
 tables.around(doll,()=>{
  assert.equal(world.global663388[244],244);
  assert.deepEqual([...world.global662cd8.subarray(244*4,244*4+3)],[80,60,220]);
  assert.deepEqual([...world.global662cd8.subarray(204*4,204*4+3)],[197,244,211]);
 },model);
 assert.equal(world.global663388,stockMap);
 assert.equal(world.global662cd8,game);

 // With keepItemSystemColors on, ramps 10..228 come from Pink while 0..9 and 229..255 stay from Game Palette.
 options.keepItemSystemColors=true;
 tables.around(doll,()=>{
  assert.equal(world.global663388[244],244);
  assert.deepEqual([...world.global662cd8.subarray(9*4,9*4+3)],[9,10,20]);
  assert.deepEqual([...world.global662cd8.subarray(10*4,10*4+3)],[200,150,255]);
  assert.deepEqual([...world.global662cd8.subarray(204*4,204*4+3)],[197,244,211]);
  assert.deepEqual([...world.global662cd8.subarray(228*4,228*4+3)],[200,150,255]);
  assert.deepEqual([...world.global662cd8.subarray(229*4,229*4+3)],[229,10,20]);
  assert.deepEqual([...world.global662cd8.subarray(244*4,244*4+3)],[244,10,20]);
  assert.deepEqual([...world.global662cd8.subarray(252*4,252*4+3)],[252,10,20]);
 },model);

 // Per-item override can turn clamping off for one item or on while the global default is off.
 items.set('system/toyz/cat doll.toy','false');
 tables.around(doll,()=>{
  assert.deepEqual([...world.global662cd8.subarray(244*4,244*4+3)],[80,60,220]);
 },model);
 options.keepItemSystemColors=false;
 items.set('system/toyz/cat doll.toy','true');
 tables.aroundSprite(doll,()=>{
  assert.equal(world.global663388[244],244);
  assert.deepEqual([...tables.spriteTable.subarray(244*4,244*4+3)],[244,10,20]);
  assert.deepEqual([...tables.spriteTable.subarray(204*4,204*4+3)],[197,244,211]);
 });

 // Part switching between the game palette and a custom part palette updates global663388 alongside global662cd8.
 const customPart=new Uint8Array(1024).fill(9);
 const parts={base:game,game,gameMap:stockMap,identityMap:Uint8Array.from({length:256},(_,i)=>i)};
 selectNativePartPalette(world,parts,customPart);
 assert.equal(world.global663388[244],244);
 selectNativePartPalette(world,parts,null);
 assert.equal(world.global663388,stockMap);
});
