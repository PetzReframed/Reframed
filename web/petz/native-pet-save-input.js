import {isRuntimeFilesystemSnapshot} from './browser-runtime-filesystem.js';
// Byte-backed istream input for native saved-pet readers. Only authenticated,
// private filesystem snapshots can be retained without copying. All other
// sources and every exposed copy remain isolated. This adapter does not
// deserialize or validate a pet by itself.
export function createNativePetSaveInput(bytes){
 if(!(bytes instanceof Uint8Array))throw Error('Native saved-pet input requires original bytes.');
 const original=isRuntimeFilesystemSnapshot(bytes)?bytes:bytes.slice();let position=0,failed=false,lastCount=0;
 function read(destination,length){
  if(!(destination instanceof Uint8Array)||!Number.isSafeInteger(length)||length<0||length>destination.length)throw Error('Native saved-pet read requires a bounded destination.');
  lastCount=0;if(failed)return;
  lastCount=Math.min(length,original.length-position);destination.set(original.subarray(position,position+lastCount));position+=lastCount;
  if(lastCount!==length)failed=true;
 }
 // Port addition: the next bytes, copied without reading them (position, failure and lastCount stay as they are), for
 // the saved-offspring recovery of native-petz-info-tail-reading.js. Answers how many bytes it copied.
 function peek(destination,length){
  if(!(destination instanceof Uint8Array)||!Number.isSafeInteger(length)||length<0||length>destination.length)throw Error('Native saved-pet peek requires a bounded destination.');
  if(failed)return 0;const count=Math.min(length,original.length-position);destination.set(original.subarray(position,position+count));return count;
 }
 function get(){lastCount=0;if(failed)return -1;if(position===original.length){failed=true;return -1;}lastCount=1;return original[position++];}
 function getInto(write,delimiter){
  lastCount=0;if(failed)return;
  while(position<original.length&&original[position]!==delimiter){const byte=original[position++];lastCount++;if(!write(byte))failed=true;}
  if(position===original.length)failed=true;
 }
 return Object.freeze({read,peek,get,getInto,setFailed(){failed=true;},get position(){return position;},get failed(){return failed;},get lastCount(){return lastCount;},get length(){return original.length;},copyOriginal:()=>original.slice(),copyRemaining:()=>original.slice(position)});
}
export const nativePetSaveInputHostServices=Object.freeze({readNativePetSaveStream:(stream,destination,length)=>stream.read(destination,length),peekNativePetSaveStream:(stream,destination,length)=>stream.peek(destination,length)});
