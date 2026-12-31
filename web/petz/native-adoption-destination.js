// Port addition: destination rooms offered on the Adoption Pledge certificate
// (dialog 164, 40f4c0) so Adopt Now can enter any eligible room directly or
// remain in the Adoption Center instead of always returning to the Family Room.
// Family Room stays first and is always the fallback. Adoption Center appears
// next so a player can keep adopting without leaving the shelter (newly
// adopted pets are saved to the roster and put away into the Carrying Case).
// Other stock rooms follow Go To's visibility rules (408db0) and presentation
// order (Fantasy Castle and Haunted Mansion with the travel scenes), followed
// by the restored closets when the Petz 4 room set is active, the Playpen, and
// custom playscenes.
// Editor, Nursery (which puts away pets without dependent litters on entry),
// transition scenes and disabled rooms are excluded.
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeOberonMenuBitmap} from './native-oberon-menu-bitmap.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {translateNativeShellLabel} from './native-shell-labels.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {NATIVE_PLAYPEN_NAME} from './native-playpen-area-tables.js';
import {omitRestoredMenuRow} from './native-restored-area-tables.js';
import {nativeVaseSendOrder} from './native-vase-send.js';
import {menuControlKey} from '../shared/ui-availability.js';

export const DEFAULT_ADOPTION_DESTINATION='Family Room';
export const ADOPTION_CENTER_DESTINATION='Adoption Center';
export const NATIVE_ADOPTION_DESTINATION_CONTROL='adoption.destination';
const EXCLUDED_CANONICAL=new Set(['adoption center','editor','nursery','fullscreen','screen saver','crib']);

export function listNativeAdoptionDestinations(world,{policy=world?.nativeUiAvailability??null}={}){
 const nil=x=>x===null||x===0||x===undefined;
 const use=(n,f,...a)=>typeof world?.[n]==='function'?world[n](...a):f(...a);
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x;
 const text=x=>{const b=bytes(x);const end=b instanceof Uint8Array?b.indexOf(0):-1;if(end<0)throw Error('Native adoption destination requires terminated ANSI text.');return String.fromCharCode(...b.subarray(0,end));};
 const ansi=s=>{const b=new Uint8Array(256);if(s.length>=b.length||[...s].some(c=>c.charCodeAt(0)>255))throw Error('Native adoption destination requires bounded ANSI name.');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b;};
 const shell=typeof world?.getShlGlobals==='function'?world.getShlGlobals():null;
 const label=name=>{if(!shell)return name;const b=ansi(name);use('translateNativeGotoShellLabel',(s,p)=>translateNativeShellLabel(s,p,world),shell,b);return text(b);};
 const findArea=name=>nil(world?.global66a810)?null:use('findNativeArea4ced30',(m,input)=>createNativeAreaLookup(world).find(m,input),world.global66a810,name);
 const hidden=area=>use('getNativeGotoAreaHidden',a=>createNativeOberonMenuBitmap(world).predicate(a),area);
 const translate=buffer=>{if(shell)use('translateNativeOberonAreaName',(s,p)=>createNativeOberonInitialization(world).translate(s,p),shell,buffer);};
 const seen=new Set(),seenNames=new Set([DEFAULT_ADOPTION_DESTINATION.toLowerCase()]);
 const familyArea=findArea(DEFAULT_ADOPTION_DESTINATION);
 if(!nil(familyArea))seen.add(familyArea);
 const familyRow={name:DEFAULT_ADOPTION_DESTINATION,label:label(DEFAULT_ADOPTION_DESTINATION),group:'home'};
 const adoptionRows=[],stockRows=[],playpenRows=[],customRows=[];
 const add=(target,name,group,area)=>{
  if(nil(area)||seen.has(area)||seenNames.has(name.toLowerCase()))return;
  if(isNativeEditorAreaTable(area.field0)||isNativeNurseryAreaTable(area.field0))return;
  const shown=label(name),key=menuControlKey(group==='custom'?'goto.custom_scenes':'goto',shown);
  if(policy&&!policy.allowed(key))return;
  seen.add(area);seenNames.add(name.toLowerCase());
  target.push({name,label:shown,group,key});
 };
 add(adoptionRows,ADOPTION_CENTER_DESTINATION,'adoption',findArea(ADOPTION_CENTER_DESTINATION));
 if(world?.restoredRoomSet){
  for(const closet of ['Clothes Closet','Toy Closet'])add(stockRows,closet,'home',findArea(closet));
 }
 const source=world?.global66a578,count=world?.global66a57c|0;
 for(let i=0;i<count&&!nil(source);i++){
  const row=Array.isArray(source)?source[i]:nativeLoadInfoRows(source)[i],name=text(row.field102);
  if(name===DEFAULT_ADOPTION_DESTINATION)continue;
  if(world?.restoredRoomSet&&omitRestoredMenuRow(name))continue;
  const canonical=ansi(name);translate(canonical);
  if(row.field314&0x20||EXCLUDED_CANONICAL.has(text(canonical).toLowerCase()))continue;
  const area=findArea(name);if(nil(area))continue;
  if((hidden(area)&255)!==0)continue;
  add(stockRows,name,row.field314&0x40?'travel':'home',area);
 }
 add(playpenRows,NATIVE_PLAYPEN_NAME,'playpen',findArea(NATIVE_PLAYPEN_NAME));
 const files=world?.global66a360,fileCount=world?.global66a368|0;
 if(fileCount>0&&!nil(files)){
  const heap=nativeRuntimeMemoryFor(files);
  for(let i=0;i<fileCount;i++){
   let name=text(heap.bytes(heap.readPointer(files,4),Math.imul(i,0x208),260));
   const dot=name.indexOf('.');if(dot>=0)name=name.slice(0,dot);
   add(customRows,name,'custom',findArea(name));
  }
 }
 return[familyRow,...adoptionRows.map(({name,label,group})=>({name,label,group})),...nativeVaseSendOrder(stockRows).map(({name,label,group})=>({name,label,group})),...playpenRows.map(({name,label,group})=>({name,label,group})),...customRows.map(({name,label,group})=>({name,label,group}))];
}

export function resolveNativeAdoptionDestination(world,preferred,options){
 if(typeof preferred!=='string'||!preferred)return DEFAULT_ADOPTION_DESTINATION;
 const found=listNativeAdoptionDestinations(world,options).find(room=>room.name===preferred);
 return found?found.name:DEFAULT_ADOPTION_DESTINATION;
}
