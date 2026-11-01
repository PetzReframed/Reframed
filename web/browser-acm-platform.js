//Bounded synchronous mono IMA/Microsoft ADPCM -> PCM8/16 adapter for the reached ACM
//calls. OriginalKPLAY1 sample bytes and incomplete-tail behavior are verified
//against Windows MSACM32. Other codecs/rates/flags remain explicit boundaries.
//Header fields follow https://learn.microsoft.com/en-us/windows/win32/api/msacm/ns-msacm-acmstreamheader
const STEPS=[7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767];
const INDEX=[-1, -1, -1, -1, 2, 4, 6, 8];
const ADAPTATION=[230,230,230,230,307,409,512,614,768,614,512,409,307,230,230,230];
export function createBrowserAcmPlatform(heap){
 const streams=new WeakMap();
 const fail=n=>{throw Error(`Browser ACM requires ${n}.`);};
 const b=p=>heap.bytes(p),view=p=>{const raw=b(p);return new DataView(raw.buffer,raw.byteOffset,raw.length);};
 const zero=v=>v===null||v===0;
 const source=p=>{const v=view(p),tag=v.getUint16(0,true),channels=v.getUint16(2,true),rate=v.getUint32(4,true),block=v.getUint16(12,true),bits=v.getUint16(14,true);
  if(channels!==1||rate!==22050||bits!==4||v.byteLength<20)fail('verified mono22050Hz ADPCM format');
  if(tag===17){if(block<4||v.getUint16(16,true)<2||v.getUint16(18,true)!==(block-4)*2+1)fail('verified IMA block format');return{tag,block,samples:(block-4)*2+1};}
  if(tag===2){const count=v.getUint16(20,true);if(block<7||count!==7||v.byteLength<22+count*4||v.getUint16(16,true)<32||v.getUint16(18,true)!==(block-7)*2+2)fail('verified Microsoft ADPCM block format');return{tag,block,samples:(block-7)*2+2,coefficients:Array.from({length:count},(_,i)=>[v.getInt16(22+i*4,true),v.getInt16(24+i*4,true)])};}
  fail('verified IMA or Microsoft ADPCM codec');};
 const destination=p=>{const v=view(p);if(v.getUint16(0,true)!==1||v.getUint16(2,true)!==1||v.getUint32(4,true)!==22050||![8,16].includes(v.getUint16(14,true)))fail('mono22050Hz PCM8/16 destination');return v.getUint16(14,true);};
 const stream=h=>{const s=streams.get(h);if(!s||s.closed)fail('live owned ACM stream');return s;};
 const flags=n=>{if(n!==0)fail('zero reached ACM flags');};
 const capacity=(s,n)=>Math.ceil(n/s.block)*s.samples*(s.bits/8);
 const hostServices={
  acmMetrics(driver,id,out){if(!zero(driver)||id!==0x32)fail('global maximum format metric');out.field0=50;return 0;},
  acmFormatSuggest(driver,src,dst,size,requested){if(!zero(driver)||requested!==0xf0000||size<20)fail('reached format suggestion');source(src);const bits=destination(dst),v=view(dst);v.setUint32(8,22050*(bits/8),true);v.setUint16(12,bits/8,true);v.setUint16(16,0,true);return 0;},
  acmStreamOpen(out,driver,src,dst,filter,callback,instance,flag){flags(flag);if(![driver,filter,callback,instance].every(zero))fail('synchronous unfiltered stream');const format=source(src),bits=destination(dst);const h=Object.freeze({kind:'browser-acm-stream'});streams.set(h,{...format,bits,closed:false,headers:new Map()});out.field0=h;return 0;},
  acmStreamSize(h,n,out,flag){flags(flag);const s=stream(h);if(!Number.isInteger(n)||n<0||n>0xffffffff)fail('unsigned source byte count');if(n===0)return 11;if(n<s.block)return 512;out.field0=capacity(s,n);return 0;},
  acmStreamPrepareHeader(h,header,flag){flags(flag);const s=stream(h);if(header.field0!==84)fail('native84-byte stream header');if(header.field10<s.block)return 512;if(header.field20<capacity(s,header.field10))fail('full native output capacity');if(header.field10>b(header.fieldc).length||header.field20>b(header.field1c).length)fail('backed source/destination');s.headers.set(header,{source:header.fieldc,destination:header.field1c,sourceSize:header.field10,destinationSize:header.field20});header.field4=header.field4|0x20000;return 0;},
  acmStreamConvert(h,header,flag){flags(flag);const s=stream(h),prepared=s.headers.get(header);if(!prepared)fail('prepared header');if(prepared.source!==header.fieldc||prepared.destination!==header.field1c||prepared.sourceSize!==header.field10||prepared.destinationSize!==header.field20)fail('unchanged reached prepared buffers');
   // Speed pass: straight byte reads and writes, no DataView or array per
   // block or byte. Every sample is clamped to int16 (or read as one), so the
   // bytes are the DataView ones; a write past the output (which the prepared
   // capacity rules out) still throws the DataView's RangeError.
   const input=b(header.fieldc),output=b(header.field1c),wide=s.bits===16,int16=at=>(input[at]|input[at+1]<<8)<<16>>16;let written=0;const write=sample=>{if(written+(wide?2:1)>output.length){const outside=new DataView(output.buffer,output.byteOffset,output.length);if(wide)outside.setInt16(written,sample,true);else outside.setUint8(written,((sample>>8)+128)&255);}if(wide){output[written++]=sample&255;output[written++]=(sample>>8)&255;}else output[written++]=((sample>>8)+128)&255;};
   if(s.tag===2){for(let at=0;at+7<=header.field10;at+=s.block){const end=Math.min(at+s.block,header.field10),predictor=input[at],coefficient=s.coefficients[predictor];if(!coefficient)fail('defined Microsoft ADPCM predictor');const first=coefficient[0],second=coefficient[1];let delta=int16(at+1),sample1=int16(at+3),sample2=int16(at+5);if(wide){write(sample2);write(sample1);}for(let i=at+7;i<end;i++)for(let half=0;half<2;half++){const code=half?input[i]&15:input[i]>>4,signed=code&8?code-16:code,prediction=((sample1*first+sample2*second)>>8)+signed*delta,sample=Math.max(-32768,Math.min(32767,prediction));sample2=sample1;sample1=sample;write(sample);delta=Math.max(16,(delta*ADAPTATION[code])>>8);}}}
   else
   for(let at=0;at+s.block<=header.field10;at+=s.block){let predictor=int16(at),index=input[at+2];if(index>88||input[at+3]!==0)fail('valid IMA block state');write(predictor);
    for(let i=at+4;i<at+s.block;i++)for(let half=0;half<2;half++){const n=half?input[i]>>4:input[i]&15,step=STEPS[index],delta=(step>>3)+(n&4?step:0)+(n&2?step>>1:0)+(n&1?step>>2:0);predictor=Math.max(-32768,Math.min(32767,predictor+(n&8?-delta:delta)));index=Math.max(0,Math.min(88,index+INDEX[n&7]));write(predictor);}
   }
   header.field14=header.field10;header.field24=written;header.field4=header.field4|0x10000;return 0;
  },
  acmStreamUnprepareHeader(h,header,flag){flags(flag);const s=stream(h);if(!s.headers.delete(header))fail('prepared header');header.field4&=~0x20000;return 0;},
  acmStreamClose(h,flag){flags(flag);const s=stream(h);if(s.headers.size)fail('unprepared stream before close');s.closed=true;return 0;},
 };
 return {hostServices};
}
