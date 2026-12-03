// Oddballz raster (web/oddballz/raster.js, texture.js): the span tables (ODDBALLZ.WAD 1040:0e76) with Borland's rand(),
// a ball (1040:2b06 with 1040:1d27, 2175, 2607 and the nose's discs), a line (1040:3a80 with 1040:3368), a texture
// (10a0:15b1, 1bc6, 080f, 20e5). Each against a second writing of the decompiled statements in the program's own
// pointer arithmetic: a 1024 by 1024 work surface addressed by one linear pointer and the tables' row steps, as the
// program draws a sprite (1080:0dfe). Floating point in the second writing works on exact fractions. The first tests
// make their own inputs; the last ones read the asset tree (resources/oddballz/) and are skipped without it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createOddballzRandom,createOddballzSpanTables,drawOddballzBall,drawOddballzBallPen,drawOddballzLine,ODDBALLZ_NOSE_COLOURS,ODDBALLZ_FUZZ_SEED,x87Round,x87Sqrt} from '../../web/oddballz/raster.js';
import {ODDBALLZ_TEXTURE_SHADES,createOddballzPaintPreview,oddballzTextureFor,readOddballzTexture} from '../../web/oddballz/texture.js';
import {remapOddballzFlavorFrames} from '../../web/oddballz/food-filmstrip.js';
import {readOddballzPalette,oddballzColourLookup} from '../../web/oddballz/art.js';
import {openStockOddballzPictures} from './oddballz-stock-pictures-fixture.mjs';

const root=fileURLToPath(new URL('../..',import.meta.url)),s16=v=>(v<<16)>>16,sha=b=>createHash('sha256').update(b).digest('hex');
function rng(seed){return()=>{seed=(seed+0x6d2b79f5)|0;let t=Math.imul(seed^(seed>>>15),1|seed);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};}
const S=1024,index=c=>(c*7+3)&255;   // a made-up colour look-up: the drawing must pass every colour through it

test('private pens and retained public pens match, including the nose discs and an angled eyelid',()=>{
 const tables=createOddballzSpanTables();
 for(const outlineType of [-3,-2,-1,0,1]){
  const source=Object.freeze({mode:0,left:12,top:10,right:58,bottom:54,diameter:60,fuzz:-1,colour:30,edge:2,angle:12,texture:null,outlineType});
  const pen={...source},surface=()=>({width:80,height:64,pixels:new Uint8Array(80*64)});
  const expected=surface(),actual=surface();
  drawOddballzBall(expected,tables,source,index);drawOddballzBallPen(actual,tables,pen,index);
  assert.deepEqual(actual.pixels,expected.pixels);assert.ok(actual.pixels.some(Boolean));
  assert.equal(source.diameter,60);assert.equal(pen.diameter,44);
 }
});

// ---- x87 a second way: exact fractions, rounded to p bits (nearest, ties to even). ----
const frac=(n,d=1n)=>({n,d});
function fracOfDouble(x){const view=new DataView(new ArrayBuffer(8));view.setFloat64(0,x);const hi=view.getUint32(0),lo=view.getUint32(4),exp=(hi>>>20)&0x7ff,sign=hi>>>31?-1n:1n;
 if(!exp)return frac(0n);const m=(BigInt(hi&0xfffff)<<32n|BigInt(lo))|1n<<52n,e=exp-1075;return e>=0?frac(sign*(m<<BigInt(e))):frac(sign*m,1n<<BigInt(-e));}
function roundBits({n,d},p){if(n===0n)return frac(0n);const sign=n<0n?-1n:1n,a=n<0n?-n:n;let s=BigInt(p)-BigInt(a.toString(2).length-d.toString(2).length)-1n;
 for(;;){const num=s>=0n?a<<s:a,den=s>=0n?d:d<<-s,q=num/den;if(q>=1n<<BigInt(p)){s--;continue;}if(q<1n<<BigInt(p-1)){s++;continue;}const r=num-q*den;let k=q;if(2n*r>den||2n*r===den&&(k&1n))k++;return s>=0n?frac(sign*k,1n<<s):frac(sign*(k<<-s));}}
// sqrt of an integer to p bits: the integer root of n * 4^e for a large e, with what is left over as the tie-breaker.
function sqrtBits(n,p){if(n===0n)return frac(0n);const e=200n,N=n<<(2n*e);let x=1n<<BigInt((N.toString(2).length>>1)+1);for(;;){const y=(x+N/x)>>1n;if(y>=x)break;x=y;}
 const exact=x*x===N;return roundBits(frac(exact?x*2n:x*2n+1n,1n<<(e+1n)),p);}
const toNumber=f=>{const r=roundBits(f,53);return Number(r.n)/Number(r.d);};
const chop=f=>Number(f.n/f.d);

