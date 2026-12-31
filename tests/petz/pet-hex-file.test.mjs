import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32} from '../../web/shared/browser-file-backup.js';
import {readPetHexFile,writePetHexFile} from '../../web/petz/pet-hex-file.js';
import {inspectPetAppearance,PET_HEADER_BYTES,PET_STATE_BYTES,sealPetCopy} from '../../web/petz/pet-save.js';
import {ADOPTION_NAMES} from './test-pets.js';

const encode=text=>new TextEncoder().encode(text);
const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
const u32=value=>{const b=new Uint8Array(4);view(b).setUint32(0,value,true);return b;};
function join(...parts){
 const result=new Uint8Array(parts.reduce((n,part)=>n+part.length,0));
 let at=0;
 for(const part of parts){result.set(part,at);at+=part.length;}
 return result;
}
const minDib=40+108*3*80;
function picture(size,colour){
 const dib=new Uint8Array(size),v=view(dib);
 v.setUint32(0,40,true);v.setInt32(4,108,true);v.setInt32(8,80,true);
 v.setUint16(12,1,true);v.setUint16(14,24,true);v.setUint32(20,minDib-40,true);
 dib.fill(colour,40,minDib);dib.fill(0xcd,minDib);
 return join(u32(size),dib);
}
// Only the prefix through the appearance records is needed by the editor reader.
function fixture(size=minDib+5024,kids=0){
 const prefix=new Uint8Array(PET_STATE_BYTES),state=encode('p.f.magicpetzIII\0');
 prefix.set(encode(ADOPTION_NAMES.adopted),2);
 view(prefix).setUint32(0x318,0x0acb0003,true);
 prefix.fill(5,0x320,PET_HEADER_BYTES);
 prefix.set(state,PET_HEADER_BYTES);
 const lnz=Uint8Array.of(0,0xaa,0xcc,0xbb,3);
 const body=join(prefix,new Uint8Array(10),u32(512),new Uint8Array(512),u32(15),new Uint8Array(60),
  u32(512),new Uint8Array(2048),u32(0),state,lnz,lnz,new Uint8Array(4+0xdc8),u32(0),state);
 return sealPetCopy(join(body,encode('PFMAGICPETZIII\0'),picture(size,0x89),
  ...Array.from({length:kids},(_,i)=>picture(minDib+i,i+1))),body.length);
}
const appearance={reframed:{eyePairs:3,tailScale:150,opacity:{0:0,511:100}},texturedIrises:true,
 enableTransparency:false,defaultPalette:'Sea Green',enablePaletteSwaps:true,unlockPalette:false};

test('a portable Hex file changes only the first DIB count and its extension, including on byte views',()=>{
 const size=minDib+5024,source=fixture(size,2);
 const bytes=join(u32(7),source,u32(8)).subarray(4,-4);
 const output=writePetHexFile(bytes,appearance);
 const {pictureOffset:offset}=inspectPetAppearance(output);
 const end=offset+4+size,added=output.length-source.length;
 assert.ok(added>0);
 assert.deepEqual(output.subarray(0,offset),source.subarray(0,offset));
 assert.equal(view(output).getUint32(offset,true),size+added);
 assert.deepEqual(output.subarray(offset+4,end),source.subarray(offset+4,end));
 assert.deepEqual(output.subarray(end+added),source.subarray(end));
 assert.deepEqual(bytes,source);
 assert.deepEqual(readPetHexFile(join(u32(4),output).subarray(4)),{bytes:source,appearance});
});

test('rewriting a file replaces one extension and clearing it restores the original exactly',()=>{
 const bytes=fixture(minDib),once=writePetHexFile(bytes,appearance);
 const next={reframed:{opacity:Object.fromEntries(Array.from({length:512},(_,i)=>[i,100]))}};
 assert.deepEqual(writePetHexFile(once,appearance),once);
 const updated=writePetHexFile(once,next);
 assert.deepEqual(updated,writePetHexFile(bytes,next));
 assert.deepEqual(readPetHexFile(updated),{bytes,appearance:next});
 for(const empty of [null,{}])assert.deepEqual(writePetHexFile(updated,empty),bytes);
});

test('a zero image size is valid for an uncompressed portrait and palette text cannot mimic a picture marker',()=>{
 const bytes=fixture(minDib),offset=inspectPetAppearance(bytes).pictureOffset;
 view(bytes).setUint32(offset+4+20,0,true);
 const options={defaultPalette:'PFMAGICPETZIII'};
 const output=writePetHexFile(bytes,options);
 assert.equal(inspectPetAppearance(output).pictureOffset,offset);
 assert.deepEqual(readPetHexFile(output),{bytes,appearance:options});
});

test('unmarked and unsupported files pass through, even if a pixel sequence resembles a valid extension',()=>{
 const bytes=fixture(minDib),pixels=bytes.slice(),older=bytes.slice();
 const suffix=writePetHexFile(bytes,appearance).subarray(bytes.length);
 pixels.set(suffix,pixels.length-suffix.length);
 view(older).setUint32(0x318,0x0acb0002,true);
 for(const original of [bytes,pixels,older,Uint8Array.of(0x89)]){
  assert.equal(readPetHexFile(original).bytes,original);
  assert.equal(writePetHexFile(original,null),original);
 }
});

test('damaged data and unsupported versions cannot remove pixels, set options or stack extensions',()=>{
 const bytes=fixture(),output=writePetHexFile(bytes,{reframed:{heads:2}});
 const {pictureOffset}=inspectPetAppearance(output),footer=output.length-13;
 for(const damage of [
  b=>{b[bytes.length]^=1;},
  b=>{b[footer+6]++;},
  b=>{view(b).setUint16(footer+4,8193,true);},
  b=>{view(b).setUint16(footer+4,6000,true);},
  b=>{view(b).setUint32(pictureOffset,b.length,true);},
  b=>{view(b).setUint32(pictureOffset+8,24,true);},
  b=>{b[0x320]^=1;},
  b=>{b[PET_HEADER_BYTES+80]^=1;},
  b=>{
   b[bytes.length]=0xff;
   view(b).setUint32(footer,crc32(b.subarray(bytes.length,footer)),true);
  },
  b=>{ // A correctly checksummed but unsupported number of heads.
   b.set(encode('{"reframed":{"heads":9}}'),bytes.length);
   view(b).setUint32(footer,crc32(b.subarray(bytes.length,footer)),true);
  },
 ]){
  const damaged=output.slice();damage(damaged);
  const result=readPetHexFile(damaged);
  assert.equal(result.bytes,damaged);
  assert.equal(result.appearance,undefined);
  assert.throws(()=>writePetHexFile(damaged,appearance));
 }
 const stacked=join(output,output.subarray(bytes.length));
 view(stacked).setUint32(pictureOffset,stacked.length-pictureOffset-4,true);
 assert.equal(readPetHexFile(stacked).bytes,stacked);
 assert.throws(()=>writePetHexFile(stacked,appearance));
});

test('rejects invalid appearance fields and a portrait with no room left',()=>{
 const bytes=fixture();
 for(const invalid of [[],{eyePairs:2},{reframed:{heads:0}},{reframed:{opacity:{512:40}}},{defaultPalette:'../bad'}]){
  assert.throws(()=>writePetHexFile(bytes,invalid),TypeError);
 }
 assert.throws(()=>writePetHexFile(fixture(65536),appearance),RangeError);
});
