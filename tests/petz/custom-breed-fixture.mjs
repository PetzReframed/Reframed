// Builds a "hexed" breed the way players do, from a shipped breed file, at test time. Nothing here is a downloaded
// file. makeHexedBreed keeps the parent's program and changes resources only:
// - the breed name (string 1001 of string block 63, UTF-16) and every ASCII or UTF-16 copy of it in the file, as a
//   renaming tool replaces it (same length; this reaches the export name of the program sections),
// - the breed ID of RCDATA 1003,
// - LNZ text, either in place (same length) or as a longer definition (replaceBreedLnz appends it in a new section
//   and re-points the resource, the layout a resource rebuild produces).
// paletteBitmap writes a palette file (native-pet-palettes.js).
// Command line (for the Python browser checks):
//   node tests/petz/custom-breed-fixture.mjs <parent file> <out file> <name> <id> [ball colour] [palette name]
//   node tests/petz/custom-breed-fixture.mjs --palette <out file>      (CHECK_PALETTE)
import {readFileSync,writeFileSync} from 'node:fs';
import {readBreedModule} from '../../web/petz/custom-breed-file.js';
import {replaceBreedLnz} from '../../web/petz/breed-file.js';

const ascii=text=>Uint8Array.from(text,c=>c.charCodeAt(0)),wide=text=>Uint8Array.from([...text].flatMap(c=>[c.charCodeAt(0),0]));
function replaceAll(bytes,from,to){
 if(from.length!==to.length)throw Error('Replacement must keep its length.');
 let count=0;
 for(let at=0;at<=bytes.length-from.length;at++){let same=true;for(let i=0;i<from.length&&same;i++)same=bytes[at+i]===from[i];if(same){bytes.set(to,at);at+=from.length-1;count++;}}
 return count;
}
export function breedResource(bytes,type,name){
 const resource=readBreedModule(bytes).resources.find(r=>r.type===type&&r.name.toUpperCase()===name.toUpperCase());
 if(!resource)throw Error(`No ${type} ${name}.`);return resource;
}
export const breedLnzText=(bytes,name)=>{const r=breedResource(bytes,'LNZ',name);return String.fromCharCode(...bytes.subarray(r.offset,r.offset+r.size));};
// name: the new breed name, as long as the parent's. id: the new breed ID. lnz: {RESOURCE: text => text} edits.
// rename: also replace the name everywhere a renaming tool does. Returns the new file's bytes.
export function makeHexedBreed(parentBytes,{parentName,name,id,lnz={},rename=true,resize=false}){
 let bytes=parentBytes.slice();
 if(name!==undefined){
  if(name.length!==parentName.length)throw Error('The new breed name must be as long as the parent name.');
  if(rename){replaceAll(bytes,ascii(parentName),ascii(name));replaceAll(bytes,wide(parentName),wide(name));}
  else{const block=breedResource(bytes,'6','63');const part=bytes.subarray(block.offset,block.offset+block.size);if(replaceAll(part,wide(parentName),wide(name))!==1)throw Error('Breed name string not found once.');}
 }
 if(id!==undefined){const record=breedResource(bytes,'10','1003');new DataView(bytes.buffer,bytes.byteOffset+record.offset,record.size).setInt32(68,id,true);}
 const replacements=[];
 for(const [resourceName,edit]of Object.entries(lnz)){
  const resource=breedResource(bytes,'LNZ',resourceName),before=bytes.slice(resource.offset,resource.offset+resource.size),after=ascii(edit(String.fromCharCode(...before)));
  if(after.length===before.length&&!resize)bytes.set(after,resource.offset);
  else replacements.push({name:resource.name,language:Number(resource.language),before,after});
 }
 if(replacements.length)bytes=replaceBreedLnz(bytes,replacements);
 return bytes;
}
// Every ball of [Ballz Info] takes colour, a palette index (padded to the width of the old number when shorter;
// keepWidth leaves a row alone when the number would grow, for an edit in place).
export function recolourBallz(text,colour,keepWidth=false){
 const lines=text.split('\n');let inside=false,changed=0;
 for(let i=0;i<lines.length;i++){
  const line=lines[i];
  if(/^\s*\[/.test(line)){inside=/^\s*\[Ballz Info\]/.test(line);continue;}
  if(!inside)continue;
  const match=/^(\s*)(-?\d+)([\s\S]*)$/.exec(line);if(!match)continue;
  const value=String(colour);if(keepWidth&&value.length>match[2].length)continue;
  lines[i]=match[1]+value.padStart(match[2].length,' ')+match[3];changed++;
 }
 if(!changed)throw Error('No [Ballz Info] row changed.');
 return lines.join('\n');
}
// A palette file (native-pet-palettes.js): an uncompressed 8-bit bitmap whose colour table is colours, 256 [red,
// green, blue] rows; its picture is a chart of the indices.
export function paletteBitmap(colours,{width=16,height=16}={}){
 if(colours.length!==256)throw Error('A palette has 256 colours.');
 const stride=Math.ceil(width/4)*4,bytes=new Uint8Array(54+1024+stride*height),view=new DataView(bytes.buffer);
 bytes.set([66,77]);view.setUint32(2,bytes.length,true);view.setUint32(10,54+1024,true);view.setUint32(14,40,true);view.setInt32(18,width,true);view.setInt32(22,height,true);
 view.setUint16(26,1,true);view.setUint16(28,8,true);view.setUint32(34,stride*height,true);view.setUint32(46,256,true);
 colours.forEach(([red,green,blue],index)=>bytes.set([blue,green,red,0],54+index*4));
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)bytes[54+1024+y*stride+x]=(y*width+x)&255;
 return bytes;
}
// The check's palette: greys, with the ramp 140..149 (blue in the game's palette) in ten magentas.
export const CHECK_PALETTE=Array.from({length:256},(_,index)=>index>=140&&index<150?[255,0,200+(index-140)*5]:[index,index,index]);
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].replaceAll('\\','/').split('/').pop())&&process.argv[2]==='--palette'){
 writeFileSync(process.argv[3],paletteBitmap(CHECK_PALETTE));
}else if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].replaceAll('\\','/').split('/').pop())&&process.argv.length>=6){
 // <parent file> <out file> <name> <id> [ball colour] [palette name]
 const [,,parentPath,outPath,name,id,colour,palette]=process.argv,parentName=parentPath.replaceAll('\\','/').split('/').pop().replace(/\.(cat|dog)$/i,''),parent=new Uint8Array(readFileSync(parentPath));
 const main=colour===undefined?null:readBreedModule(parent).resources.filter(r=>r.type==='LNZ').find(r=>/\[Ballz Info\]/.test(String.fromCharCode(...parent.subarray(r.offset,r.offset+r.size))));
 writeFileSync(outPath,makeHexedBreed(parent,{parentName,name,id:Number(id),lnz:colour===undefined?{}:{[main.name]:text=>recolourBallz(text,Number(colour))+(palette?'\r\n[Palette]\r\n'+palette+'\r\n':'')}}));
}
