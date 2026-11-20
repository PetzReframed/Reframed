import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {isNativeBreedHostVtable} from '../../web/petz/native-breed-construction.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
const WRESTLING=new Set([73,74,75,78]);
// Pure classification; records and vectors are immutable scalar snapshots from one synchronous read.
export function classifyWrestlingResidency({rows,expectedToken,expectedId,expectedOwner,area,children}){
 const scalar=r=>r?Object.fromEntries(['token','id','state','host','hostOwnerToken','hostOwnerTable','ownHost','peer','live','pendingDeletion','inactive','nativeInactive','canonical','canonicalHost'].map(k=>[k,r[k]??null])):null;let rejected=null,expectedAllocationMatches=null;const chain=[],fail=reason=>({valid:false,reason,chain,rejected,expectedToken,expectedId,expectedAllocationMatches}),map=new Map();
 if(!area)return fail('missing-current-area');
 for(const r of rows){if(map.has(r.token))return fail('duplicate-registration');map.set(r.token,r);}
 const first=map.get(expectedToken);rejected=scalar(first);expectedAllocationMatches=first?first.allocation===expectedOwner:null;if(!first)return fail('missing-expected-registration');if(first.id!==expectedId)return fail('expected-identity-changed');if(first.allocation!==expectedOwner)return fail('expected-allocation-changed');
 let token=expectedToken;const seen=new Set();
 for(let depth=0;depth<=rows.length;depth++){
  if(seen.has(token))return fail('owner-cycle');seen.add(token);
  const r=map.get(token);rejected=scalar(r);if(!r)return fail('missing-owner-registration');
  if(r.pendingDeletion)return fail('pending-deletion-owner');if(!r.live)return fail('deleted-owner');if(!r.canonical)return fail('unsupported-owner');if(r.inactive)return fail('inactive-owner');
  if([13,14,15,16].includes(r.state))return fail('arrival-or-departure-state');
  chain.push({token:r.token,id:r.id,state:r.state,host:r.host,peer:r.peer});
  const members=children.get(r.host);if(!members)return fail('unreadable-host-vector');
  if(members.filter(t=>t===token).length!==1)return fail('nonreciprocal-host-child');
  if(r.host===area)return{valid:true,mode:depth?'wrestling':'direct',chain};
  const candidates=rows.filter(x=>x.ownHost===r.host);if(candidates.length!==1)return fail('unknown-or-ambiguous-owner');
  const parent=candidates[0];if(!parent.canonical||!parent.canonicalHost)return fail('unsupported-owner');
  if(!WRESTLING.has(r.state)||!WRESTLING.has(parent.state)||r.peer!==parent.token||parent.peer!==r.token)return fail('not-reciprocal-wrestling');
  token=parent.token;
 }
 return fail('owner-depth-bound');
}
export function createWrestlingResidencyObserver({world,heap,actors,actor,id}){
 const expectedToken=heap.token(actor),expectedOwner=heap.owner(actor),initialArea=world.global66a820,areaToken=heap.token(initialArea);
 return Object.freeze({snapshot(){
  try{
   if(world.global66a820!==initialArea)return{valid:false,reason:'current-area-changed',chain:[]};
   const registered=actors();if(!Array.isArray(registered)||registered.length>65536)throw Error('bounded actor registry required');
   const children=new Map(),hostRefs=new Map([[areaToken,initialArea]]),nil=x=>x==null||x===0;
   const token=x=>nil(x)?0:heap.token(x);
   const rows=registered.filter(a=>!nil(a)).map(a=>{
    const t=heap.token(a);heap.bytes(a,0,1);const s=a.execution,canonical=isNativeBreedVtable(s.field0)||s.field0===NATIVE_PET_CONSTRUCTION_VTABLES.root;
    if(!canonical)return{token:t,canonical:false};
    const host=s.field3b58.fieldc,own=s.field3430;hostRefs.set(token(host),host);hostRefs.set(token(own),own);
    const ownBytes=heap.bytes(own),actorBytes=heap.bytes(a),sameHost=heap.owner(own)===heap.owner(a)&&ownBytes.byteOffset-actorBytes.byteOffset===0x3430;
    const hostOwner=host==null||host===0?null:heap.owner(host),hostTable=hostOwner?heap.readPointer(hostOwner,0):null,hostOwnerTable=hostTable?{address:hostTable.address??null,rva:hostTable.rva??null,module:hostTable.module?.container??null}:null;
    const nativeInactive=s.flag3e0c&255,deleted=s.flag1c8&255; // Original Alpo+68 IsDeleted (420c90), before deferred destruction.
    return{token:t,allocation:heap.owner(a),id:s.field3694&65535,live:!deleted,pendingDeletion:!!deleted,canonical,inactive:nativeInactive,nativeInactive,state:canonical?s.field3d04:null,peer:canonical?token(s.field4b1c):0,host:token(host),hostOwnerToken:token(hostOwner),hostOwnerTable,ownHost:token(own),canonicalHost:canonical&&sameHost&&(s.field0===NATIVE_PET_CONSTRUCTION_VTABLES.root?own.field0===NATIVE_PET_CONSTRUCTION_VTABLES.update:isNativeBreedHostVtable(own.field0)&&own.field0.module===s.field0.module)};
   });
   // Read only ownership vectors needed by registry rows, each bounded by allocated pointer storage.
   for(const r of rows){if(!r.canonical||children.has(r.host)||!r.host)continue;const host=hostRefs.get(r.host);heap.bytes(host,0,0x118);const count=host.field114;if(!Number.isInteger(count)||count<0||count>registered.length||(count>0&&count>heap.pointerWordCount(host.field110)))throw Error('bounded Host child vector required');children.set(r.host,Array.from({length:count},(_,i)=>token(heap.readPointer(host.field110,i*4))));}
   return classifyWrestlingResidency({rows,expectedToken,expectedId:id,expectedOwner,area:areaToken,children});
  }catch(e){return{valid:false,reason:String(e?.message??e),chain:[],expectedToken,expectedId:id,rejected:null};}
 }});
}
