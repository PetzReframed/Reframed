// Port addition: send a Marble Vase that holds
// flowers to another room. Petz 5 has no such action. A right press on a toy
// reaches RunClicksClicked (+194) from AlpoSprite::RunClicks 4a7070; for the
// Vase and for flowers that is the empty base body 405ce0, so the press was
// free. The application is told about it (world.nativeSpriteRightClicked, the
// one hook in native-alpo-update-phases.js) and, for a Vase with at least one
// flower that stands directly in the current Area with no holder, asks the
// page to show the room list (browser-vase-send.js).
// The rooms are the Go To list's: the Area catalog 66a578 with 408db0's filter
// (no hidden Area but the Family Room, no flag 0x20, no Nursery), then the
// custom playscene files 66a360, without the current Area and without rows a
// deployment hides or disables in Go To (goto.<label>, goto.custom_scenes).
// The Fantasy Castle and the Haunted Mansion are listed with the travel
// scenes, as the Go To popup presents them.
// The move is the original's own way of putting a toy in an Area that need not
// be the current one, Host::InitFillToyz 4c0a80: SetDrawPt (+38) at a point of
// the room's first-fill rectangle (RealFillOnce, e.g. Kitchen 10002b00: the
// Shell client rectangle below max(bottom-250, the floor line +bc at its
// centre), all sides in by 50), then Oberon::MoveAlpoToHost 4cdf00 with the
// Area. The Vase's own FixRects (+1ac) runs in between, as in an update after
// the Vase was carried, so its flowers keep their places in it. The point is
// drawn with the supplied random (the browser's), not the game's rand, and
// again (up to 16 times) while the Vase and its flowers would lie under the
// Case where it stands now: the Case goes with the player to every room.
// Nothing is stored here: the destination Area's Host::Save rows hold the Vase
// and, nested, its flowers, as for any toy left in a room.
// Deployment key vase.send: hidden or disabled, nothing is created and the
// right press does nothing, as in the original.
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeOberonMenuBitmap} from './native-oberon-menu-bitmap.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {menuControlKey} from '../shared/ui-availability.js';
import {omitRestoredMenuRow} from './native-restored-area-tables.js';

