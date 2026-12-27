// Oddballz ballz (web/oddballz/ballz.js, lnz.js): the LNZ as the program reads it, the version 11 animations, the
// turning tables and the pose of a frame (ODDBALLZ.WAD 1030:4e80 with 1030:61a8). The first tests make their own
// inputs and need nothing; the last ones read the asset tree (resources/oddballz/) and are skipped, with the reason,
// without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ODDBALLZ_COS,ODDBALLZ_SIN,ODDBALLZ_PI,oddballzAngleOf,oddballzWrapAngle,readOddballzBallzHeader,readOddballzBallzFrames,createOddballzBallz,poseOddballzFrame} from '../../web/oddballz/ballz.js';
import {readOddballzLnz,oddballzScan,readOddballzLnzModel,emptyOddballzLnzModel,ODDBALLZ_KEY_BALLS} from '../../web/oddballz/lnz.js';

const root=fileURLToPath(new URL('../..',import.meta.url)),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const ascii=text=>Uint8Array.from(text,c=>c.charCodeAt(0));

// ---- The turning tables, against sine and cosine worked out a second way, exactly, in whole numbers. ----
// The program stores the angle as a double; that double's exact value is taken here as a fraction m / 2^e and its
// sine and cosine summed as power series in 2^-200 fixed point, far below anything that could move a cut.
const BITS=200n,ONE=1n<<BITS;
function exactAngle(a){const view=new DataView(new ArrayBuffer(8));view.setFloat64(0,a);const hi=view.getUint32(0),lo=view.getUint32(4),sign=hi>>>31?-1n:1n,exp=(hi>>>20)&0x7ff;
 if(exp===0)return 0n;const mantissa=(BigInt(hi&0xfffff)<<32n|BigInt(lo))|1n<<52n,shift=BigInt(exp-1075)+BITS;return sign*(shift>=0n?mantissa<<shift:mantissa>>-shift);}
function series(x,cos){let term=cos?ONE:x,sum=term;for(let n=cos?1n:1n;n<80n;n++){const k=cos?2n*n:2n*n+1n;term=-term*x/ONE*x/ONE/(k*(k-1n));sum+=term;if(term===0n)break;}return sum;}
// The x87 hands back its result rounded to a 64-bit significand (to nearest, ties to even); __ftol then cuts toward
// zero, as BigInt division does.
function extended(v){const sign=v<0n?-1n:1n,a=v<0n?-v:v;if(!a)return 0n;const shift=BigInt(a.toString(2).length-64);if(shift<=0n)return v;
 let q=a>>shift;const rem=a-(q<<shift),half=1n<<(shift-1n);if(rem>half||rem===half&&q&1n)q++;return sign*(q<<shift);}
const cut=v=>extended(v)*256n/ONE;
const distance=v=>{const scaled=v*256n,frac=((scaled%ONE)+ONE)%ONE;return frac<ONE-frac?frac:ONE-frac;};

test('the turning tables are cos and sin of the program\'s angles times 256, cut toward zero, entry for entry',()=>{
 assert.equal(ODDBALLZ_PI,3.14159265358979);assert.notEqual(ODDBALLZ_PI,Math.PI);
 assert.equal(ODDBALLZ_COS.length,257);assert.equal(ODDBALLZ_SIN.length,257);
 let close=0;
 for(let k=0;k<=256;k++){
  const x=exactAngle((k-128)*ODDBALLZ_PI/256*2),c=series(x,true),s=series(x,false);
  assert.equal(ODDBALLZ_COS[k],Number(cut(c)),`cos ${k-128}`);assert.equal(ODDBALLZ_SIN[k],Number(cut(s)),`sin ${k-128}`);
  // No entry lies so near a whole number that an x87 cos or sin a little off could cut it the other way, but the
  // ten at 0, a quarter and a half turn: there the exact values are 256 and 0, 4e-13 and +-256 less 3e-28,
  // -256 plus 3e-28 and 8e-13. Rounded to 64 bits and cut they give 256, 0, 0, +-256, -256, 0; that the program's
  // sin at +-64 and cos at +-128 come back as exactly +-1 (and not one step below) is taken, not proved.
  for(const v of [c,s])if(distance(v)<ONE>>40n)close++;
 }
 assert.equal(close,10,'the whole entries: angles 0, +-64, +-128, cos and sin each');
 assert.deepEqual([ODDBALLZ_COS[128],ODDBALLZ_SIN[128],ODDBALLZ_COS[192],ODDBALLZ_SIN[192],ODDBALLZ_COS[64],ODDBALLZ_SIN[64],ODDBALLZ_COS[0],ODDBALLZ_SIN[0],ODDBALLZ_COS[256],ODDBALLZ_SIN[256]],[256,0,0,256,0,-256,-256,0,-256,0]);
 // Cut, not rounded: 255.92... is 255.
 assert.deepEqual([ODDBALLZ_COS[129],ODDBALLZ_SIN[129],ODDBALLZ_SIN[127]],[255,6,-6]);
 assert.equal(sha(new Uint8Array(new Int32Array([...ODDBALLZ_COS,...ODDBALLZ_SIN]).buffer)),'4255716230d5f942d34b8e52bca6f0025029eda1d2d5da393e5158b2948061c4');
});

