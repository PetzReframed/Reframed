import {restoredTravelName} from './native-restored-area-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
// Oberon4ced30 copies its ANSI argument, translates through Shell47b130,
// then scans a captured count/backing of actual16-byte scene references.
export function createNativeAreaLookup(world){
 const fail=n=>{throw new Error(`Native Area lookup requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const result=world[n](...args);if(result?.then)fail(`synchronous ${n}`);return result;};
 function text(value){
  if(typeof value==='string'){if([...value].some(c=>c.charCodeAt(0)>255))fail('ANSI name');return value.split('\0')[0];}
  const h=nativeRuntimeMemoryFor(value),bytes=h?h.bytes(value):value;
  if(!(bytes instanceof Uint8Array))fail('NUL-terminated ANSI bytes');const end=bytes.indexOf(0);if(end<0)fail('NUL terminator');return String.fromCharCode(...bytes.subarray(0,end));
 }
 const at=(values,index)=>{const h=nativeRuntimeMemoryFor(values);return h?h.pointerWords(values)[index]:values[index];};
 function find(manager,input){
  let name=text(input);if(name.length>=260)fail('260-byte native name buffer');
  const shell=call('getShlGlobals');let index=0;
  // The imported CRT comparison is captured once, while translation arrays
  // and count are reloaded after callbacks exactly as47b130 does.
  const compare=world.compareNativeAreaNames;
  while(index<(shell.field378>>>0)){
   const source=text(at(shell.field380,index));let result;
   if(compare!==undefined){if(typeof compare!=='function')fail('compareNativeAreaNames');result=compare.call(world,name,source);if(result?.then)fail('synchronous compareNativeAreaNames');}
   else{if([...name,...source].some(c=>c.charCodeAt(0)>=128))fail('CRT ANSI locale comparison');result=name.toLowerCase()===source.toLowerCase()?0:1;}
   if(result===0)break;index++;
  }
  if(index!==(shell.field378>>>0)){name=text(at(shell.field374,index));if(name.length>=260)fail('260-byte translated name');}
  if(world.restoredRoomSet)name=restoredTravelName(name);
  const count=manager.field38|0;if(count<=0)return null;
  const rows=nativeOberonSceneReferences(manager.field34);
  for(let i=0;i<count;i++){const scene=rows[i].fieldc;if(scene!==null&&scene!==0&&text(scene.field32a)===name)return rows[i].fieldc;}
  return null;
 }
 return{find,hostServices:{findNativeArea4ced30:find}};
}
