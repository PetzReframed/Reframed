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
// A saved pet's own LNZ takes precedence over its breed. Keep the default palette
// for pets without either declaration. An unavailable declaration falls back
// to the base pet colours, preserving the file's intended choice for later.
// The palette file itself (its name, its bounds, its colour table and its refusals) is the shared module's, which
// Oddballz's Palettes folder reads too; its names are given here under this module's own, as before.
export {PALETTE_FILE_LIMITS as PET_PALETTE_LIMITS,PaletteFileError as PetPaletteError,paletteFileName as petPaletteName,readPaletteFile as readPetPaletteFile} from '../shared/browser-palette-file.js';
// Register tables once, even when several breeds use the same bitmap.
export function createNativePetPalettes({world,heap,palette=()=>null}){
 const byModule=new WeakMap(),byPet=new WeakMap(),tables=new WeakMap();
 let game=null,depth=0;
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
  if(!breed&&!own)return game;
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
 function around(actor,draw){
  const current=world.global662cd8;if(depth===0)game=current;
  const next=select(actor);
  if(next===current)return draw();
  world.global662cd8=next;depth++;
  try{return draw();}finally{depth--;world.global662cd8=current;}
 }
 return Object.freeze({assign,setPetPalette,around});
}
