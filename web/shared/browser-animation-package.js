import {createSha256} from './browser-file-backup.js';
// Animation packages (port addition, docs formats/converted-formats.md): the project's transport form of a body
// animation's frames (a BDT resource of Oddballz version 11, Babyz version 14, or Petz version 14/15). The game's code
// reads the BDT's own bytes from memory at the offsets its BHD gives, so the package only travels and is stored:
// unpacking rebuilds the BDT byte for byte and checks it against the BDT's SHA-256. The BHD is not touched.
// - A BDT is its size (uint32), its version (uint16: 11, 14 or 15), a signature text, and frames one after the other:
//   14 bytes, then per-ball 16-bit values (five for version 14/15, three for version 11), then a 16-bit count of size
//   changes and four bytes each. The package holds everything but the ball values in order (the rest: the bytes before
//   the first frame, then each frame's 14 bytes and its size changes), and each ball value as its difference (modulo
//   65536) from the same ball's value one frame earlier (the first frame's from 0), in byte planes of one byte a ball
//   and frame: the low bytes and the high bytes of each value (ten planes in version 1, six planes in version 2).
// - The package, integers uint32 little-endian: 'PZAN', a version byte (1 for version 14/15 BDTs, 2 for version 11
//   BDTs), three zero bytes, the BDT's size, the offset of its first frame, the ball count, the number of frames, the
//   BDT's SHA-256 (32 bytes), the rest, then the delta planes.
// - Packed: a version 11, 14 or 15 BDT whose size field is its length and that whole frames of the given ball count
//   tile exactly from some offset within its first 512 bytes to its end. Anything else gives null from the packer, and
//   the caller keeps the BDT's bytes.
// - Packages are untrusted: unpacking checks the header's numbers against the package before it reads anything
//   ('corrupt', 'version'), bounds every frame while it walks, wants the rest used up exactly at the BDT's end
//   ('corrupt'), and refuses a rebuilt BDT whose SHA-256 is not the package's ('checksum'). {verify: false} leaves
//   that last check to a caller that checks the rebuilt bytes itself (the byte-file form checks its whole file).
export const BROWSER_ANIMATION_PACKAGE_VERSION=1;
const PACKAGE_V2=2,MAGIC=[0x50,0x5a,0x41,0x4e],HEAD=56,BALLS=256,MAX_V11_BALLS=350,SEARCH=512;
const refuse=reason=>{throw Object.assign(Error(`Unusable animation package (${reason}).`),{reason});};
const HEX=Array.from({length:256},(_,x)=>x.toString(16).padStart(2,'0')),hex=bytes=>{let text='';for(const x of bytes)text+=HEX[x];return text;};
const sha256=bytes=>{const s=createSha256();s.update(bytes);return s.hex();};
const bdtSpec=version=>version===15||version===14?{version:BROWSER_ANIMATION_PACKAGE_VERSION,fields:5,stride:10,maxBalls:BALLS}:
 version===11?{version:PACKAGE_V2,fields:3,stride:6,maxBalls:MAX_V11_BALLS}:null;
const packageSpec=version=>version===BROWSER_ANIMATION_PACKAGE_VERSION?{fields:5,stride:10,maxBalls:BALLS}:
 version===PACKAGE_V2?{fields:3,stride:6,maxBalls:MAX_V11_BALLS}:null;
