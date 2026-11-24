// Mods (port addition, petz/interface/mods.md): dependency and conflict resolution. Pure: no storage, network or pack bytes.
// A release row is {key,id,version,dependencies:[{id,version,optional}],conflicts:[id]} with exact dependency
// versions (the v1 contract). Conflicts are refused, never ordered: there is no last-writer-wins rule.
import {ModPackError} from './browser-mod-content-types.js';
export const MOD_RESOLVER_LIMITS=Object.freeze({depth:16,packs:32});
const reject=(code,detail)=>{throw new ModPackError(code,detail);};
const keyOf=(id,version)=>id+'@'+version;
function row(available,key){const value=available.get(key);if(!value||value.key!==key||!Array.isArray(value.dependencies)||!Array.isArray(value.conflicts))return null;return value;}
// Checks one whole selection: one version of a pack, every required dependency selected at its exact version,
// an optional one absent or at its exact version, no declared conflict either way, no dependency cycle.
// Returns the keys with dependencies before their dependents (ties by key), the order packs are mounted in.
export function checkModSelection(keys,available,limits=MOD_RESOLVER_LIMITS){
 if(!Array.isArray(keys)||keys.length>limits.packs||new Set(keys).size!==keys.length)reject('selection-size');
 const byId=new Map();
 for(const key of keys){const pack=row(available,key);if(!pack)reject('missing-pack',key);if(byId.has(pack.id))reject('version-conflict',pack.id);byId.set(pack.id,pack);}
 for(const pack of byId.values()){
  for(const dep of pack.dependencies){const chosen=byId.get(dep.id);if(!chosen){if(!dep.optional)reject('missing-dependency',pack.key+' needs '+keyOf(dep.id,dep.version));continue;}if(chosen.version!==dep.version)reject('version-conflict',pack.key+' needs '+keyOf(dep.id,dep.version));}
  for(const id of pack.conflicts)if(byId.has(id))reject('conflict',pack.key+' conflicts with '+byId.get(id).key);
 }
 const order=[],chainLengths=new Map(),visiting=new Set();
 function visit(pack,depth){
  if(visiting.has(pack.id))reject('dependency-cycle',pack.key);
  const known=chainLengths.get(pack.id);
  if(depth+(known??0)>limits.depth)reject('dependency-depth',pack.key);
  if(known!==undefined)return known;
  visiting.add(pack.id);
  let longest=0;
  for(const dep of [...pack.dependencies].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){
   const next=byId.get(dep.id);
   if(next)longest=Math.max(longest,1+visit(next,depth+1));
  }
  visiting.delete(pack.id);
  chainLengths.set(pack.id,longest);
  order.push(pack.key);
  return longest;
 }
 for(const key of [...keys].sort())visit(available.get(key),0);
 return order;
}
// The selection that results from enabling root (a key): its required dependency closure joins the active set;
// an active other version of root itself is replaced (an update), any other clash is refused.
// Returns {selection, order, added, replaced}: added are the keys newly selected, in mount order.
export function resolveModInstall(root,active,available,limits=MOD_RESOLVER_LIMITS){
 const first=row(available,root);if(!first)reject('missing-pack',String(root));
 const closure=new Map(),visiting=new Set();
 function gather(pack,depth){
  if(closure.has(pack.id)){if(closure.get(pack.id).key!==pack.key)reject('version-conflict',pack.id);return;}
  if(visiting.has(pack.id))reject('dependency-cycle',pack.key);if(depth>limits.depth)reject('dependency-depth',pack.key);if(closure.size+visiting.size>=limits.packs)reject('selection-size');
  visiting.add(pack.id);
  for(const dep of pack.dependencies){if(dep.optional)continue;const next=row(available,keyOf(dep.id,dep.version));if(!next)reject('missing-dependency',pack.key+' needs '+keyOf(dep.id,dep.version));gather(next,depth+1);}
  visiting.delete(pack.id);closure.set(pack.id,pack);
 }
 gather(first,0);
 const kept=[],replaced=[];
 for(const key of active){const pack=row(available,key);if(!pack)reject('missing-pack',key);if(pack.id===first.id&&pack.key!==first.key)replaced.push(key);else kept.push(key);}
 const selection=[...new Set([...kept,...[...closure.values()].map(p=>p.key)])].sort(),order=checkModSelection(selection,available,limits);
 return{selection,order,added:order.filter(key=>!active.includes(key)),replaced};
}
// The selection without key; refused while another selected pack requires it.
export function resolveModRemoval(key,active,available,limits=MOD_RESOLVER_LIMITS){
 if(!active.includes(key))reject('not-enabled',key);
 const pack=row(available,key);if(!pack)reject('missing-pack',key);
 for(const other of active){if(other===key)continue;const dependent=row(available,other);if(dependent?.dependencies.some(d=>!d.optional&&d.id===pack.id))reject('required-by',other);}
 const selection=active.filter(k=>k!==key).sort();checkModSelection(selection,available,limits);return{selection};
}
