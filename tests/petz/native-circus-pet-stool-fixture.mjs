import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeFrameConstraints} from '../../web/petz/native-frame-constraints.js';
import {liftPoint} from './native-back-yard-selected-dig-fixture.js';
export {liftPoint};
export function install(R,id){
 const {world:w,heap:h,manager:m}=R.owners,area=w.global66a820,all=m.actors.slice(0,m.actorCount).filter(Boolean);
 const pet=all.find(a=>isNativeBreedVtable(a.execution.field0)&&(a.execution.field3694&65535)===id);
 const stools=all.filter(a=>a.execution.field0?.module?.container==='Toyz/Short Stool.toy');
 if(!pet||stools.length!==1)throw Error('One selected pet and stock Short Stool required');
 const stool=stools[0],constraints=createNativeFrameConstraints(w),tok=x=>x?h.token(x):0,rect=s=>[s.field140,s.field144,s.field148,s.field14c];
 const read=(full=false)=>{const actors=m.actors.slice(0,m.actorCount);if(!actors.includes(pet)||!actors.includes(stool))throw Error('Selected actor retired');const s=pet.execution,t=stool.execution,sh=w.getShlGlobals();
 const boundary=b=>b?{token:tok(b),rect:[b.fieldc,b.field10,b.field14,b.field18],flag:b.flag29,occupants:boundaryOccupants(h,b)}:null;
 const registered=[];for(let i=0;i<area.field65c;i++)registered.push(tok(h.readPointer(area.field658,i*4)));
 const client=R.owners.windows.clientElement(sh.field540),box=client.getBoundingClientRect();
 return {tick:sh.field368,scene:String.fromCharCode(...w.global66a820.field32a).split('\0')[0],mouse:[sh.field2f8,sh.field2fc],registered,
 transform:{left:box.left,top:box.top,sx:box.width/client.clientWidth,sy:box.height/client.clientHeight},
 pet:{token:tok(pet),id,state:s.field3d04,rect:rect(s),held:s.field3c38===w.global66a338,inArea:s.field3b64===area,ledge:tok(s.field4968),mounted:tok(s.field367c),retainedLedge:tok(s.field4bbc),support:tok(s.field3b7c.fieldc),feet:full?[6,8].map(k=>{const ball=constraints.invoke(pet,s.field0,0xe8,k),pt=constraints.invoke(pet,s.field0,0xf8,ball);return {key:k,x:pt.x??pt.field0,y:pt.y??pt.field4};}):undefined},
 stool:{token:tok(stool),id:t.field3694&65535,rect:rect(t),held:t.field3c38===w.global66a338,inArea:t.field3b64===area,group:String.fromCharCode(...t.field3c24.field10).split('\0')[0],grabbable:t.flag3667,caseable:t.flag365d,boundaries:[boundary(t.field3c68),boundary(t.field3c6c)]}};
 };
 const original=w.dispatchWorldSpriteUpdateTask,p={rows:[],error:null,overflow:false,read,restore(){w.dispatchWorldSpriteUpdateTask=original;}};
 if(typeof original!=='function')throw Error('Actual sprite update dispatcher required');
 w.dispatchWorldSpriteUpdateTask=wrapUpdate(p,a=>a===pet||a===stool,original);
 w.__circusPetStool=p;return read();
}
export function probe(R){const p=R.owners.world.__circusPetStool;return {current:p.read(),rows:p.rows,error:p.error,overflow:p.overflow};}
export function restore(R){R.owners.world.__circusPetStool?.restore();}

export function wrapUpdate(probe,selected,original){
 return function*(actor,receiver,phase,...args){
  const value=yield* original.call(this,actor,receiver,phase,...args);
  if(selected(actor)&&phase===8){try{if(probe.rows.length>=3000)probe.overflow=true;else probe.rows.push(probe.read());}catch(e){probe.error=String(e.stack??e);}}
  return value;
 };
}

export function geometry(R){return R.owners.world.__circusPetStool.read(true);}

export function boundaryOccupants(heap,boundary){const bytes=heap.bytes(boundary,0x2c,4);return new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true);}
