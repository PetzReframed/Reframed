import {isNativeSouthSeasAreaTable} from '/petz/native-south-seas-construction.js';
import * as base from '/__chest/base.mjs';
const epoch=crypto.randomUUID(),text=b=>String.fromCharCode(...b).split('\0')[0];
const rows=[],stack=[];let error=null,overflow=false,armed=false,committed=null,armedRuntime=null;
const raw=w=>w[Symbol.for('petz.native.scopedWorldTarget')]??w;
function children(h,host){return host.field114?h.pointerWords(host.field110).slice(0,host.field114).filter(Boolean):[];}
function actorRow(h,a){const s=a.execution;return{token:h.token(a),id:s.field3694,module:s.field0.module?.container,name:text(s.field3696),hostName:s.field3430?text(s.field3430.field9):null,hostToken:s.field3430?h.token(s.field3430):0,parentToken:s.field3b64?h.token(s.field3b64):0,children:(s.field3430?children(h,s.field3430):[]).map(x=>({token:h.token(x),id:x.execution.field3694,module:x.execution.field0.module?.container}))};}
function safe(f){try{return f();}catch(e){error=String(e?.stack??e);return null;}}
export function observe(world,kind,receiver,body){
 let row=safe(()=>{if(rows.length>=512){overflow=true;return null;}const r={index:rows.length,parent:stack.at(-1)??null,kind,hostName:text(receiver.field9),complete:false};rows.push(r);return r;});
 stack.push(row?.index??null);
 try{const value=body();safe(()=>{if(row){row.complete=true;row.endIndex=rows.length;row.children=children(worldHeap(receiver),receiver).map(a=>actorRow(worldHeap(receiver),a));if(kind==='initTemp'){row.theme=receiver.fieldc90.fieldc?actorRow(worldHeap(receiver),receiver.fieldc90.fieldc):null;row.shipToken=receiver.fieldc8c?worldHeap(receiver).token(receiver.fieldc8c):0;}}});return value;}
 finally{stack.pop();}
}
import {nativeRuntimeMemoryFor as worldHeap} from '/shared/native-runtime-memory.js';
export const setup=base.setup,geometry=base.geometry,installTheme=base.installTheme,clearTheme=base.clearTheme;
export function state(R){return{...base.setup(R),error,overflow,epoch,rows:structuredClone(rows)};}
export function arm(R){const s=base.setup(R),ch=s.toys.filter(t=>t.kind==='chest'&&t.inArea);if(ch.length!==1)throw Error('Exact direct Chest required');const chest=ch[0],ball=s.toys.find(t=>t.parentToken===chest.hostToken&&t.module==='Toyz/Jingle Ball.toy');if(!ball||chest.children!==1||chest.held||chest.state!==0)throw Error('Closed released filled Chest required');armedRuntime=R;armed=true;return state(R);}
export function observeCheckpoint(world,heap,manager,readStored){if(!armed||raw(world)!==raw(armedRuntime.owners.world))return;capture(armedRuntime,readStored);}
export function capture(R,readStored){if(!armed)return;safe(()=>{const s=base.setup(R),ch=s.toys.find(t=>t.kind==='chest'&&t.inArea),ball=ch&&s.toys.find(t=>t.parentToken===ch.hostToken&&t.module==='Toyz/Jingle Ball.toy');if(!ch||!ball||ch.children!==1||ch.held||ch.state!==0)return;committed={complete:true,row:{epoch,scene:s.scene,themeOverrideAbsent:R.owners.world.forceNativeSouthSeasThemedToy===undefined,closed:ch.state===0,released:!ch.held,ballParent:ball.parentToken,chestHost:ch.hostToken,childCount:ch.children,chestId:ch.id,ballId:ball.id,chestHostName:ch.hostName},stored:readStored()};});}
export function readCommitted(){return committed?{...structuredClone(committed),error,overflow}:null;}
export function fresh(R){const{world:w,heap:h,manager:m}=R.owners,a=w.global66a820,scene=text(a.field32a),theme=a.fieldc90?.fieldc;const last=rows.findLast(r=>r.kind==='initTemp'&&r.hostName===text(a.field9));const all=m.actors.slice(0,m.actorCount).filter(Boolean);return{epoch,scene,canonicalArea:isNativeSouthSeasAreaTable(a.field0),themeOverrideAbsent:w.forceNativeSouthSeasThemedToy===undefined,error,overflow,rows:structuredClone(rows),theme:theme?actorRow(h,theme):null,themeToken:theme?h.token(theme):0,createdThemeToken:last?.theme?.token??0,themeModule:theme?.execution.field0.module?.container,themeChildren:theme?theme.execution.field3430.field114:0,themeOwnerCurrent:!!theme&&all.includes(theme),shipOwnerCurrent:!!a.fieldc8c&&all.includes(a.fieldc8c),areaLoadComplete:rows.some(r=>r.kind==='load'&&r.hostName===text(a.field9)&&r.complete),initTempComplete:!!last?.complete,nonreciprocalParentTokens:all.filter(x=>{const s=x.execution;if(!['Toyz/Jingle Ball.toy','Toyz/Treasure Chest.toy'].includes(s.field0.module?.container))return false;const parent=s.field3b64;return !parent||!children(h,parent).includes(x);}).map(x=>h.token(x))};}
export function remove(R){base.clearTheme(R);armed=false;armedRuntime=null;}
