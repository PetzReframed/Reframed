import {isNativeEnchantedBoxTable} from '../../web/petz/native-enchanted-box-construction.js';
const epoch=crypto.randomUUID(),raw=w=>w?.[Symbol.for('petz.native.scopedWorldTarget')]??w,text=b=>String.fromCharCode(...b).split('\0')[0];let watched=null,committed=null,error=null,loads=[];
function box(heap,a){const s=a.execution;return{epoch,token:heap.token(a),module:s.field0.module.container,selector:s.field399c,id:s.field3694&65535,rect:[s.field140,s.field144,s.field148,s.field14c],properties:Array.from({length:37},(_,i)=>s['field'+(0x3ac4+i*4).toString(16)])};}
function safe(fn){try{return fn();}catch(e){error=String(e?.stack??e);return null;}}
export function armCheckpoint(R){watched=R.owners.world;committed=null;error=null;}
export function observeCheckpoint(w,heap,manager,readStored){if(!watched||raw(w)!==raw(watched))return;safe(()=>{const area=w.global66a820;if(text(area.field9)!=='Nursery')return;const rows=manager.actors.slice(0,manager.actorCount).filter(a=>a&&isNativeEnchantedBoxTable(a.execution.field0)&&a.execution.field3b64===area);if(rows.length!==1)throw Error('Expected one canonical Nursery Box at commit');committed=structuredClone({epoch,hostName:text(area.field9),row:box(heap,rows[0]),stored:readStored(),tick:w.getShlGlobals().field368,complete:true});});}
export function readCommitted(){return committed?{...structuredClone(committed),error}:null;}
export function hostLoad(w,host,heap,body){let record=null;safe(()=>{if(text(host.field9)==='Nursery'){if(loads.length>=16)throw Error('Nursery HostLoad observation overflow');record={epoch,rows:[],completed:false};loads.push(record);}});try{const value=body(record);if(record)record.completed=true;return value;}catch(e){if(record)record.nativeFault=String(e);throw e;}}
export function loaded(w,host,heap,a,record){if(record)safe(()=>{if(isNativeEnchantedBoxTable(a.execution.field0))record.rows.push(box(heap,a));});}
export function readLoads(){return{epoch,loads:structuredClone(loads),error};}