// ---- raster.js's rounding and root as first written: the bits of a number counted in its binary string, the root's
// steps started at a power of two above it. The module counts the bits from the nearest double and starts the root
// from the double's root; the answers must be these. ----
function x87RoundBefore(n,bits=64,inexact=false){
 const negative=n<0n,a=negative?-n:n;if(!a)return 0n;const shift=BigInt(a.toString(2).length-bits);if(shift<=0n)return n;
 let q=a>>shift;const rest=a-(q<<shift),half=1n<<(shift-1n);if(rest>half||rest===half&&(inexact||q&1n))q++;return negative?-(q<<shift):q<<shift;
}
function x87SqrtBefore(a){
 const n=a*(1n<<200n);if(n<2n)return n;let x=1n<<BigInt((n.toString(2).length>>1)+1);for(;;){const y=(x+n/x)>>1n;if(y>=x)break;x=y;}
 return x87RoundBefore(x,64,x*x!==n);
}
// Lengths 1 to 1,100 bits (the doubles end at 1,024), each power of two with its neighbours, the numbers just below one
// where the nearest double turns from below it to it, and random numbers of every length; roots of squares and of
// their neighbours, of negative numbers, and beyond the doubles' range.
test('the x87 rounding and root count bits without strings and answer as the first writing did',()=>{
 const random=rng(77);
 const big=bits=>{let v=1n;for(let left=bits-1;left>0;){const take=Math.min(30,left);v=v<<BigInt(take)|BigInt(Math.floor(random()*2**take));left-=take;}return v;};
 const values=[0n,1n,2n,3n];
 for(let k=1;k<=1100;k++){
  const p=1n<<BigInt(k);values.push(p-1n,p,p+1n);
  if(k>54){const ulp=1n<<BigInt(k-54);values.push(p-ulp,p-ulp-1n,p-ulp+1n);}
 }
 for(let i=0;i<4000;i++)values.push(big(1+Math.floor(random()*1100)));
 for(const v of values)for(const n of [v,-v])for(const bits of [64,53,24])for(const inexact of [false,true]){
  const now=x87Round(n,bits,inexact),before=x87RoundBefore(n,bits,inexact);
  if(now!==before)assert.fail(`${n} to ${bits} bits${inexact?', inexact':''}: ${now} against ${before}`);
 }
 const roots=[0n,1n,2n,3n,-1n,-5n];
 for(let k=0;k<=900;k+=7){const p=1n<<BigInt(k);roots.push(p-1n,p,p+1n);}
 for(let i=0;i<1500;i++){const m=big(1+Math.floor(random()*450));roots.push(m*m,m*m-1n,m*m+1n,big(1+Math.floor(random()*900)));}
 for(const a of roots){const now=x87Sqrt(a),before=x87SqrtBefore(a);if(now!==before)assert.fail(`the root of ${a}: ${now} against ${before}`);}
});

// The drawing puts a pixel only where it falls on the surface: a ball (every outline type, plain and textured) or a
// line drawn on a small surface is the window of the same drawing on a surface large enough to hold all of it, however
// much of it lies off the small one. Sizes stay below the 126 at which a ball is redrawn about its middle, the one step
// that rounds a position.
test('a ball or a line cut by the surface edges is the window of the same drawing uncut',()=>{
 const random=rng(31),tables=createOddballzSpanTables(createOddballzRandom(ODDBALLZ_FUZZ_SEED),S),P=300,W=37,H=29;
 const tex={pixels:Uint8Array.from({length:128*64},()=>10+Math.floor(random()*246)),stride:128,left:0,top:0,right:128,bottom:64,add:30};
 const surface=(width,height)=>({width,height,pixels:new Uint8Array(width*height).fill(3)});
 const windowOf=s=>{const out=new Uint8Array(W*H);for(let y=0;y<H;y++)out.set(s.pixels.subarray((y+P)*s.width+P,(y+P)*s.width+P+W),y*W);return out;};
 const place=span=>Math.floor(random()*(span+80))-40-Math.floor(span/2);
 let drawn=0;
 for(let i=0;i<900;i++){
  const size=2+Math.floor(random()*90),x=place(W),y=place(H),type=[-3,-2,-1,0,1][i%5];
  const ball={left:x,top:y,right:x+size,bottom:y+size,diameter:type===-2?1+Math.floor(random()*size):size,angle:Math.floor(random()*512)-256,
   colour:20+Math.floor(random()*140),edge:244,outlineType:type,fuzz:i%8,texture:i%3&&type!==-2&&type!==-3?tex:null,mode:0};
  const small=surface(W,H),big=surface(W+2*P,H+2*P);
  drawOddballzBall(small,tables,ball,index);drawOddballzBall(big,tables,{...ball,left:x+P,top:y+P,right:x+P+size,bottom:y+P+size},index);
  assert.deepEqual(small.pixels,windowOf(big),`ball ${i}: ${JSON.stringify({...ball,texture:!!ball.texture})}`);
  if(small.pixels.some(p=>p!==3))drawn++;
 }
 for(let i=0;i<900;i++){
  const line={x1:place(W),y1:place(H),x2:place(W),y2:place(H),r1:Math.floor(random()*12),r2:Math.floor(random()*12),colour:20+Math.floor(random()*140),
   left:[-1,244,0][i%3],right:[-1,245,0][(i>>1)%3],texture:i%2?tex:null,mode:0};
  const small=surface(W,H),big=surface(W+2*P,H+2*P);
  drawOddballzLine(small,line,index);drawOddballzLine(big,{...line,x1:line.x1+P,y1:line.y1+P,x2:line.x2+P,y2:line.y2+P},index);
  assert.deepEqual(small.pixels,windowOf(big),`line ${i}: ${JSON.stringify({...line,texture:!!line.texture})}`);
  if(small.pixels.some(p=>p!==3))drawn++;
 }
 assert.ok(drawn>=600,`only ${drawn} of 1,800 drawings reached the small surface (a third should)`);
});

