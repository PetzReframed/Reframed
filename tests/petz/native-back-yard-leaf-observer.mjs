import {nativeRuntimeMemoryFor} from '/shared/native-runtime-memory.js';
import {nativeBackYardTables} from '/petz/native-back-yard-construction.js';
let active=null;
const meta=(p,fn)=>{try{return fn();}catch(e){p.error=String(e);return null;}};
const rect=r=>r&&['field0','field4','field8','fieldc'].every(k=>Number.isFinite(r[k]))?['field0','field4','field8','fieldc'].map(k=>r[k]):r&&['left','top','right','bottom'].every(k=>Number.isFinite(r[k]))?['left','top','right','bottom'].map(k=>r[k]):null;
export function observe(p,kind,run,arg){
 const row=meta(p,()=>{if(p.rows.length>=5000){p.overflow=true;return null;}const r={kind,before:p.snapshot(),completed:false,arg:kind==='draw'?{clip:rect(arg?.clip),bounds:rect(arg?.bounds),viewport:rect(p.shell.field2ac)}:arg};p.rows.push(r);return r;});
 try{const result=run();meta(p,()=>{if(kind==='delete'){p.retired=true;if(row)row.freed=p.retained.map(raw=>{try{p.heap.bytes(raw);return false;}catch(e){if(!/freed/.test(String(e)))throw e;return true;}});}else if(row)row.after=p.snapshot();if(row)row.completed=true;});return result;}catch(e){p.nativeFault=String(e);throw e;}
}
function snapshot(p){if(p.heap.owner(p.actor)!==p.owner)throw Error('Selected leaf allocation changed');const s=p.actor.execution,f=s.field3c24;return{tick:p.shell.field368,frame:f.field112,queue:f.field114.field90,position:f.field114.field98,rect:[s.field140,s.field144,s.field148,s.field14c],inArea:s.field3b64===p.area};}
export function leafCall(world,actor,kind,run,arg){const p=active;let selected=false;
 if(p)meta(p,()=>{if(nativeRuntimeMemoryFor(actor)!==p.heap)return;const owner=p.heap.owner(actor);if(!p.actor&&kind==='play'&&p.owners.includes(owner)){p.actor=actor;p.owner=owner;p.retained=[owner,p.heap.owner(actor.execution.field3c24)];p.started=true;}if(p.actor&&owner===p.owner){selected=true;if(kind==='play'&&p.rows.some(r=>r.kind==='play'))p.ambiguous=true;}});
 return selected?observe(p,kind,run,arg):run();
}
export function install(R){if(active)throw Error('Already installed');const{world,heap}=R.owners,area=world.global66a820,t=nativeBackYardTables(area.field0.module),actors=[area.fieldc70,area.fieldc74,area.fieldc78];if(area.field0!==t.root||actors.some(a=>a.execution.field0!==t.leaf))throw Error('Canonical leaves required');const p={world,heap,area,owners:actors.map(a=>heap.owner(a)),actor:null,shell:world.getShlGlobals(),rows:[],error:null,nativeFault:null,overflow:false,ambiguous:false,retired:false};p.snapshot=()=>snapshot(p);active=p;return read();}
export function read(){const p=active;if(!p)throw Error('No observer');return{rows:structuredClone(p.rows),current:p.actor&&!p.retired?meta(p,p.snapshot):null,retired:p.retired,error:p.error,nativeFault:p.nativeFault,overflow:p.overflow,ambiguous:p.ambiguous,tick:p.shell.field368,now:performance.now()};}
export function fresh(R){const{world,heap}=R.owners,a=world.global66a820,t=nativeBackYardTables(a.field0.module);return{fresh:[a.fieldc70,a.fieldc74,a.fieldc78].every(p=>!active.owners.includes(heap.owner(p))),canonical:a.field0===t.root,host:'Back Yard'};}
export function remove(){active=null;}