// The number of whole frames from `first` to the end, or 0 when they do not end there exactly.
function tile(view,size,balls,stride,first){
 let at=first,frames=0;
 while(at<size){
  const trailer=at+14+balls*stride;if(trailer+2>size)return 0;
  const rows=view.getInt16(trailer,true);if(rows<0||rows>balls)return 0;
  at=trailer+2+rows*4;frames++;
 }
 return at===size?frames:0;
}
// The package of a BDT's bytes for its BHD's ball count, or null.
export function packBrowserAnimation(bytes,balls){
 if(!(bytes instanceof Uint8Array)||bytes.length<6||!Number.isSafeInteger(balls)||balls<1)return null;
 const size=bytes.length,view=new DataView(bytes.buffer,bytes.byteOffset,size);
 if(view.getUint32(0,true)!==size)return null;
 const spec=bdtSpec(view.getUint16(4,true));
 if(!spec||balls>spec.maxBalls)return null;
 const {fields,stride}=spec;
 let first=6,frames=0;for(;first<size&&first<SEARCH;first++){frames=tile(view,size,balls,stride,first);if(frames)break;}
 if(!frames)return null;
 const n=frames*balls,rest=size-stride*n,out=new Uint8Array(HEAD+size),header=new DataView(out.buffer),planes=HEAD+rest;
 out.set(MAGIC);out[4]=spec.version;
 [size,first,balls,frames].forEach((x,i)=>header.setUint32(8+4*i,x,true));
 const digest=sha256(bytes);for(let i=0;i<32;i++)out[24+i]=parseInt(digest.slice(i*2,i*2+2),16);
 out.set(bytes.subarray(0,first),HEAD);
 let r=HEAD+first,at=first,previous=-1,k=0;
 while(at<size){
  const values=at+14,trailer=values+balls*stride,end=trailer+2+view.getInt16(trailer,true)*4;
  out.set(bytes.subarray(at,values),r);r+=14;out.set(bytes.subarray(trailer,end),r);r+=end-trailer;
  for(let ball=0;ball<balls;ball++,k++)for(let field=0;field<fields;field++){
   const p=values+ball*stride+field*2,delta=view.getUint16(p,true)-(previous<0?0:view.getUint16(previous+p-values,true))&65535;
   out[planes+field*2*n+k]=delta&255;out[planes+(field*2+1)*n+k]=delta>>8;
  }
  previous=values;at=end;
 }
 return out;
}
// The BDT a package rebuilds (a fresh Uint8Array), or a throw (Error.reason 'corrupt', 'version' or 'checksum').
export function unpackBrowserAnimation(bytes,{verify=true}={}){
 if(!(bytes instanceof Uint8Array)||bytes.length<HEAD||MAGIC.some((x,i)=>bytes[i]!==x))refuse('corrupt');
 const spec=packageSpec(bytes[4]);if(!spec)refuse('version');
 if(bytes[5]||bytes[6]||bytes[7])refuse('corrupt');
 const {fields,stride,maxBalls}=spec;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),[size,first,balls,frames]=[8,12,16,20].map(at=>view.getUint32(at,true));
 const n=frames*balls,rest=size-stride*n;
 // Each frame leaves at least its 14 bytes and its count in the rest; the package is its head and the BDT's bytes.
 if(balls<1||balls>maxBalls||frames<1||first<6||HEAD+size!==bytes.length||rest<first+frames*16)refuse('corrupt');
 const out=new Uint8Array(size),planes=HEAD+rest;
 out.set(bytes.subarray(HEAD,HEAD+first));
 let r=HEAD+first,at=first,previous=-1,k=0;
 for(let frame=0;frame<frames;frame++){
  const values=at+14,trailer=values+balls*stride;
  if(r+16>planes)refuse('corrupt');
  const rows=view.getInt16(r+14,true),length=2+rows*4;
  if(rows<0||rows>balls||r+14+length>planes||trailer+length>size)refuse('corrupt');
  out.set(bytes.subarray(r,r+14),at);out.set(bytes.subarray(r+14,r+14+length),trailer);r+=14+length;
  for(let ball=0;ball<balls;ball++,k++)for(let field=0;field<fields;field++){
   const p=values+ball*stride+field*2,q=previous+p-values,delta=bytes[planes+field*2*n+k]|bytes[planes+(field*2+1)*n+k]<<8;
   const value=delta+(previous<0?0:out[q]|out[q+1]<<8)&65535;
   out[p]=value&255;out[p+1]=value>>8;
  }
  previous=values;at=trailer+length;
 }
 if(at!==size||r!==planes)refuse('corrupt');
 if(verify&&sha256(out)!==hex(bytes.subarray(24,56)))refuse('checksum');
 return out;
}
