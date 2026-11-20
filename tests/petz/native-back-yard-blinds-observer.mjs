import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {nativeBackYardTables} from '../../web/petz/native-back-yard-construction.js';
let active=null;
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const meta=(p,fn)=>{try{return fn();}catch(e){p.error=String(e);return null;}};
const rect=r=>r&&['field0','field4','field8','fieldc'].every(k=>Number.isFinite(r[k]))?['field0','field4','field8','fieldc'].map(k=>r[k]):r&&['left','top','right','bottom'].every(k=>Number.isFinite(r[k]))?['left','top','right','bottom'].map(k=>r[k]):null;
function scalar(p){
 if(p.heap.owner(p.actor)!==p.allocation)throw Error('Blinds allocation changed');
 const s=p.actor.execution,f=s.field3c24;
 return{tick:p.shell.field368,now:performance.now(),host:s.field3b64===p.area?'Back Yard':s.field3b64?.field32a?text(s.field3b64.field32a):null,
 hold:s.field3c78,finishing:s.flag3c7c,variant:s.field3c74,frame:f.field112,queue:f.field114.field90,position:f.field114.field98};
}
// Exported core permits failure/forwarding tests without inventing native services.
export function observe(p,kind,run,arg){
 const r=meta(p,()=>{if(p.rows.length>=20000){p.overflow=true;return null;}const row={id:p.rows.length,kind,parent:p.current?.id??null,before:scalar(p),arg:kind==='draw'?{clip:rect(arg?.clip),bounds:rect(arg?.bounds),viewport:rect(p.shell.field2ac)}:arg,completed:false};p.rows.push(row);return row;});
 const previous=p.current;p.current=r;
 try{const result=run();meta(p,()=>{if(kind==='delete'){p.retired=true;if(r){r.freed=p.retained.map(raw=>{try{p.heap.bytes(raw);return false;}catch(e){if(!/freed/.test(String(e)))throw e;return true;}});r.completed=true;}}else if(r){r.after=scalar(p);r.completed=true;}});return result;
 }catch(e){p.nativeFault=String(e);throw e;}finally{p.current=previous;}
}
export function blindsCall(world,actor,kind,run,arg){let p=null;if(active)meta(active,()=>{if(nativeRuntimeMemoryFor(actor)===active.heap&&active.heap.owner(actor)===active.allocation)p=active;});return p?observe(p,kind,run,arg):run();}
export function install(R){
 if(active)throw Error('Blinds observer already installed');const{world,heap}=R.owners,area=world.global66a820,actor=area.fieldc6c;
 const t=nativeBackYardTables(area.field0.module);if(area.field0!==t.root||actor.execution.field0!==t.prop)throw Error('Canonical Back Yard blinds required');
 const s=actor.execution;if(s.field3c64!==2||s.flag3c68!==1||s.field3c6c!==200||s.field3c70!==600||s.flag3c60!==0||[s.field3c84,s.field3c90,s.field3c9c].some(Boolean))throw Error('Original blinds initialization required');
 active={world,heap,area,actor,allocation:heap.owner(actor),retained:[heap.owner(actor),heap.owner(s.field3c24)],shell:world.getShlGlobals(),rows:[],current:null,error:null,nativeFault:null,overflow:false,retired:false};return read();
}
export function read(){if(!active)throw Error('No blinds observer');const p=active;return{rows:p.rows,current:p.retired?null:meta(p,()=>scalar(p)),retired:p.retired,error:p.error,nativeFault:p.nativeFault,overflow:p.overflow,tick:p.shell.field368,now:performance.now()};}
export function fresh(R){const a=R.owners.world.global66a820,p=a.fieldc6c;return{fresh:R.owners.heap.owner(p)!==active.allocation,host:p.execution.field3b64?.field32a?text(p.execution.field3b64.field32a):null,canonical:p.execution.field0===nativeBackYardTables(a.field0.module).prop};}
export function remove(){active=null;}