// ---- 1040:0e76 written out again: widths (bytes) and row steps (words) as the program keeps them. ----
function tablesByHand(seed){
 let state=BigInt(seed);const rand=()=>{state=(state*0x015a4e35n+1n)&0xffffffffn;return Number((state>>16n)&0x7fffn);};
 const widths=[],steps=Array.from({length:8},()=>[]),local_7a=new Array(8).fill(0),local_8a=new Array(8).fill(0);
 for(let local_30=1;local_30<128;local_30++){
  let local_42=s16(-S*2+local_30);
  for(let di=1;di<=local_30;di++){
   const local_44=local_42;local_42=Math.trunc(Math.sqrt(local_30*local_30-(local_30-2*di)*(local_30-2*di)));
   for(let k=0;k<8;k++){local_8a[k]=local_7a[k];local_7a[k]=rand()%(k+1);steps[k].push(s16(S-s16(Math.trunc(local_42/2)-Math.trunc(local_44/2))+s16(local_7a[k]-local_8a[k])));}
   widths.push(local_42&255);
  }
 }
 return{widths,steps,state};
}
test('rand() is Borland\'s; the span tables are 1040:0e76\'s, row for row, for any seed',()=>{
 const random=createOddballzRandom(1),first=Array.from({length:6},()=>random.next());
 let state=1n;const want=Array.from({length:6},()=>{state=(state*22695477n+1n)%4294967296n;return Number(state>>16n)&0x7fff;});
 assert.deepEqual(first,want);assert.equal(first[0],346);
 for(const seed of [ODDBALLZ_FUZZ_SEED,12345,987654321]){
  const ours=createOddballzSpanTables(createOddballzRandom(seed)),hand=tablesByHand(seed);
  assert.deepEqual([...ours.widths],hand.widths,`widths, seed ${seed}`);
  // A row's start: the first step stays on its row; each later one is a row (S) plus the x move.
  for(let k=0;k<8;k++){let at=0;for(let D=1;D<128;D++){let x=0;for(let i=1;i<=D;i++,at++){const step=hand.steps[k][at];x+=i===1?step:step-S;if(i===1)assert.ok(Math.abs(step)<S/2);if(ours.starts[k][at]!==x)assert.fail(`seed ${seed} level ${k} D ${D} row ${i}`);}}}
 }
 // 8128 rows, 8 levels: 65,024 numbers drawn.
 const counted=createOddballzRandom(1);createOddballzSpanTables(counted);assert.equal(counted.state,Number(tablesByHand(1).state));
 const fresh=createOddballzRandom(1);for(let n=0;n<65024;n++)fresh.next();assert.equal(counted.state,fresh.state);
});

