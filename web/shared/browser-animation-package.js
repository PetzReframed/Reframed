import {createSha256} from './browser-file-backup.js';
import {markOwnedBallzPositions} from './ballz-animations.js';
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
 if(!(bytes instanceof Uint8Array)||bytes.length<HEAD||bytes[0]!==0x50||bytes[1]!==0x5a||bytes[2]!==0x41||bytes[3]!==0x4e)refuse('corrupt');
 const spec=packageSpec(bytes[4]);if(!spec)refuse('version');
 if(bytes[5]||bytes[6]||bytes[7])refuse('corrupt');
 const {fields,stride,maxBalls}=spec;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const size=view.getUint32(8,true),first=view.getUint32(12,true),balls=view.getUint32(16,true),frames=view.getUint32(20,true);
 const n=frames*balls,rest=size-stride*n;
 // Each frame leaves at least its 14 bytes and its count in the rest; the package is its head and the BDT's bytes.
 if(balls<1||balls>maxBalls||frames<1||first<6||HEAD+size!==bytes.length||rest<first+frames*16)refuse('corrupt');
 const out=new Uint8Array(size),planes=HEAD+rest;
 out.set(bytes.subarray(HEAD,HEAD+first));
 let r=HEAD+first,at=first,k=0;

 // Hoist delta-plane base offsets and keep per-ball running uint16 accumulators
 // so the inner loop avoids nested field loops, multiplications, and re-reading out[].
 const prev=new Uint16Array(balls*fields);
 if(fields===5){
  const p0Lo=planes,p0Hi=planes+n,p1Lo=planes+2*n,p1Hi=planes+3*n,p2Lo=planes+4*n,p2Hi=planes+5*n;
  const p3Lo=planes+6*n,p3Hi=planes+7*n,p4Lo=planes+8*n,p4Hi=planes+9*n;
  for(let frame=0;frame<frames;frame++){
   const values=at+14,trailer=values+balls*10;
   if(r+16>planes)refuse('corrupt');
   const rows=((bytes[r+14]|(bytes[r+15]<<8))<<16)>>16,length=2+rows*4;
   if(rows<0||rows>balls||r+14+length>planes||trailer+length>size)refuse('corrupt');
   out.set(bytes.subarray(r,r+14),at);out.set(bytes.subarray(r+14,r+14+length),trailer);r+=14+length;
   for(let ball=0;ball<balls;ball++,k++){
    const p=values+ball*10,s=ball*5;
    const v0=(prev[s]+(bytes[p0Lo+k]|(bytes[p0Hi+k]<<8)))&65535;prev[s]=v0;
    const v1=(prev[s+1]+(bytes[p1Lo+k]|(bytes[p1Hi+k]<<8)))&65535;prev[s+1]=v1;
    const v2=(prev[s+2]+(bytes[p2Lo+k]|(bytes[p2Hi+k]<<8)))&65535;prev[s+2]=v2;
    const v3=(prev[s+3]+(bytes[p3Lo+k]|(bytes[p3Hi+k]<<8)))&65535;prev[s+3]=v3;
    const v4=(prev[s+4]+(bytes[p4Lo+k]|(bytes[p4Hi+k]<<8)))&65535;prev[s+4]=v4;
    out[p]=v0&255;out[p+1]=v0>>8;
    out[p+2]=v1&255;out[p+3]=v1>>8;
    out[p+4]=v2&255;out[p+5]=v2>>8;
    out[p+6]=v3&255;out[p+7]=v3>>8;
    out[p+8]=v4&255;out[p+9]=v4>>8;
   }
   at=trailer+length;
  }
 }else{
  const p0Lo=planes,p0Hi=planes+n,p1Lo=planes+2*n,p1Hi=planes+3*n,p2Lo=planes+4*n,p2Hi=planes+5*n;
  for(let frame=0;frame<frames;frame++){
   const values=at+14,trailer=values+balls*6;
   if(r+16>planes)refuse('corrupt');
   const rows=((bytes[r+14]|(bytes[r+15]<<8))<<16)>>16,length=2+rows*4;
   if(rows<0||rows>balls||r+14+length>planes||trailer+length>size)refuse('corrupt');
   out.set(bytes.subarray(r,r+14),at);out.set(bytes.subarray(r+14,r+14+length),trailer);r+=14+length;
   for(let ball=0;ball<balls;ball++,k++){
    const p=values+ball*6,s=ball*3;
    const v0=(prev[s]+(bytes[p0Lo+k]|(bytes[p0Hi+k]<<8)))&65535;prev[s]=v0;
    const v1=(prev[s+1]+(bytes[p1Lo+k]|(bytes[p1Hi+k]<<8)))&65535;prev[s+1]=v1;
    const v2=(prev[s+2]+(bytes[p2Lo+k]|(bytes[p2Hi+k]<<8)))&65535;prev[s+2]=v2;
    out[p]=v0&255;out[p+1]=v0>>8;
    out[p+2]=v1&255;out[p+3]=v1>>8;
    out[p+4]=v2&255;out[p+5]=v2>>8;
   }
   at=trailer+length;
  }
 }
 if(at!==size||r!==planes)refuse('corrupt');
 if(verify&&sha256(out)!==hex(bytes.subarray(24,56)))refuse('checksum');
 return out;
}

