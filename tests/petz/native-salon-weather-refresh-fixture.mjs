import {captureCommitted} from '/__salon/checkpoint-observer.mjs';
import {snapshot as originalSnapshot} from '/__salon/base.mjs';
import {nativeKitchenPropKind} from '/petz/native-kitchen-prop-tables.js';
import {isNativeSalonAreaTable} from '/petz/native-salon-construction.js';
const epoch=crypto.randomUUID();
export function snapshot(R,C,G){
 const {world:w,heap:h,manager}=R.owners,a=w.global66a820;
 if(!isNativeSalonAreaTable(a.field0))throw Error('Canonical Salon required');
 const row=originalSnapshot(R,C,G),actors=manager.actors.slice(0,manager.actorCount).filter(Boolean);
 const selected=[a.fieldc84,a.fieldc88,a.fieldc8c];
 row.hostName=String.fromCharCode(...a.field9).split('\0')[0];row.epoch=epoch;row.controller=h.token(a.field9b8);row.checkpointError=G.__salonRefreshError??null;
 row.canonical=selected.map(x=>nativeKitchenPropKind(x.execution.field0));
 row.liveWeather=actors.filter(x=>['salonweather','saloncloudy'].includes(nativeKitchenPropKind(x.execution.field0))).map(x=>({token:h.token(x),direct:x.execution.field3b64===a}));
 return row;
}
export function observeCheckpoint(world,heap,manager,readStored){
 captureCommitted(globalThis,()=>{
  if(!isNativeSalonAreaTable(world.global66a820.field0))return null;
  return snapshot({owners:{world,heap,manager},snapshot:()=>({tick:world.getShlGlobals().field368})},null,globalThis);
 },readStored);
}
