import {fillNativePaletteSpan,copyNativeTextureSpan,copyNativeTextureSpanAt,withNativeTransparentPalette} from '../../web/petz/native-palette-spans.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {PET_PALETTE_LIMITS,PetPaletteError,petPaletteName,readPetPaletteFile,createNativePetPalettes} from '../../web/petz/native-pet-palettes.js';
import {inspectCustomBreedFile} from '../../web/petz/custom-breed-file.js';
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