test('angles: the line\'s angle in 256ths of a turn, cut toward zero; wrapping into -128..128',()=>{
 // The program divides by its own 2PI, 6.28318530717959, a little more than 2PI: a half turn comes to
 // 127.99999999999993 and is cut to 127, a quarter to 63, an eighth to 31.
 assert.deepEqual([oddballzAngleOf(0,0),oddballzAngleOf(0,5),oddballzAngleOf(0,-5),oddballzAngleOf(5,0),oddballzAngleOf(-5,0),oddballzAngleOf(1,1),oddballzAngleOf(-1,-1),oddballzAngleOf(1,100)],[0,0,127,63,-63,31,-95,0]);
 assert.equal(256*Math.PI/6.28318530717959,127.99999999999993);
 assert.deepEqual([oddballzAngleOf(3,100),oddballzAngleOf(-3,100)],[1,-1]);
 assert.deepEqual([oddballzWrapAngle(-129),oddballzWrapAngle(-128),oddballzWrapAngle(128),oddballzWrapAngle(129),oddballzWrapAngle(300)],[127,-128,128,-127,44]);
});

// ---- The LNZ as the program reads it. ----
test('an LNZ: lines cut at line feeds with their carriage returns, sections by the start of a line, the NUL padding a last empty line',()=>{
 const text='[A]\r\n1\r\n[AB]\r\n2, 3\r\n;x\r\n\r\n[A]\r\n9\r\n',bytes=new Uint8Array(text.length+6);bytes.set(ascii(text));
 const lnz=readOddballzLnz(bytes);
 assert.deepEqual(lnz.lines,['[A]\r','1\r','[AB]\r','2, 3\r',';x\r','\r','[A]\r','9\r','']);
 // The first section line that begins with the name: "[A" finds "[A]" first; "[AB]" is found as itself.
 assert.deepEqual([lnz.section('[A]'),lnz.section('[A'),lnz.section('[AB]'),lnz.section('[a]'),lnz.section('[C]')],[1,1,3,-1,-1]);
 // A text that does not end in a line feed or NUL: its last byte stands for one.
 assert.deepEqual(readOddballzLnz(ascii('[A]\n12')).lines,['[A]','12']);
});

test('sscanf: %d reads a signed 16-bit number after white space, %s a run of other characters; the first failure stops',()=>{
 assert.deepEqual(oddballzScan(' 45,      244,   -1  eBall','%d%s%d%s%d%s%d'),{values:[45,',',244,',',-1,'eBall'],count:6});
 assert.deepEqual(oddballzScan('45,244','%d%s%d'),{values:[45,',244'],count:2},'a comma that touches the next number takes it along');
 assert.deepEqual(oddballzScan('\r','%d'),{values:[],count:-1});assert.deepEqual(oddballzScan('x1','%d'),{values:[],count:0});
 assert.deepEqual(oddballzScan('+7 70000','%d%d'),{values:[7,4464],count:2});
 assert.deepEqual(oddballzScan('15 -,+4','%d%d%s'),{values:[15],count:1},'a sign requires a digit before the next conversion');
 assert.deepEqual(oddballzScan('\v-32769\f+32768','%d%d'),{values:[32767,-32768],count:2});
 assert.deepEqual(oddballzScan('9007199254740993 000000000000000003','%d%d'),{values:[0,3],count:2},'long decimal tokens retain the original numeric conversion before WORD wrapping');
});

test('the LNZ model: the default file first, then the creature\'s own; each section read as its reader in 1058:1513 reads it',()=>{
 const pad=text=>{const out=new Uint8Array(text.length+20);out.set(ascii(text));return out;};
 const master=pad('[Ballz Info]\r\n1, 2, 3, 4, 5, 60, 7, 8\r\n1, 2, 3, 4, 5, 61, 7, 8\r\n1, 2, 3, 4, 5, 62, 7, 8\r\n\r\n[Head Balls]\r\n2\r\n\r\n');
 const creature=pad([';comment','[Default Scales]','125\tnormal','118 ball','256','[Ballz Info]','45, 244, 244, 1, -1, 5, 0, 1 eBall_a,',';skipped row','0, 0, 0, 0, 0, -7, 0, 0','','[Omissions]','4',';x','2','','[Key Balls]','24 head','6','36','-1','55','56','-1','37','-1','-1','3',
  '[Eyes]','11, 9, eyes','27, 28','[Add Ball]',';base x y z','24, 0, -140, -10, 55, 0, 0, 0, 0, 1, 50, 8, 1','67, 50, 0, 10, 15, 0, 0, 0, 0, -1, 35, 8, 0, 2','','[Head Balls]','4','5',''].join('\r\n'));
 const model=readOddballzLnzModel(creature,readOddballzLnzModel(master));
 assert.deepEqual([...model.sizeDiffs.subarray(0,4)],[5,61,-7,0],'row 0 the creature\'s, row 1 a comment line of it (the default\'s 61 stays), row 2 the creature\'s');
 assert.deepEqual([model.scale,model.ballScale],[125,118]);
 assert.deepEqual([...model.omitted.subarray(0,6)],[0,0,1,0,1,0]);
 assert.deepEqual(model.keyBalls,{head:24,chest:6,neck:36,jaw:-1,tongue1:55,tongue2:56,chin:-1,nose:37,nostril1:-1,nostril2:-1,butt:3});
 assert.deepEqual([model.eyes,model.irises],[[11,9],[27,28]]);
 assert.deepEqual([...model.limbs[8].subarray(0,6)],[0,0,0,0,1,1],'the creature\'s [Head Balls] replaces the default\'s');
 assert.deepEqual(model.added.map(row=>[row.base,row.x,row.y,row.z,row.size,row.area,row.group,row.texture]),[[24,0,-140,-10,50,8,1,-1],[67,50,0,10,35,8,0,2]]);
 // Without the sections: the parser's own defaults (1058:01ea).
 const empty=emptyOddballzLnzModel();assert.deepEqual([empty.scale,empty.ballScale,empty.keyBalls.neck,ODDBALLZ_KEY_BALLS.length],[100,130,-1,11]);
});

