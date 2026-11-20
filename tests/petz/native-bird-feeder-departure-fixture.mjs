import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';
import {chooseMount,overlaps} from './native-bird-feeder-departure-placement.mjs';
import {isNativeBirdFeederTable,isNativeBirdFeederBirdTable} from '../../web/petz/native-bird-feeder.js';
const box=s=>[s.field140,s.field144,s.field148,s.field14c];
const nil=x=>x===null||x===0;
function environment(R){const {world:w,heap:h,manager:m,windows}=R.owners,area=w.global66a820,sh=w.getShlGlobals(),el=windows.clientElement(sh.field540),b=el.getBoundingClientRect();return{w,h,m,area,sh,transform:{left:b.left,top:b.top,sx:b.width/el.clientWidth,sy:b.height/el.clientHeight,width:el.clientWidth,height:el.clientHeight}};}
export function setup(R){const {w,h,m,area,sh,transform}=environment(R),live=m.actors.slice(0,m.actorCount).filter(Boolean),k=w.global66ab54.execution;
 const bytes=h.bytes(area.field668,3*52,52),v=new DataView(bytes.buffer,bytes.byteOffset,52),n=v.getInt32(4,true),ptr=h.readPointer(area.field668,3*52),regions=[];
 for(let i=0;i<n;i++){const b=h.bytes(ptr,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);regions.push([0,4,8,12].map(o=>d.getInt32(o,true)));}
 return{tick:sh.field368,scene:String.fromCharCode(...area.field32a).split('\0')[0],roster:w.global66aa04,transform,regions,modifier:!nil(h.readPointer(area.field668,3*52+44)),case:{rect:box(k),size:k.field3c60,held:k.field3c38===w.global66a338},feeders:live.filter(a=>isNativeBirdFeederTable(a.execution.field0)).map(a=>{const s=a.execution;return{token:h.token(a),id:s.field3694&65535,rect:box(s),inArea:s.field3b64===area,held:s.field3c38===w.global66a338};})};}
export function arm(R){if(globalThis.__feederDeparture)throw Error('Already armed');const {w,h,m,area,sh}=environment(R),all=m.actors.slice(0,m.actorCount).filter(a=>a&&isNativeBirdFeederTable(a.execution.field0)&&a.execution.field3c38===w.global66a338);if(all.length!==1)throw Error('Exactly one publicly held canonical feeder required');const feeder=all[0],owner=h.owner(feeder);
 if(!nil(feeder.execution.field3c9c)||!nil(feeder.execution.field3ca0))throw Error('Fresh feeder already owns birds');
 const p={world:w,heap:h,manager:m,feeder,area,owner,birds:[],rows:[],retired:new Set(),error:null,overflow:false,tick:()=>sh.field368};
 p.identify=(a,kind)=>{const own=h.owner(a);if(kind!=='delete')return own===owner?'feeder':null;return p.birds.find(b=>b.owner===own)?.identity??null;};
 const bird=a=>{const s=a.execution;if(!isNativeBirdFeederBirdTable(s.field0))throw Error('Noncanonical feeder bird');return{token:h.token(a),id:s.field3694&65535,rect:box(s),x:s.field3c60,y:s.field3c64,active:s.flag3c6c,orbit:s.flag3c7c,depart:s.flag3c7d,frame:s.field3c24.field112,inArea:s.field3b64===area};};
 p.snapshot=(a,kind)=>{if(kind==='delete')return bird(a);const s=feeder.execution;return{held:s.field3c38===w.global66a338,physical:s.flag3669,depth:s.field3b6c,rect:box(s),slots:[s.field3c9c,s.field3ca0].map(a=>nil(a)?null:bird(a)),tracked:p.birds.filter(b=>!p.retired.has(b.identity)).map(b=>({identity:b.identity,...bird(b.actor)}))};};
 p.bird=bird;globalThis.__feederDeparture=p;return state(R);
}
export function captureMounted(R){const p=globalThis.__feederDeparture;if(p.birds.length)throw Error('Birds already captured');const s=p.feeder.execution,actors=[s.field3c9c,s.field3ca0];if(actors.some(nil)||actors[0]===actors[1]||s.flag3669!==0||s.field3c38===p.world.global66a338)throw Error('Original mount did not produce two birds');
 p.birds=actors.map((a,i)=>({actor:a,owner:p.heap.owner(a),identity:'bird'+i,initial:p.bird(a)}));if(p.birds[0].owner===p.birds[1].owner)throw Error('Bird owner alias');return state(R);
}
export function state(R){const p=globalThis.__feederDeparture;if(!p)return setup(R);const active=p.manager.actors.slice(0,p.manager.actorCount).filter(Boolean),registered=a=>active.some(b=>b===a||p.heap.owner(b)===p.heap.owner(a));
 return{...setup(R),canonicalBirdCount:active.filter(a=>isNativeBirdFeederBirdTable(a.execution.field0)).length,feeder:p.snapshot(p.feeder,'read'),birds:p.birds.map(b=>p.retired.has(b.identity)?{identity:b.identity,initial:b.initial,retired:true,registered:active.some(a=>a===b.actor||p.heap.owner(a)===b.owner)}:{identity:b.identity,initial:b.initial,retired:false,registered:registered(b.actor),current:p.bird(b.actor)}),rows:p.rows,error:p.error,overflow:p.overflow};}
// Conservative read-only traversal: include every current Area Host descendant,
// even a parked/hidden actor the original query might omit. +214 for known
// native classes is exactly flag3667; no callback, predicate or geometry query.
function obstacles(R){const p=globalThis.__feederDeparture,{w,h,area}=environment(R),seen=new Set(),rows=[],types=createNativeGoalTargetTypes(w);
 function host(scene){if(!scene||seen.has(scene))return;seen.add(scene);const n=scene.field114|0;if(n<0||n>1024)throw Error('Unexpected Host child count');for(let i=0;i<n;i++){const a=h.readPointer(scene.field110,i*4);if(!a)continue;const s=a.execution;if(h.owner(a)!==p.owner&&a!==w.global66a338&&(s.flag3667&255)){const grabbable=types.invoke(a,s.field0,0x214);if(!(grabbable&255))throw Error('Grabbable scalar mismatch');rows.push({id:s.field3694&65535,token:h.token(a),module:s.field0.module?.container??'EXE',rva:s.field0.rva??null,rect:box(s),grabbable});}host(s.field3430);}}
 host(area);rows.push({kind:'Case',rect:box(w.global66ab54.execution)});return rows;
}
export function placement(R){const p=globalThis.__feederDeparture,s=p.feeder.execution,base=setup(R);if(s.field3c38!==p.world.global66a338)throw Error('Feeder not held');if(base.modifier)throw Error('Unexpected dynamic hanging region');const sh=p.world.getShlGlobals();return chooseMount({rect:box(s),cursor:[sh.field2f8,sh.field2fc],regions:base.regions,obstacles:obstacles(R)});}
export function mountPreflight(R){const p=globalThis.__feederDeparture,r=box(p.feeder.execution),base=setup(R),bytes=p.heap.bytes(p.feeder,0x3bd0,8),speed=new DataView(bytes.buffer,bytes.byteOffset,8).getFloat64(0,true);return{rect:r,speed,overlaps:obstacles(R).filter(o=>overlaps(r,o.rect)),region:base.regions.find(q=>r[0]>=q[0]&&r[1]>=q[1]&&r[2]<=q[2]&&r[3]<=q[3])??null};}
export function remove(){delete globalThis.__feederDeparture;}