// ---- A ball (1040:2b06 and its circles) written out again, on the linear work surface. ----
function copyByHand(buf,dst,read,count,add){
 // 1040:0000: rcr cx, 1; an odd byte by lodsb/add/stosb, then lodsw/add ax, bx/stosw (bx = add, add).
 let k=0;if(count&1){buf[dst]=(read(0)+add)&255;k=1;}
 for(;k<count;k+=2){const ax=((read(k)|read(k+1)<<8)+(add|add<<8))&0xffff;buf[dst+k]=ax&255;buf[dst+k+1]=ax>>8;}
 return dst+count;
}
function ballByHand(buf,T,block){
 const p={...block};
 if(p.fuzz<0)p.fuzz=0;
 if(0x7e<p.right-p.left+p.fuzz){const old=[p.left,p.top,p.right,p.bottom],e=0x7d-p.fuzz;Object.assign(p,{left:0,top:0,right:e,bottom:e});
  const local_12=Math.trunc((p.bottom+p.top)/2),local_14=Math.trunc((p.right+p.left)/2),local_1e=Math.trunc((old[3]+old[1])/2),local_20=Math.trunc((old[2]+old[0])/2);
  p.left+=local_20-local_14;p.top+=local_1e-local_12;p.right+=local_20-local_14;p.bottom+=local_1e-local_12;}
 if(p.bottom-p.top<p.diameter)p.diameter=p.bottom-p.top;
 const local_4=p.right-p.left-1;
 if(!(p.bottom!==p.top&&p.top<=p.bottom&&0<p.diameter)||p.diameter>=0x80)return;
 if(7<p.fuzz)p.fuzz=7;
 if(local_4<0)return;
 if(p.outlineType===-3){
  const sub={...p,colour:0xf4,edge:0xf4,outlineType:-1,texture:null};ballByHand(buf,T,sub);
  const iVar4=Math.trunc(-(sub.right-sub.left)/10),local_c=Math.trunc(-((sub.right+iVar4)-(sub.left+iVar4))/5);
  Object.assign(sub,{left:sub.left+iVar4-local_c,top:sub.top+iVar4-local_c,right:sub.right+iVar4+local_c,bottom:sub.bottom+iVar4+local_c});
  for(const c of [27,20,19,17,14,12,10]){const local_e=Math.trunc(-(sub.right-sub.left)/12),local_10=Math.trunc(-((sub.right+local_e)-(sub.left+local_e))/6);
   Object.assign(sub,{left:sub.left+local_e-local_10,top:sub.top+local_e-local_10,right:sub.right+local_e+local_10,bottom:sub.bottom+local_e+local_10});sub.diameter=sub.bottom-sub.top;sub.colour=sub.edge=c;if(1<sub.diameter)ballByHand(buf,T,sub);}
  return;
 }
 const colour=index(p.colour),edge=index(p.edge),local_8=p.right-p.left-1,base=Math.trunc(s16((local_8-1)*local_8)/2),steps=T.steps[p.fuzz];
 const kind=p.outlineType===0?'2175':p.outlineType===-1?'1d27':'2607';
 if(kind!=='1d27'&&local_8<p.diameter)p.diameter=local_8;
 let pos=S*p.top+p.left,w=base,st=base;
 const tex=p.texture;
 if(!tex){
  let n=p.diameter;
  while(--n!==0){
   if(kind==='1d27'){pos+=steps[st++];for(let j=0;j<T.widths[w];j++)buf[pos+j]=colour;w++;continue;}
   pos+=steps[st++]-1;buf[pos]=edge;pos++;for(let j=0;j<T.widths[w]-1;j++)buf[pos+j]=colour;if(kind==='2607')buf[pos+T.widths[w]-1]=edge;w++;
  }
  return;
 }
 const H=tex.bottom-tex.top;let skip=0x40-H;if(skip<0)skip=0;let di=H-skip;
 let src=skip*tex.stride+Math.trunc(s16((tex.right-tex.left)-(p.right-p.left))/2);
 pos+=steps[st];src+=steps[st];st++;
 const read=from=>n=>tex.pixels[from+n]??0;
 for(let n=p.diameter-1;n!==0;n--){
  if(di--===0){di=H;src-=H*tex.stride;}
  if(kind==='1d27')copyByHand(buf,pos,read(src),T.widths[w++],tex.add);
  else{buf[pos]=edge;const end=copyByHand(buf,pos+1,read(src),T.widths[w]-1,tex.add);if(kind==='2607')buf[end]=edge;w++;}
  pos+=steps[st];src+=steps[st]+(tex.stride-S);st++;
 }
}
const surfaceOf=()=>({width:S,height:S,pixels:new Uint8Array(S*S)});
// Two work surfaces kept between cases: each case is drawn on both, compared whole (natively), then cleared.
const ours=surfaceOf(),theirs=new Uint8Array(S*S),same=()=>Buffer.from(ours.pixels.buffer).equals(Buffer.from(theirs.buffer)),clear=()=>{ours.pixels.fill(0);theirs.fill(0);};
function texture(random,add){const pixels=Uint8Array.from({length:128*64},()=>Math.floor(random()*256));return{pixels,stride:128,left:0,top:0,right:128,bottom:64,add};}
test('a ball of every size, fuzz level and outline type, plain and textured, as 1040:2b06 and its circles draw it',()=>{
 const T=createOddballzSpanTables(),hand=tablesByHand(ODDBALLZ_FUZZ_SEED),random=rng(3);let drawn=0;
 for(let n=0;n<2500;n++){
  const r=1+Math.floor(random()*66),x=200+Math.floor(random()*600),y=200+Math.floor(random()*600),type=[-1,0,1,2,3,-3,-5][n%7],tex=n%3===0?texture(random,Math.floor(random()*160)):null;
  const block={left:x-r,top:y-r,right:x+r,bottom:y+r,colour:Math.floor(random()*256),edge:Math.floor(random()*256),outlineType:type,diameter:2*r-(n%11===0?3:0),fuzz:Math.floor(random()*12)-2,texture:tex,mode:0};
  drawOddballzBall(ours,T,block,index);ballByHand(theirs,hand,block);
  if(!same())assert.fail(`ball ${n}: ${JSON.stringify({...block,texture:!!tex})}`);
  if(ours.pixels.subarray(S*(y-80),S*(y+80)).some(Boolean))drawn++;clear();
 }
 assert.ok(drawn>2300,String(drawn));
 // Windows circle modes are not ported; type -2 has focused eyelid fixtures.
 assert.throws(()=>drawOddballzBall(surfaceOf(),T,{left:10,top:10,right:20,bottom:20,colour:1,edge:2,outlineType:1,diameter:10,fuzz:0,texture:null,mode:1},index),/render mode 1/);
});
test('one ball per kind, pixel for pixel: a radius-4 ball at fuzz 0 (rows from the tables, no jitter)',()=>{
 const T=createOddballzSpanTables(),draw=type=>{const s={width:12,height:12,pixels:new Uint8Array(144)};drawOddballzBall(s,T,{left:2,top:2,right:10,bottom:10,colour:5,edge:6,outlineType:type,diameter:8,fuzz:0,texture:null,mode:0},c=>c);
  return Array.from({length:12},(_,y)=>[...s.pixels.subarray(12*y,12*y+12)].map(v=>v===0?'.':v===5?'#':'o').join(''));};
 // D = 7: widths trunc(sqrt(49 - (7 - 2i)^2)) = 4, 6, 6, 6, 6, 4, 0 from the top row (y = 2); a row starts at
 // left + ceil(7/2) - width/2 (2 + 4 - 2 = 4, then 3). Type -1 draws diameter - 1 = 7 rows, the last empty.
 assert.deepEqual(draw(-1).slice(1,10),['............','....####....','...######...','...######...','...######...','...######...','....####....','............','............']);
 // Types 0 and above keep the diameter to D = 7 (6 rows); an edge pixel left of each row, the colour over width - 1.
 assert.deepEqual(draw(0).slice(1,10),['............','...o###.....','..o#####....','..o#####....','..o#####....','..o#####....','...o###.....','............','............']);
 assert.deepEqual(draw(1).slice(1,10),['............','...o###o....','..o#####o...','..o#####o...','..o#####o...','..o#####o...','...o###o....','............','............'],'and one right of it');
 // The nose: a black disc, then seven smaller discs, each a step lighter (DS:124a), toward the upper left.
 const s={width:40,height:40,pixels:new Uint8Array(1600)};drawOddballzBall(s,T,{left:5,top:5,right:35,bottom:35,colour:1,edge:1,outlineType:-3,diameter:30,fuzz:0,texture:null,mode:0},c=>c);
 assert.deepEqual(ODDBALLZ_NOSE_COLOURS,[27,20,19,17,14,12,10]);
 // Each disc covers part of the one before; at this size the first (27), second (20), third (19) and the last (10)
 // keep pixels of their own.
 assert.deepEqual([...new Set(s.pixels)].sort((a,b)=>a-b),[0,10,19,20,27,0xf4]);
 const rows=Array.from({length:40},(_,y)=>[...s.pixels.subarray(40*y,40*y+40)].filter(Boolean));
 assert.ok(rows.filter(r=>r.length).at(-1).every(v=>v===0xf4),'the lowest row drawn is the black disc\'s');
});