// Direct single-pass PZAN -> Ballz animation arena decoder.
// Skips building, writing, and re-parsing an intermediate .bdt byte buffer when
// the package comes from an already SHA-256-verified packet or bundle slice.
export function unpackBrowserAnimationFrames(bytes,directory,groupIndex){
 if(!(bytes instanceof Uint8Array)||bytes.length<HEAD||bytes[0]!==0x50||bytes[1]!==0x5a||bytes[2]!==0x41||bytes[3]!==0x4e)refuse('corrupt');
 const spec=packageSpec(bytes[4]);if(!spec)refuse('version');
 if(bytes[5]||bytes[6]||bytes[7])refuse('corrupt');
 if(!directory||typeof directory!=='object'||!Array.isArray(directory.groups))throw new TypeError('Ballz animation frames require a decoded directory.');
 if(!Number.isInteger(groupIndex)||groupIndex<0||groupIndex>=directory.groups.length)throw new RangeError(`The BHD has no animation ${groupIndex}.`);
 const range=directory.groups[groupIndex];
 const {fields,stride,maxBalls}=spec;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const size=view.getUint32(8,true),first=view.getUint32(12,true),balls=view.getUint32(16,true),frameCount=view.getUint32(20,true);
 const n=frameCount*balls,rest=size-stride*n;
 if(balls<1||balls>maxBalls||balls!==directory.ballCount||frameCount<1||frameCount!==range.offsets.length||first<6||HEAD+size!==bytes.length||rest<first+frameCount*16)refuse('corrupt');

 const bdtVersion=bytes[HEAD+4]|(bytes[HEAD+5]<<8);
 if((bytes[HEAD]|(bytes[HEAD+1]<<8)|(bytes[HEAD+2]<<16)|(bytes[HEAD+3]<<24))>>>0!==size||bdtVersion!==directory.version)refuse('corrupt');
 let nulRel=-1;
 for(let i=6;i<first;i++){if(bytes[HEAD+i]===0){nulRel=i;break;}}
 if(nulRel<0||nulRel+1!==first)refuse('corrupt');
 let signature='';
 for(let i=6;i<nulRel;i++)signature+=String.fromCharCode(bytes[HEAD+i]);

 const boundsStride16=6,posStride16=3*balls;
 const wordsStride16=stride===10?2*balls:0,rotStride8=stride===10?3*balls:0,trailStride8=stride===10?balls:0;
 const totalBounds16=frameCount*boundsStride16,totalPos16=frameCount*posStride16,totalWords16=frameCount*wordsStride16;
 const byteOffsetRot=(totalBounds16+totalPos16+totalWords16)*2;
 const totalRot8=frameCount*rotStride8,byteOffsetTrail=byteOffsetRot+totalRot8;
 const arenaBuffer=new ArrayBuffer(byteOffsetTrail+frameCount*trailStride8);
 const arenaI16=new Int16Array(arenaBuffer,0,totalBounds16+totalPos16);
 const arenaU16=stride===10?new Uint16Array(arenaBuffer,(totalBounds16+totalPos16)*2,totalWords16):null;
 const arenaRot=stride===10?new Int8Array(arenaBuffer,byteOffsetRot,totalRot8):null;
 const arenaTrail=stride===10?new Uint8Array(arenaBuffer,byteOffsetTrail,frameCount*trailStride8):null;

 const planes=HEAD+rest,prev=new Uint16Array(balls*fields);
 const offsets=range.offsets,frames=new Array(frameCount);
 let r=HEAD+first,at=first,k=0;

 const p0Lo=planes,p0Hi=planes+n,p1Lo=planes+2*n,p1Hi=planes+3*n,p2Lo=planes+4*n,p2Hi=planes+5*n;
 const p3Lo=planes+6*n,p3Hi=planes+7*n,p4Lo=planes+8*n,p4Hi=planes+9*n;

 for(let f=0;f<frameCount;f++){
  if(offsets[f]!==at||r+16>planes)refuse('corrupt');
  const changeCount=((bytes[r+14]|(bytes[r+15]<<8))<<16)>>16,trailerLen=2+changeCount*4;
  const trailerAt=at+14+balls*stride;
  if(changeCount<0||changeCount>balls||r+14+trailerLen>planes||trailerAt+trailerLen>size)refuse('corrupt');

  const boundsBase=f*boundsStride16;
  for(let i=0;i<6;i++)arenaI16[boundsBase+i]=bytes[r+i*2]|(bytes[r+i*2+1]<<8);
  const flags=bytes[r+12]|(bytes[r+13]<<8);
  const sizeChanges=new Array(changeCount);
  for(let row=0;row<changeCount;row++){
   const sp=r+16+row*4;
   const ball=((bytes[sp]|(bytes[sp+1]<<8))<<16)>>16;
   const delta=((bytes[sp+2]|(bytes[sp+3]<<8))<<16)>>16;
   if(ball<0||ball>=balls)throw new RangeError('A BDT size change names no ball.');
   sizeChanges[row]=[ball,delta];
  }
  r+=14+trailerLen;

  const posOffset=totalBounds16+f*posStride16;
  const positions=markOwnedBallzPositions(arenaI16.subarray(posOffset,posOffset+posStride16));
  let rotations=null,trailingBytes=null,rawWords=null;
  if(stride===6){
   for(let ball=0;ball<balls;ball++,k++){
    const s=ball*3,pIdx=posOffset+s;
    const v0=(prev[s]+(bytes[p0Lo+k]|(bytes[p0Hi+k]<<8)))&65535;prev[s]=v0;
    const v1=(prev[s+1]+(bytes[p1Lo+k]|(bytes[p1Hi+k]<<8)))&65535;prev[s+1]=v1;
    const v2=(prev[s+2]+(bytes[p2Lo+k]|(bytes[p2Hi+k]<<8)))&65535;prev[s+2]=v2;
    arenaI16[pIdx]=v0;arenaI16[pIdx+1]=v1;arenaI16[pIdx+2]=v2;
   }
  }else{
   const rotOffset=f*rotStride8,trailOffset=f*trailStride8,wordsOffset=f*wordsStride16;
   rotations=arenaRot.subarray(rotOffset,rotOffset+rotStride8);
   trailingBytes=arenaTrail.subarray(trailOffset,trailOffset+trailStride8);
   rawWords=arenaU16.subarray(wordsOffset,wordsOffset+wordsStride16);
   for(let ball=0;ball<balls;ball++,k++){
    const s=ball*5,pIdx=posOffset+3*ball,rIdx=rotOffset+3*ball,wIdx=wordsOffset+2*ball;
    const v0=(prev[s]+(bytes[p0Lo+k]|(bytes[p0Hi+k]<<8)))&65535;prev[s]=v0;
    const v1=(prev[s+1]+(bytes[p1Lo+k]|(bytes[p1Hi+k]<<8)))&65535;prev[s+1]=v1;
    const v2=(prev[s+2]+(bytes[p2Lo+k]|(bytes[p2Hi+k]<<8)))&65535;prev[s+2]=v2;
    const v3=(prev[s+3]+(bytes[p3Lo+k]|(bytes[p3Hi+k]<<8)))&65535;prev[s+3]=v3;
    const v4=(prev[s+4]+(bytes[p4Lo+k]|(bytes[p4Hi+k]<<8)))&65535;prev[s+4]=v4;
    arenaI16[pIdx]=v0;arenaI16[pIdx+1]=v1;arenaI16[pIdx+2]=v2;
    arenaRot[rIdx]=v3&255;arenaRot[rIdx+1]=v3>>8;arenaRot[rIdx+2]=v4&255;
    arenaTrail[trailOffset+ball]=v4>>8;
    arenaU16[wIdx]=v3;arenaU16[wIdx+1]=v4;
   }
  }

  frames[f]={
   offset:at,
   bounds:arenaI16.subarray(boundsBase,boundsBase+6),
   flags,
   positions,
   rotations,
   trailingBytes,
   rawWords,
   sizeChanges,
  };
  at=trailerAt+trailerLen;
 }
 if(at!==size||r!==planes)refuse('corrupt');
 return{version:directory.version,group:groupIndex,firstFrame:range.first,signature,frames};
}
