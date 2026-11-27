import {createNativeAreaStorage,createNativeAreaConstruction,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {NATIVE_OBERON_REFERENCE_VTABLE} from './native-oberon-construction.js';
import {createNativeHostSavedObjects} from './native-host-saved-objects.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {invokeNativeScreenSaverArea} from './native-screen-saver-area.js';

// ScreenSaver4b2580..4b2657, Transitory inline4ccef6..4ccf3d using
// Area_Fullscreen4cd270(flag0), and their Init4b2780/4b2210 bodies.
// The original Transitory scene's stored name is "Fullscreen".
const table=address=>Object.freeze({address});
export const NATIVE_SPECIAL_AREA_TABLES=Object.freeze({
 screenSaver:table(0x5b5d84),screenSaverHead:table(0x5b5d74),
 screenSaverVb:Object.freeze({address:0x5b5ffc,field0:-4,field4:0xb24}),
 fullscreen:table(0x5b5ec0),fullscreenHead:table(0x5b5eb0),
 transitory:table(0x5b7b10),transitoryHead:table(0x5b7b00),
 transitoryVb:Object.freeze({address:0x5b7c38,field0:-4,field4:0xaf8}),
});
const T=NATIVE_SPECIAL_AREA_TABLES,known=t=>t===T.screenSaver||t===T.transitory;
export function createNativeSpecialAreaConstruction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native special Area requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native special Area requires synchronous ${name}.`);return r;};
 const links=createNativeReferenceLink(world);
 function retireHead(head){
  head.field0=NATIVE_AREA_TABLES.linkHead;
  while(head.field4!==head){const ref=head.field4;if(ref.field0===NATIVE_OBERON_REFERENCE_VTABLE){links.detach(ref);ref.fieldc=null;}else call('unlinkReferenceLink',ref,ref.field0);}
  head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);
 }
 function base(area){return world.constructNativeSpecialAreaBase===undefined?createNativeAreaConstruction(world).construct(area,0):call('constructNativeSpecialAreaBase',area,0);}
 function initializeReference(area){const ref=area.fieldae8;ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_OBERON_REFERENCE_VTABLE;area.field0=T.fullscreen;area[`field${(area.field4.field4+4).toString(16)}`].field0=T.fullscreenHead;}
 function screenSaver(raw,flag=1){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap)throw Error('Native special Area requires shared allocation.');
  const area=createNativeAreaStorage(heap,raw,'screenSaver'),head=area.fieldb28;
  if(flag){area.field4=T.screenSaverVb;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{base(area);}catch(error){if(flag&&Number.isInteger(error?.nativeCode))retireHead(head);throw error;}
  initializeReference(area);area.flagaf8=0;for(const o of [0xb04,0xb08,0xb0c,0xb20])area[`field${o.toString(16)}`]=0;area.flagb24=0;area.flagb25=0;
  area.field0=T.screenSaver;area[`field${(area.field4.field4+4).toString(16)}`].field0=T.screenSaverHead;return area;
 }
 function transitory(raw){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap)throw Error('Native special Area requires shared allocation.');
  const area=createNativeAreaStorage(heap,raw,'transitory'),head=area.fieldafc;
  area.field4=T.transitoryVb;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;
  try{base(area);}catch(error){if(Number.isInteger(error?.nativeCode))retireHead(head);throw error;}
  initializeReference(area);area.field0=T.transitory;area[`field${(area.field4.field4+4).toString(16)}`].field0=T.transitoryHead;return area;
 }
 const services={
  castNativeHost(actor,host,type){if(known(host.field0)&&host===actor)return type==='Area'?host:null;return call('castNativeHost',actor,host,type);},
  setNativeHostOnceOnly(actor,host,value,explicit,table){if(known(table))return;return call('setNativeHostOnceOnly',actor,host,value,explicit,table);},
  initNativeHostOptions(actor,host){if(known(host.field0))return createNativeHostInitialization(actor,scoped).initOptions(host);return call('initNativeHostOptions',actor,host);},
  initializeNativeAreaVirtual(area,slot){if(known(area.field0)){if(slot===0xf4)return;if(slot===0xc)return createNativeHostSavedObjects(world).load(area);}return call('initializeNativeAreaVirtual',area,slot);},
 };
 const scoped=new Proxy(world,{get(target,key){if(services[key])return services[key];const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(world):value;}});
 function invoke(area,table,slot){
  if(!known(table))return call('invokeUnknownNativeSpecialAreaVirtual',area,table,slot);
  if(table===T.screenSaver&&(slot===0x70||slot===0x74))return invokeNativeScreenSaverArea(world,area,slot);
  if(slot===0x94)return invoke(area,area.field0,0x30);
  if(slot!==0x30)return call('invokeUnknownNativeSpecialAreaVirtual',area,table,slot);
  const name=table===T.screenSaver?'Screen Saver':'Fullscreen';
  area.field32a.set(Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0)));
  if(table===T.transitory)area.flagaf8=0;
  return createNativeAreaConstruction(scoped).initialize(area);
 }
 return{screenSaver,transitory,invoke};
}
