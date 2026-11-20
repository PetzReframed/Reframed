import {createNativeFramePointVirtuals} from '../../web/petz/native-frame-point-virtuals.js';
import {createNativePetRestoredAdmission} from '../../web/petz/native-pet-restored-admission.js';
import {isNativeSceneAreaTable} from '../../web/petz/native-scene-area-tables.js';

export function admissionCriteria(row){
 if(!row.sameAllocation||!row.registered)return 'actor-identity';
 if(row.pendingDeletion||row.nativeInactive)return 'inactive-or-deleting';
 if(!row.sameRoom||!row.directOwner)return 'room-or-owner';
 if([10,13,14,15,16].includes(row.state))return 'held-or-admission';
 if(!row.inBounds)return 'outside-viewport';
 if(!Number.isInteger(row.floor)||!Number.isInteger(row.draw?.y)||!Number.isInteger(row.threshold)||row.draw.y-row.floor<row.threshold)return 'floor-exit';
 return null;
}
export function readSettledAdmission({actor,allocation,id,heap,world,room,shell}){
 const row={tick:shell.field368,sameAllocation:heap.owner(actor)===allocation};
 if(!row.sameAllocation)return {...row,reason:'actor-identity'};
 heap.bytes(actor);const s=actor.execution;
 row.registered=false;
 for(let i=0;i<world.global66a860;i++)if(heap.readPointer(world.global66a85c,i*4)===actor){row.registered=true;break;}
 row.sameAllocation=row.sameAllocation&&(s.field3694&65535)===id;
 Object.assign(row,{pendingDeletion:(s.flag1c8&255)!==0,nativeInactive:(s.flag3e0c&255)!==0,state:s.field3d04,
  sameRoom:world.global66a820===room&&s.field3b58?.fieldc===room,directOwner:s.field3b64===room,
  threshold:s.field3e04,rect:{left:s.field140,top:s.field144,right:s.field148,bottom:s.field14c},viewport:{...shell.field2ac}});
 const r=row.rect,v=row.viewport;
 row.inBounds=[...Object.values(r),v.left,v.top,v.right,v.bottom].every(Number.isInteger)&&r.left>=v.left&&r.top>=v.top&&r.right<=v.right&&r.bottom<=v.bottom&&r.right>r.left&&r.bottom>r.top;
 const early=admissionCriteria({...row,draw:{y:0},floor:0,threshold:0});
 if(early)return {...row,reason:early};
 if(!isNativeSceneAreaTable(room.field0))throw Error('Canonical scene floor required');
 // Both canonical bodies only read stored geometry/map. A private shell getter
 // avoids invoking any fixture/world virtual override or RNG provider.
 row.draw=createNativeFramePointVirtuals({}).invoke(actor,s.field0,0x34);
 row.floor=createNativePetRestoredAdmission({getShell:()=>shell}).floor(room,room.field0,{field0:row.draw.x,field4:row.draw.y});
 row.reason=admissionCriteria(row);return row;
}
