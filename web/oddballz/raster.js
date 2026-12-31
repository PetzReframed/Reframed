// How the original program draws a ball on its 8-bit surface (ODDBALLZ.WAD, XPLAT\XDRAW.CPP, segment 1040;
// addresses are Ghidra selector:offset). A ball is drawn as one horizontal span a row, from tables made when the
// drawing surface is made (1040:0e76): the span's width for each circle size and row, and, for each of eight fuzz
// levels, where the span starts, jittered by the C library's rand().
// The surface here is the playpen's ({width, height, pixels}, rows top-down). The original draws a sprite into a
// 1024 by 1024 work surface that holds a 768-pixel block of the stage with 128 pixels around it (1080:0dfe, 1080:19f5),
// so a ball that touches the block is never cut by that surface's edge; here pixels outside the stage are left out.
// The original's surface is top-down when WinG recommends it (DAT_6a9a, from WinGRecommendDIBFormat's biHeight; a
// profile of the player's display decided it): this draws the top-down case.
const s16=v=>(v<<16)>>16;
const fail=message=>{throw Error(message);};
// The 256-colour display's ramps (1040:060d): 16 ramps of 10 colours from index 10; colour 170 still takes a texture.
export const ODDBALLZ_RAMPS=Object.freeze({first:10,length:10,count:16,textureLast:170});
// The x87 as the program's floating point runs, where a rounding could move a pixel: 64-bit significands, rounded to
// nearest (ties to even); fstp to a double or a float rounds again; __ftol (1000:147f) cuts toward zero. Worked out in
// whole numbers: a value is N / 2^200 (BigInt); a double's or an integer's value is exact at that scale.
const K=200n,UNIT=1n<<K;
// The number of bits of a positive whole number (what a.toString(2).length counts) without making that string: the
// exponent of the nearest double, one less when the double rounded up to the next power of two. Beyond the doubles'
// range the string is made. The double's words are read through typed arrays in the platform's byte order.
const lengthDouble=new Float64Array(1),lengthWords=new Uint32Array(lengthDouble.buffer),highWord=new Uint8Array(Uint32Array.of(1).buffer)[0]===1?1:0;
function bitLength(a){
 const x=Number(a);if(x===Infinity)return a.toString(2).length;
 lengthDouble[0]=x;const hi=lengthWords[highWord],length=((hi>>>20)&0x7ff)-1022;
 return(hi&0xfffff)===0&&lengthWords[1-highWord]===0&&a<1n<<BigInt(length-1)?length-1:length;
}
export function x87Round(n,bits=64,inexact=false){
 const negative=n<0n,a=negative?-n:n;if(!a)return 0n;const shift=BigInt(bitLength(a)-bits);if(shift<=0n)return n;
 let q=a>>shift;const rest=a-(q<<shift),half=1n<<(shift-1n);if(rest>half||rest===half&&(inexact||q&1n))q++;return negative?-(q<<shift):q<<shift;
}
const doubleBits=new DataView(new ArrayBuffer(8));
export function x87Double(x){
 doubleBits.setFloat64(0,x);const hi=doubleBits.getUint32(0),lo=doubleBits.getUint32(4),exp=(hi>>>20)&0x7ff;if(!exp)return 0n;
 const m=(BigInt(hi&0xfffff)<<32n|BigInt(lo))|1n<<52n,shift=BigInt(exp-1075)+K,v=shift>=0n?m<<shift:m>>-shift;return hi>>>31?-v:v;
}
export const x87Int=n=>BigInt(n)<<K;
export const x87Mul=(a,b)=>x87Round(a*b)/UNIT;
export const x87Div=(a,b)=>{const n=a*UNIT,q=n/b;return x87Round(q,64,q*b!==n);};
// The steps fall to floor(sqrt(n)) from any start at or above it. The start is the double's root raised by more than its
// error (so a few steps are left), or beyond the doubles' range a power of two above the root.
export function x87Sqrt(a){
 const n=a*UNIT;if(n<2n)return n;const d=Number(n);
 let x=d===Infinity?1n<<BigInt((bitLength(n)>>1)+1):BigInt(Math.floor(Math.sqrt(d)*(1+2**-40)))+1n;
 for(;;){const y=(x+n/x)>>1n;if(y>=x)break;x=y;}
 return x87Round(x,64,x*x!==n);
}
export const x87Chop=v=>Number(v/UNIT);
// fstp qword / fstp dword: the value as a double (53 bits) or a float (24 bits).
export const x87Store=(v,bits=53)=>Number(x87Round(v,bits))/2**200;
// Borland's rand() (1000:4913): state = state * 0x015A4E35 + 1, answers bits 16..30. srand (1000:48fc) sets the state.
export function createOddballzRandom(seed=1){
 let state=seed>>>0;
 return{next(){state=(Math.imul(state,0x015a4e35)+1)>>>0;return(state>>>16)&0x7fff;},get state(){return state;}};
}
// 1020:001d divides the millisecond DWORD by 17. Startup passes its low word to srand (11a0:052e).
export function oddballzStartupSeed(milliseconds=performance.now()){
 return Math.trunc((milliseconds>>>0)/17)&0xffff;
}
// Reference renders use a repeatable run when no playpen clock is supplied.
export const ODDBALLZ_FUZZ_SEED=1;
// 1040:0e76: for each circle size D = 1..127 and its rows i = 1..D, the span's width trunc(sqrt(D^2 - (D - 2i)^2)) and,
// for each fuzz level k = 0..7, the step from one row's start to the next: S - (w/2 - wBefore/2) + (J - JBefore),
// J = rand() % (k + 1) (one rand() a level a row; J and JBefore carry over from one size to the next), S the surface's
// row length, the first row's wBefore = D - 2S (16-bit; so its step stays on its row). Kept here as each row's start
// relative to the ball's left edge (the sum of the steps less S a row), and the width. 65,024 rand() numbers are used.
export function createOddballzSpanTables(random=createOddballzRandom(ODDBALLZ_FUZZ_SEED),stride=1024){
 const total=127*128/2,widths=new Uint8Array(total),starts=Array.from({length:8},()=>new Int16Array(total)),J=new Int16Array(8),before=new Int16Array(8);
 let at=0;
 for(let D=1;D<128;D++){
  let wBefore=s16(D-2*stride);const x=new Int32Array(8);
  for(let i=1;i<=D;i++){
   const w=Math.trunc(Math.sqrt(D*D-(D-2*i)*(D-2*i))),grow=s16(Math.trunc(w/2)-Math.trunc(wBefore/2));
   for(let k=0;k<8;k++){
    before[k]=J[k];J[k]=random.next()%(k+1);
    const step=s16(s16(stride-grow)+s16(J[k]-before[k]));
    x[k]+=i===1?step:step-stride;starts[k][at]=x[k];
   }
   widths[at++]=w;wBefore=w;
  }
 }
 return{widths,starts};
}
// The drawing puts a pixel only where it falls on the surface. A run of one colour in a row is filled at once and a
// texture's bytes are written straight into their row (port speed-up): the pixels written and their values are those of
// one clipped put a pixel.
function putPixel(surface,x,y,c){if(x>=0&&y>=0&&x<surface.width&&y<surface.height)surface.pixels[y*surface.width+x]=c;}
function fillRow(surface,x,y,count,c){
 const {width,height,pixels}=surface;if(count<=0||y<0||y>=height)return;
 const from=Math.max(0,x),to=Math.min(width,x+count);if(from<to)pixels.fill(c,y*width+from,y*width+to);
}
// 1040:0000: count bytes copied from the texture (source from `from`; a byte past its ends reads 0) to row y from x,
// each plus add; after an odd first byte the rest go two at a time as 16-bit sums, so a byte that passes 255 carries
// one into the next.
function copyAddingRow(surface,x,y,source,from,count,add){
 const {width,height,pixels}=surface;if(y<0||y>=height)return;
 const at=y*width,both=add|add<<8;let k=0;
 if(count&1){const c=((source[from]??0)+add)&255;if(x>=0&&x<width)pixels[at+x]=c;k=1;}
 // A span inside the destination row needs no per-pixel clipping. The source pair still adds as one WORD.
 if(x>=0&&x+count<=width){
  for(;k<count;k+=2){
   const sum=((source[from+k]??0)|(source[from+k+1]??0)<<8)+both;
   pixels[at+x+k]=sum&255;pixels[at+x+k+1]=sum>>8&255;
  }
  return;
 }
 for(;k<count;k+=2){
  const sum=((source[from+k]??0)|(source[from+k+1]??0)<<8)+both,p=x+k;
  if(p>=0&&p<width)pixels[at+p]=sum&255;
  if(p+1>=0&&p+1<width)pixels[at+p+1]=sum>>8&255;
 }
}
// One circle (1040:1d27 kind -1: no edge; 1040:2175 kind 0: an edge pixel left of each span; 1040:2607 kind above 0:
// an edge pixel on each side), for the ball's rectangle and its fuzz level, untextured or with a texture's pixels.
// Rows: the circle of size D = right - left - 1, from its first row at the rectangle's top, diameter - 1 of them; kinds
// 0 and above first keep the diameter to D. A textured row reads the texture's row (64 - its height, at least 0, then
// wrapping at its height) and column (texture width - (right - left)) / 2 + the span's start; kinds 0 and above then
// put the edge at the span's start (not one left of it) and the texture's pixels one further right.
function circle(surface,tables,b,kind,colour,edge,texture){
 const D=b.right-b.left-1;
 if(kind!==-1){if(D<0)return;if(D<b.diameter)b.diameter=D;}
 const base=Math.trunc(s16(Math.imul(D-1,D))/2),starts=tables.starts[b.fuzz];
 const rows=b.diameter-1;
 if(!texture){
  for(let k=0;k<rows;k++){
   const w=tables.widths[base+k],x=b.left+starts[base+k],y=b.top+k;
   if(kind===-1){fillRow(surface,x,y,w,colour);continue;}
   putPixel(surface,x-1,y,edge);fillRow(surface,x,y,w-1,colour);
   if(kind>0)putPixel(surface,x+w-1,y,edge);
  }
  return;
 }
 const texH=texture.bottom-texture.top,skip=Math.max(0,64-texH);
 let texRow=skip,texLeft=texH-skip;
 const texColumn=Math.trunc(s16(texture.right-texture.left-(b.right-b.left))/2);
 for(let k=0;k<rows;k++){
  const w=tables.widths[base+k],start=starts[base+k],x=b.left+start,y=b.top+k;
  if(texLeft--===0){texLeft=texH;texRow-=texH;}
  const from=texRow*texture.stride+texColumn+start;
  if(kind===-1)copyAddingRow(surface,x,y,texture.pixels,from,w,texture.add);
  else{putPixel(surface,x,y,edge);copyAddingRow(surface,x+1,y,texture.pixels,from,w-1,texture.add);if(kind>0)putPixel(surface,x+w,y,edge);}
  texRow++;
 }
}
// The nose's colours (DS:124a): after a black disc, seven smaller discs each a step lighter.
export const ODDBALLZ_NOSE_COLOURS=Object.freeze([27,20,19,17,14,12,10]);
// 1040:2b06, a ball: b = {left, top, right, bottom, colour, edge (outline colour), outlineType, diameter, fuzz,
// texture: null or {pixels, stride, left, top, right, bottom, add}, mode}; index: the colour look-up (1040:0043,
// art.js colours.index). A negative fuzz counts as 0; a ball wider than 126 with its fuzz is drawn as one of 125 - fuzz
// across about the same middle; no diameter beyond the rectangle's height; a ball 128 or more across is not drawn.
// Outline type -3 (the nose and nostrils): a black type -1 disc, then the seven discs of ODDBALLZ_NOSE_COLOURS, each
// rectangle moved up-left by a tenth (then a twelfth) of its width and shrunk by a fifth (then a sixth) of it a side.
// Type -2 (1040:15d0) uses diameter as the eyelid's height and angle in 256ths of a turn. Mode (model +0x240f, [Circle Render Mode]) 1 and 2 draw with Windows (1010:30b1) and
// are not ported.
export function drawOddballzBall(surface,tables,ball,index){
 return drawOddballzBallPen(surface,tables,{...ball},index);
}
// The caller owns this pen and discards it after drawing. Radius and fuzz normalization may change its fields.
export function drawOddballzBallPen(surface,tables,b,index){
 if(b.mode!==0)fail(`Circle render mode ${b.mode} is not ported.`);
 if(b.fuzz<0)b.fuzz=0;
 if(b.right-b.left+b.fuzz>0x7e){
  const size=0x7d-b.fuzz,cx=Math.trunc((b.right+b.left)/2),cy=Math.trunc((b.bottom+b.top)/2),dx=cx-Math.trunc(size/2),dy=cy-Math.trunc(size/2);
  Object.assign(b,{left:dx,top:dy,right:size+dx,bottom:size+dy});
 }
 if(b.bottom-b.top<b.diameter)b.diameter=b.bottom-b.top;
 if(b.bottom===b.top||b.top>b.bottom||b.diameter<=0||b.right-b.left-1<0)return;
 if(b.diameter>=0x80)return;
 if(b.fuzz>7)b.fuzz=7;
 const type=b.outlineType;
 if(type===-3){
  let dLeft=b.left,dTop=b.top,dRight=b.right,dBottom=b.bottom;
  const sub={left:dLeft,top:dTop,right:dRight,bottom:dBottom,colour:0xf4,edge:0xf4,outlineType:-1,diameter:b.diameter,fuzz:b.fuzz,texture:null,mode:b.mode};
  drawOddballzBallPen(surface,tables,sub,index);
  let w=dRight-dLeft,move=-Math.trunc(w/10),grow=-Math.trunc(w/5);
  dLeft+=move-grow;dTop+=move-grow;dRight+=move+grow;dBottom+=move+grow;
  for(const colour of ODDBALLZ_NOSE_COLOURS){
   w=dRight-dLeft;move=-Math.trunc(w/12);grow=-Math.trunc(w/6);
   dLeft+=move-grow;dTop+=move-grow;dRight+=move+grow;dBottom+=move+grow;
   const diameter=dBottom-dTop;
   if(diameter>1){
    sub.left=dLeft;sub.top=dTop;sub.right=dRight;sub.bottom=dBottom;
    sub.colour=sub.edge=colour;sub.outlineType=-1;sub.diameter=diameter;sub.fuzz=b.fuzz;sub.texture=null;sub.mode=b.mode;
    drawOddballzBallPen(surface,tables,sub,index);
   }
  }
  return;
 }
 if(type===-2){eyelid(surface,tables,b,index(b.colour)&255);return;}
 circle(surface,tables,b,type===0?0:type===-1?-1:1,index(b.colour),index(b.edge),b.texture);
}
// 1040:15d0, top-down surface: flat lids consume the first height-1 spans;
// inverted lids consume the bottom spans. Other angles cut each circular span
// against a sloping boundary, with a double store after every row. Native CRT
// sin/cos/tan are represented by Math here, as in ballz.js's angle helpers;
// their extended precision is not claimed bit-identical for every angle.
function eyelid(surface,tables,b,colour){
 const D=b.right-b.left-1,height=b.diameter,diameter=Math.min(b.bottom-b.top,D),base=Math.trunc(s16((D-1)*D)/2),starts=tables.starts[b.fuzz];
 const wrap=a=>{while(a<-128)a+=256;while(a>128)a-=256;return a;},angle=wrap(s16(b.angle??0));
 const put=(row,start,count)=>fillRow(surface,b.left+start,b.top+row,count,colour);
 if(angle>=-2&&angle<=2){for(let row=0;row<height-1;row++)put(row,starts[base+row],tables.widths[base+row]);return;}
 if(angle>=126||angle<=-126){for(let row=Math.max(0,diameter-height+1);row<diameter;row++)put(row,starts[base+row],tables.widths[base+row]);return;}
 const radians=x87Store(x87Div(x87Mul(x87Int(wrap(s16(angle+64))),x87Double(6.28318530717959)),x87Int(256))),slope=-Math.tan(radians),width=b.right-b.left,offset=height-Math.trunc(diameter/2);
 const first=x87Round(x87Int(Math.trunc(width/2))+x87Mul(x87Int(offset),x87Double(Math.cos(radians))));
 const second=x87Round(x87Int(Math.trunc(-diameter/2))-x87Mul(x87Int(offset),x87Double(Math.sin(radians))));
 let cut=x87Store(x87Round(first+x87Mul(second,x87Double(slope))));
 for(let row=0;row<diameter-1;row++){
  const start=starts[base+row],count=tables.widths[base+row];
  if(angle>0){if(cut<=width){if(cut<0)put(row,start,count);else{const x=Math.trunc(cut);if(x<=start)put(row,start,count);else if(count-(x-start)>=0)put(row,x,count-(x-start));}}}
  else if(cut>=0){if(cut>width)put(row,start,count);else{const countToCut=Math.trunc(cut)-start;if(countToCut>0)put(row,start,Math.min(count,countToCut));}}
  cut=x87Store(x87Round(x87Double(slope)+x87Double(cut)));
 }
}
// 1040:3a80 with 1040:3368, a line of [Linez]: line = {x1, y1, x2, y2, r1, r2 (half widths at each end), colour, left,
// right (edge colours; -1 the line's own, or none when textured), texture (as for a ball) or null, mode}. Half widths
// below 2 count as 2. The corners: (dy, dx) = (y2 - y1, x1 - x2), len = sqrt(dy^2 + dx^2) stored as a double, then
// ftol(16-bit (r * d) / len) at each end, the quadrilateral start + (a, b), start - (a, b), end - (a, b), end + (a, b).
// The original also keeps the corners inside its 1024 by 1024 work surface and draws nothing that comes within a pixel
// of that surface's edge, which can only happen 128 pixels outside the stage's block; not repeated here.
// Filled (1040:3368) from its topmost corner (corners sorted by y, ties kept in order; a corner equal to the next of the
// first three dropped) down to the row above its lowest, a row at a time: the two x's follow their edges in steps of
// 1/1024 (an x moves only when its sum passes 1024), both moving before each row; a row puts the left edge colour at
// the left x, the colour (or the texture's pixels plus its add, from texture column x - the leftmost corner's x) over
// the w = right - left - 1 pixels after it, and the right edge colour after those, when w > 0. A textured line reads
// the texture's rows from its first, back to the first every height - 1 rows.
const lineX=new Int32Array(4),lineY=new Int32Array(4),lineIdx=new Uint8Array(4);
function lineSlope(to,from){
 const run=s16(lineX[to]-lineX[from]),rise=s16(lineY[to]-lineY[from]);
 return rise===0?run*1024:Math.trunc(run*1024/rise);
}

