import {createSha256} from './browser-file-backup.js';
// Sound packages (port addition; docs to come, design local/formats-study/DESIGN.md section 2): the project's own form
// of a PCM sound. A RIFF/WAVE file of 8-bit unsigned or 16-bit samples, one or two channels, becomes a FLAC stream of
// its samples (RFC 9639) and a recipe that holds every other byte exactly; unpacking puts the file's bytes back
// together and checks them against the file's SHA-256, because the game's code, a port of the original machine code,
// reads the RIFF bytes itself. Everything here is integer arithmetic: no audio API and no floating-point sample is
// involved, so the rebuild is exact on every browser and synchronous on any thread.
// - The recipe is a JSON value kept apart from the stream, so that either can be stored on its own,
//   BROWSER_SOUND_FLAC_FORMAT: {format, sha256, size, head, tail?}. sha256 and size are the file's; head is the hex of
//   every byte before the first sample (the RIFF header, the fmt chunk, any other chunk, the data chunk's header);
//   tail, present when there is one, is the hex of the bytes after the last whole sample frame (a partial frame, a pad
//   byte, chunks after the data). The stream's samples are the file's: an 8-bit sample less 128 (FLAC's are signed), a
//   16-bit one as it is.
// - The package, one blob: 'PZSF', a version byte (1), three zero bytes, the length of the recipe's UTF-8 JSON
//   (uint32, little-endian), that JSON, then the FLAC stream.
// - Packed: a file whose first fmt chunk is PCM (format 1), 8 or 16 bits, one or two channels, a block of
//   channels x bytes, a rate FLAC can state (1 to 1,048,575 Hz), followed by a data chunk with at least one whole
//   sample frame, at most BROWSER_SOUND_FLAC_LIMITS.bytes. Anything else (IMA or Microsoft ADPCM, another format, a
//   damaged file) gives null from the packer, and the caller keeps the file's bytes.
// - The encoder (encodeBrowserFlac, and the packer) writes a valid FLAC stream with a small method: blocks of 4096
//   samples, for each channel the cheapest of a constant, a verbatim and a fixed-predictor subframe (the order with the
//   smallest residuals, Rice codes with 4-bit parameters in up to 256 partitions), wasted bits taken out, and for two
//   channels the cheapest of left/right, left/side, side/right and mid/side. The stream information's MD5 is left
//   zero (not computed), which the format allows. A reference encoder's stream of the same samples is smaller; it
//   takes the same place in a package.
// - The decoder (decodeBrowserFlac, and the unpacker) reads the format's whole subframe set for 4 to 24 bits a sample:
//   constant, verbatim, fixed predictors of order 0 to 4, linear predictors of order 1 to 32, wasted bits, both
//   residual codings (4- and 5-bit Rice parameters) with any partition order and escaped partitions, the three stereo
//   decorrelations, fixed and variable block sizes, every block size and rate code, and metadata blocks, which it skips.
//   It refuses (Error.reason 'corrupt') a stream whose frames do not parse, whose header CRC-8 or frame CRC-16 is wrong,
//   whose frames disagree with the stream information or do not add up to its sample count, and anything after the
//   last frame; 'unsupported' for another depth or an unknown sample count.
// - Packages are untrusted: unpacking checks the recipe's fields ('recipe'), that head is the layout the packer reads
//   and that it, the stream information's channels, depth and sample count and the tail add up to size, all before
//   anything is decoded ('recipe', 'size'), then decodes straight into the file's bytes ('corrupt'), and refuses a
//   rebuilt file whose SHA-256 is not the recipe's ('checksum'). {verify: false} leaves that last check to a caller
//   that checks the rebuilt bytes itself (the byte-file form checks its whole file).
export const BROWSER_SOUND_FLAC_FORMAT='petz-sound-flac-v1';
export const BROWSER_SOUND_FLAC_LIMITS=Object.freeze({bytes:64*1024*1024,recipe:1024*1024});
const MAGIC=[0x50,0x5a,0x53,0x46],VERSION=1,BLOCK=4096,KEYS=new Set(['format','sha256','size','head','tail']);
const RATES=[0,88200,176400,192000,8000,16000,22050,24000,32000,44100,48000,96000],DEPTHS=[0,8,12,0,16,20,24,32];
const refuse=reason=>{throw Object.assign(Error(`Unusable sound (${reason}).`),{reason});};
const HEX=Array.from({length:256},(_,x)=>x.toString(16).padStart(2,'0')),hex=bytes=>{let text='';for(const x of bytes)text+=HEX[x];return text;};
const unhex=text=>{if(typeof text!=='string'||text.length%2||!/^[0-9a-f]*$/.test(text))refuse('recipe');const out=new Uint8Array(text.length/2);for(let i=0;i<out.length;i++)out[i]=parseInt(text.slice(i*2,i*2+2),16);return out;};
const sha256=bytes=>{const s=createSha256();s.update(bytes);return s.hex();};
// FLAC's checks: CRC-8 (x^8+x^2+x+1) of a frame's header, CRC-16 (x^16+x^15+x^2+1) of a whole frame, both from zero.
const CRC8=Uint8Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&0x80?n<<1^7:n<<1;return n;});
const CRC16=Uint16Array.from({length:256},(_,n)=>{n<<=8;for(let i=0;i<8;i++)n=n&0x8000?n<<1^0x8005:n<<1;return n;});
const crc8=(bytes,from,to)=>{let c=0;for(let i=from;i<to;i++)c=CRC8[c^bytes[i]];return c;};
const crc16=(bytes,from,to)=>{let c=0;for(let i=from;i<to;i++)c=(c<<8^CRC16[c>>8^bytes[i]])&0xffff;return c;};
// A stream's information, read without decoding: {rate, channels, bits, samples, start}, start the first frame's
// offset. The stream starts with 'fLaC' and a STREAMINFO block; other metadata blocks are skipped.
export function browserFlacInfo(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<42||bytes[0]!==0x66||bytes[1]!==0x4c||bytes[2]!==0x61||bytes[3]!==0x43)refuse('corrupt');
 let at=4,info=null;
 for(;;){
  if(at+4>bytes.length)refuse('corrupt');
  const last=bytes[at]&128,type=bytes[at]&127,length=bytes[at+1]<<16|bytes[at+2]<<8|bytes[at+3],body=at+4;
  if(type===127||length>bytes.length-body||(info===null)!==(type===0)||type===0&&length!==34)refuse('corrupt');
  if(type===0){
   const b=bytes.subarray(body+10,body+18);
   info={rate:b[0]<<12|b[1]<<4|b[2]>>4,channels:(b[2]>>1&7)+1,bits:((b[2]&1)<<4|b[3]>>4)+1,samples:(b[3]&15)*2**32+b[4]*2**24+(b[5]<<16|b[6]<<8|b[7])};
  }
  at=body+length;if(last)break;
 }
 if(info.bits<4||info.bits>24||!info.samples)refuse('unsupported');
 return{...info,start:at};
}
// Every frame of a stream, in order: emit(blocks, n, done) is given one Int32Array a channel holding the frame's n
// samples (the arrays are used again for the next frame) and the number of samples before them.
function decodeFrames(bytes,{channels,bits:depth,samples,start},emit){
 const end=bytes.length,blocks=Array.from({length:channels},()=>new Int32Array(0)),coef=new Int32Array(32);
 let pos=start,acc=0,have=0; //the bits not yet read: the low `have` bits of acc, then the bytes from pos
 const bits=n=>{
  if(n<=have){have-=n;return acc>>>have&(1<<n)-1;}
  let value=0;
  while(n>0){
   if(have===0){if(pos>=end)refuse('corrupt');acc=bytes[pos++];have=8;}
   const take=n<have?n:have;have-=take;n-=take;
   value=value*(1<<take)+(acc>>>have&(1<<take)-1);
  }
  return value;
 };
 const signed=n=>{const value=bits(n),half=2**(n-1);return value>=half?value-2*half:value;};
 // The number of zero bits before the next one bit.
 const unary=()=>{
  for(let q=0;;){
   if(have===0){if(pos>=end)refuse('corrupt');acc=bytes[pos++];have=8;}
   const rest=acc&(1<<have)-1;
   if(rest===0){q+=have;have=0;continue;}
   const zeros=Math.clz32(rest)-(32-have);have-=zeros+1;return q+zeros;
  }
 };
 // The residuals of x[order..n): partitions of Rice codes (zigzag folded), or of plain numbers after an escape.
 function residual(x,n,order){
  const method=bits(2);if(method>1)refuse('corrupt');
  const width=method?5:4,escape=method?31:15,p=bits(4),size=n>>p;
  if(size<<p!==n||size<order)refuse('corrupt');
  let i=order;
  for(let part=1;part<=1<<p;part++){
   const k=bits(width),stop=part*size;
   if(k===escape){const w=bits(5);for(;i<stop;i++)x[i]=w?signed(w):0;}
   else{
    const scale=2**k;
    for(;i<stop;i++){const q=unary(),u=k?q*scale+bits(k):q;if(u>0xffffffff)refuse('corrupt');x[i]=u&1?-(u+1)/2:u/2;}
   }
  }
 }
 function subframe(x,n,depth){
  if(bits(1))refuse('corrupt');
  const type=bits(6);let wasted=0;
  if(bits(1)){wasted=unary()+1;depth-=wasted;if(depth<1)refuse('corrupt');}
  if(type===0)x.fill(signed(depth),0,n);
  else if(type===1)for(let i=0;i<n;i++)x[i]=signed(depth);
  else if(type>=8&&type<=12){
   const order=type-8;if(order>n)refuse('corrupt');
   for(let i=0;i<order;i++)x[i]=signed(depth);
   residual(x,n,order);
   if(order===1)for(let i=1;i<n;i++)x[i]+=x[i-1];
   else if(order===2)for(let i=2;i<n;i++)x[i]+=2*x[i-1]-x[i-2];
   else if(order===3)for(let i=3;i<n;i++)x[i]+=3*x[i-1]-3*x[i-2]+x[i-3];
   else if(order===4)for(let i=4;i<n;i++)x[i]+=4*x[i-1]-6*x[i-2]+4*x[i-3]-x[i-4];
  }else if(type>=32){
   const order=type-31;if(order>n)refuse('corrupt');
   for(let i=0;i<order;i++)x[i]=signed(depth);
   const precision=bits(4)+1;if(precision===16)refuse('corrupt');
   const shift=bits(5);if(shift>15)refuse('corrupt'); //a negative shift is not allowed
   for(let j=0;j<order;j++)coef[j]=signed(precision);
   residual(x,n,order);
   // The first coefficient weighs the newest sample. The sum stays an exact integer (under 2^53) for any input.
   const scale=2**shift;
   for(let i=order;i<n;i++){let sum=0;for(let j=0;j<order;j++)sum+=coef[j]*x[i-1-j];x[i]+=Math.floor(sum/scale);}
  }else refuse('corrupt');
  if(wasted){const scale=2**wasted;for(let i=0;i<n;i++)x[i]*=scale;}
 }
 let done=0;
 while(done<samples){
  const from=pos;
  if(bits(15)!==0x7ffc)refuse('corrupt');bits(1); //the blocking strategy: frames are read in order whichever it is
  const size=bits(4),rate=bits(4),assignment=bits(4),coded=bits(3); //coded 0: the depth is the stream information's
  if(bits(1)||!size||rate===15||assignment>10||(assignment<8?assignment+1:2)!==channels||coded===3||coded&&DEPTHS[coded]!==depth)refuse('corrupt');
  // The frame or sample number, coded as UTF-8 codes its characters; its value is not needed.
  const lead=bits(8);
  if(lead>=0x80){const ones=Math.clz32(~lead<<24);if(ones<2||ones>7)refuse('corrupt');for(let i=1;i<ones;i++)if((bits(8)&0xc0)!==0x80)refuse('corrupt');}
  const n=size===1?192:size<6?144<<size:size===6?bits(8)+1:size===7?bits(16)+1:256<<size-8;
  if(rate===12)bits(8);else if(rate>12)bits(16);
  const head=crc8(bytes,from,pos);
  if(bits(8)!==head||n>65535||n>samples-done)refuse('corrupt');
  const wide=assignment===9?0:assignment>7?1:-1; //the side channel has one bit more
  for(let c=0;c<channels;c++){
   if(blocks[c].length<n)blocks[c]=new Int32Array(n);
   subframe(blocks[c],n,c===wide?depth+1:depth);
  }
  have=0; //the padding to a whole byte
  const sum=crc16(bytes,from,pos);
  if(bits(16)!==sum)refuse('corrupt');
  if(assignment>7){
   const [a,b]=blocks;
   if(assignment===8)for(let i=0;i<n;i++)b[i]=a[i]-b[i]; //left, side
   else if(assignment===9)for(let i=0;i<n;i++)a[i]+=b[i]; //side, right
   else for(let i=0;i<n;i++){const side=b[i],mid=a[i]<<1|side&1;a[i]=mid+side>>1;b[i]=mid-side>>1;} //mid, side
  }
  emit(blocks,n,done);done+=n;
 }
 if(pos!==end)refuse('corrupt');
}
// A stream's samples: {rate, bits, data}, data one Int32Array a channel.
export function decodeBrowserFlac(bytes){
 const info=browserFlacInfo(bytes),{rate,channels,bits,samples}=info;
 if(samples*channels*Math.ceil(bits/8)>BROWSER_SOUND_FLAC_LIMITS.bytes)refuse('size');
 const data=Array.from({length:channels},()=>new Int32Array(samples));
 decodeFrames(bytes,info,(blocks,n,done)=>{for(let c=0;c<channels;c++)data[c].set(blocks[c].subarray(0,n),done);});
 return{rate,bits,data};
}
// The encoder: read(blocks, at, n) fills one Int32Array a channel with the n samples from sample `at`.
function encode({rate,channels,bits:depth,samples},read){
 let out=new Uint8Array(4096),len=0,acc=0,held=0; //acc: the `held` bits (under 8) not yet in a byte
 const room=n=>{if(len+n>out.length){const next=new Uint8Array(Math.max(out.length*2,len+n));next.set(out.subarray(0,len));out=next;}};
 // count bits (1 to 32) of a value that fits them, most significant first.
 const put=(value,count)=>{
  if(count>16){put(value>>>16,count-16);value&=0xffff;count=16;}
  acc=acc<<count|value;held+=count;
  while(held>=8){held-=8;out[len++]=acc>>>held&255;}
  acc&=(1<<held)-1;
 };
 const unary=q=>{while(q>=16){put(0,16);q-=16;}put(1,q+1);};
 const utf8=v=>{
  if(v<0x80){put(v,8);return;}
  let extra=1;while(extra<5&&v>=2**(6+5*extra))extra++;
  put(0xff<<7-extra&0xff|Math.floor(v/2**(6*extra)),8);
  for(let i=extra-1;i>=0;i--)put(0x80|Math.floor(v/2**(6*i))&63,8);
 };
 const blocks=Array.from({length:channels},()=>new Int32Array(BLOCK)),mid=new Int32Array(BLOCK),side=new Int32Array(BLOCK);
 const r=new Int32Array(BLOCK),sums=new Float64Array(256),trial=new Uint8Array(256),chosen=new Uint8Array(256),errors=new Float64Array(5);
 // r[order..n): the residuals of a fixed predictor of that order over the samples without their wasted bits.
 const residue=(x,n,wasted,order)=>{
  for(let i=0;i<n;i++)r[i]=x[i]>>wasted;
  for(let o=1;o<=order;o++)for(let i=n-1;i>=o;i--)r[i]-=r[i-1];
 };
 // How a channel's block is written and an upper bound of its bits: {kind (0 constant, 1 verbatim, 2 fixed), wasted,
 // cost, and for fixed order, p, ks}.
 function plan(x,n,depth){
  let any=0,same=true;
  for(let i=0;i<n;i++){any|=x[i];if(x[i]!==x[0])same=false;}
  if(same)return{kind:0,wasted:0,cost:8+depth};
  let wasted=0;while(!(any>>wasted&1))wasted++;
  const d=depth-wasted,head=8+wasted,verbatim={kind:1,wasted,cost:head+n*d};
  // The order whose residuals are smallest, measured from the fifth sample on.
  errors.fill(0);
  for(let i=0,p0=0,p1=0,p2=0,p3=0;i<n;i++){
   const d0=x[i]>>wasted,d1=d0-p0,d2=d1-p1,d3=d2-p2,d4=d3-p3;p0=d0;p1=d1;p2=d2;p3=d3;
   if(i>3){errors[0]+=Math.abs(d0);errors[1]+=Math.abs(d1);errors[2]+=Math.abs(d2);errors[3]+=Math.abs(d3);errors[4]+=Math.abs(d4);}
  }
  let order=0;for(let o=1;o<5;o++)if(errors[o]<errors[order])order=o;
  residue(x,n,wasted,order);
  // The partition order: the finest partitions' sums of folded residuals, then each coarser order by adding pairs. A
  // partition of c residuals with sum s takes at most c*(k+1)+floor(s/2^k) bits with parameter k.
  let most=0;while(most<8&&!(n>>most&1)&&n>>most+1>order)most++;
  for(let j=0,i=order,size=n>>most;j<1<<most;j++){let s=0;for(const stop=(j+1)*size;i<stop;i++){const v=r[i];s+=v<0?-2*v-1:2*v;}sums[j]=s;}
  let fixed=Infinity,p=0;
  for(let level=most;;level--){
   const count=1<<level,size=n>>level;let total=0;
   for(let j=0;j<count;j++){
    const c=size-(j?0:order),s=sums[j];let low=Infinity,at=0;
    for(let k=0;k<15;k++){const b=c*(k+1)+Math.floor(s/2**k);if(b<low){low=b;at=k;}}
    total+=4+low;trial[j]=at;
   }
   if(total<fixed){fixed=total;p=level;chosen.set(trial.subarray(0,count));}
   if(!level)break;
   for(let j=0;j<count/2;j++)sums[j]=sums[2*j]+sums[2*j+1];
  }
  const cost=head+order*d+6+fixed;
  return cost<verbatim.cost?{kind:2,wasted,order,p,ks:chosen.slice(0,1<<p),cost}:verbatim;
 }
 function subframe(x,n,depth,{kind,wasted,order,p,ks}){
  const d=depth-wasted,mask=(1<<d)-1;
  put((kind===2?8+order:kind)<<1|(wasted?1:0),8);if(wasted)put(1,wasted);
  if(kind===0){put(x[0]&mask,d);return;}
  if(kind===1){for(let i=0;i<n;i++)put(x[i]>>wasted&mask,d);return;}
  for(let i=0;i<order;i++)put(x[i]>>wasted&mask,d);
  residue(x,n,wasted,order);put(p,6); //coding 0 (4-bit parameters), then the partition order
  for(let j=0,i=order,size=n>>p;j<1<<p;j++){
   const k=ks[j];put(k,4);
   for(const stop=(j+1)*size;i<stop;i++){const v=r[i],z=v<0?-2*v-1:2*v;unary(z>>>k);if(k)put(z&(1<<k)-1,k);}
  }
 }
 // 'fLaC', then the stream information as the only metadata block; the frame sizes are filled in at the end.
 out.set([0x66,0x4c,0x61,0x43,0x80,0,0,34]);len=8;
 put(BLOCK,16);put(BLOCK,16);put(0,24);put(0,24);put(rate,20);put(channels-1,3);put(depth-1,5);put(Math.floor(samples/2**32),4);put(samples%2**32,32);
 len+=16; //the MD5 of the samples: zero, not computed
 const listed=RATES.indexOf(rate),rateCode=listed>0?listed:rate<65536?13:0;let least=Infinity,most=0;
 for(let done=0,number=0;done<samples;done+=BLOCK,number++){
  const n=Math.min(BLOCK,samples-done);read(blocks,done,n);
  room(64+channels*(n*4+16));
  let assignment=channels-1,parts=blocks.map(x=>[x,depth,plan(x,n,depth)]);
  if(channels===2){
   const [a,b]=blocks;for(let i=0;i<n;i++){side[i]=a[i]-b[i];mid[i]=a[i]+b[i]>>1;}
   const [left,right]=parts,s=[side,depth+1,plan(side,n,depth+1)],m=[mid,depth,plan(mid,n,depth)];let cost=left[2].cost+right[2].cost;
   for(const [code,first,second] of[[8,left,s],[9,s,right],[10,m,s]])if(first[2].cost+second[2].cost<cost){cost=first[2].cost+second[2].cost;assignment=code;parts=[first,second];}
  }
  const from=len,size=n===BLOCK?12:n<=256?6:7;
  put(0xfff8,16);put(size<<4|rateCode,8);put(assignment<<4|(depth===8?1:4)<<1,8);utf8(number);
  if(size===6)put(n-1,8);else if(size===7)put(n-1,16);
  if(rateCode===13)put(rate,16);
  put(crc8(out,from,len),8);
  for(const [x,d,how] of parts)subframe(x,n,d,how);
  if(held)put(0,8-held);
  put(crc16(out,from,len),16);
  least=Math.min(least,len-from);most=Math.max(most,len-from);
 }
 out[12]=least>>16;out[13]=least>>8;out[14]=least;out[15]=most>>16;out[16]=most>>8;out[17]=most;
 return out.slice(0,len);
}
// A FLAC stream of samples: data is one Int32Array a channel (one or two, equally long, at least one sample), each
// sample within bits (8 or 16) as a signed number; rate is the stream's sample rate in Hz.
export function encodeBrowserFlac(data,{bits,rate}){
 const samples=data?.[0]?.length;
 if(!Array.isArray(data)||data.length<1||data.length>2||!data.every(x=>x instanceof Int32Array&&x.length===samples)||!samples||bits!==8&&bits!==16||!Number.isSafeInteger(rate)||rate<1||rate>0xfffff)throw RangeError('FLAC encoding takes one or two Int32Array channels of 8- or 16-bit samples and a rate.');
 return encode({rate,channels:data.length,bits,samples},(blocks,at,n)=>{for(let c=0;c<data.length;c++)blocks[c].set(data[c].subarray(at,at+n));});
}
const tagged=(bytes,at,text)=>bytes[at]===text.charCodeAt(0)&&bytes[at+1]===text.charCodeAt(1)&&bytes[at+2]===text.charCodeAt(2)&&bytes[at+3]===text.charCodeAt(3);
// Where a PCM WAV's samples start and what they are: {channels, bits, rate, align, start, claimed}, claimed the data
// chunk's stated size; null for anything that is not packed. Given only a file's bytes before its samples it answers
// the same, which is how unpacking checks a recipe's head.
function layout(bytes){
 if(bytes.length<12||!tagged(bytes,0,'RIFF')||!tagged(bytes,8,'WAVE'))return null;
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let format=null;
 for(let at=12;at+8<=bytes.length;){
  const size=view.getUint32(at+4,true),start=at+8;
  if(tagged(bytes,at,'fmt ')){
   if(format||size<16||start+16>bytes.length)return null;
   format={channels:view.getUint16(start+2,true),rate:view.getUint32(start+4,true),align:view.getUint16(start+12,true),bits:view.getUint16(start+14,true)};
   const {channels,rate,align,bits}=format;
   if(view.getUint16(start,true)!==1||channels!==1&&channels!==2||bits!==8&&bits!==16||align!==channels*bits/8||rate<1||rate>0xfffff)return null;
  }else if(tagged(bytes,at,'data'))return format?{...format,start,claimed:size}:null;
  at=start+size+(size&1);
 }
 return null;
}
// {recipe, flac} of a PCM WAV file's bytes, or null. Whether a package is used is the caller's choice (only where it is
// smaller), and a caller that stores one unpacks it first and compares.
// An existing FLAC stream can supply the samples. The caller verifies that it rebuilds this WAV.
export function browserSoundFlacPack(wav,flac){
 if(!(wav instanceof Uint8Array)||wav.length>BROWSER_SOUND_FLAC_LIMITS.bytes)return null;
 const found=layout(wav);if(!found)return null;
 const {channels,bits,rate,align,start,claimed}=found,samples=Math.floor(Math.min(claimed,wav.length-start)/align),end=start+samples*align;
 if(samples<1||(start+wav.length-end)*4>BROWSER_SOUND_FLAC_LIMITS.recipe)return null; //two hex digits a byte, half the recipe's room
 if(flac!==undefined&&!(flac instanceof Uint8Array))return null;
 flac??=encode({rate,channels,bits,samples},(blocks,at,n)=>{
  for(let c=0;c<channels;c++){
   const x=blocks[c];
   if(bits===8)for(let i=0,p=start+at*channels+c;i<n;i++,p+=channels)x[i]=wav[p]-128;
   else for(let i=0,p=start+(at*channels+c)*2;i<n;i++,p+=align)x[i]=(wav[p]|wav[p+1]<<8)<<16>>16;
  }
 });
 if(flac.length>BROWSER_SOUND_FLAC_LIMITS.bytes)return null;
 const recipe={format:BROWSER_SOUND_FLAC_FORMAT,sha256:sha256(wav),size:wav.length,head:hex(wav.subarray(0,start))};
 if(end<wav.length)recipe.tail=hex(wav.subarray(end));
 return{recipe,flac};
}
// The WAV file {recipe, flac} rebuild (a fresh Uint8Array), or a throw (Error.reason 'recipe', 'size', 'corrupt',
// 'unsupported' or 'checksum'). The stream may be any encoder's that the decoder reads.
export function browserSoundFlacUnpack({recipe,flac}={},{verify=true}={}){
 if(recipe===null||typeof recipe!=='object'||Array.isArray(recipe)||Object.keys(recipe).some(k=>!KEYS.has(k))||recipe.format!==BROWSER_SOUND_FLAC_FORMAT)refuse('recipe');
 const {sha256:digest,size}=recipe,{bytes}=BROWSER_SOUND_FLAC_LIMITS;
 if(typeof digest!=='string'||!/^[0-9a-f]{64}$/.test(digest)||!Number.isSafeInteger(size)||size<1||size>bytes)refuse('recipe');
 if(!(flac instanceof Uint8Array)||flac.length>bytes)refuse('size');
 const head=unhex(recipe.head),tail=recipe.tail===undefined?null:unhex(recipe.tail),end=size-(tail?.length??0);
 if(tail&&!tail.length)refuse('recipe');
 const found=layout(head);if(!found||found.start!==head.length)refuse('recipe');
 const {channels,bits,align,start,claimed}=found,info=browserFlacInfo(flac);
 if(info.channels!==channels||info.bits!==bits||start+info.samples*align!==end||info.samples!==Math.floor(Math.min(claimed,size-start)/align))refuse('recipe');
 const out=new Uint8Array(size);out.set(head);if(tail)out.set(tail,end);
 decodeFrames(flac,info,(blocks,n,done)=>{
  for(let c=0;c<channels;c++){
   const x=blocks[c];
   if(bits===8)for(let i=0,p=start+done*channels+c;i<n;i++,p+=channels)out[p]=x[i]+128;
   else for(let i=0,p=start+(done*channels+c)*2;i<n;i++,p+=align){out[p]=x[i];out[p+1]=x[i]>>8;}
  }
 });
 if(verify&&sha256(out)!==digest)refuse('checksum');
 return out;
}
export function writeBrowserSoundFlacPackage({recipe,flac}){
 const text=new TextEncoder().encode(JSON.stringify(recipe));if(text.length>BROWSER_SOUND_FLAC_LIMITS.recipe||flac.length>BROWSER_SOUND_FLAC_LIMITS.bytes)refuse('size');
 const out=new Uint8Array(12+text.length+flac.length);out.set(MAGIC);out[4]=VERSION;new DataView(out.buffer).setUint32(8,text.length,true);out.set(text,12);out.set(flac,12+text.length);return out;
}
// {recipe, flac} of a package, its parts checked by browserSoundFlacUnpack; flac is a view into the package.
export function readBrowserSoundFlacPackage(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<12||MAGIC.some((x,i)=>bytes[i]!==x))refuse('corrupt');if(bytes[4]!==VERSION)refuse('version');if(bytes[5]||bytes[6]||bytes[7])refuse('corrupt');
 const length=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(8,true);
 if(length>BROWSER_SOUND_FLAC_LIMITS.recipe||length>bytes.length-12)refuse('corrupt');if(bytes.length-12-length>BROWSER_SOUND_FLAC_LIMITS.bytes)refuse('size');
 let recipe;try{recipe=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(12,12+length)));}catch{refuse('corrupt');}
 return{recipe,flac:bytes.subarray(12+length)};
}
// The package of a PCM WAV file's bytes, or null; and the file a package rebuilds, or a throw.
export function packBrowserSound(wav){const made=browserSoundFlacPack(wav);return made&&writeBrowserSoundFlacPackage(made);}
export const unpackBrowserSound=(bytes,options)=>browserSoundFlacUnpack(readBrowserSoundFlacPackage(bytes),options);
