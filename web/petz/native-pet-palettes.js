// Breed palettes (port addition, after the palette swapping of the community's modified PetzA): a player's breed
// whose adult definition carries
//   [Palette]
//   name
// is drawn with the 256 colours of the player's file Palettes\name.bmp instead of the game's palette.
// The original draws every pet through one function, XBallz draw 459140 (native-ballz-drawing.js), on 24-bit
// surfaces: each ball, line, whisker, texture and fur span looks its palette index up in the table at global662cd8
// as it writes the pixel. So for the time one such pet is drawn, global662cd8 is that pet's table; the game's table
// is back before anything else is drawn. Pets without a palette, toys, scenes and windows read the game's table as
// always, and with no palette in use this module is not loaded and world.nativePetPalettes does not exist.
// PetzA (github.com/mnemoli/PetzA a8ff750c, source/petzaunit.pas and paletteswapunit.pas; its palette swaps are for
// Petz 4) is followed in this: the section and its one line, the name being a palette file's name without its ending,
// matched exactly; only the bitmap's 256 colour-table entries are used; an unknown name leaves the game's palette; each
// pet is drawn with its own palette beside others; sprites a pet carries or wears keep the game's palette.
// Port rules where it differs: the name is read from the breed file, so every pet of that breed has the palette (PetzA
// reads each pet's own LNZ and writes the section into an adopted pet's file); there is no default palette, no
// replacement of the game's own palette (petz.bmp) and no "Unlock palette": a pet's palette is all 256 entries of its
// file. local/breeds/feasibility.md has the comparison.
export const PET_PALETTE_LIMITS=Object.freeze({fileBytes:8*1024*1024,name:96});
export class PetPaletteError extends Error{constructor(code,detail=''){super(`Palette file refused (${code})${detail===''?'':': '+detail}.`);this.name='PetPaletteError';this.code=code;this.detail=String(detail);}}
const refuse=(code,detail='')=>{throw new PetPaletteError(code,detail);};
// The palette name a player's file answers to: its name without the .bmp ending, or a refusal.
export function petPaletteName(fileName){
 const named=typeof fileName==='string'?/^([\x20-\x7e]+)\.bmp$/i.exec(fileName):null;
 if(!named||named[1].length>PET_PALETTE_LIMITS.name||/[\\/:*?"<>|]/.test(named[1])||/^ | $|\.$/.test(named[1]))refuse('palette-name',String(fileName));
 return named[1];
}
// The colour table of a palette file: 1024 bytes, blue, green, red, 0 for each of 256 entries, as the game keeps its
// own. The file is an uncompressed 8-bit Windows bitmap with a 40-byte header and all 256 colours (the form of the
// game's own \Art\palette.bmp); its picture is not read.
export function readPetPaletteFile(bytes){
 if(!(bytes instanceof Uint8Array))refuse('palette-file');
 if(bytes.length<54+1024||bytes.length>PET_PALETTE_LIMITS.fileBytes)refuse('palette-size',String(bytes.length));
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),used=view.getUint32(46,true),pixels=view.getUint32(10,true);
 if(bytes[0]!==66||bytes[1]!==77||view.getUint32(14,true)!==40||view.getUint16(26,true)!==1||view.getUint16(28,true)!==8||view.getUint32(30,true)!==0)refuse('palette-format');
 if((used!==0&&used!==256)||pixels<54+1024||pixels>bytes.length)refuse('palette-colours',String(used));
 const table=bytes.slice(54,54+1024);for(let index=3;index<1024;index+=4)table[index]=0;
 return table;
}
// world.nativePetPalettes for a starting game. assign(module, table): pets whose class belongs to that breed module
// are drawn with table. around(actor, draw): draw() with the palette of actor's breed, or the game's.
export function createNativePetPalettes({world,heap}){
 const byModule=new WeakMap();let game=null,depth=0;
 function assign(module,table){
  if(!module||typeof module!=='object'||!(table instanceof Uint8Array)||table.length!==1024)throw Error('Pet palettes require a breed module and a 1024-byte colour table.');
  const storage=heap.registerStaticStorage(new Uint8Array(1024)),own=heap.bytes(storage,0,1024);own.set(table);byModule.set(module,own);
 }
 function around(actor,draw){
  const current=world.global662cd8;if(depth===0)game=current;
  const module=actor?.execution?.field0?.module,next=(module&&byModule.get(module))||game;
  if(next===current)return draw();
  world.global662cd8=next;depth++;
  try{return draw();}finally{depth--;world.global662cd8=current;}
 }
 return Object.freeze({assign,around});
}
