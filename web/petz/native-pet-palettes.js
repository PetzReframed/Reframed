import {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView} from './native-lnz-clothing-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeAnsiDisplay} from './native-ansi-text.js';

// Breed palettes (port addition, after the palette swapping of the community's modified PetzA): a player's breed
// whose adult definition carries
//   [Palette]
//   name
// is drawn with the 256 colours of the player's file Palettes\name.bmp instead of the game's palette.
// The original draws every pet through one function, XBallz draw 459140 (native-ballz-drawing.js), on 24-bit
// surfaces: each ball, line, whisker, texture and fur span looks its palette index up in the table at global662cd8
// as it writes the pixel. So for the time one such pet is drawn, global662cd8 is that pet's table; the game's table
// is back before anything else is drawn. File Manager can also assign a separate palette to a toy or garment.
// With no palette files this module is not loaded and world.nativePetPalettes does not exist.
// PetzA (github.com/mnemoli/PetzA a8ff750c, source/petzaunit.pas and paletteswapunit.pas; its palette swaps are for
// Petz 4) is followed in this: the section and its one line, the name being a palette file's name without its ending,
// matched exactly; only the bitmap's 256 colour-table entries are used; an unknown name leaves the game's palette; each
// pet is drawn with its own palette beside others; carried sprites keep their own colours.
// A saved pet's own LNZ takes precedence over its breed. Keep the default palette
// for pets without either declaration. An unavailable declaration falls back
// to the base pet colours, preserving the file's intended choice for later.
// The palette file itself (its name, its bounds, its colour table and its refusals) is the shared module's, which
// Oddballz's Palettes folder reads too; its names are given here under this module's own, as before.
export {PALETTE_FILE_LIMITS as PET_PALETTE_LIMITS,PaletteFileError as PetPaletteError,paletteFileName as petPaletteName,readPaletteFile as readPetPaletteFile} from '../shared/browser-palette-file.js';
// Register tables once, even when several breeds use the same bitmap.
export function createNativePetPalettes({world,heap,palette=()=>null,items=()=>null}){
 const byModule=new WeakMap(),byPet=new WeakMap(),tables=new WeakMap();
 let game=null,depth=0,parts=null,spriteTable=null;
 const clothing=createNativeLnzClothingConstruction(world);
 const choices=()=>world.nativeHexOptions?.enablePaletteSwaps===false?null:items();
 function item(path){
  if(typeof path!=='string'){
   const end=path.indexOf(0);
   path=nativeAnsiDisplay(String.fromCharCode(...(end<0?path:path.subarray(0,end))));
  }
  const file=path.slice(Math.max(path.lastIndexOf('\\'),path.lastIndexOf('/'))+1).toLowerCase();
  if(!file.endsWith('.toy')&&!file.endsWith('.clo'))return null;
  const key=file.endsWith('.toy')?'toyz/'+file:'clothes/'+file;
  const name=choices()?.get(key);
  return name?registered(palette(name)):null;
 }
 function sprite(actor){
  if(!actor||!choices()?.size)return null;
  const bytes=nativeRuntimeMemoryFor(actor)?.bytes(actor);
  if(bytes?.length>=0x3896+260&&bytes[0x3896])return item(bytes.subarray(0x3896,0x3896+260));
  // Some spawned toys have only the resource module of their sprite class.
  const container=actor.execution?.field0?.module?.container;
  return container?item(container):null;
 }
 // Flat garments replace existing balls and lines. Added garments use ranges
 // assigned when attached, relative to the base ball count and the line list.
 function worn(actor,ballz,base){
  if(!ballz||!choices()?.size)return null;
  const allocation=actor?.execution?.field4b64?.field462c;
  if(!allocation)return null;
  const c=nativeLnzClothingAllocationView(allocation),balls=[],lines=[];
  for(const [kind,offset,count] of [['flat',0,c.field4],['added',12,c.field10]]){
   for(let i=0;i<count;i++){
    const row=clothing.vectorEntry(c,offset,kind,i);
    if(!row.fieldc8)continue;
    const table=item(row.field8);
    if(kind==='flat'){
     for(let j=0;j<row.fielde4;j++)balls[clothing.vectorEntry(row,0xe0,'part',j).field0]=table;
     for(let j=0;j<row.fieldfc;j++){
      const index=clothing.vectorEntry(row,0xf8,'line',j).field28;
      if(index>=0)lines[index]=table;
     }
    }else if(table){
     for(let j=0;j<row.field110;j++)balls[ballz.field150+row.field10c+j]=table;
     for(let j=0;j<row.field124;j++)lines[row.field120+j]=table;
    }
   }
  }
  return balls.some(Boolean)||lines.some(Boolean)?{balls,lines,base}:null;
 }
 function registered(table){
  if(!table)return null;
  let own=tables.get(table);
  if(!own){
   const storage=heap.registerStaticStorage(new Uint8Array(1024));
   own=heap.bytes(storage,0,1024);own.set(table);tables.set(table,own);
  }
  return own;
 }
 function assign(module,table,name=null){
  if(!module||typeof module!=='object'||(table!==null&&(!(table instanceof Uint8Array)||table.length!==1024)))throw Error('Pet palettes require a breed module and a 1024-byte colour table.');
  byModule.set(module,{table:registered(table),name});
 }
 function setPetPalette(actor,name){
  if(name)byPet.set(actor,name);else byPet.delete(actor);
 }
 function select(actor){
  const own=byPet.get(actor),breed=byModule.get(actor?.execution?.field0?.module);
  if(!breed&&!own)return sprite(actor)??game;
  const options=world.nativeHexForPet?.(actor)??world.nativeHexOptions;
  if(options?.enablePaletteSwaps!==false){
   if(options?.petPalette!==undefined)return options.petPalette&&registered(palette(options.petPalette))||game;
   const selected=own?registered(palette(own)):breed.table;
   if(selected)return selected;
   if(!own&&!breed.name&&options?.defaultPalette){
    const fallback=registered(palette(options.defaultPalette));
    if(fallback)return fallback;
   }
  }
  return (options?.unlockPalette&&registered(palette('petz')))||game;
 }
 function around(actor,draw,ballz=null){
  const current=world.global662cd8,prior=parts;if(depth===0)game=current;
  const next=select(actor);
  parts=worn(actor,ballz,next);
  world.global662cd8=next;depth++;
  try{return draw();}finally{depth--;parts=prior;world.global662cd8=current;}
 }
 function withSprite(table,draw){
  if(!table)return draw();
  const current=world.global662cd8,prior=spriteTable;
  world.global662cd8=spriteTable=table;
  try{return draw();}finally{world.global662cd8=current;spriteTable=prior;}
 }
 const aroundFile=(path,draw)=>withSprite(choices()?.size&&item(path),draw);
 const aroundSprite=(actor,draw)=>withSprite(sprite(actor),draw);
 return Object.freeze({assign,setPetPalette,around,aroundFile,aroundSprite,get parts(){return parts;},get spriteTable(){return spriteTable;}});
}
