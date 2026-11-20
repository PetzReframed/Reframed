// Isolated test-runtime SYSTEMTIME minute only. Never mutates Date/OS/monotonic time.
let minute=59;
export function setMinute(value){if(![59,0,1,2].includes(value))throw Error('Unsupported test minute');minute=value;return minute;}
export function getMinute(){return minute;}
export function localTime(bytes,original){const result=original();new DataView(bytes.buffer,bytes.byteOffset,16).setUint16(10,minute,true);return result;}
