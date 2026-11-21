import {createSha256} from './browser-file-backup.js';
// Animation packages (port addition; docs to come, design local/formats-study/DESIGN.md section 3): the project's own
// transport form of a body animation's frames (a BDT resource of Petz 5, version 15). The game's code reads the BDT's
// own bytes from memory at the offsets its BHD gives, so the package only travels and is stored: unpacking rebuilds
// the BDT byte for byte and checks it against the BDT's SHA-256. The BHD is not touched.
// - A BDT is its size (uint32), its version (uint16, 15), a signature text, and frames one after the other: 14 bytes,
//   then five 16-bit values a ball (the BHD's ball count, 67 for a pet), then a 16-bit count of size changes and four
//   bytes each. The package holds everything but the ball values in order (the rest: the bytes before the first frame,
//   then each frame's 14 bytes and its size changes), and each ball value as its difference (modulo 65536) from the
//   same ball's value one frame earlier (the first frame's from 0), in ten planes of one byte a ball and frame: the
//   low bytes and the high bytes of each of the five values. Nothing here compresses: the planes are what HTTP's
//   brotli then packs 26% smaller than the BDT (local/size-study/REPORT.md).
// - The package, integers uint32 little-endian: 'PZAN', a version byte (1), three zero bytes, the BDT's size, the
//   offset of its first frame, the ball count, the number of frames, the BDT's SHA-256 (32 bytes), the rest, then the
//   ten planes.
// - Packed: a version 15 BDT whose size field is its length and that whole frames of the given ball count tile exactly
//   from some offset within its first 512 bytes to its end. Anything else (a version 11 animation of Oddballz, a file
//   the walk does not tile) gives null from the packer, and the caller keeps the BDT's bytes.
// - Packages are untrusted: unpacking checks the header's numbers against the package before it reads anything
//   ('corrupt', 'version'), bounds every frame while it walks, wants the rest used up exactly at the BDT's end
//   ('corrupt'), and refuses a rebuilt BDT whose SHA-256 is not the package's ('checksum'). {verify: false} leaves
//   that last check to a caller that checks the rebuilt bytes itself (the byte-file form checks its whole file).
export const BROWSER_ANIMATION_PACKAGE_VERSION=1;
const MAGIC=[0x50,0x5a,0x41,0x4e],HEAD=56,BDT_VERSION=15,BALLS=256,SEARCH=512;
const refuse=reason=>{throw Object.assign(Error(`Unusable animation package (${reason}).`),{reason});};
const HEX=Array.from({length:256},(_,x)=>x.toString(16).padStart(2,'0')),hex=bytes=>{let text='';for(const x of bytes)text+=HEX[x];return text;};
const sha256=bytes=>{const s=createSha256();s.update(bytes);return s.hex();};
// The number of whole frames from `first` to the end, or 0 when they do not end there exactly.
function tile(view,size,balls,first){
 let at=first,frames=0;
 while(at<size){
  const trailer=at+14+balls*10;if(trailer+2>size)return 0;
  const rows=view.getInt16(trailer,true);if(rows<0||rows>balls)return 0;
  at=trailer+2+rows*4;frames++;
 }
 return at===size?frames:0;
}
// The package of a BDT's bytes for its BHD's ball count, or null.
export function packBrowserAnimation(bytes,balls){
 if(!(bytes instanceof Uint8Array)||bytes.length<6||!Number.isSafeInteger(balls)||balls<1||balls>BALLS)return null;
 const size=bytes.length,view=new DataView(bytes.buffer,bytes.byteOffset,size);
 if(view.getUint32(0,true)!==size||view.getUint16(4,true)!==BDT_VERSION)return null;
 let first=6,frames=0;for(;first<size&&first<SEARCH;first++){frames=tile(view,size,balls,first);if(frames)break;}
 if(!frames)return null;
 const n=frames*balls,rest=size-10*n,out=new Uint8Array(HEAD+size),header=new DataView(out.buffer),planes=HEAD+rest;
 out.set(MAGIC);out[4]=BROWSER_ANIMATION_PACKAGE_VERSION;
 [size,first,balls,frames].forEach((x,i)=>header.setUint32(8+4*i,x,true));
 const digest=sha256(bytes);for(let i=0;i<32;i++)out[24+i]=parseInt(digest.slice(i*2,i*2+2),16);
 out.set(bytes.subarray(0,first),HEAD);
 let r=HEAD+first,at=first,previous=-1,k=0;
 while(at<size){
  const values=at+14,trailer=values+balls*10,end=trailer+2+view.getInt16(trailer,true)*4;
  out.set(bytes.subarray(at,values),r);r+=14;out.set(bytes.subarray(trailer,end),r);r+=end-trailer;
  for(let ball=0;ball<balls;ball++,k++)for(let field=0;field<5;field++){
   const p=values+ball*10+field*2,delta=view.getUint16(p,true)-(previous<0?0:view.getUint16(previous+p-values,true))&65535;
   out[planes+field*2*n+k]=delta&255;out[planes+(field*2+1)*n+k]=delta>>8;
  }
  previous=values;at=end;
 }
 return out;
}
// The BDT a package rebuilds (a fresh Uint8Array), or a throw (Error.reason 'corrupt', 'version' or 'checksum').
export function unpackBrowserAnimation(bytes,{verify=true}={}){
 if(!(bytes instanceof Uint8Array)||bytes.length<HEAD||MAGIC.some((x,i)=>bytes[i]!==x))refuse('corrupt');
 if(bytes[4]!==BROWSER_ANIMATION_PACKAGE_VERSION)refuse('version');if(bytes[5]||bytes[6]||bytes[7])refuse('corrupt');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),[size,first,balls,frames]=[8,12,16,20].map(at=>view.getUint32(at,true));
 const n=frames*balls,rest=size-10*n;
 // Each frame leaves at least its 14 bytes and its count in the rest; the package is its head and the BDT's bytes.
 if(balls<1||balls>BALLS||frames<1||first<6||HEAD+size!==bytes.length||rest<first+frames*16)refuse('corrupt');
 const out=new Uint8Array(size),planes=HEAD+rest;
 out.set(bytes.subarray(HEAD,HEAD+first));
 let r=HEAD+first,at=first,previous=-1,k=0;
 for(let frame=0;frame<frames;frame++){
  const values=at+14,trailer=values+balls*10;
  if(r+16>planes)refuse('corrupt');
  const rows=view.getInt16(r+14,true),length=2+rows*4;
  if(rows<0||rows>balls||r+14+length>planes||trailer+length>size)refuse('corrupt');
  out.set(bytes.subarray(r,r+14),at);out.set(bytes.subarray(r+14,r+14+length),trailer);r+=14+length;
  for(let ball=0;ball<balls;ball++,k++)for(let field=0;field<5;field++){
   const p=values+ball*10+field*2,q=previous+p-values,delta=bytes[planes+field*2*n+k]|bytes[planes+(field*2+1)*n+k]<<8;
   const value=delta+(previous<0?0:out[q]|out[q+1]<<8)&65535;
   out[p]=value&255;out[p+1]=value>>8;
  }
  previous=values;at=trailer+length;
 }
 if(at!==size||r!==planes)refuse('corrupt');
 if(verify&&sha256(out)!==hex(bytes.subarray(24,56)))refuse('checksum');
 return out;
}
