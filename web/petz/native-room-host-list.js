import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink} from './native-reference-link.js';
// Most hosts at once (port addition; deployment PETZ_MAX_HOSTS, Cheat Options > Rooms > Hosts). 1 is the original:
// each scene keeps its one host in its own XTSmartPtr (Back Yard +cb8, the others +c6c) and RunUpdate asks
// MakeHostCharacter (+138) for a host only while that pointer is empty. The most is 2, one host of each kind: every
// MakeHostCharacter passes one dog-slot and one cat-slot host, SetHostCharacterInfo keeps one value per kind, and a
// third would be a second copy of a named host (and one more pet to update and draw).
// Above 1 the room still keeps its newest host in its own pointer: before its MakeHostCharacter runs again the
// pointer lets the host go (it stays in the scene as any host does), so every original body keeps working on one
// pointer. The room's hosts are then the live host characters (+3e14 AmIHostChar, not marked for deletion by +6c) of
// the pet roster (66a85c/66a860). A room that never let a host go is the original, unchanged.
export const NATIVE_ROOM_HOST_MOST=2;
const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
const nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
// The kind each host was made as (CreateHostCharacter's dog or cat slot).
const kinds=new WeakMap(),parked=new WeakMap(),banners=new WeakMap();
export const nativeRoomHostLimit=world=>{const n=world?.nativeHostLimit;return Number.isInteger(n)&&n>=1&&n<=NATIVE_ROOM_HOST_MOST?n:1;};
export const markNativeRoomHostKind=(pet,kind)=>{kinds.set(pet,kind);};
export const nativeRoomHostKind=pet=>kinds.get(pet)??null;
// The live host characters of the pet roster.
export function nativeRoomHosts(world){
 const roster=world.global66a85c,count=world.global66a860|0,heap=nativeRuntimeMemoryFor(roster),out=[];if(!heap)return out;
 for(let i=0;i<count;i++){const actor=heap.readPointer(roster,i*4);if(nil(actor))continue;const s=actor.execution;if(!known(s.field0)||!low(s.flag3e14)||low(s.flag1c8))continue;out.push(actor);}
 return out;
}
// Whether a room let a host go from its pointer (only above 1); then its other hosts are its responsibility too.
export const nativeRoomHostsParked=(world,area)=>Boolean(parked.get(world)?.has(area));
// Whether an arrival banner waits for the mailbox (reconcileNativeRoomHost hands it on each update).
export const nativeRoomHostBannersWaiting=world=>Boolean(banners.get(world)?.length);
export function createNativeRoomHostList(world){
 const links=createNativeReferenceLink(world);
 const set=()=>{let s=parked.get(world);if(!s)parked.set(world,s=new WeakSet());return s;};
 function release(link){if(nil(link.fieldc))return;if(link.field4!==link)links.detach(link);link.fieldc=null;}
 // XTSmartPtr operator= as the rooms inline it: unlink, store, link to the target's head.
 function hold(link,target){if(target===link.fieldc)return;if(link.field4!==link)links.detach(link);link.fieldc=target;const s=target.execution,head=s['field'+((s.field130.field4+0x130)|0).toString(16)];links.link(link,head);}
 // RunUpdate's host test: the original "no host in the pointer" for a room that never let one go; otherwise fewer
 // hosts than the most at once, letting the pointer's host go so that MakeHostCharacter can fill the pointer again.
 function vacancy(area,link){
  const limit=nativeRoomHostLimit(world);
  if(limit<=1&&!nativeRoomHostsParked(world,area))return nil(link.fieldc);
  const count=nativeRoomHosts(world).length;if(count>=limit)return false;
  if(!nil(link.fieldc)){release(link);set().add(area);}
  return true;
 }
 // KillHostCharacter (+13c) for every host: the room's own body for the host in its pointer, then the same body for
 // each host it let go, put back in the pointer one at a time (so each leaves exactly as the original's one does).
 // Arrival banners still waiting are dropped with the hosts.
 function killAll(area,link,kill){
  banners.delete(world);const result=kill();if(!nativeRoomHostsParked(world,area))return result;
  for(const host of nativeRoomHosts(world)){hold(link,host);kill();}
  set().delete(area);return result;
 }
 // The arrival banner (BannerAble::s_BEvent 647d28) is one mailbox the Banner shows once its current text has stood 28
 // updates, then marks taken (+208 = -1). Above 1 a host arriving while it still holds a banner not yet shown waits in
 // a queue instead of replacing it; the queue fills the mailbox when it is taken, or after 100 updates (a banner that
 // cannot be shown, or tips switched off, then gives way as it would to any later writer).
 const now=()=>world.getShlGlobals().field368|0;
 const taken=()=>{const at=world.global647d28,heap=nativeRuntimeMemoryFor(at),b=heap.bytes(at,0x208,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true)===-1;};
 function arrivalBanner(bytes){
  if(nativeRoomHostLimit(world)<=1)return false;
  const queue=banners.get(world)??[];if(!queue.length&&taken())return false;
  queue.push({bytes:Uint8Array.from(bytes),since:now()});banners.set(world,queue);return true;
 }
 function feedArrivalBanner(){const queue=banners.get(world);if(!queue?.length||!taken()&&now()-queue[0].since<100)return;const next=queue.shift(),at=world.global647d28;nativeRuntimeMemoryFor(at).bytes(at,0,576).set(next.bytes);if(queue.length)queue[0].since=now();}
 return Object.freeze({vacancy,killAll,hold,arrivalBanner,feedArrivalBanner});
}