// ---- Version 11 animations. ----
test('food pose with butt -1 reads X and Z from the decoded frame header before ball zero',()=>{
 const {bhd,bdt}=animation(),header=readOddballzBallzHeader(bhd);
 const model=emptyOddballzLnzModel(),ballz=createOddballzBallz(header,model);
 const state={scale:256,ballScale:256},at=header.offsets[0],bytes=new DataView(bdt.buffer);
 model.keyBalls.neck=0;
 const poses=[];
 for(const [x,z] of [[110,30],[10,130]]){
  bytes.setInt16(at+8,x,true);bytes.setInt16(at+12,z,true);
  // Give the reference pose a normal ball at the same raw X/Z.
  bytes.setInt16(at+20,x,true);bytes.setInt16(at+24,z,true);
  const frame=readOddballzBallzFrames(bdt,header,0)[0];
  model.keyBalls.butt=1;const reference=poseOddballzFrame(frame,ballz,model,state);
  model.keyBalls.butt=-1;const pose=poseOddballzFrame(frame,ballz,model,state);
  assert.deepEqual(pose,reference);poses.push(pose.positions.slice(0,3));
 }
 assert.notDeepEqual(poses[0],poses[1]);
});

// A BHD and one BDT of two frames for three balls, made here.
function animation(){
 const balls=3,frames=[{bounds:[1,2,3,4,5,6],word:1,positions:[10,-20,30,40,50,-60,7,8,9],changes:[[2,5]]},{bounds:[0,0,0,0,0,0],word:2,positions:[1,2,3,4,5,6,7,8,9],changes:[]}];
 const text=ascii('(c) test\0'),frameBytes=frames.map(f=>14+6*balls+2+4*f.changes.length),bdt=new Uint8Array(6+text.length+frameBytes.reduce((a,b)=>a+b,0)),view=new DataView(bdt.buffer);
 view.setUint32(0,bdt.length,true);view.setUint16(4,11,true);bdt.set(text,6);const offsets=[];let at=6+text.length;
 for(const f of frames){offsets.push(at);f.bounds.forEach((v,i)=>view.setInt16(at+2*i,v,true));view.setInt16(at+12,f.word,true);f.positions.forEach((v,i)=>view.setInt16(at+14+2*i,v,true));const rows=at+14+6*balls;view.setInt16(rows,f.changes.length,true);f.changes.forEach(([b,c],i)=>{view.setInt16(rows+2+4*i,b,true);view.setInt16(rows+4+4*i,c,true);});at=rows+2+4*f.changes.length;}
 const bhd=new Uint8Array(3830+4*frames.length),hv=new DataView(bhd.buffer);[3830,14,11,balls,frames.length].forEach((v,i)=>hv.setUint16(2*i,v,true));[30,40,50].forEach((v,i)=>hv.setUint16(28+2*i,v,true));hv.setUint16(1428,1,true);hv.setUint16(1430,2,true);offsets.forEach((v,i)=>hv.setUint32(3830+4*i,v,true));
 return{bhd,bdt,frames};
}
test('a version 11 BHD and BDT: ball sizes, animations, frames with their size changes; damage refused',()=>{
 const {bhd,bdt,frames}=animation(),header=readOddballzBallzHeader(bhd);
 assert.deepEqual([header.balls,header.frames,[...header.sizes],header.animations],[3,2,[30,40,50],[{first:0,count:2}]]);
 const read=readOddballzBallzFrames(bdt,header,0);
 assert.deepEqual(read.map(f=>[f.bounds,f.word,[...f.positions],f.sizeChanges]),frames.map(f=>[f.bounds,f.word,f.positions,f.changes]));
 const changed=(bytes,at,value,size=2)=>{const copy=bytes.slice();new DataView(copy.buffer)[size===2?'setUint16':'setUint32'](at,value,true);return copy;};
 assert.throws(()=>readOddballzBallzHeader(changed(bhd,4,15)),/Not a version 11 BHD/);assert.throws(()=>readOddballzBallzHeader(bhd.subarray(0,3000)),/shorter/);
 assert.throws(()=>readOddballzBallzHeader(changed(bhd,1430,3)),/do not cover|not in order/);
 assert.throws(()=>readOddballzBallzFrames(changed(bdt,4,15),header,0),/Not a whole version 11 BDT/);
 assert.throws(()=>readOddballzBallzFrames(bdt.subarray(0,bdt.length-1),header,0),/Not a whole/);
 assert.throws(()=>readOddballzBallzFrames(changed(changed(bdt,0,bdt.length+2,4),0,bdt.length+2,4).slice(),header,0),/Not a whole/);
 assert.throws(()=>readOddballzBallzFrames(bdt,header,1),/no animation 1/);
});