// ---- A line (1040:3a80, 1040:3368) written out again. ----
function lineByHand(buf,block){
 const p={...block};if(p.r1<2)p.r1=2;if(p.r2<2)p.r2=2;
 const x1=p.x1,y1=p.y1,x2=p.x2,y2=p.y2,local_18=s16(-(y1-y2)),local_16=s16(x1-x2);
 const len=toNumber(sqrtBits(BigInt(local_18*local_18+local_16*local_16),64));if(len===0)return;
 const f=(r,d)=>s16(chop(roundBits({n:BigInt(s16(r*d))*fracOfDouble(len).d,d:fracOfDouble(len).n},64)));
 const a1=f(p.r1,local_18),b1=f(p.r1,local_16),a2=f(p.r2,local_18),b2=f(p.r2,local_16);
 const pts=[s16(x1+a1),s16(y1+b1),s16(x1-a1),s16(y1-b1),s16(x2-a2),s16(y2-b2),s16(x2+a2),s16(y2+b2)],X=i=>pts[2*i],Y=i=>pts[2*i+1];
 const local_16s=[0,1,2,3];
 for(let i=0;i<4;i++)for(let k=0;k<3;k++)if(Y(local_16s[k+1])<Y(local_16s[k])){const t=local_16s[k];local_16s[k]=local_16s[k+1];local_16s[k+1]=t;}
 let local_30=3,i=0;for(;i<=1;i++)if(X(local_16s[i])===X(local_16s[i+1])&&Y(local_16s[i])===Y(local_16s[i+1]))break;
 if(i<=1){local_30=2;for(let k=i+1;k<3;k++)local_16s[k]=local_16s[k+1];}
 const minX=Math.min(X(0),X(1),X(2),X(3));
 // 1040:3368
 const tex=p.texture,local_38=index(p.colour)&255;let local_3c=index(p.left<0?p.colour:p.left)&255,local_3a=index(p.right<0?p.colour:p.right)&255,local_3e=0,local_42=0,local_44=0;
 if(tex){local_3e=1;local_44=tex.bottom-tex.top;if(p.left===-1)local_3c=0;if(p.right===-1)local_3a=0;}
 const param_4=local_16s,param_5=local_30;let param_6=S*Y(param_4[0]);
 let local_e=Y(param_4[1])-Y(param_4[0]),iVar11=param_4[0]-1;if(iVar11<0)iVar11=param_5;let local_10=param_4[0]+1;if(param_5<local_10)local_10=0;
 const sl=(to,from)=>{const run=s16(X(to)-X(from)),rise=s16(Y(to)-Y(from));return rise===0?run*1024:Math.trunc(run*1024/rise);};
 let local_1c=sl(iVar11,param_4[0]),local_20=sl(local_10,param_4[0]),local_c=0,local_8=0,local_24,local_28;
 if(local_e===0){local_24=X(X(param_4[1])<X(param_4[0])?param_4[0]:param_4[1]);local_28=X(X(param_4[0])<X(param_4[1])?param_4[0]:param_4[1]);}else local_28=local_24=X(param_4[0]);
 for(let iVar10=0;iVar10<param_5;iVar10++){
  for(let local_4=local_e;local_4!==0;local_4--){
   for(local_c+=local_20;0x400<local_c;local_c-=0x400)local_28++;for(;local_c<-0x400;local_c+=0x400)local_28--;
   for(local_8+=local_1c;0x400<local_8;local_8-=0x400)local_24++;for(;local_8<-0x400;local_8+=0x400)local_24--;
   let local_30p=local_28+param_6;param_6+=S;
   if(local_3e===0){const local_36=local_24-local_28-1;if(0<local_36){buf[local_30p]=local_3c;local_30p++;for(let j=0;j<local_36;j++)buf[local_30p+j]=local_38;buf[local_30p+local_36]=local_3a;}}
   else{
    if(--local_44===0){local_42=0;local_44=tex.bottom-tex.top;}
    const local_34=local_28+local_42-minX;local_42+=tex.stride;const local_36=local_24-local_28-1;
    if(0<local_36){if(local_3c!==0)buf[local_30p]=local_3c;local_30p++;const end=copyByHand(buf,local_30p,n=>tex.pixels[local_34+n]??0,local_36,tex.add);if(local_3a!==0)buf[end]=local_3a;}
   }
  }
  if(param_5-1===iVar10)break;
  local_e=Y(param_4[iVar10+2])-Y(param_4[iVar10+1]);
  if(param_4[iVar10+1]===iVar11){iVar11--;if(iVar11===-1)iVar11=param_5;local_1c=sl(iVar11,param_4[iVar10+1]);}
  if(param_4[iVar10+1]===local_10){local_10++;if(local_10===param_5+1)local_10=0;local_20=sl(local_10,param_4[iVar10+1]);}
 }
}
test('creature line offsets match x87 truncation without converting the length to a multiprecision number',t=>{
 const lines=[
  {x1:220,y1:240,x2:251,y2:210,r1:4,r2:13,texture:null},
  {x1:310,y1:265,x2:280,y2:325,r1:11,r2:5,texture:texture(rng(7),40)},
  {x1:473,y1:412,x2:473,y2:367,r1:8,r2:8,texture:null},
  // Products at and across signed WORD wraparound. The first two lengths
  // lie immediately above an integer, and the third is an exact hypotenuse.
  {x1:450,y1:400,x2:578,y2:401,r1:255,r2:256,texture:null},
  {x1:578,y1:401,x2:450,y2:400,r1:257,r2:256,texture:null},
  {x1:430,y1:405,x2:526,y2:477,r1:250,r2:125,texture:null},
 ].map(line=>({...line,mode:0,colour:7,left:9,right:12}));
 const expected=new Uint8Array(S*S),surface=surfaceOf();
 for(const line of lines)lineByHand(expected,line);
 const write=DataView.prototype.setFloat64;let conversions=0;
 t.mock.method(DataView.prototype,'setFloat64',function(...args){
  conversions++;return write.apply(this,args);
 });
 for(const line of lines)drawOddballzLine(surface,line,index);
 assert.deepEqual(surface.pixels,expected);
 assert.equal(conversions,0);
});

