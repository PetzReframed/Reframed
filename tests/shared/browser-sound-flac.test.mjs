import test from 'node:test';import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BROWSER_SOUND_FLAC_FORMAT,browserFlacInfo,decodeBrowserFlac,encodeBrowserFlac,browserSoundFlacPack,browserSoundFlacUnpack,
 writeBrowserSoundFlacPackage,readBrowserSoundFlacPackage,packBrowserSound,unpackBrowserSound} from '../../web/shared/browser-sound-flac.js';
// The FLAC decoder and encoder and the sound package, on streams and WAV files built here (no game file, no FLAC
// tool). Three sources of streams: the example file of RFC 9639 (appendix D.1), the module's own encoder, and frames
// written bit by bit below for what that encoder never writes (linear prediction, 5-bit Rice parameters, escaped
// partitions, variable block sizes, the other header codes, metadata blocks, 24 bits).
let seed=777;const random=n=>{seed=Math.imul(seed,1103515245)+12345>>>0;return(seed>>>8)%n;};
const between=(low,high)=>low+random(high-low+1),reason=error=>typeof error.reason==='string';
const ints=(n,value)=>Int32Array.from({length:n},(_,i)=>value(i));
// A wandering signal within the depth.
function wander(n,bits,step=bits===8?6:300){const top=2**(bits-1)-1;let x=0;return ints(n,()=>x=Math.max(-top-1,Math.min(top,x+between(-step,step))));}
// The frame's first subframe as the encoder wrote it (one frame number byte): {assignment, type, wasted}.
function first(flac,frame=42){
 const size=flac[frame+2]>>4,rate=flac[frame+2]&15,at=frame+6+(size===6?1:size===7?2:0)+(rate===12?1:rate>12?2:0);
 return{assignment:flac[frame+3]>>4,type:flac[at]>>1,wasted:flac[at]&1};
}
const roundTrip=(data,bits,rate=22050)=>{
 const flac=encodeBrowserFlac(data,{bits,rate}),info=browserFlacInfo(flac),back=decodeBrowserFlac(flac);
 assert.deepEqual([info.rate,info.channels,info.bits,info.samples],[rate,data.length,bits,data[0].length]);
 assert.equal(back.rate,rate);assert.equal(back.bits,bits);assert.equal(back.data.length,data.length);
 data.forEach((x,c)=>assert.deepEqual(back.data[c],x,`channel ${c} of ${data[0].length} samples`));
 return flac;
};
// Bits most significant first; FLAC's two checks, bit by bit.
class Bits{
 constructor(){this.bytes=[];this.acc=0;this.n=0;}
 put(value,count){const v=BigInt.asUintN(count,BigInt(value));for(let i=count-1;i>=0;i--){this.acc=this.acc<<1|Number(v>>BigInt(i)&1n);if(++this.n===8){this.bytes.push(this.acc);this.acc=0;this.n=0;}}return this;}
 unary(q){for(let i=0;i<q;i++)this.put(0,1);return this.put(1,1);}
 rice(value,k){const z=value<0?-2*value-1:2*value;this.unary(Math.floor(z/2**k));return k?this.put(z%2**k,k):this;}
 sub(type,wasted=0){this.put(type<<1|(wasted?1:0),8);if(wasted)this.unary(wasted-1);return this;}
 align(){while(this.n)this.put(0,1);return this;}
}
const crc8=bytes=>{let c=0;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=c&0x80?(c<<1^7)&255:c<<1;}return c;};
const crc16=bytes=>{let c=0;for(const b of bytes){c^=b<<8;for(let i=0;i<8;i++)c=c&0x8000?(c<<1^0x8005)&0xffff:c<<1;}return c;};
// A frame or sample number as FLAC codes it.
function coded(v){
 if(v<0x80)return[v];
 const tail=[];let limit=0x40;while(v>=limit){tail.unshift(0x80|v%64);v=Math.floor(v/64);limit/=2;}
 return[0x100-limit*2|v,...tail];
}
// A frame from its header codes (the block size and rate codes with their extra bytes) and a writer of its subframes.
function frame({variable=0,number=0,size,sizeExtra=[],rate=9,rateExtra=[],assignment=0,depth=4,reserved=0},write){
 const head=[0xff,0xf8|variable,size<<4|rate,assignment<<4|depth<<1|reserved,...coded(number),...sizeExtra,...rateExtra],body=new Bits();
 write(body);body.align();
 const all=[...head,crc8(head),...body.bytes],sum=crc16(all);return[...all,sum>>8,sum&255];
}
function stream({rate=44100,channels=1,bits=16,samples,blocks=[]},frames){
 const info=new Bits().put(4096,16).put(4096,16).put(0,24).put(0,24).put(rate,20).put(channels-1,3).put(bits-1,5).put(samples,36);
 const head=[0x66,0x4c,0x61,0x43,blocks.length?0:0x80,0,0,34,...info.bytes,...Array(16).fill(0)];
 blocks.forEach(([type,body],i)=>head.push(type|(i===blocks.length-1?0x80:0),body.length>>16,body.length>>8&255,body.length&255,...body));
 return Uint8Array.from([...head,...frames.flat()]);
}
// Samples of a linear predictor from warm-up samples and residuals, in whole-number arithmetic of its own.
function predicted(warm,coefs,shift,residuals){
 const x=warm.map(BigInt);
 for(const r of residuals){let sum=0n;coefs.forEach((c,j)=>{sum+=BigInt(c)*x[x.length-1-j];});x.push(BigInt(r)+(sum>>BigInt(shift)));}
 return x.map(Number);
}
// An LPC subframe: warm-up, precision, shift, coefficients, then Rice partitions (coding 0 or 1) with parameters ks.
function lpc(w,x,coefs,precision,shift,depth,coding,ks){
 const order=coefs.length,size=x.length/ks.length;
 w.sub(31+order);for(let i=0;i<order;i++)w.put(x[i],depth);
 w.put(precision-1,4).put(shift,5);for(const c of coefs)w.put(c,precision);
 w.put(coding,2).put(Math.log2(ks.length),4);
 const residual=i=>{let sum=0n;coefs.forEach((c,j)=>{sum+=BigInt(c)*BigInt(x[i-1-j]);});return x[i]-Number(sum>>BigInt(shift));};
 ks.forEach((k,part)=>{w.put(k,coding?5:4);for(let i=Math.max(order,part*size);i<(part+1)*size;i++)w.rice(residual(i),k);});
}
const lpc2=()=>{const coefs=[1638,-717],x=predicted([100,-50],coefs,10,Array.from({length:190},()=>between(-20,20)));return{coefs,x};};
test('the example file of RFC 9639 decodes to its two samples',()=>{
 const file=Uint8Array.from([0x66,0x4c,0x61,0x43,0x80,0,0,0x22,0x10,0,0x10,0,0,0,0x0f,0,0,0x0f,0x0a,0xc4,0x42,0xf0,0,0,0,1,
  0x3e,0x84,0xb4,0x18,0x07,0xdc,0x69,0x03,0x07,0x58,0x6a,0x3d,0xad,0x1a,0x2e,0x0f,0xff,0xf8,0x69,0x18,0,0,0xbf,0x03,0x58,0xfd,0x03,0x12,0x8b,0xaa,0x9a]);
 assert.deepEqual(browserFlacInfo(file),{rate:44100,channels:2,bits:16,samples:1,start:42});
 assert.deepEqual(decodeBrowserFlac(file),{rate:44100,bits:16,data:[Int32Array.of(25588),Int32Array.of(10416)]});
 assert.equal(crc8(file.subarray(42,48)),0xbf);assert.equal(crc16(file.subarray(42,55)),0xaa9a); //the test's own checks agree with the file
});
test('each subframe the encoder writes decodes to its samples',()=>{
 const cases=[
  ['constant',ints(4096,()=>1234),0,0],
  ['verbatim',ints(4096,()=>between(-32768,32767)),1,0],
  ['verbatim, wasted bits',ints(4096,()=>4*between(-8192,8191)),1,1],
  ['fixed 0',ints(30,i=>i%2?-5:5),8,0],
  ['fixed 0, wasted bits',ints(30,i=>i%2?-40:40),8,1],
  ['fixed 1',ints(30,i=>1000+(i>>3)),9,0],
  ['fixed 2',ints(30,i=>3*i-40),10,0],
  ['fixed 3',ints(30,i=>i*i-400),11,0],
  ['fixed 4',ints(30,i=>i*i*i-13000),12,0],
 ];
 for(const [name,x,type,wasted] of cases)assert.deepEqual(first(roundTrip([x],16)),{assignment:0,type,wasted},name);
 assert.equal(first(roundTrip([ints(700,i=>i%2?-5:5)],8)).type,8);assert.equal(first(roundTrip([ints(700,()=>between(-128,127))],8)).type,1);
 assert.equal(first(roundTrip([ints(1,()=>-32768)],16)).type,0);assert.equal(first(roundTrip([ints(2,i=>i?32767:-32768)],16)).type,1);
});
test('each stereo form the encoder writes decodes to its samples',()=>{
 const n=4096,ramp=ints(n,i=>3*i-6000),noise=()=>ints(n,()=>between(-1,1)),a=noise(),b=noise(),near=noise();
 const cases=[
  ['left, right',[ints(n,()=>5),ints(n,()=>-7)],1],
  ['left, side',[ramp,ints(n,i=>ramp[i]-near[i])],8],
  ['side, right',[ints(n,i=>ramp[i]+near[i]),ramp],9],
  ['mid, side',[ints(n,i=>a[i]+b[i]),ints(n,i=>a[i]-b[i])],10],
 ];
 for(const [name,data,assignment] of cases)assert.equal(first(roundTrip(data,16)).assignment,assignment,name);
 roundTrip([ints(n,()=>between(-128,127)),ints(n,()=>between(-128,127))],8); //the side channel of 8-bit noise needs its ninth bit
 roundTrip([ints(n,i=>i%2?32767:-32768),ints(n,i=>i%2?-32768:32767)],16); //and of 16-bit extremes its seventeenth
});
test('any length and rate round trips',()=>{
 for(const n of[1,2,3,4,5,15,16,17,255,256,257,4095,4096,4097,8192,9001])for(const bits of[8,16]){
  roundTrip([wander(n,bits)],bits);roundTrip([wander(n,bits),wander(n,bits)],bits);
 }
 for(const rate of[1,8000,11025,22050,22255,44100,65535,65536,70000,1048575])roundTrip([wander(500,16)],16,rate);
 const flac=roundTrip([wander(9001,16)],16);
 assert.deepEqual([...flac.subarray(0,8)],[0x66,0x4c,0x61,0x43,0x80,0,0,34]);
 for(const bad of[[[],{bits:16,rate:1}],[[new Int32Array(0)],{bits:16,rate:1}],[[new Int32Array(2),new Int32Array(3)],{bits:16,rate:1}],[[new Int32Array(2)],{bits:24,rate:1}],
  [[new Int32Array(2)],{bits:16,rate:0}],[[new Int32Array(2)],{bits:16,rate:1048576}],[[new Int16Array(2)],{bits:16,rate:1}],[[new Int32Array(2),new Int32Array(2),new Int32Array(2)],{bits:16,rate:1}]])
  assert.throws(()=>encodeBrowserFlac(...bad),RangeError);
});
test('linear prediction, both Rice codings and escaped partitions decode',()=>{
 // order 2, 12-bit coefficients, four partitions with different parameters (one of them 0)
 const {coefs,x}=lpc2();
 assert.ok(x.every(v=>v>=-32768&&v<=32767));
 assert.deepEqual(decodeBrowserFlac(stream({samples:192},[frame({size:1},w=>lpc(w,x,coefs,12,10,16,0,[3,0,5,2]))])).data,[Int32Array.from(x)]);
 // order 32, 15-bit coefficients, 5-bit Rice parameters, the same samples twice as two channels
 const long=Array(32).fill(0);long[0]=14000;long[31]=-2000;
 const y=predicted(Array.from({length:32},()=>between(-100,100)),long,14,Array.from({length:544},()=>between(-20,20)));
 assert.ok(y.every(v=>v>=-32768&&v<=32767));
 assert.deepEqual(decodeBrowserFlac(stream({samples:576,channels:2},[frame({size:2,assignment:1},w=>{lpc(w,y,long,15,14,16,1,[3]);lpc(w,y,long,15,14,16,1,[4,2]);})])).data,[Int32Array.from(y),Int32Array.from(y)]);
 // the smallest and the largest shift; a negative coefficient sum rounds down (an arithmetic shift)
 for(const [shift,few] of[[0,[-1]],[15,[-16384,8191,-4096]]]){
  const steep=predicted([7,-9,4].slice(0,few.length),few,shift,Array.from({length:16-few.length},()=>between(-3,3)));
  assert.deepEqual(decodeBrowserFlac(stream({samples:16},[frame({size:6,sizeExtra:[15]},w=>lpc(w,steep,few,15,shift,16,0,[1]))])).data,[Int32Array.from(steep)],`shift ${shift}`);
 }
 // escaped partitions: 7-bit residuals, then residuals of no bits (zero); and under the 5-bit coding
 const z=[40];for(let i=1;i<256;i++)z.push(z[i-1]+(i<128?between(-64,63):0));
 const escaped=frame({size:8},w=>{w.sub(9).put(z[0],16).put(0,2).put(1,4).put(15,4).put(7,5);for(let i=1;i<128;i++)w.put(z[i]-z[i-1],7);w.put(15,4).put(0,5);});
 const plain=Array.from({length:256},()=>between(-200,200)),wide=frame({size:8,number:1},w=>{w.sub(8).put(1,2).put(0,4).put(31,5).put(9,5);for(const v of plain)w.put(v,9);});
 assert.deepEqual(decodeBrowserFlac(stream({samples:512},[escaped,wide])).data,[Int32Array.from([...z,...plain])]);
});
test('variable block sizes, every header code, metadata blocks and 24 bits decode',()=>{
 const a=Array.from({length:192},()=>between(-32768,32767)),c=Array.from({length:17},()=>between(-9,9)),d=[5,-3];for(let i=2;i<300;i++)d.push(2*d[i-1]-d[i-2]+between(-2,2)*(i%50===0));
 const verbatim=x=>w=>{w.sub(1);for(const v of x)w.put(v,16);};
 const frames=[
  frame({variable:1,number:0,size:1,rate:0,depth:0},verbatim(a)), //the rate and depth of the stream information
  frame({variable:1,number:192,size:5,rate:12,rateExtra:[44]},w=>w.sub(0).put(-12345,16)), //4608 samples, kHz in a byte
  frame({variable:1,number:4800,size:6,sizeExtra:[16],rate:13,rateExtra:[0xac,0x44]},verbatim(c)),
  frame({variable:1,number:4817,size:7,sizeExtra:[1,43],rate:14,rateExtra:[0x11,0x3a]},w=>{w.sub(10).put(d[0],16).put(d[1],16).put(0,2).put(0,4).put(2,4);for(let i=2;i<300;i++)w.rice(d[i]-2*d[i-1]+d[i-2],2);}),
  frame({variable:1,number:5117,size:3,rate:4},w=>w.sub(0,3).put(-5,13)), //1152 samples of -40, three wasted bits
  frame({variable:1,number:6269,size:12,rate:11},w=>w.sub(0).put(1,16)),frame({variable:1,number:10365,size:15,rate:1},w=>w.sub(0).put(2,16)),
 ];
 assert.ok(d.every(v=>v>=-32768&&v<=32767));
 const expected=Int32Array.from([...a,...Array(4608).fill(-12345),...c,...d,...Array(1152).fill(-40),...Array(4096).fill(1),...Array(32768).fill(2)]);
 const blocks=[[1,Array(9).fill(0)],[4,[...Buffer.from('skipped comment')]],[3,[]]];
 assert.deepEqual(decodeBrowserFlac(stream({samples:expected.length,blocks},frames)).data,[expected]);
 assert.equal(browserFlacInfo(stream({samples:expected.length,blocks},frames)).start,42+4+9+4+15+4);
 // 24 bits: verbatim, then a first-order predictor with 5-bit Rice parameter 18
 const e=Array.from({length:16},()=>between(-8388608,8388607));
 const deep=[frame({size:6,sizeExtra:[15],depth:6},w=>{w.sub(1);for(const v of e)w.put(v,24);}),frame({size:6,sizeExtra:[15],depth:6,number:1},w=>{w.sub(9).put(e[0],24).put(1,2).put(0,4).put(18,5);for(let i=1;i<16;i++)w.rice(e[i]-e[i-1],18);})];
 assert.deepEqual(decodeBrowserFlac(stream({samples:32,bits:24},deep)),{rate:44100,bits:24,data:[Int32Array.from([...e,...e])]});
});
test('a stream that is not what it says is refused',()=>{
 const x=Array.from({length:192},()=>between(-50,50)),good=w=>{w.sub(1);for(const v of x)w.put(v,16);},refused=(bytes,why='corrupt',name)=>assert.throws(()=>decodeBrowserFlac(bytes),{reason:why},name);
 const base=stream({samples:192},[frame({size:1},good)]);assert.deepEqual(decodeBrowserFlac(base).data,[Int32Array.from(x)]);
 const header=base.slice();header[44]^=1;refused(header,'corrupt','header CRC');
 const body=base.slice();body[60]^=1;refused(body,'corrupt','frame CRC');
 refused(Uint8Array.from([...base,0]),'corrupt','bytes after the last frame');
 refused(stream({samples:193},[frame({size:1},good)]),'corrupt','fewer samples than stated');
 refused(stream({samples:191},[frame({size:1},good)]),'corrupt','more samples than stated');
 refused(stream({samples:192,channels:2},[frame({size:1},good)]),'corrupt','one channel in a two-channel stream');
 refused(stream({samples:192},[frame({size:1,assignment:8},w=>{good(w);good(w);})]),'corrupt','a stereo form in a one-channel stream');
 refused(stream({samples:192},[frame({size:1,assignment:11},good)]),'corrupt','reserved channel assignment');
 refused(stream({samples:192},[frame({size:1,depth:1},good)]),'corrupt','another depth than the stream information');
 refused(stream({samples:192},[frame({size:1,depth:3},good)]),'corrupt','reserved depth code');
 refused(stream({samples:192},[frame({size:1,reserved:1},good)]),'corrupt','reserved header bit');
 refused(stream({samples:192},[frame({size:0},good)]),'corrupt','reserved block size code');
 refused(stream({samples:192},[frame({size:1,rate:15},good)]),'corrupt','forbidden rate code');
 refused(stream({samples:65536},[frame({size:7,sizeExtra:[255,255]},w=>w.sub(0).put(0,16))]),'corrupt','65536 samples in a block');
 for(const type of[2,7,13,31])refused(stream({samples:192},[frame({size:1},w=>w.sub(type).put(0,16))]),'corrupt',`reserved subframe type ${type}`);
 refused(stream({samples:192},[frame({size:1},w=>w.put(1,1).put(0,7).put(0,16))]),'corrupt','subframe padding bit');
 refused(stream({samples:192},[frame({size:1},w=>w.sub(0,16).put(0,1))]),'corrupt','all bits wasted');
 const fixed=(coding,order,k)=>w=>{w.sub(8).put(coding,2).put(order,4).put(k,coding===1?5:4);for(let i=0;i<192;i++)w.rice(0,0);};
 assert.deepEqual(decodeBrowserFlac(stream({samples:192},[frame({size:1},fixed(0,0,0))])).data,[new Int32Array(192)]);
 refused(stream({samples:192},[frame({size:1},fixed(2,0,0))]),'corrupt','reserved residual coding');
 refused(stream({samples:192},[frame({size:1},fixed(0,7,0))]),'corrupt','partitions that do not divide the block');
 refused(stream({samples:16},[frame({size:6,sizeExtra:[15]},w=>{w.sub(12);for(let i=0;i<4;i++)w.put(0,16);w.put(0,2).put(3,4);for(let i=0;i<4;i++)w.put(0,4);})]),'corrupt','a first partition shorter than the predictor');
 const huge=q=>stream({samples:16},[frame({size:6,sizeExtra:[15]},w=>{w.sub(8).put(1,2).put(0,4).put(30,5).unary(q).put(2**30-1,30);for(let i=1;i<16;i++)w.rice(0,30);})]);
 assert.deepEqual(decodeBrowserFlac(huge(3)).data,[Int32Array.of(-2147483648,...Array(15).fill(0))]); //the folded residual 2^32-1
 refused(huge(4),'corrupt','a residual beyond 32 bits');
 const {coefs,x:y}=lpc2();
 refused(stream({samples:192},[frame({size:1},w=>lpc(w,y,coefs,16,10,16,0,[3]))]),'corrupt','forbidden coefficient precision');
 refused(stream({samples:192},[frame({size:1},w=>lpc(w,y,coefs,12,16,16,0,[3]))]),'corrupt','negative shift');
 refused(stream({samples:16},[frame({size:6,sizeExtra:[15]},w=>{w.sub(31+17);for(let i=0;i<17;i++)w.put(0,16);})]),'corrupt','a predictor longer than the block');
 refused(stream({samples:192,bits:32},[]),'unsupported');refused(stream({samples:0},[]),'unsupported');refused(stream({samples:192,bits:3},[]),'unsupported');
 const second=Uint8Array.from([...base.subarray(0,4),0,...base.subarray(5,42),0x80,0,0,34,...base.subarray(8)]);refused(second,'corrupt','two stream information blocks');
 const other=base.slice();other[4]=0x81;refused(other,'corrupt','no stream information first');
 const invalid=Uint8Array.from([...base.subarray(0,4),0,...base.subarray(5,42),0xff,0,0,0,...base.subarray(42)]);refused(invalid,'corrupt','metadata block type 127');
 refused(new Uint8Array(100),'corrupt');refused('fLaC','corrupt');
 const encoded=encodeBrowserFlac([wander(300,16),wander(300,16)],{bits:16,rate:22050});
 for(let length=0;length<encoded.length;length++)assert.throws(()=>decodeBrowserFlac(encoded.subarray(0,length)),reason,`cut at ${length}`);
});
// A WAV file: the fmt chunk, chunks before the data chunk, the data chunk with a stated size, bytes after it.
const u16=x=>[x&255,x>>>8&255],u32=x=>[...u16(x&65535),...u16(x>>>16)],ascii=text=>[...Buffer.from(text)],chunk=(name,body)=>[...ascii(name),...u32(body.length),...body];
function wav({tag=1,channels=1,bits=16,rate=22050,align=channels*bits/8,data,before=[],after=[],claimed=data.length,extra=[]}){
 const body=[...ascii('WAVE'),...chunk('fmt ',[...u16(tag),...u16(channels),...u32(rate),...u32(rate*align),...u16(align),...u16(bits),...extra]),...before,...ascii('data'),...u32(claimed),...data,...after];
 return Uint8Array.from([...ascii('RIFF'),...u32(body.length),...body]);
}
// Sample bytes: 8-bit unsigned around 128, 16-bit little-endian, the channels interleaved.
function pcm(frames,channels,bits){
 const signals=Array.from({length:channels},()=>wander(frames,bits)),out=[];
 for(let i=0;i<frames;i++)for(const x of signals)out.push(...(bits===8?[x[i]+128]:u16(x[i]&65535)));
 return out;
}
test('a PCM WAV packs and rebuilds byte for byte',()=>{
 const files={
  '8-bit mono':wav({bits:8,data:pcm(5000,1,8)}),
  '16-bit mono':wav({data:pcm(5000,1,16)}),
  '8-bit stereo, 11,025 Hz':wav({bits:8,channels:2,rate:11025,data:pcm(4097,2,8)}),
  '16-bit stereo':wav({channels:2,data:pcm(4096,2,16)}),
  'one frame':wav({data:[1,2]}),
  'a fact chunk, an odd size, a pad byte and a LIST chunk':wav({bits:8,rate:22255,data:pcm(301,1,8),before:chunk('fact',[1,2,3,4]),after:[0,...chunk('LIST',ascii('INFOname'))]}),
  'a partial frame at the end':wav({channels:2,data:[...pcm(100,2,16),9,8,7]}),
  'a data chunk that states more than there is':wav({data:pcm(200,1,16),claimed:100000}),
  'a data chunk that states less than there is':wav({data:pcm(200,1,16),claimed:101}),
  'a longer fmt chunk':wav({data:pcm(64,1,16),extra:[0,0]}),
 };
 for(const [name,file] of Object.entries(files)){
  const made=browserSoundFlacPack(file);assert.ok(made,name);
  assert.deepEqual(Object.keys(made.recipe).filter(k=>k!=='tail'),['format','sha256','size','head'],name);
  assert.equal(made.recipe.format,BROWSER_SOUND_FLAC_FORMAT);assert.equal(made.recipe.size,file.length);
  assert.deepEqual(browserSoundFlacUnpack(made),file,name);assert.deepEqual(browserSoundFlacUnpack(made,{verify:false}),file,name);
  assert.deepEqual(browserSoundFlacUnpack({recipe:JSON.parse(JSON.stringify(made.recipe)),flac:made.flac}),file,name);
  const packed=packBrowserSound(file);assert.deepEqual(packed,writeBrowserSoundFlacPackage(made),name);
  assert.deepEqual(readBrowserSoundFlacPackage(packed),made,name);assert.deepEqual(unpackBrowserSound(packed),file,name);
 }
 assert.equal(browserSoundFlacPack(files['8-bit mono']).recipe.tail,undefined);
 assert.equal(browserSoundFlacPack(files['a partial frame at the end']).recipe.tail,'090807');
 assert.equal(browserSoundFlacPack(files['a data chunk that states less than there is']).recipe.tail.length,2*(400-100));
 assert.equal(browserFlacInfo(browserSoundFlacPack(files['a data chunk that states less than there is']).flac).samples,50);
 assert.equal(browserFlacInfo(browserSoundFlacPack(files['8-bit stereo, 11,025 Hz']).flac).rate,11025);
 // a view into a larger buffer packs and unpacks the same
 const file=files['16-bit stereo'],wide=new Uint8Array(file.length+5);wide.set(file,3);
 const packed=packBrowserSound(file),inner=new Uint8Array(packed.length+4);inner.set(packed,1);
 assert.deepEqual(packBrowserSound(wide.subarray(3,3+file.length)),packed);assert.deepEqual(unpackBrowserSound(inner.subarray(1,1+packed.length)),file);
});
test('a stream another encoder wrote takes the same place in a package',()=>{
 const {coefs,x}=lpc2(),file=wav({data:x.flatMap(v=>u16(v&65535))});
 const flac=stream({samples:192,rate:22050},[frame({size:1,rate:6},w=>lpc(w,x,coefs,12,10,16,0,[3,0,5,2]))]);
 const made=browserSoundFlacPack(file,flac);
 assert.equal(made.flac,flac);
 assert.deepEqual(browserSoundFlacUnpack(made),file);
 assert.deepEqual(unpackBrowserSound(writeBrowserSoundFlacPackage(made)),file);
});
test('what is not plain PCM is not packed',()=>{
 const data=pcm(100,1,16);
 for(const [name,file] of Object.entries({
  'IMA ADPCM':wav({tag:17,bits:4,align:256,data,extra:[2,0,0xf9,1]}),'Microsoft ADPCM':wav({tag:2,bits:4,align:256,data}),'extensible':wav({tag:0xfffe,data}),
  '24 bits':wav({bits:24,data}),'three channels':wav({channels:3,data}),'no channel':wav({channels:0,align:2,data}),'a block that is not the frame':wav({align:4,data}),
  'no rate':wav({rate:0,data}),'a rate FLAC cannot state':wav({rate:1048576,data}),'no whole frame':wav({data:[7]}),'no data':wav({data:[]}),
  'no data chunk':wav({data}).subarray(0,36),'not WAVE':Uint8Array.from(wav({data}),(x,i)=>i===8?0x58:x),'not RIFF':Uint8Array.from(wav({data}),(x,i)=>i?x:0x58),
  'two fmt chunks':wav({data,before:chunk('fmt ',Array(16).fill(0))}),'empty':new Uint8Array(0),
 })){assert.equal(browserSoundFlacPack(file),null,name);assert.equal(packBrowserSound(file),null,name);}
 assert.equal(browserSoundFlacPack([...wav({data})]),null);
 const fmtLast=Uint8Array.from([...ascii('RIFF'),...u32(0),...ascii('WAVE'),...chunk('data',data),...chunk('fmt ',[1,0,1,0,0x22,0x56,0,0,0x44,0xac,0,0,2,0,16,0])]);
 assert.equal(browserSoundFlacPack(fmtLast),null,'the data chunk before the fmt chunk');
});
test('a damaged package is refused, never rebuilt wrong',()=>{
 const file=wav({channels:2,data:[...pcm(150,2,16),5],before:chunk('fact',[0,0,0,0])}),made=browserSoundFlacPack(file),packed=writeBrowserSoundFlacPackage(made);
 for(let length=0;length<packed.length;length++)assert.throws(()=>unpackBrowserSound(packed.subarray(0,length)),reason,`cut at ${length}`);
 assert.throws(()=>unpackBrowserSound(Uint8Array.from([...packed,0])),reason);
 for(let i=0;i<packed.length;i++){
  const bad=packed.slice();bad[i]^=1<<i%8;let out;
  try{out=unpackBrowserSound(bad);}catch(error){assert.ok(reason(error),`byte ${i}: ${error.stack}`);continue;}
  assert.deepEqual(out,file,`byte ${i}`);
 }
 const {recipe,flac}=made,unpack=(change,part=flac)=>()=>browserSoundFlacUnpack({recipe:{...recipe,...change},flac:part});
 assert.throws(unpack({size:recipe.size+1}),{reason:'recipe'});assert.throws(unpack({size:recipe.size-1}),{reason:'recipe'});assert.throws(unpack({size:'9'}),{reason:'recipe'});
 assert.throws(unpack({extra:1}),{reason:'recipe'});assert.throws(unpack({format:'petz-sound-flac-v2'}),{reason:'recipe'});assert.throws(unpack({tail:''}),{reason:'recipe'});
 assert.throws(unpack({tail:undefined}),{reason:'recipe'});assert.throws(unpack({head:recipe.head.slice(0,-1)}),{reason:'recipe'});assert.throws(unpack({head:recipe.head.toUpperCase()}),{reason:'recipe'});
 assert.throws(unpack({head:recipe.head.slice(0,-16)}),{reason:'recipe'});assert.throws(unpack({head:7}),{reason:'recipe'});assert.throws(unpack({sha256:recipe.sha256.slice(1)}),{reason:'recipe'});
 const mono=recipe.head.replace('0100020022560000','0100010022560000'); //one channel stated for a two-channel stream
 assert.notEqual(mono,recipe.head);assert.throws(unpack({head:mono}),{reason:'recipe'});
 const digest=recipe.sha256.replace(/^./,c=>c==='0'?'1':'0');assert.throws(unpack({sha256:digest}),{reason:'checksum'});
 assert.deepEqual(browserSoundFlacUnpack({recipe:{...recipe,sha256:digest},flac},{verify:false}),file);
 assert.throws(unpack({tail:'06'}),{reason:'checksum'});
 assert.throws(unpack({},flac.subarray(0,flac.length-1)),{reason:'corrupt'});assert.throws(unpack({},[...flac]),{reason:'size'});
 for(const bad of[null,7,'x',[],undefined])assert.throws(()=>browserSoundFlacUnpack({recipe:bad,flac}),{reason:'recipe'});
 assert.throws(()=>browserSoundFlacUnpack(),{reason:'recipe'});
 const version=packed.slice();version[4]=2;assert.throws(()=>unpackBrowserSound(version),{reason:'version'});
 assert.throws(()=>unpackBrowserSound(file),{reason:'corrupt'});assert.throws(()=>readBrowserSoundFlacPackage(null),{reason:'corrupt'});
});
// Streams the reference encoder (flac -8) wrote of signals made by tools/petz/sound_flac_reference.mjs --fixtures (no
// game sound): each must decode to the samples whose PCM bytes index.json's SHA-256 names, which that script computed
// from the signal itself. Skipped until the fixtures are in the checkout.
const FIXTURES=new URL('./fixtures/flac/',import.meta.url),listed=existsSync(new URL('index.json',FIXTURES));
test('streams of the reference encoder decode to their samples',{skip:!listed&&'tests/shared/fixtures/flac/ is not in this checkout'},()=>{
 const index=JSON.parse(readFileSync(new URL('index.json',FIXTURES),'utf8'));assert.ok(index.length>0);
 for(const {file,rate,channels,bits,samples,sha256} of index){
  const back=decodeBrowserFlac(new Uint8Array(readFileSync(new URL(file,FIXTURES)))),pcm=new Uint8Array(samples*channels*bits/8);
  assert.deepEqual([back.rate,back.bits,back.data.length,back.data[0].length],[rate,bits,channels,samples],file);
  for(let i=0,p=0;i<samples;i++)for(const x of back.data){if(bits===8)pcm[p++]=x[i]+128;else{pcm[p++]=x[i];pcm[p++]=x[i]>>8;}}
  assert.equal(createHash('sha256').update(pcm).digest('hex'),sha256,file);
 }
});
