import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';

// Win32 SYSTEMTIME layout, expressed using the browser's local calendar.
// The clock is sampled once per GetLocalTime call, as with the native API.
export function createBrowserSystemTime({now=Date.now}={}){
 if(typeof now!=='function')throw new TypeError('Browser system time requires a clock.');
 function writeTime(bytes,utc){
  if(!(bytes instanceof Uint8Array)||bytes.length<16)throw new TypeError('System time requires sixteen writable bytes.');
  const value=now();if(typeof value!=='number'||!Number.isFinite(value))throw new TypeError('System clock must return milliseconds.');
  const date=new Date(value);if(Number.isNaN(date.getTime()))throw new RangeError('System clock is outside the Date range.');
  const data=new DataView(bytes.buffer,bytes.byteOffset,16),fields=utc?[date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDay(),date.getUTCDate(),date.getUTCHours(),date.getUTCMinutes(),date.getUTCSeconds(),date.getUTCMilliseconds()]:[date.getFullYear(),date.getMonth()+1,date.getDay(),date.getDate(),date.getHours(),date.getMinutes(),date.getSeconds(),date.getMilliseconds()];
  for(let i=0;i<fields.length;i++)data.setUint16(i*2,fields[i],true);
 }
 const getLocalTime=bytes=>writeTime(bytes,false),getSystemTime=bytes=>writeTime(bytes,true);
 return {getLocalTime,getSystemTime,hostServices:{getLocalTime,getSystemTime}};
}


// The original imports use signed 32-bit time_t and a reusable nine-DWORD tm.
// Calendar fields follow the browser's local timezone. Callers keep the same
// shared tm pointer across calls, including calls that overwrite its contents.
export function createBrowserCrtTime(heap,{now=Date.now}={}){
 if(typeof now!=='function'||typeof heap?.registerStaticStorage!=='function')throw new TypeError('CRT time requires a clock and shared memory.');
 const tm=heap.registerStaticStorage(new Uint8Array(36)),data=new DataView(heap.bytes(tm).buffer,heap.bytes(tm).byteOffset,36);
 const view=pointer=>{const owner=nativeRuntimeMemoryFor(pointer),bytes=owner?.bytes(pointer)??pointer;if(!(bytes instanceof Uint8Array)||bytes.length<4)throw new TypeError('CRT time requires four writable time_t bytes.');return new DataView(bytes.buffer,bytes.byteOffset,4);};
 function nextUnixTime(output=null){
  const milliseconds=now();if(typeof milliseconds!=='number'||!Number.isFinite(milliseconds))throw new TypeError('System clock must return milliseconds.');
  const seconds=Math.floor(milliseconds/1000),result=seconds<0||seconds>0x7fffffff?-1:seconds;
  if(output!==null&&output!==0)view(output).setInt32(0,result,true);return result;
 }
 function localtime(pointer){
  const seconds=view(pointer).getInt32(0,true);if(seconds<0)return null;
  const date=new Date(seconds*1000),year=date.getFullYear(),month=date.getMonth(),day=date.getDate();
  const yearDay=(Date.UTC(year,month,day)-Date.UTC(year,0,1))/86400000;
  const standardOffset=Math.max(new Date(year,0,1).getTimezoneOffset(),new Date(year,6,1).getTimezoneOffset());
  const fields=[date.getSeconds(),date.getMinutes(),date.getHours(),day,month,year-1900,date.getDay(),yearDay,Number(date.getTimezoneOffset()<standardOffset)];
  for(let i=0;i<fields.length;i++)data.setInt32(i*4,fields[i],true);return tm;
 }
 return{nextUnixTime,localtime,hostServices:{nextUnixTime,localtime}};
}


// A browser-owned high-resolution counter: microseconds since the monotonic
// performance time origin, never the wall-clock timestamp.
export function createBrowserPerformanceCounter({now=()=>performance.now()}={}){
 function queryPerformanceCounter(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length<8)throw TypeError('Performance counter requires eight writable bytes.');
  const microseconds=Math.floor(now()*1000);if(!Number.isSafeInteger(microseconds)||microseconds<0)throw RangeError('Performance counter requires bounded monotonic milliseconds.');
  new DataView(bytes.buffer,bytes.byteOffset,8).setBigUint64(0,BigInt(microseconds),true);return true;
 }
 return{queryPerformanceCounter,hostServices:{queryPerformanceCounter}};
}