test('a line of every direction, length and width, plain and textured, as 1040:3a80 and 1040:3368 draw it',()=>{
 const random=rng(11);let drawn=0;
 for(let n=0;n<3000;n++){
  const x1=300+Math.floor(random()*400),y1=300+Math.floor(random()*400),x2=n%17===0?x1:x1+Math.floor(random()*240)-120,y2=n%13===0?y1:y1+Math.floor(random()*240)-120;
  const tex=n%3===0?texture(random,Math.floor(random()*150)):null,neg=v=>random()<0.3?-1:v;
  const block={x1,y1,x2,y2,r1:Math.floor(random()*40),r2:Math.floor(random()*40),colour:Math.floor(random()*256),left:neg(Math.floor(random()*256)),right:neg(Math.floor(random()*256)),texture:tex,mode:0};
  drawOddballzLine(ours,block,index);lineByHand(theirs,block);
  if(!same())assert.fail(`line ${n}: ${JSON.stringify({...block,texture:!!tex})}`);
  if(ours.pixels.subarray(S*Math.max(0,Math.min(y1,y2)-60),S*(Math.max(y1,y2)+60)).some(Boolean))drawn++;clear();
 }
 assert.ok(drawn>2800,String(drawn));
});

// ---- Textures (10a0:1bc6, 080f, 20e5) written out again. ----
test('a texture made ready for a colour: the tables of DS:234e and DS:23b2, the add of +0xcc',()=>{
 const random=rng(5),raw=Uint8Array.from({length:128*64},()=>10+Math.floor(random()*246));
 for(const colour of [10,19,45,47,99,140,169,170])for(const mode of [0,1]){
  const t=oddballzTextureFor(raw,mode,colour),shade=(colour-10)%10;
  const want=Uint8Array.from(raw,p=>mode===0?ODDBALLZ_TEXTURE_SHADES.single[shade*10+(p-10)%10]+10:Math.trunc((p-10)/10)*10+10+ODDBALLZ_TEXTURE_SHADES.multi[shade*10+(p-10)%10]);
  assert.deepEqual(t.pixels,want,`${mode} ${colour}`);assert.equal(t.add,mode===0?Math.trunc((colour-10)/10)*10:0);
  assert.deepEqual([t.stride,t.left,t.top,t.right,t.bottom],[128,0,0,128,64]);
 }
 // Row 4 of the single-colour table is the identity. The 200 bytes are the program's at DS:234e and DS:23b2 of
 // ODDBALLZ.WAD's data segment (compared with the unpacked program when they were written down; SHA-256 below).
 assert.deepEqual([...ODDBALLZ_TEXTURE_SHADES.single.subarray(40,50)],[0,1,2,3,4,5,6,7,8,9]);
 assert.deepEqual([ODDBALLZ_TEXTURE_SHADES.single.reduce((a,b)=>a+b),ODDBALLZ_TEXTURE_SHADES.multi.reduce((a,b)=>a+b)],[477,530]);
 assert.equal(sha(new Uint8Array([...ODDBALLZ_TEXTURE_SHADES.single,...ODDBALLZ_TEXTURE_SHADES.multi])),'37ab0de17a3dd5da84ece9e380d987fdf93e804c310f91db2919851cc610619d');
 assert.throws(()=>oddballzTextureFor(raw,0,171),/takes no texture/);assert.throws(()=>oddballzTextureFor(Uint8Array.of(5),0,45),/below the first ramp/);
});