test('BDT position words are signed little-endian and privately writable at either alignment',()=>{
 const {bhd,bdt}=animation(),header=readOddballzBallzHeader(bhd),at=header.offsets[0]+14;
 for(const offset of [0,1]){
  const src=new Uint8Array(bdt.length+offset).subarray(offset);src.set(bdt);
  const words=new DataView(src.buffer,src.byteOffset,src.byteLength);
  words.setInt16(at,-32768,true);words.setInt16(at+2,32767,true);
  const [a,b]=readOddballzBallzFrames(src,header,0);
  assert.deepEqual([...a.positions.slice(0,2)],[-32768,32767]);
  a.positions[1]=81;assert.equal(words.getInt16(at+2,true),32767);
  words.setInt16(at,35,true);assert.equal(a.positions[0],-32768);
  assert.notEqual(a.positions.buffer,b.positions.buffer);
 }
});

test('shared directory delegation preserves signed frame words, empty clips, cloned headers and frame bounds checks',()=>{
 const text=ascii('(c) shared\0');
 const emptyBdt=new Uint8Array(6+text.length),ev=new DataView(emptyBdt.buffer);
 ev.setUint32(0,emptyBdt.length,true);ev.setUint16(4,11,true);emptyBdt.set(text,6);
 const clipOffset=6+text.length,balls=350,frameLen=14+6*balls+2+4;
 const clipBdt=new Uint8Array(clipOffset+frameLen),cv=new DataView(clipBdt.buffer);
 cv.setUint32(0,clipBdt.length,true);cv.setUint16(4,11,true);clipBdt.set(text,6);
 [-12,-34,-56,12,34,56].forEach((v,i)=>cv.setInt16(clipOffset+2*i,v,true));
 cv.setInt16(clipOffset+12,-30,true);
 cv.setInt16(clipOffset+14,-500,true);cv.setInt16(clipOffset+14+2*(3*balls-1),700,true);
 const trailer=clipOffset+14+6*balls;
 cv.setInt16(trailer,1,true);cv.setInt16(trailer+2,349,true);cv.setInt16(trailer+4,-9,true);

 const bhd=new Uint8Array(3830+4),hv=new DataView(bhd.buffer);
 [3830,14,11,balls,1].forEach((v,i)=>hv.setUint16(2*i,v,true));
 hv.setInt16(28,-15,true);hv.setInt16(28+2*349,44,true);
 hv.setUint16(1428,2,true);hv.setUint16(1430,1,true);hv.setUint16(1432,1,true);
 hv.setUint32(3830,clipOffset,true);

 const header=readOddballzBallzHeader(bhd);
 assert.deepEqual([header.balls,header.frames,header.sizes[0],header.sizes[349],header.animations],[350,1,-15,44,[{first:0,count:1},{first:1,count:0}]]);
 const cloned=structuredClone(header);
 const [frame]=readOddballzBallzFrames(clipBdt,cloned,0);
 assert.equal(Array.isArray(frame.bounds),true);
 assert.deepEqual(frame.bounds,[-12,-34,-56,12,34,56]);
 assert.equal(frame.word,-30);
 assert.deepEqual([frame.positions[0],frame.positions[3*balls-1]],[-500,700]);
 assert.deepEqual(frame.sizeChanges,[[349,-9]]);
 assert.deepEqual(readOddballzBallzFrames(emptyBdt,header,1),[]);

 // Unclosed signature text, mismatched frame offset, bad size-change count/ball, and trailing bytes are refused.
 const unclosed=emptyBdt.slice();unclosed[unclosed.length-1]=65;
 assert.throws(()=>readOddballzBallzFrames(unclosed,header,1));
 const shifted=structuredClone(header);shifted.offsets[0]+=2;
 assert.throws(()=>readOddballzBallzFrames(clipBdt,shifted,0));
 const badCount=clipBdt.slice();new DataView(badCount.buffer).setInt16(trailer,-1,true);
 assert.throws(()=>readOddballzBallzFrames(badCount,header,0));
 const badBall=clipBdt.slice();new DataView(badBall.buffer).setInt16(trailer+2,350,true);
 assert.throws(()=>readOddballzBallzFrames(badBall,header,0));
 const trailing=new Uint8Array(clipBdt.length+2);trailing.set(clipBdt);new DataView(trailing.buffer).setUint32(0,trailing.length,true);
 assert.throws(()=>readOddballzBallzFrames(trailing,header,0));
});

