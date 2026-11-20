import {NATIVE_BANNER_FORMAT} from './native-banner-parser.js';
// Exact Banner format, C locale, Windows MSVCRT profile. x86 runtime evidence
// and x64 ctypes oracle corroboration are separate in test_native_banner_crt.py.
// sscanf captures initial strlen, then reads/writes live overlapping storage;
// newly written NUL bytes inside that extent are ordinary scanset bytes.
// Decimal arithmetic retains low32 bits, including overflow; no JS parseInt
// precision loss or guessed field defaults. Failed conversions leave outputs.
export function createNativeBannerCrt({locale}={}){
 const fail=n=>{throw new Error(`Native Banner CRT requires ${n}.`);};
 if(locale!=='C')fail('explicit C locale; other locales are unrecovered');
 const bytes=v=>{if(!(v instanceof Uint8Array))fail('byte pointer');return v;};
 const read=(b,i)=>{if(i>=b.length)fail('available source byte before terminator');return b[i];};
 const whitespace=c=>c===32||(c>=9&&c<=13);
 function nativeBannerAtoi(pointer){const b=bytes(pointer);let p=0;while(whitespace(read(b,p)))p++;let sign=1,c=read(b,p);if(c===43||c===45){sign=c===45?-1:1;p++;}let n=0;while((c=read(b,p))>=48&&c<=57){n=(Math.imul(n,10)+c-48)|0;p++;}return Math.imul(n,sign);}
 function nativeBannerSscanf(pointer,format,outputs){
  if(format!==NATIVE_BANNER_FORMAT)fail('exact Banner format');
  const input=bytes(pointer);let length=0;while(read(input,length)!==0)length++;
  let position=0,converted=0;
  for(let field=0;field<16;field++){
   if(field>0)while(position<length&&whitespace(read(input,position)))position++;
   if(position===length)return converted||-1;
   if(field<2){
    if(read(input,position)===9)return converted;
    const output=bytes(outputs[field]);let written=0;
    while(position<length&&read(input,position)!==9){const value=read(input,position);if(written>=output.length)fail('reached scanset output byte');output[written++]=value;position++;}
    if(written>=output.length)fail('scanset terminator storage');output[written]=0;converted++;
   }else{
    let sign=1,c=read(input,position);if(c===43||c===45){sign=c===45?-1:1;position++;}
    let count=0,n=0;
    while(position<length&&(c=read(input,position))>=48&&c<=57){n=(Math.imul(n,10)+c-48)|0;count++;position++;}
    if(count===0)return converted;
    const output=outputs[field];if(!(output instanceof DataView)||output.byteLength!==4)fail('four-byte integer output');output.setInt32(0,Math.imul(n,sign),true);converted++;
   }
  }
  return converted;
 }
 return {nativeBannerAtoi,nativeBannerSscanf,hostServices:{nativeBannerAtoi,nativeBannerSscanf}};
}