// The ready pixels are kept with their texture for each mode and shade: every one of the 2 x 161 requests, asked again
// in another order, answers what a texture of the same bytes that was never asked before answers; two colours of one
// shade share their pixels and differ in the add; another texture has its own; a texture that cannot be made ready
// is refused every time.
test('the ready pixels of a texture are kept for each mode and shade and equal what is made afresh',()=>{
 const random=rng(9),raw=Uint8Array.from({length:128*64},()=>10+Math.floor(random()*246)),other=raw.map(p=>10+(p+7)%246);
 const asked=[];for(let colour=10;colour<=170;colour++)for(const mode of [0,1])asked.push([mode,colour]);
 for(const [mode,colour] of asked)oddballzTextureFor(raw,mode,colour);
 for(const [mode,colour] of asked.reverse()){
  const kept=oddballzTextureFor(raw,mode,colour),fresh=oddballzTextureFor(raw.slice(),mode,colour);
  assert.deepEqual(kept.pixels,fresh.pixels,`${mode} ${colour}`);assert.deepEqual({...kept,pixels:null},{...fresh,pixels:null});
 }
 const a=oddballzTextureFor(raw,0,45),b=oddballzTextureFor(raw,0,125);assert.equal(a.pixels,b.pixels);assert.deepEqual([a.add,b.add],[30,110]);
 assert.notEqual(oddballzTextureFor(raw,1,45).pixels,a.pixels);assert.notDeepEqual(oddballzTextureFor(other,0,45).pixels,a.pixels);
 const low=Uint8Array.of(5);for(let i=0;i<2;i++)assert.throws(()=>oddballzTextureFor(low,0,45),/below the first ramp/);
});