// ---- The pose, against the program's statements written out again, one by one, in their own order. ----
// tables as the program reaches them: c(a) and s(a) for a in -128..128.
const c=a=>ODDBALLZ_COS[a+128],s=a=>ODDBALLZ_SIN[a+128],w=v=>(v<<16)>>16,l=v=>v|0,m=(a,b)=>l(Math.imul(a,b)),sar=(v,n)=>l(v)>>n;
function poseByHand(raw,X,model,st){
 // local_e: positions, local_22: radii (1030:4e80, as Ghidra writes it).
 const count=X.balls,total=count+X.added,e=new Int32Array(3*350),r=new Int32Array(350);
 for(let i=0;i<3*count;i++)e[i]=raw.positions[i];
 for(let j=0;j<X.added;j++){
  if(X.shown[j]<1){e[3*(count+j)]=0x5000;e[3*(count+j)+1]=0x5000;e[3*(count+j)+2]=0x5000;continue;}
  let base=model.added[j].base,found=false;
  do{if(base<count||X.groups[model.added[base-count].group]!==0){found=true;break;}base=model.added[base-count].base;}while(base>-1&&base<count+model.added.length);
  if(!found)base=model.added[j].base;
  for(let k=0;k<3;k++)e[3*(count+j)+k]=w(X.offsets[3*j+k]+e[3*base+k]);
 }
 const n=model.keyBalls.neck,local_4e=e[3*n],local_4c=e[3*n+1],local_4a=e[3*n+2],[i3,i13,l2e]=st.head??[0,0,0];
 for(let i=0;i<total;i++)if(X.limbs[8][i]&&(i<count||X.shown[i-count]>0)){
  const lVar4=sar(m(c(l2e),e[3*i+1]-local_4c)-m(s(l2e),e[3*i]-local_4e),8),lVar5=sar(m(s(l2e),e[3*i+1]-local_4c)+m(c(l2e),e[3*i]-local_4e),8);
  const lVar6=sar(m(c(i13),e[3*i+2]-local_4a)-m(s(i13),lVar4),8),local_a=sar(m(c(i3),lVar6)-m(s(i3),lVar5),8);
  const x=sar(m(s(i3),lVar6)+m(c(i3),lVar5),8)+local_4e,y=sar(m(s(i13),e[3*i+2]-local_4a)+m(c(i13),lVar4),8)+local_4c;
  e[3*i]=w(x);e[3*i+1]=w(y);e[3*i+2]=w(local_a+local_4a);
 }
 const local_32=l(st.scale+(st.axes?.x??0)),local_36=l(st.scale+(st.axes?.y??0)),local_3a=l(st.scale+(st.axes?.z??0)),local_28=st.pan??0,local_2a=st.tilt??0,local_2c=st.roll??0;
 let local_24=X.tilt;
 if(local_24!==0){
  let a=local_28;const b=model.keyBalls.butt;
  if(b!==n){const dx=w(raw.positions[3*b]-raw.positions[3*n]),dz=w(raw.positions[3*b+2]-raw.positions[3*n+2]);if(dx!==0||dz!==0)a+=Math.trunc(256*Math.atan2(dx,dz)/6.28318530717959);}
  a=w(a);while(a<-0x80)a+=0x100;while(a>0x80)a-=0x100;
  local_24=w(local_24-Math.trunc(Math.abs(a>0?0x40-a:a+0x40)/10));
 }
 let local_5a=0;
 for(let i=0;i<total;i++){
  let local_62,local_5e,local_6=0;
  if(i<count||X.shown[i-count]>-1){
   const lVar4=sar(m(e[3*i],local_32),8),lVar5=sar(m(e[3*i+1],local_36),8),lVar6=sar(m(e[3*i+2],local_3a),8);
   const lVar7=sar(m(c(local_28),lVar6)-m(s(local_28),lVar4),8);local_62=sar(m(s(local_28),lVar6)+m(c(local_28),lVar4),8);local_5e=lVar5;
   if(local_2c!==0){const y=sar(m(c(local_2c),lVar5)-m(s(local_2c),local_62),8);local_62=sar(m(s(local_2c),lVar5)+m(c(local_2c),local_62),8);local_5e=y;}
   local_5a=lVar7;
   if(local_2a!==0){const z=sar(m(c(local_2a),lVar7)-m(s(local_2a),local_5e),8);local_5e=sar(m(s(local_2a),lVar7)+m(c(local_2a),local_5e),8);local_5a=z;}
   if(local_24!==0){const z=sar(m(c(local_24),local_5a)-m(s(local_24),local_5e),8);local_5e=sar(m(s(local_24),local_5a)+m(c(local_24),local_5e),8);local_5a=z;}
   local_6=sar(m(st.ballScale,w(model.sizeDiffs[i]+X.sizes[i])),9);
  }else{local_5e=0x5000;local_62=0x5000;}
  r[i]=w(r[i]+local_6);e[3*i]=w(local_62);e[3*i+1]=w(local_5e);e[3*i+2]=w(local_5a);
 }
 for(const [ball,change] of raw.sizeChanges){r[ball]=w(model.sizeDiffs[ball]+X.sizes[ball]+change);r[ball]=w(m(r[ball],w(st.ballScale)))>>9;}
 // 1030:61a8
 if(model.eyes[0]>-1)r[model.eyes[0]]=w(r[model.eyes[0]]+(st.eyeGrowth?.[1]??0));
 if(model.eyes[1]>-1)r[model.eyes[1]]=w(r[model.eyes[1]]+(st.eyeGrowth?.[0]??0));
 for(let g=0;g<10;g++){const v=st.areaGrowth?.[g]??0;if(v!==0)for(let i=0;i<count;i++)if(X.limbs[g][i])r[i]=w(r[i]+v);}
 for(let i=0;i<count;i++)if(r[i]<0)r[i]=0;
 let local_7a=9999,local_76=9999,local_72=9999,local_6e=-9999,local_6a=-9999,local_66=-9999;
 for(let i=0;i<total;i++)if((i<count||X.shown[i-count]>0)&&!model.omitted[i]){const q=r[i];
  if(e[3*i]-q<local_7a)local_7a=e[3*i]-q;if(local_6e<e[3*i]+q)local_6e=e[3*i]+q;if(e[3*i+1]-q<local_76)local_76=e[3*i+1]-q;if(local_6a<e[3*i+1]+q)local_6a=e[3*i+1]+q;if(e[3*i+2]-q<local_72)local_72=e[3*i+2]-q;if(local_66<e[3*i+2]+q)local_66=e[3*i+2]+q;}
 const margin=(st.margin??0)+5;
 return{positions:Array.from(e.subarray(0,3*total)),radii:Array.from(r.subarray(0,total)),bounds:{left:w(local_7a-margin),top:w(local_76-margin),right:w(local_6e+margin),bottom:w(local_6a+margin)},zMin:w(local_72),zRange:w(w(local_66)-w(local_72))};
}
const same=(pose,hand,what)=>{assert.deepEqual([...pose.positions],hand.positions,what+': positions');assert.deepEqual([...pose.radii],hand.radii,what+': radii');assert.deepEqual([pose.bounds,pose.zMin,pose.zRange],[hand.bounds,hand.zMin,hand.zRange],what+': bounds');};

