// A player's palette file (port addition), the part no game owns: the file both games' Local Files take in their
// Palettes folder. Petz 5 draws a breed that names one with its colours (petz/native-pet-palettes.js, which gives these
// names under its own); Oddballz shows its playpen in the ticked one's (oddballz/local-files-runtime.js).
// Nothing here runs a file: the header and the colour table are read within the file's own length.
export const PALETTE_FILE_LIMITS=Object.freeze({fileBytes:8*1024*1024,name:96});
export class PaletteFileError extends Error{constructor(code,detail=''){super(`Palette file refused (${code})${detail===''?'':': '+detail}.`);this.name='PaletteFileError';this.code=code;this.detail=String(detail);}}
const refuse=(code,detail='')=>{throw new PaletteFileError(code,detail);};
// The palette name a player's file answers to: its name without the .bmp ending, or a refusal.
export function paletteFileName(fileName){
 const named=typeof fileName==='string'?/^([\x20-\x7e]+)\.bmp$/i.exec(fileName):null;
 if(!named||named[1].length>PALETTE_FILE_LIMITS.name||/[\\/:*?"<>|]/.test(named[1])||/^ | $|\.$/.test(named[1]))refuse('palette-name',String(fileName));
 return named[1];
}
// The colour table of a palette file: 1024 bytes, blue, green, red, 0 for each of 256 entries, as Petz 5 keeps its
// own. The file is an uncompressed 8-bit Windows bitmap with a 40-byte header and all 256 colours (the form of Petz 5's
// own \Art\palette.bmp); its picture is not read.
export function readPaletteFile(bytes){
 if(!(bytes instanceof Uint8Array))refuse('palette-file');
 if(bytes.length<54+1024||bytes.length>PALETTE_FILE_LIMITS.fileBytes)refuse('palette-size',String(bytes.length));
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),used=view.getUint32(46,true),pixels=view.getUint32(10,true);
 if(bytes[0]!==66||bytes[1]!==77||view.getUint32(14,true)!==40||view.getUint16(26,true)!==1||view.getUint16(28,true)!==8||view.getUint32(30,true)!==0)refuse('palette-format');
 if((used!==0&&used!==256)||pixels<54+1024||pixels>bytes.length)refuse('palette-colours',String(used));
 const table=bytes.slice(54,54+1024);for(let index=3;index<1024;index+=4)table[index]=0;
 return table;
}