// ---- With the asset tree: HAIR10, the texture Walret's balls use, and the program's own shade tables. ----
const tree=path.join(root,'resources/oddballz');
const reason=!fs.existsSync(path.join(tree,'index.json'))?'no resources/oddballz/ tree':false;
let hairBitmap;
function readHairBitmap(){
 return hairBitmap??=openStockOddballzPictures().then(pictures=>Buffer.from(pictures.bitmap('art/textures/HAIR10.BMP')));
}
test('paint preview tiles the unshaded texture in filmstrip storage order, across both boundaries',()=>{
 const raw=Uint8Array.from({length:8192},(_,i)=>10+(Math.floor(i/128)*3+i%128)%160);
 const preview=createOddballzPaintPreview(raw);
 assert.equal(preview.pixels,raw);
 assert.deepEqual([preview.width,preview.height,preview.stride],[128,64,128]);
 for(const bad of [new Uint8Array(8191),new Uint16Array(8192),new Uint8Array(8193)])
  assert.throws(()=>createOddballzPaintPreview(bad),/128 by 64/);
 const frame={width:130,height:65,stride:132,pixels:new Uint8Array(132*65).fill(250)};
 frame.pixels[1]=9;
 const player={strip:{frames:[frame]}};
 remapOddballzFlavorFrames(player,[0],16,{index:n=>n,patterns:[preview]});
 const result=player.strip.frames[0].pixels;
 for(let y=0;y<65;y++)for(let x=0;x<132;x++)
  assert.equal(result[y*132+x],y===0&&x===1?9:raw[(y%64)*128+x%128]);
});

test('the tree: HAIR10 paint preview starts with the BMP top row and preserves every game palette index',{skip:reason},async()=>{
 const bytes=await readHairBitmap(),rgb=readOddballzPalette(fs.readFileSync(path.join(tree,'common/base/text/PAL.out')));
 assert.equal(sha(bytes),'0ecf2fdddffa0a12ef25a45db2e433b77b92d57f45e20d3e81a07292ed8ff256');
 const preview=createOddballzPaintPreview(readOddballzTexture(bytes,rgb,oddballzColourLookup(rgb)));
 assert.deepEqual([preview.width,preview.height,preview.stride],[128,64,128]);
 const offset=bytes.readUInt32LE(10);
 for(let y=0;y<64;y++){
  const source=offset+(63-y)*128;
  assert.deepEqual(preview.pixels.subarray(y*128,(y+1)*128),new Uint8Array(bytes.subarray(source,source+128)));
 }
});
test('the tree: HAIR10 read as the program reads a texture (128 by 64, every index kept)',{skip:reason},async()=>{
 const rgb=readOddballzPalette(fs.readFileSync(path.join(tree,'common/base/text/PAL.out'))),colours=oddballzColourLookup(rgb);
 const bytes=await readHairBitmap(),pixels=readOddballzTexture(bytes,rgb,colours);
 assert.equal(sha(bytes),'0ecf2fdddffa0a12ef25a45db2e433b77b92d57f45e20d3e81a07292ed8ff256','the original file');
 // The bitmap's own rows, top row first, are the texture's: its colours are the game's for every index it uses.
 const data=bytes.readUInt32LE(10),want=new Uint8Array(128*64);for(let y=0;y<64;y++)want.set(bytes.subarray(data+(63-y)*128,data+(64-y)*128),y*128);
 assert.deepEqual(pixels,want);assert.equal(sha(pixels),sha(want));
});
