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


// Original-bug correction: MSVCRT _time32 (IAT5a740c) returns -1 after
// 0x7fffffff (2038-01-19 03:14:07 UTC) and _localtime32 (IAT5a73a4) returns
// NULL for it; 479ab4, 4ee78b and49639a dereference that tm unchecked. The
// saved formats keep four-byte time_t, so later clocks wrap modulo 2^32 and
// every native difference uses the wrapped DWORD. Pre-2038 values are unchanged.
export const nativeUnixTime=milliseconds=>{const seconds=Math.floor(milliseconds/1000);return seconds<0?-1:seconds|0;};
// A stored DWORD names the 2^32-second epoch window nearest the current clock.
export const nativeUnixSeconds=(time,milliseconds)=>{const unsigned=time>>>0;return unsigned+Math.round((Math.floor(milliseconds/1000)-unsigned)/0x100000000)*0x100000000;};

// The original imports use signed 32-bit time_t and a reusable nine-DWORD tm.
// Calendar fields follow the browser's local timezone. Callers keep the same
// shared tm pointer across calls, including calls that overwrite its contents.
export function createBrowserCrtTime(heap,{now=Date.now}={}){
 if(typeof now!=='function'||typeof heap?.registerStaticStorage!=='function')throw new TypeError('CRT time requires a clock and shared memory.');
 const tm=heap.registerStaticStorage(new Uint8Array(36)),data=new DataView(heap.bytes(tm).buffer,heap.bytes(tm).byteOffset,36);
 const view=pointer=>{const owner=nativeRuntimeMemoryFor(pointer),bytes=owner?.bytes(pointer)??pointer;if(!(bytes instanceof Uint8Array)||bytes.length<4)throw new TypeError('CRT time requires four writable time_t bytes.');return new DataView(bytes.buffer,bytes.byteOffset,4);};
 function nextUnixTime(output=null){
  const milliseconds=now();if(typeof milliseconds!=='number'||!Number.isFinite(milliseconds))throw new TypeError('System clock must return milliseconds.');
  const result=nativeUnixTime(milliseconds);
  if(output!==null&&output!==0)view(output).setInt32(0,result,true);return result;
 }
 function localtime(pointer){
  const milliseconds=now();if(typeof milliseconds!=='number'||!Number.isFinite(milliseconds))throw new TypeError('System clock must return milliseconds.');
  const seconds=nativeUnixSeconds(view(pointer).getInt32(0,true),milliseconds);if(seconds<0)return null;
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
