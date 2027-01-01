import {createNativeLnzClothingConstruction,nativeLnzClothingAllocationView} from './native-lnz-clothing-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeAnsiDisplay} from './native-ansi-text.js';
import {readPetPaint} from './pet-paint-storage.js';
import {toyPaintRamp} from './toy-paint-color.js';

// Breed palettes (port addition, after the palette swapping of the community's modified PetzA): a player's breed
// whose adult definition carries
//   [Palette]
//   name
// is drawn with the 256 colours of the player's file Palettes\name.bmp instead of the game's palette.
// The original draws every pet through one function, XBallz draw 459140 (native-ballz-drawing.js), on 24-bit
// surfaces: each ball, line, whisker, texture and fur span looks its palette index up in the table at global662cd8
// as it writes the pixel. So for the time one such pet is drawn, global662cd8 is that pet's table; the game's table
// is back before anything else is drawn. File Manager can also assign a separate palette to a toy or garment.
// The same part selection applies custom paint only to the pet's painted groups.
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
 const byModule=new WeakMap(),byPet=new WeakMap(),tables=new WeakMap(),clampedTables=new WeakMap();
 let game=null,gameMap=null,identityMap=null,depth=0,parts=null,spriteTable=null,trial=null;
 const clothing=createNativeLnzClothingConstruction(world);
 const choices=()=>world.nativeHexOptions?.enablePaletteSwaps===false?null:items();
 function ensureIdentityMap(){
  if(!identityMap){
   const storage=heap.registerStaticStorage(Uint8Array.from({length:256},(_,i)=>i));
   identityMap=heap.bytes(storage,0,256);
  }
  return identityMap;
 }
 function applyGlobalPalette(table){
  world.global662cd8=table;
  if(world.global663388!==undefined&&gameMap!==null){
   world.global663388=table===game?gameMap:ensureIdentityMap();
  }
 }
 // Over-colored palettes often tint fixed outline, pupil and system slots
 // (0..9 and 229..255, including 244 black outlines and 245 highlights).
 // When enabled for items, take only coat and eye ramps 10..228 from the file.
 function keepSystem(key){
  const row=trial?.get(key);
  if(row?.keepSystemColors!==undefined)return Boolean(row.keepSystemColors);
  const perItem=key&&choices()?.get('system/'+key);
  if(perItem==='true')return true;
  if(perItem==='false')return false;
  return world.nativeHexOptions?.keepItemSystemColors===true;
 }
 function clamped(table){
  if(!table)return null;
  const base=game??world.global662cd8;
  if(!base)return registered(table);
  let own=clampedTables.get(table);
  if(!own){
   const storage=heap.registerStaticStorage(new Uint8Array(1024));
   own=heap.bytes(storage,0,1024);
   own.set(table);
   clampedTables.set(table,own);
  }
  own.set(base.subarray(0,10*4),0);
  own.set(base.subarray(229*4,256*4),229*4);
  return own;
 }
 const itemTable=(key,table)=>!table?null:keepSystem(key)?clamped(table):registered(table);
 // Trial tables belong to the open Test Pen. Never put them in File Manager's
 // palette namespace, where a matching name could affect a breed or another item.
 function trialItems(tables){
  if(trial)throw Error('A palette trial is already running.');
  trial=tables;
  return ()=>{trial=null;};
 }
 const hasItems=()=>trial?.size||choices()?.size;
 function itemKey(path){
  if(typeof path!=='string'){
   const end=path.indexOf(0);
   path=nativeAnsiDisplay(String.fromCharCode(...(end<0?path:path.subarray(0,end))));
  }
  const file=path.slice(Math.max(path.lastIndexOf('\\'),path.lastIndexOf('/'))+1).toLowerCase();
  if(!file.endsWith('.toy')&&!file.endsWith('.clo'))return null;
  return file.endsWith('.toy')?'toyz/'+file:'clothes/'+file;
 }
 function item(key){
  const override=trial?.get(key)?.palette;
  if(override!==undefined)return override===null?(game??world.global662cd8):itemTable(key,override);
  const name=key&&choices()?.get(key);
  return name?itemTable(key,palette(name)):null;
 }
 // No Addballz entry inherits Ballz. An explicit empty entry uses the original game colours.
 function extra(key,base){
  const row=trial?.get(key);
  if(row)return row.addballz===undefined?base:itemTable(key,row.addballz)??game;
  const name=choices()?.get('addballz/'+key);
  return name===undefined?base:(name&&itemTable(key,palette(name)))||game;
 }
 function spriteKey(actor){
  if(!actor||!hasItems())return null;
  const bytes=nativeRuntimeMemoryFor(actor)?.bytes(actor);
  if(bytes?.length>=0x3896+260&&bytes[0x3896])return itemKey(bytes.subarray(0x3896,0x3896+260));
  // Some spawned toys have only the resource module of their sprite class.
  const container=actor.execution?.field0?.module?.container;
  return container?itemKey(container):null;
 }
 // A custom paint replaces just one band for each painted part. Two groups
 // can share a classic shade but have different RGB colors. Reuse the same
 // native tables across draws, with separate slots for nested draws.
 const paintTables=[];
 function paintParts(ballz,colors,balls,base){
  const model=ballz.field184,used=[],pool=paintTables[depth]??=[];
  const mask=ballz.field78e9,groups=model.fieldf7d4,clothes=model.field3218;
  const count=model.field8+model.fieldc;
  for(let i=0;i<count;i++){
   if(!mask[i]||balls[i]||clothes?.field18?.[i])continue;
   const group=groups[i],value=colors[group],index=ballz.field7aec[group];
   if(value===undefined||index<10||index>=190)continue;
   if(!used[group]){
    const table=pool[group]??=registered(new Uint8Array(1024));
    table.set(base);
    const ramp=toyPaintRamp(value),start=index-index%10;
    for(let j=start;j<start+10;j++){
     const shade=Math.max(0,Math.min(9,j-index+2))*4;
     table.set(ramp.subarray(shade,shade+4),j*4);
    }
    used[group]=table;
   }
   balls[i]=used[group];
  }
  return used[model.field35c8];
 }
 // Flat garments replace existing balls and lines. Added garments use ranges
 // assigned when attached, relative to the base ball count and the line list.
 function drawParts(actor,ballz,key,base){
  if(!ballz)return null;
  const colors=actor&&world.nativePetPaint?.size?readPetPaint(world,actor,null):null;
  if(!hasItems()&&!colors)return null;
  const balls=[],lines=[];let eyelid;
  if(key){
   const table=extra(key,base);
   if(table===base||!ballz.field10c0)return null;
   for(let i=0;i<ballz.field10c0;i++)balls[ballz.field150+i]=table;
  }else{
   // Only pet draws supply an actor here. Loose ScriptSprites have no PetzInfo.
   const allocation=actor?.execution?.field4b64?.field462c;
   if(allocation&&hasItems())worn(nativeLnzClothingAllocationView(allocation),ballz.field150,balls,lines);
   if(colors)eyelid=paintParts(ballz,colors,balls,base);
   if(!balls.some(Boolean)&&!lines.some(Boolean))return null;
  }
  // Sweaters can replace balls without supplying lines. Match the endpoint picked by
  // the line pen for inherited colours, keeping explicit garment line assignments.
  const model=ballz.field184,rows=model.field37d4;
  for(let id=0;id<model.field37d0;id++){
   if(lines[id]!==undefined)continue;
   const at=id*10,a=rows[at],b=rows[at+1],color=rows[at+5];
   if(color<0||ballz.field78e9?.[a]||ballz.field78e9?.[b])lines[id]=balls[color===-1?a:b];
   else if(balls[a]===balls[b])lines[id]=balls[a];
  }
  return {balls,lines,base,worn:!!actor,eyelid,...(gameMap?{game,gameMap,identityMap:ensureIdentityMap()}:{})};
 }
 function worn(c,firstAdded,balls,lines){
  for(const [kind,offset,count] of [['flat',0,c.field4],['added',12,c.field10]]){
   for(let i=0;i<count;i++){
    const row=clothing.vectorEntry(c,offset,kind,i);
    if(!row.fieldc8)continue;
    const key=itemKey(row.field8),table=item(key),added=extra(key,table);
    if(kind==='flat'){
     for(let j=0;j<row.fielde4;j++){
      const index=clothing.vectorEntry(row,0xe0,'part',j).field0;
      balls[index]=index>=firstAdded?added:table;
     }
     for(let j=0;j<row.fieldfc;j++){
      const index=clothing.vectorEntry(row,0xf8,'line',j).field28;
      if(index>=0)lines[index]=table;
     }
    }else if(added){
     for(let j=0;j<row.field110;j++)balls[firstAdded+row.field10c+j]=added;
     for(let j=0;j<row.field124;j++)lines[row.field120+j]=added;
    }
   }
  }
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
 function selectPet(actor,own,breed){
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
  const current=world.global662cd8,currentMap=world.global663388,prior=parts;
  if(depth===0){game=current;gameMap=currentMap??null;}
  const own=byPet.get(actor),breed=byModule.get(actor?.execution?.field0?.module);
  const pet=breed||own?actor:null,key=pet?null:spriteKey(actor);
  const next=pet?selectPet(actor,own,breed):item(key)??game;
  parts=pet||key?drawParts(pet,ballz,key,next):null;
  applyGlobalPalette(next);depth++;
  try{return draw();}finally{
   depth--;parts=prior;world.global662cd8=current;
   if(currentMap!==undefined)world.global663388=currentMap;
   if(depth===0)gameMap=null;
  }
 }
 function withSprite(table,draw){
  if(!table)return draw();
  const current=world.global662cd8,currentMap=world.global663388,prior=spriteTable,top=depth===0&&gameMap===null;
  if(top){game=current;gameMap=currentMap??null;}
  spriteTable=table;applyGlobalPalette(table);
  try{return draw();}finally{
   world.global662cd8=current;
   if(currentMap!==undefined)world.global663388=currentMap;
   spriteTable=prior;
   if(top)gameMap=null;
  }
 }
 const aroundFile=(path,draw)=>withSprite(hasItems()&&item(itemKey(path)),draw);
 const aroundSprite=(actor,draw)=>withSprite(item(spriteKey(actor)),draw);
 return Object.freeze({assign,setPetPalette,around,aroundFile,aroundSprite,trialItems,get parts(){return parts;},get spriteTable(){return spriteTable;}});
}
