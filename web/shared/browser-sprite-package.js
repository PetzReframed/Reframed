import {createSha256} from './browser-file-backup.js';
// Sprite packages (port addition; docs to come, design local/formats-study/DESIGN.md section 1): the project's own
// transport form of a sprite (an SPR resource: sequences of run-length coded frames, the game's frame routine 43a970).
// The game's code, a port of the original machine code, reads the sprite's own bytes from memory, so the package only
// travels and is stored: unpacking rebuilds the sprite byte for byte and checks it against the sprite's SHA-256.
// - A frame is command bytes (skip a run of transparent pixels, or a run of literal pixels follows) and the literal
//   pixels: 8-bit palette indices (coding 1) or 24-bit B, G, R (coding 2, and 3 with two opacity bits in the command).
//   The package holds every other byte of the sprite in order (S: tables, names, frame records, commands), the 8-bit
//   literals as they are (L8), and the 24-bit literals as prediction residuals in three planes (G, B, R), one byte a
//   pixel each, with one predictor a 24-bit frame (M):
//     0  the clamped gradient of the left, upper and upper-left opaque pixels (the left one, else the upper one, else
//        the frame's previous literal pixel, else 0), on B, G, R;
//     1  the same on G, B-G, R-G;
//     2  the pixel at the same place of the sequence's previous 24-bit frame when that frame has the same size and is
//        opaque there, else predictor 0's.
//   The packer takes, for each frame, the predictor whose residuals are smallest. Nothing here compresses: the planes
//   are what HTTP's brotli then packs 20% smaller than the sprite (local/size-study/REPORT.md).
// - The package, integers uint32 little-endian: 'PZSP', a version byte (1), three zero bytes, the sprite's size, the
//   lengths of S and L8, the number of 24-bit frames, the number of 24-bit literal pixels, the sprite's SHA-256
//   (32 bytes), then S, L8, M and the planes G, B, R.
// - Packed: a sprite the frame walk covers exactly (sequences and frames apart and in order, codings 1 to 3, every
//   frame ending where its length says) that has 24-bit literal pixels. Anything else gives null from the packer, and
//   the caller keeps the sprite's bytes.
// - Packages are untrusted: unpacking checks the header's lengths against the package before it reads anything
//   ('corrupt', 'version'), bounds every read, copy and frame buffer while it walks ('corrupt'), wants every stream
//   used up exactly, and refuses a rebuilt sprite whose SHA-256 is not the package's ('checksum'). {verify: false}
//   leaves that last check to a caller that checks the rebuilt bytes itself (the byte-file form checks its whole file).
export const BROWSER_SPRITE_PACKAGE_VERSION=1;
const MAGIC=[0x50,0x5a,0x53,0x50],HEAD=60,AREA=1<<24;
const refuse=reason=>{throw Object.assign(Error(`Unusable sprite package (${reason}).`),{reason});};
const HEX=Array.from({length:256},(_,x)=>x.toString(16).padStart(2,'0')),hex=bytes=>{let text='';for(const x of bytes)text+=HEX[x];return text;};
const sha256=bytes=>{const s=createSha256();s.update(bytes);return s.hex();};
const med=(a,b,c)=>c>=(a>b?a:b)?(a<b?a:b):c<=(a<b?a:b)?(a>b?a:b):a+b-c;
// The prediction of pixel q (pix: the frame's B, G, R so far; mask: 1 where a pixel is opaque) in the predictor's own
// values, into P: green, then blue and red (less green for predictor 1).
function predict(mode,q,w,pix,mask,old,oldMask,last,P){
 if(mode===2&&old!==null&&oldMask[q]===1){const s=q*3;P[0]=old[s+1];P[1]=old[s];P[2]=old[s+2];return;}
 const left=q%w>0&&mask[q-1]===1,up=q>=w&&mask[q-w]===1;
 if(!left&&!up){P[0]=last[0];P[1]=last[1];P[2]=last[2];return;}
 if(left&&up&&mask[q-w-1]===1){
  const a=(q-1)*3,b=(q-w)*3,c=(q-w-1)*3,ga=pix[a+1],gb=pix[b+1],gc=pix[c+1];
  P[0]=med(ga,gb,gc);
  if(mode===1){P[1]=med(pix[a]-ga&255,pix[b]-gb&255,pix[c]-gc&255);P[2]=med(pix[a+2]-ga&255,pix[b+2]-gb&255,pix[c+2]-gc&255);}
  else{P[1]=med(pix[a],pix[b],pix[c]);P[2]=med(pix[a+2],pix[b+2],pix[c+2]);}
  return;
 }
 const s=(left?q-1:q-w)*3,g=pix[s+1];P[0]=g;
 if(mode===1){P[1]=pix[s]-g&255;P[2]=pix[s+2]-g&255;}else{P[1]=pix[s];P[2]=pix[s+2];}
}
// A whole frame's residuals under one predictor: their cost (G null), or written to the planes from `at` (the next
// free place is answered). Every neighbour a prediction reads lies before its pixel, so the finished mask serves.
function pass(mode,area,w,pix,mask,old,oldMask,last,P,G,B,R,at){
 let sum=0;last[0]=last[1]=last[2]=0;
 for(let q=0;q<area;q++){
  if(mask[q]!==1)continue;
  predict(mode,q,w,pix,mask,old,oldMask,last,P);
  const s=q*3,g=pix[s+1],t1=mode===1?pix[s]-g&255:pix[s],t2=mode===1?pix[s+2]-g&255:pix[s+2];
  const a=g-P[0]&255,b=t1-P[1]&255,c=t2-P[2]&255;
  if(G===null)sum+=(a<128?a:256-a)+(b<128?b:256-b)+(c<128?c:256-c);else{G[at]=a;B[at]=b;R[at]=c;at++;}
  last[0]=g;last[1]=t1;last[2]=t2;
 }
 return G===null?sum:at;
}
// One walk for both directions, so that they cannot disagree about where a byte belongs. parts null: data is the
// sprite, and its streams are answered. Else data is unused and parts ({total, S, L8, M, G, B, R}) rebuild the sprite.
// The sprite is read where it is being rebuilt: every byte the walk interprets has been copied from S first.
function walk(data,parts){
 const decode=parts!==null,total=decode?parts.total:data.length,src=decode?new Uint8Array(total):data;
 const view=new DataView(src.buffer,src.byteOffset,total),room=decode?0:Math.floor(total/3);
 const S=decode?parts.S:new Uint8Array(total),L8=decode?parts.L8:new Uint8Array(total),M=decode?parts.M:[];
 const G=decode?parts.G:new Uint8Array(room),B=decode?parts.B:new Uint8Array(room),R=decode?parts.R:new Uint8Array(room);
 const P=new Int32Array(3),last=new Int32Array(3),pool=[{pix:new Uint8Array(0),mask:new Uint8Array(0)},{pix:new Uint8Array(0),mask:new Uint8Array(0)}];
 let op=0,sp=0,l8=0,mr=0,pr=0,slot=0;
 // The sprite's bytes up to `to` are plain ones: taken from S, or given to it.
 const keep=to=>{
  if(to<op||to>total)refuse('corrupt');
  const n=to-op;
  if(decode){if(n>S.length-sp)refuse('corrupt');src.set(S.subarray(sp,sp+n),op);}else S.set(data.subarray(op,to),sp);
  sp+=n;op=to;
 };
 keep(4);const count=view.getUint32(0,true);if(count<1||count>total/4)refuse('corrupt');
 const base=4+4*count;keep(base);
 const starts=new Uint32Array(count);for(let i=0;i<count;i++)starts[i]=view.getUint32(4+4*i,true);starts.sort();
 for(const start of starts){
  let at=base+start;keep(at+1);const length=src[at];at+=1+(length?length+1:0);keep(at+8);
  const frames=view.getUint32(at+4,true);keep(at+8+24*frames+4);
  const live=[];
  for(let i=0,r=at+8;i<frames;i++,r+=24){
   const h=view.getUint16(r+8,true),w=view.getUint16(r+10,true),enc=view.getUint32(r+20,true);
   if(enc!==5&&w&&h)live.push({off:view.getUint32(r+12,true),w,h,enc});
  }
  at+=8+24*frames;const size=view.getInt32(at,true),pay=at+4;
  live.sort((a,b)=>a.off-b.off);
  let lastOff=-1,prev=null,prevW=0,prevH=0;
  for(const {off,w,h,enc} of live){
   if(off===lastOff||enc<1||enc>3)refuse('corrupt');lastOff=off;
   const fs=pay+off;keep(fs+4);
   const limit=Math.min(fs+view.getUint32(fs,true),pay+Math.max(size,0)),area=w*h,colour=enc!==1;
   // A command byte covers at most 128 pixels, which bounds the frame buffers by the bytes the frame really has.
   if(limit>total||area>AREA||area>(limit-op)*128)refuse('corrupt');
   let old=null,oldMask=null,mode=0,pix=null,mask=null;
   if(colour){
    const frame=pool[slot];
    if(frame.mask.length<area){frame.mask=new Uint8Array(area);frame.pix=new Uint8Array(area*3);}else frame.mask.fill(0,0,area);
    ({pix,mask}=frame);
    if(prev!==null&&prevW===w&&prevH===h){old=prev.pix;oldMask=prev.mask;}
    if(decode){if(mr>=M.length)refuse('corrupt');mode=M[mr++];if(mode>2)refuse('corrupt');}
    else{
     // The frame's pixels and mask first, then the predictor with the smallest residuals, then its planes.
     let p=op,q=0;
     while(p<limit&&q<area){
      const c=data[p++],n=enc===3?c&63||64:c&127||128;
      if(enc===3?(c&0xc0)!==0:!(c&0x80)){
       if(n*3>limit-p||n>area-q)refuse('corrupt');
       pix.set(data.subarray(p,p+n*3),q*3);mask.fill(1,q,q+n);p+=n*3;
      }
      q+=n;
     }
     if(p!==limit||q!==area)refuse('corrupt');
     let best=Infinity;
     for(let m=0;m<(old===null?2:3);m++){const sum=pass(m,area,w,pix,mask,old,oldMask,last,P,null,null,null,0);if(sum<best){best=sum;mode=m;}}
     pr=pass(mode,area,w,pix,mask,old,oldMask,last,P,G,B,R,pr);M.push(mode);
    }
    prev=frame;prevW=w;prevH=h;slot^=1;
   }else prev=null;
   let pos=0;last[0]=last[1]=last[2]=0;
   while(op<limit&&pos<area){
    if(decode){if(sp>=S.length)refuse('corrupt');src[op]=S[sp];}else S[sp]=data[op];
    sp++;
    const c=src[op++],n=enc===3?c&63||64:c&127||128;
    if(enc===3?(c&0xc0)!==0:!(c&0x80)){
     const bytes=colour?n*3:n;if(bytes>limit-op)refuse('corrupt');
     if(!colour){
      if(decode){if(bytes>L8.length-l8)refuse('corrupt');for(let i=0;i<bytes;i++)src[op+i]=L8[l8+i];}
      else for(let i=0;i<bytes;i++)L8[l8+i]=data[op+i];
      l8+=bytes;
     }else if(decode){
      if(n>area-pos||n>G.length-pr)refuse('corrupt');
      for(let k=0;k<n;k++,pr++){
       const q=pos+k;predict(mode,q,w,pix,mask,old,oldMask,last,P);
       const g=G[pr]+P[0]&255,t1=B[pr]+P[1]&255,t2=R[pr]+P[2]&255,b=mode===1?t1+g&255:t1,r=mode===1?t2+g&255:t2,d=op+k*3,s=q*3;
       src[d]=pix[s]=b;src[d+1]=pix[s+1]=g;src[d+2]=pix[s+2]=r;mask[q]=1;last[0]=g;last[1]=t1;last[2]=t2;
      }
     }
     op+=bytes;
    }
    pos+=n;
   }
   if(op!==limit||pos!==area)refuse('corrupt');
  }
 }
 keep(total);
 if(decode){if(sp!==S.length||l8!==L8.length||mr!==M.length||pr!==G.length)refuse('corrupt');return src;}
 return{S:S.subarray(0,sp),L8:L8.subarray(0,l8),M:Uint8Array.from(M),G:G.subarray(0,pr),B:B.subarray(0,pr),R:R.subarray(0,pr)};
}
// The package of a sprite's bytes, or null for anything the walk does not cover and for a sprite without 24-bit
// literal pixels (nothing to gain). Whether a package is used is the caller's choice (only where it is smaller).
export function packBrowserSprite(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<8||bytes.length>0xffffffff)return null;
 let made;try{made=walk(bytes,null);}catch(error){if(error?.reason)return null;throw error;}
 const {S,L8,M,G,B,R}=made,n=G.length;if(!n)return null;
 const out=new Uint8Array(HEAD+S.length+L8.length+M.length+3*n),view=new DataView(out.buffer);
 out.set(MAGIC);out[4]=BROWSER_SPRITE_PACKAGE_VERSION;
 [bytes.length,S.length,L8.length,M.length,n].forEach((x,i)=>view.setUint32(8+4*i,x,true));
 const digest=sha256(bytes);for(let i=0;i<32;i++)out[28+i]=parseInt(digest.slice(i*2,i*2+2),16);
 let at=HEAD;for(const part of[S,L8,M,G,B,R]){out.set(part,at);at+=part.length;}
 return out;
}
// The sprite a package rebuilds (a fresh Uint8Array), or a throw (Error.reason 'corrupt', 'version' or 'checksum').
export function unpackBrowserSprite(bytes,{verify=true}={}){
 if(!(bytes instanceof Uint8Array)||bytes.length<HEAD||MAGIC.some((x,i)=>bytes[i]!==x))refuse('corrupt');
 if(bytes[4]!==BROWSER_SPRITE_PACKAGE_VERSION)refuse('version');if(bytes[5]||bytes[6]||bytes[7])refuse('corrupt');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),[total,s,l8,m,n]=[8,12,16,20,24].map(at=>view.getUint32(at,true));
 if(!m||!n||s+l8+3*n!==total||HEAD+s+l8+m+3*n!==bytes.length)refuse('corrupt');
 let at=HEAD;const part=length=>bytes.subarray(at,at+=length);
 const out=walk(null,{total,S:part(s),L8:part(l8),M:part(m),G:part(n),B:part(n),R:part(n)});
 if(verify&&sha256(out)!==hex(bytes.subarray(28,60)))refuse('checksum');
 return out;
}