// A small creature: six balls; ball 0 the neck, 1 the butt, 2 and 3 head balls, 4 an eye, 5 omitted; three added
// balls: 6 of group 0 on ball 2, 7 of group 3 (hidden) on 6, 8 of group 0 on 7 (so on 6, past the hidden one).
function small(){
 const model=emptyOddballzLnzModel();
 Object.assign(model.keyBalls,{neck:0,butt:1});model.eyes=[4,-1];model.limbs[8][2]=model.limbs[8][3]=1;model.limbs[1][5]=1;model.omitted[5]=1;
 model.sizeDiffs.set([5,-10,0,3,7,0]);
 model.added=[{base:2,x:4,y:-6,z:8,size:12,area:8,group:0},{base:6,x:1,y:1,z:1,size:9,area:2,group:3},{base:7,x:-3,y:2,z:1,size:8,area:0,group:0}];
 const header={balls:6,sizes:Int16Array.of(40,60,30,20,25,10)};
 const raw={positions:Int16Array.of(0,-100,-80, 0,-90,70, -30,-180,-90, 25,-170,-95, 15,-160,-120, 200,30,40),sizeChanges:[[3,4]]};
 return{model,ballz:createOddballzBallz(header,model),raw};
}
test('the ballz the creature starts with: added balls of group 0 shown with their own offset and size, the others hidden',()=>{
 const {ballz}=small();
 assert.deepEqual([ballz.added,[...ballz.shown],ballz.groups[0],ballz.groups[3],ballz.groups[4],ballz.tilt,ballz.sizes[6],ballz.sizes[7],ballz.sizes[8],[...ballz.offsets]],[3,[100,0,100],100,0,-1,-7,12,0,8,[4,-6,8,0,0,0,-3,2,1]]);
 assert.deepEqual([ballz.limbs[8][6],ballz.limbs[2][7]],[1,1],'each added ball is in its body area\'s list');
});
test('the pose, turn by turn, against the program\'s statements written out again',()=>{
 const {model,ballz,raw}=small();
 const states=[{scale:256,ballScale:256},{scale:125,ballScale:125},{scale:125,ballScale:125,pan:40},{scale:168,ballScale:118,pan:-100,tilt:17,roll:-9},{scale:110,ballScale:110,axes:{x:20,y:-15,z:0},pan:128,head:[12,-30,7],margin:3},
  {scale:140,ballScale:112,pan:-128,eyeGrowth:[3,-200],areaGrowth:[0,9,0,0,0,0,0,0,0,-4]},{scale:300,ballScale:900,pan:64}];
 for(const [n,state] of states.entries())same(poseOddballzFrame(raw,ballz,model,state),poseByHand(raw,ballz,model,state),`state ${n}`);
 // With no lean of its own (a tilt of 0) nothing leans; with the neck and the butt the same ball no line is taken.
 for(const tilt of [0,-7,20])for(const butt of [1,0])same(poseOddballzFrame(raw,{...ballz,tilt},{...model,keyBalls:{...model.keyBalls,butt}},{scale:125,ballScale:125,pan:70}),poseByHand(raw,{...ballz,tilt},{...model,keyBalls:{...model.keyBalls,butt}},{scale:125,ballScale:125,pan:70}),`tilt ${tilt} butt ${butt}`);
});
test('active pose buffers retain only their published coordinates and preserve an inactive neck pivot',()=>{
 const {model,ballz,raw}=small(),state={scale:256,ballScale:256,head:[-32,15,9]};
 ballz.tilt=0;
 for(const neck of [model.keyBalls.neck,349,350]){
  const rig={...model,keyBalls:{...model.keyBalls,neck}};
  const first=poseOddballzFrame(raw,ballz,rig,state),second=poseOddballzFrame(raw,ballz,rig,state);
  same(first,poseByHand(raw,ballz,rig,state),'neck '+neck);
  for(const key of ['positions','radii']){
   assert.equal(first[key].byteLength,first[key].buffer.byteLength);
   assert.notEqual(first[key].buffer,second[key].buffer);
  }
 }
});

