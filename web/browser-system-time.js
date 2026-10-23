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
