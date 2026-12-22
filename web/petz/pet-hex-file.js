import {crc32} from '../shared/browser-file-backup.js';
import {validPetHexAppearance} from './browser-hex-options.js';
import {inspectPetAppearance,PET_INSPECTION_MAX_BYTES} from './pet-save.js';

// The first portrait follows both native checksums. Extend its counted DIB after all original
// padding so an ordinary picture reader still finds each dependent's picture at the next count.
// UTF-8 JSON, CRC32, uint16 byte count, version, signature. Integers are little-endian.
const signature=Uint8Array.of(0x89,0x52,0x46,0x48,0x58,0); // RFHX
const footer=7+signature.length,maxJson=8192,pixels=108*3*80,maxDib=65536;
const marked=(bytes,end)=>signature.every((value,i)=>bytes[end-signature.length+i]===value);
const invalid=()=>{throw new Error('Invalid pet Hex settings in the portrait.');};

// A file without dependents ends at the signature. Search backwards for the same
// signature before any child pictures without decoding unmarked pets at startup.
function hasSignature(bytes){
 for(let i=bytes.lastIndexOf(signature[0]);i>=pixels;i=bytes.lastIndexOf(signature[0],i-1)){
  if(marked(bytes,i+signature.length))return true;
 }
 return false;
}

function portrait(bytes){
 const {pictureOffset:offset}=inspectPetAppearance(bytes,{needs:'report'});
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const dib=offset+4,size=view.getUint32(offset,true),end=dib+size,min=dib+40+pixels;
 if(size>maxDib||end>bytes.length||end<min||
    view.getUint32(dib,true)!==40||view.getInt32(dib+4,true)!==108||view.getInt32(dib+8,true)!==80||
    view.getUint16(dib+12,true)!==1||view.getUint16(dib+14,true)!==24||view.getUint32(dib+16,true)!==0||
    ![0,pixels].includes(view.getUint32(dib+20,true))||view.getUint32(dib+32,true)||view.getUint32(dib+36,true))invalid();
 if(end-min<footer||!marked(bytes,end))return {offset,start:end,end};
 const at=end-footer,length=view.getUint16(at+4,true),start=at-length;
 if(view.getUint8(at+6)!==1||!length||length>maxJson||start<min||start-min>=footer&&marked(bytes,start))invalid();
 const json=bytes.subarray(start,at);
 if(crc32(json)!==view.getUint32(at,true))invalid();
 const appearance=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(json));
 if(!validPetHexAppearance(appearance)||!Object.keys(appearance).length)invalid();
 return {offset,start,end,appearance};
}

function replace(bytes,{offset,start,end},length){
 const size=start-offset-4+length,total=bytes.length-(end-start)+length;
 if(size>maxDib||total>PET_INSPECTION_MAX_BYTES)throw new RangeError('No room for Hex settings in this pet file.');
 const result=new Uint8Array(total);
 result.set(bytes.subarray(0,start));
 new DataView(result.buffer).setUint32(offset,size,true);
 result.set(bytes.subarray(end),start+length);
 return result;
}

export function readPetHexFile(bytes){
 // Older formats and unmarked files use their existing import and export checks.
 if(!(bytes instanceof Uint8Array)||bytes.length>PET_INSPECTION_MAX_BYTES||!hasSignature(bytes))return {bytes};
 try{
  const picture=portrait(bytes);
  if(picture.appearance)return {bytes:replace(bytes,picture,0),appearance:picture.appearance};
 }catch{} // Never remove unknown or damaged data from the original picture.
 return {bytes};
}

export function writePetHexFile(bytes,appearance){
 if(appearance!=null&&!validPetHexAppearance(appearance))throw new TypeError('Invalid pet Hex settings.');
 if(appearance==null||!Object.keys(appearance).length)return readPetHexFile(bytes).bytes;
 const picture=portrait(bytes),json=new TextEncoder().encode(JSON.stringify(appearance));
 if(json.length>maxJson)throw new RangeError('Pet Hex settings are too large.');
 const result=replace(bytes,picture,json.length+footer),at=picture.start+json.length;
 result.set(json,picture.start);
 const view=new DataView(result.buffer);
 view.setUint32(at,crc32(json),true);
 view.setUint16(at+4,json.length,true);
 result[at+6]=1;
 result.set(signature,at+7);
 return result;
}