test('the pose: what each rule does, on small numbers',()=>{
 const {model,ballz,raw}=small(),at=(pose,i)=>[...pose.positions.subarray(3*i,3*i+3)];
 // Scale 256 and no turn but the lean: x is kept; the lean is -7 - |0 + 64| / 10 = -13 (the butt is straight behind the neck).
 const flat=poseOddballzFrame(raw,{...ballz,tilt:0},model,{scale:256,ballScale:256});
 assert.deepEqual(at(flat,2),[-30,-180,-90]);
 // The added ball of group 0: on ball 2 plus (4, -6, 8); radius (256 * (0 + 12)) >> 9 = 6.
 assert.deepEqual([at(flat,6),flat.radii[6]],[[-26,-186,-82],6]);
 // The added ball on the hidden one hangs on what that one hangs on: ball 6 plus (-3, 2, 1). The hidden one is
 // still turned and scaled (its value is 0, not below) from far away; the omitted ball 5 is posed but not bounded.
 assert.deepEqual(at(flat,8),[-29,-184,-81]);assert.deepEqual(at(flat,7),[0x5000,0x5000,0x5000]);
 assert.equal(flat.count,9);assert.ok(flat.bounds.right<200,'ball 5 at x 200 lies outside the bounds');
 // The size change of the frame: (0 + ... ) on ball 3: (3 + 20 + 4) * 256 kept to 16 bits, >> 9 = 13.
 assert.equal(flat.radii[3],13);
 // The eye's growth and a body area's growth; no radius below 0.
 const grown=poseOddballzFrame(raw,{...ballz,tilt:0},model,{scale:256,ballScale:256,eyeGrowth:[0,5],areaGrowth:[0,-500]});
 assert.deepEqual([grown.radii[4],grown.radii[5]],[flat.radii[4]+5,0]);
 // A big ball scale overflows 16 bits in a size change, as the program's 16-bit multiply does: 27 * 2500 = 67500
 // keeps 1964, so 3, where 32 bits would give 131.
 const big=poseOddballzFrame(raw,{...ballz,tilt:0},model,{scale:256,ballScale:2500});
 assert.equal(big.radii[3],3);
 assert.throws(()=>poseOddballzFrame(raw,ballz,model,{scale:256,ballScale:256,pan:129}),/outside -128..128/);
});

// ---- With the asset tree: Walret's LNZ and the shared animations. ----
const tree=path.join(root,'resources/oddballz'),python=process.env.ODDBALLZ_TEST_PYTHON||path.join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
const reason=!fs.existsSync(path.join(tree,'index.json'))?'no resources/oddballz/ tree':false;
const entries=folder=>JSON.parse(fs.readFileSync(path.join(tree,folder,'module.json'),'utf8')).entries;
// A resource as the program has it: its bytes and the zero padding up to its padded length.
const resource=(folder,file)=>{const entry=entries(folder).find(e=>e.file===file)??assert.fail(`${folder} has no ${file}`),bytes=new Uint8Array(entry.padded);bytes.set(fs.readFileSync(path.join(tree,folder,file)));return bytes;};
const odd=()=>readOddballzBallzHeader(fs.readFileSync(path.join(tree,'common/base/animations/ODD.bhd')));
const bdt=n=>fs.readFileSync(path.join(tree,fs.existsSync(path.join(tree,`common/base/animations/ODD${n}.bdt`))?'common/base':'common/retail','animations',`ODD${n}.bdt`));
const creature=(egg,lnz)=>readOddballzLnzModel(resource(`eggs/${egg}/odd`,`lnz/${lnz}.lnz`),readOddballzLnzModel(resource('common/base','lnz/MASTER.lnz')));