export const NATIVE_VASE_SEND_CONTROL='vase.send';
// The Go To popup's presentation override (browser-native-popup-platform.js).
const TRAVEL_GROUP=new Set(['goto.fantasy_castle','goto.haunted_mansion']);
// A point of the first-fill rectangle: client {left,top,right,bottom}, floor the Area's horizon at the
// client's centre. A horizon too low for the rectangle gives its bottom row; random() is in [0,1).
// With avoid (a rectangle, the Case's) and box (the Vase and its flowers around the point), up to 16
// points are drawn and the first whose box lies clear of avoid is taken, else the last one.
export function nativeVaseSendPoint(client,floor,random,{avoid=null,box=null}={}){
 const left=client.left+50,right=client.right-50,bottom=client.bottom-50,top=Math.min(bottom,Math.max(client.bottom-250,floor)+50);
 const pick=(low,high)=>high>low?low+Math.min(high-low-1,Math.floor(random()*(high-low))):low;
 let point;
 for(let i=0;i<16;i++){point={x:pick(left,right),y:pick(top,bottom)};if(!avoid||!box||point.x+box.right<=avoid.left||point.x+box.left>=avoid.right||point.y+box.bottom<=avoid.top||point.y+box.top>=avoid.bottom)break;}
 return point;
}
// Go To's order as the popup presents it: home rows, travel rows (the two moved rows before the first travel
// row whose label sorts after theirs), then custom scenes; each group keeps its original order.
export function nativeVaseSendOrder(rows){
 const home=rows.filter(r=>r.group==='home'&&!TRAVEL_GROUP.has(r.key)),travel=rows.filter(r=>r.group==='travel'),key=r=>r.label.toLowerCase();
 for(const row of rows.filter(r=>r.group==='home'&&TRAVEL_GROUP.has(r.key))){let at=0;while(at<travel.length&&key(travel[at])<key(row))at++;travel.splice(at,0,{...row,group:'travel'});}
 return[...home,...travel,...rows.filter(r=>r.group==='custom')];
}
export function createNativeVaseSend(world,{policy=null,random=Math.random,request=()=>{}}={}){
 if(policy&&!policy.allowed(NATIVE_VASE_SEND_CONTROL))return null;
 const fail=n=>{throw Error(`Native Vase send requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x,text=x=>{const b=bytes(x);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const ansi=s=>{const b=new Uint8Array(256);if(s.length>=b.length||[...s].some(c=>c.charCodeAt(0)>255))fail('bounded ANSI name');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b;};
 const kind=actor=>nativeFamilyRoomToyKind(actor.execution.field0),shell=()=>call('getShlGlobals');
 const pet=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
 const findArea=name=>use('findNativeArea4ced30',(m,input)=>createNativeAreaLookup(world).find(m,input),world.global66a810,name);
 const virtuals=createNativeToyUpdateVirtuals(world),v=(actor,slot,...args)=>virtuals(actor,actor.execution.field0,slot,...args);
 let pressed=null;
 // The Vase a right press on this sprite means: the Vase itself, or the Vase whose Host holds it (a flower).
 function vaseOf(actor){
  if(kind(actor)==='vase')return actor;
  const host=actor.execution.field3b64;if(nil(host)||nativeFamilyRoomToyHostKind(host.field0)!=='vase')return null;
  const heap=nativeRuntimeMemoryFor(host);return createNativeActorStorage(heap,heap.owner(host));
 }
 function flowers(vase){const host=vase.execution.field3430,heap=nativeRuntimeMemoryFor(host);let count=0;for(let i=0;i<host.field114;i++)if(!nil(heap.readPointer(host.field110,i*4)))count++;return count;}
 // Directly in the current Area, held by nobody, with a flower.
 const eligible=vase=>kind(vase)==='vase'&&!nil(world.global66a820)&&vase.execution.field3b64===world.global66a820&&nil(v(vase,0x21c))&&flowers(vase)>0;
 function find(token){
  const manager=world.global66a810,actors=manager.actors;
  for(let i=0;i<manager.actorCount;i++){const actor=actors[i];if(!nil(actor)&&actor.execution&&nativeRuntimeMemoryFor(actor)?.token(actor)===token)return actor;}
  return null;
 }
 // The pointer holds something, a scene change is pending, or a dialog owns the game.
 function busy(){
  const manager=world.global66a810,next=manager.field14.fieldc;if(!nil(next)&&next!==manager.field4.fieldc)return true;
  const held=world.global66a088===undefined?world.global66a094:world.global66a088.fieldc,cursor=world.global66a338?.execution;
  return !nil(held)||(cursor?.field3430.field114??0)>0||(shell().field550??0)!==0;
 }
 // A right press over a pet is the pet's (it lifts the pet), whatever stands behind it.
 function overPet(){
  const manager=world.global66a810,actors=manager.actors,s=shell(),x=s.field2f8,y=s.field2fc;
  for(let i=0;i<manager.actorCount;i++){const e=actors[i]?.execution;if(e&&pet(e.field0)&&e.field3b64===world.global66a820&&x>=e.field140&&x<e.field148&&y>=e.field144&&y<e.field14c)return true;}
  return false;
 }
 function label(name){const b=ansi(name);use('translateNativeGotoShellLabel',(s,p)=>translateNativeShellLabel(s,p,world),shell(),b);return text(b);}
 function rooms(){
  const current=world.global66a820,rows=[],seen=new Set();
  const hidden=area=>use('getNativeGotoAreaHidden',a=>createNativeOberonMenuBitmap(world).predicate(a),area),translate=buffer=>use('translateNativeOberonAreaName',(s,p)=>createNativeOberonInitialization(world).translate(s,p),shell(),buffer);
  const add=(name,group,area)=>{if(nil(area)||area===current||seen.has(area))return;const shown=label(name),key=menuControlKey(group==='custom'?'goto.custom_scenes':'goto',shown);if(policy&&!policy.allowed(key))return;seen.add(area);rows.push({name,label:shown,group,key});};
  const source=world.global66a578;
  for(let i=0;i<world.global66a57c;i++){
   const row=Array.isArray(source)?source[i]:nativeLoadInfoRows(source)[i],name=text(row.field102);
   if(world.restoredRoomSet&&omitRestoredMenuRow(name))continue;
   const canonical=ansi(name);translate(canonical);
   const area=findArea(name);if(nil(area)||row.field314&0x20||text(canonical).toLowerCase()==='nursery')continue;
   if((hidden(area)&255)!==0&&name!=='Family Room')continue;
   add(name,row.field314&0x40?'travel':'home',area);
  }
  const files=world.global66a360;
  if(world.global66a368>0&&!nil(files)){
   const heap=nativeRuntimeMemoryFor(files);
   // AreaFileList 4bb460: the file name up to its first dot.
   for(let i=0;i<world.global66a368;i++){let name=text(heap.bytes(heap.readPointer(files,4),Math.imul(i,0x208),260));const dot=name.indexOf('.');if(dot>=0)name=name.slice(0,dot);add(name,'custom',findArea(name));}
  }
  return nativeVaseSendOrder(rows).map(({name,label,group})=>({name,label,group}));
 }
 const midpoint=(a,b)=>(a+b)>>1,rectangle=e=>({left:e.field140,top:e.field144,right:e.field148,bottom:e.field14c});
 // The Vase and its flowers as offsets from the Vase's centre, the point SetDrawPt takes.
 function box(vase){
  const s=vase.execution,host=s.field3430,heap=nativeRuntimeMemoryFor(host),all=rectangle(s),x=midpoint(s.field148,s.field140),y=midpoint(s.field14c,s.field144);
  for(let i=0;i<host.field114;i++){const child=heap.readPointer(host.field110,i*4);if(nil(child))continue;const r=rectangle(child.execution);all.left=Math.min(all.left,r.left);all.top=Math.min(all.top,r.top);all.right=Math.max(all.right,r.right);all.bottom=Math.max(all.bottom,r.bottom);}
  return{left:all.left-x,top:all.top-y,right:all.right-x,bottom:all.bottom-y};
 }
 function point(area,vase){
  const s=shell(),first=s.field2ac,left=typeof first==='object'?first.field0??first.left:first,client={left,top:s.field2b0,right:s.field2b4,bottom:s.field2b8},suitcase=world.global66ab54?.execution;
  const floor=use('invokeNativeRestoredAreaVirtual',(a,table,_slot,at)=>createNativePetRestoredAdmission(world).floor(a,table,at),area,area.field0,0xbc,{field0:Math.trunc((client.right+client.left)/2),field4:Math.trunc((client.top+client.bottom)/2)});
  return nativeVaseSendPoint(client,floor,random,{avoid:suitcase?rectangle(suitcase):null,box:box(vase)});
 }
 // The hook: called where 4a7070 calls +194. Only names the Vase; the request is made after the update.
 // A Vase and a flower in it both get the press in one update (Shell +368): it is passed on once.
 function clicked(actor){
  const tick=shell().field368;if(pressed===tick)return;const vase=vaseOf(actor);if(nil(vase)||!eligible(vase)||overPet())return;
  pressed=tick;request(nativeRuntimeMemoryFor(vase).token(vase));
 }
 // After the update: what the page shows, or null when the press no longer means the Vase.
 function offer(token){
  const vase=find(token);if(!vase||!eligible(vase)||busy())return null;
  const list=rooms();return list.length?{vase:token,rooms:list}:null;
 }
 function send(token,name){
  const vase=find(token);if(!vase||!eligible(vase))return{sent:false,reason:'vase'};
  if(busy())return{sent:false,reason:'busy'};
  const room=rooms().find(r=>r.name===name);if(!room)return{sent:false,reason:'room'};
  const area=findArea(room.name),to=point(area,vase),heap=nativeRuntimeMemoryFor(vase),raw=heap.registerStackStorage(new Uint8Array(8));
  try{
   v(vase,0x38,createNativeHeapRecordViews(heap,raw).record(0,8),to.x,to.y);v(vase,0x1ac,0);
   use('moveNativeVaseSendToArea',(m,a,host,index)=>createNativeSceneMembership(world).moveToArea(m,a,host,index),world.global66a810,vase,area,-1);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  return{sent:true,room:room.label,point:to};
 }
 return Object.freeze({clicked,offer,rooms,send});
}