export function drawOddballzLine(surface,line,index){
 if(line.mode!==0)fail(`Line render mode ${line.mode} is not ported.`);
 const r1=Math.max(2,line.r1),r2=Math.max(2,line.r2),{x1,y1,x2,y2}=line;
 const dy=s16(-(y1-y2)),dx=s16(x1-x2),len=Math.sqrt(dy*dy+dx*dx);
 if(len===0)return;
 const tex=line.texture,colour=index(line.colour)&255;
 let leftColour=index(line.left<0?line.colour:line.left)&255,rightColour=index(line.right<0?line.colour:line.right)&255;
 // Only the truncated quotient is used. With signed WORD numerator n and
 // 1 <= D = dx^2 + dy^2 <= 2^31, an exact integer n/sqrt(D) is representable.
 // Otherwise, for the nearest integer k in magnitude, |n^2 - D*k^2| >= 1.
 // Hence ||n|/sqrt(D) - k| >= 1/(2*32768*sqrt(D) + D) > 1e-10,
 // while double rounding of the root and quotient changes it by < 2e-11.
 const a1=s16(Math.trunc(s16(r1*dy)/len)),b1=s16(Math.trunc(s16(r1*dx)/len));
 const a2=s16(Math.trunc(s16(r2*dy)/len)),b2=s16(Math.trunc(s16(r2*dx)/len));
 lineX[0]=s16(x1+a1);lineY[0]=s16(y1+b1);
 lineX[1]=s16(x1-a1);lineY[1]=s16(y1-b1);
 lineX[2]=s16(x2-a2);lineY[2]=s16(y2-b2);
 lineX[3]=s16(x2+a2);lineY[3]=s16(y2+b2);
 lineIdx[0]=0;lineIdx[1]=1;lineIdx[2]=2;lineIdx[3]=3;
 for(let pass=0;pass<4;pass++)for(let k=0;k<3;k++){
  if(lineY[lineIdx[k+1]]<lineY[lineIdx[k]]){const t=lineIdx[k];lineIdx[k]=lineIdx[k+1];lineIdx[k+1]=t;}
 }
 let last=3;
 for(let i=0;i<2;i++){
  const c0=lineIdx[i],c1=lineIdx[i+1];
  if(lineX[c0]===lineX[c1]&&lineY[c0]===lineY[c1]){
   last=2;for(let k=i+1;k<3;k++)lineIdx[k]=lineIdx[k+1];break;
  }
 }
 const minX=Math.min(lineX[0],lineX[1],lineX[2],lineX[3]);
 let texRow=0,texLeft=0,texH=0;
 if(tex){texH=texLeft=tex.bottom-tex.top;if(line.left===-1)leftColour=0;if(line.right===-1)rightColour=0;}
 let rows=s16(lineY[lineIdx[1]]-lineY[lineIdx[0]]),a=lineIdx[0]-1,b=lineIdx[0]+1;
 if(a<0)a=last;if(b>last)b=0;
 let slopeA=lineSlope(a,lineIdx[0]),slopeB=lineSlope(b,lineIdx[0]),sumA=0,sumB=0,xl,xr;
 const x0=lineX[lineIdx[0]],x1Top=lineX[lineIdx[1]];
 if(rows===0){xr=x1Top<x0?x0:x1Top;xl=x0<x1Top?x0:x1Top;}else xl=xr=x0;
 let y=lineY[lineIdx[0]];
 for(let seg=0;seg<last;seg++){
  for(let n=rows;n!==0;n--){
   sumB+=slopeB;while(sumB>1024){xl++;sumB-=1024;}while(sumB<-1024){xl--;sumB+=1024;}
   sumA+=slopeA;while(sumA>1024){xr++;sumA-=1024;}while(sumA<-1024){xr--;sumA+=1024;}
   const w=s16(xr-xl-1);
   if(!tex){
    if(w>0){putPixel(surface,xl,y,leftColour);fillRow(surface,xl+1,y,w,colour);putPixel(surface,xl+1+w,y,rightColour);}
   }else{
    if(--texLeft===0){texRow=0;texLeft=texH;}
    const from=texRow*tex.stride+xl-minX;texRow++;
    if(w>0){
     if(leftColour!==0)putPixel(surface,xl,y,leftColour);
     copyAddingRow(surface,xl+1,y,tex.pixels,from,w,tex.add);
     if(rightColour!==0)putPixel(surface,xl+1+w,y,rightColour);
    }
   }
   y++;
  }
  if(seg===last-1)break;
  const nextCorner=lineIdx[seg+1];
  rows=s16(lineY[lineIdx[seg+2]]-lineY[nextCorner]);
  if(nextCorner===a){a--;if(a===-1)a=last;slopeA=lineSlope(a,nextCorner);}
  if(nextCorner===b){b++;if(b===last+1)b=0;slopeB=lineSlope(b,nextCorner);}
 }
}
