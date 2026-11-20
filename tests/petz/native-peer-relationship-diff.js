// Test-only numeric comparison. A missing category is the native default zero;
// a missing owner is not evidence that its relationships were cleared.
export function diffPeerRelationships(before,after){
 const index=rows=>{
  const owners=new Map();
  for(const row of rows){
   const {owner,peer}=row;
   if(!Number.isInteger(owner)||!Number.isInteger(peer))throw Error('Peer relationship comparison requires integer owner/peer IDs.');
   const key=JSON.stringify([owner,peer]);
   if(owners.has(key))throw Error('Duplicate peer relationship owner/peer pair.');
   const values=new Map();
   for(const {category,value} of row.values){
    if(!Number.isInteger(category)||!Number.isInteger(value))throw Error('Peer relationship comparison requires integer categories and values.');
    if(values.has(category))throw Error('Duplicate peer relationship category.');
    values.set(category,value);
   }
   owners.set(key,{owner,peer,values});
  }
  return owners;
 };
 const previous=index(before),current=index(after),changes=[];
 if(previous.size!==current.size||[...previous.keys()].some(key=>!current.has(key)))throw Error('Peer relationship owner/peer identities changed between snapshots.');
 for(const[key,old]of previous){
  const next=current.get(key);
  for(const category of new Set([...old.values.keys(),...next.values.keys()])){
   const previous=old.values.get(category)??0,value=next.values.get(category)??0;
   if(value!==previous)changes.push({owner:old.owner,peer:old.peer,category,previous,value});
  }
 }
 return changes.sort((a,b)=>a.owner-b.owner||a.peer-b.peer||a.category-b.category);
}

// A persisted difference must agree with the last completed-update observation
// for that owner, peer and category. Intermediate values need not equal baseline.
export function persistentPeerRelationshipChanges(before,after,journal){
 return diffPeerRelationships(before,after).filter(change=>{
  const last=journal.findLast(row=>row.owner===change.owner&&row.peer===change.peer&&row.category===change.category);
  return last!==undefined&&last.value===change.value;
 });
}