test('the tree: Walret\'s LNZ as the program reads it',{skip:reason},()=>{
 const model=creature('WALRET','WA');
 assert.deepEqual([model.scale,model.ballScale],[125,125]);
 assert.deepEqual(model.keyBalls,{head:24,chest:6,neck:36,jaw:-1,tongue1:55,tongue2:56,chin:-1,nose:37,nostril1:-1,nostril2:-1,butt:3});
 assert.deepEqual([model.eyes,model.irises],[[11,9],[27,28]]);
 assert.deepEqual([...model.sizeDiffs.subarray(0,8)],[5,5,5,5,-50,-50,5,15]);assert.equal(model.sizeDiffs[66],5);
 assert.deepEqual([...model.omitted].flatMap((v,i)=>v?[i]:[]),[14,15,32,33,34,35,40,44,45,46,47,48,55,56,57,58,59,60,61,62,65,66]);
 assert.equal([...model.limbs[8]].filter(Boolean).length,26);
 assert.equal(model.added.length,171);assert.ok(model.added.every(row=>row.group>0),'every added ball of Walret is in a group of its own (none of group 0)');
 const ballz=createOddballzBallz(odd(),model);assert.deepEqual([ballz.added,ballz.shown.every(v=>v===0)],[1,true]);
});

test('the tree: every frame of every animation, posed for each of the thirteen creatures, as the statements written out again give it',{skip:reason},()=>{
 const header=odd(),creatures=JSON.parse(fs.readFileSync(path.join(tree,'index.json'),'utf8')).creatures;
 const models=creatures.map(row=>{const folder=`${row.egg}/odd`,lnz=entries(folder).find(e=>e.type==='LNZ'&&e.name===row.code)??assert.fail(row.code);
  return{code:row.code,model:readOddballzLnzModel(resource(folder,lnz.file),readOddballzLnzModel(resource('common/base','lnz/MASTER.lnz')))};});
 assert.equal(models.length,13);
 let posed=0;const digest=createHash('sha256');
 for(const {code,model} of models){
  const ballz=createOddballzBallz(header,model),state={scale:model.scale,ballScale:model.ballScale};
  for(let n=0;n<header.animations.length;n++){
   if(!header.animations[n].count)continue;
   const frames=readOddballzBallzFrames(bdt(n),header,n);
   for(const [k,frame] of frames.entries()){
    const pose=poseOddballzFrame(frame,ballz,model,state);posed++;
    if(n<4||k===0)same(pose,poseByHand(frame,ballz,model,state),`${code} ODD${n} frame ${k}`);
    if(code==='WA')digest.update(new Uint8Array(pose.positions.buffer,pose.positions.byteOffset,pose.positions.byteLength)).update(new Uint8Array(pose.radii.buffer,pose.radii.byteOffset,pose.radii.byteLength));
   }
  }
 }
 assert.equal(posed,13*header.frames);
 assert.equal(digest.digest('hex'),'073181eaad1ca4d7a767cfabdfbe2d09701875ca20045bf1787a93e6d93898b9');
});

test('the tree: the frames read here are the frames server/oddballz/ballz.py reads',{skip:reason||(!fs.existsSync(python)&&'no project Python (.venv)')},()=>{
 const header=odd(),file=n=>path.join(tree,fs.existsSync(path.join(tree,`common/base/animations/ODD${n}.bdt`))?'common/base':'common/retail','animations',`ODD${n}.bdt`);
 for(const n of [0,1,101,102,339]){
  const run=spawnSync(python,['-c',`import json,sys;from server.oddballz import ballz;h=ballz.header(open(sys.argv[1],'rb').read());d=open(sys.argv[2],'rb').read();d=d[:ballz.frames_size(d)];print(json.dumps(ballz.frames(d,h['animations'][${n}],h['balls'])['frames']))`,path.join(tree,'common/base/animations/ODD.bhd'),file(n)],{cwd:root,encoding:'utf8',maxBuffer:64<<20,env:{...process.env,PYTHONPATH:root}});
  assert.equal(run.status,0,run.stderr);
  const theirs=JSON.parse(run.stdout),ours=readOddballzBallzFrames(bdt(n),header,n);
  assert.deepEqual(ours.map(f=>[f.bounds,f.word,[...f.positions],f.sizeChanges]),theirs.map(f=>[f.bounds,f.word,f.balls.flat(),f.sizeChanges]),`ODD${n}`);
 }
});

test('the tree: Walret standing, frame 0 of ODD1: what the pose gives',{skip:reason},()=>{
 const model=creature('WALRET','WA'),header=odd(),ballz=createOddballzBallz(header,model),frame=readOddballzBallzFrames(bdt(1),header,1)[0];
 const pose=poseOddballzFrame(frame,ballz,model,{scale:125,ballScale:125});
 // The neck (36) is at (0, -131, -91) and the butt (3) at (0, -113, 65) as read: straight behind, angle 0, lean -13.
 assert.deepEqual([[...frame.positions.subarray(108,111)],[...frame.positions.subarray(9,12)]],[[0,-131,-91],[0,-113,65]]);
 assert.deepEqual([pose.bounds,pose.zMin,pose.zRange,pose.count],[{left:-53,top:-118,right:52,bottom:23},-127,174,68]);
 assert.deepEqual([...pose.positions.subarray(72,75),pose.radii[24]],[0,-58,-85,26],'the head ball');
});
