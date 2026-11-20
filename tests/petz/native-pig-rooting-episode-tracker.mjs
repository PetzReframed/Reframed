// Marker follows the exact selected input through original slot copy/clear operations.
// Numeric goal equality is only a consistency check, never a lineage source.
export function createSelectedEpisode({manager,goalId}){
 const positions=new Set(),data={seeded:false,loss:null,error:null,events:[],overflow:false};let borrowed=null,depth=0;
 const event=(kind,values={})=>{if(data.events.length>=2048){data.overflow=true;return;}data.events.push({kind,...values,positions:[...positions]});};
 const lose=reason=>{data.loss??=reason;event('loss',{reason});};
 const validManager=gm=>gm===manager;
 const boundary=()=>{if(!data.seeded||data.loss)return;if(positions.size!==1){lose(positions.size?'ambiguous selected copies':'selected slot evicted');return;}const index=[...positions][0];if(manager.field14[index].field4!==goalId)lose('selected slot identity changed outside observed copy');};
 return {data,
  borrow(input){if(borrowed||data.seeded)throw Error('Only one selected input');borrowed=input;},release(){borrowed=null;},
  enter(kind,gm,input){if(!validManager(gm))return null;depth++;if(kind==='delete'&&positions.has(input))lose('selected episode explicitly deleted');event('enter',{operation:kind,index:kind==='delete'?input:null});return{};},
  leave(row,completed){if(!row)return;if(!completed)lose('queue operation failed or abandoned');depth--;if(depth===0)boundary();event('leave',{completed});},
  copyBefore(gm,source,destination){if(!validManager(gm))return null;return{source,destination,selected:positions.has(source)};},
  copyAfter(row){if(!row)return;positions.delete(row.destination);if(row.selected)positions.add(row.destination);event('copy',row);},
  clear(gm,index){if(!validManager(gm))return;positions.delete(index);event('clear',{index});},
  written(gm,input,index){if(!validManager(gm))return;if(input===borrowed){if(data.seeded)lose('selected input inserted twice');else{data.seeded=true;positions.add(index);event('seed',{index});}}},
  fault(error){data.error??=String(error);},
  current(){boundary();return data.seeded&&!data.loss&&!data.error&&!data.overflow&&positions.size===1&&positions.has(0);},
  alive(){boundary();return data.seeded&&!data.loss&&!data.error&&!data.overflow&&positions.size===1;}
 };
}
export function observedEpisodeSource(source,kind){
 if(source.includes("function pigEpisode("))throw Error("Selected episode source drift: already transformed");
 const replace=(a,b)=>{if(source.split(a).length!==2)throw Error('Selected episode source drift: '+a);source=source.replace(a,b);};
 if(kind==='insert'){
  replace('  function* insertTask(gm, input) {',`  function* insertTask(gm, input) {const row=pigEpisode('enter','insert',gm,input);let completed=false;try{const result=yield* pigOriginalInsert.apply(this,arguments);completed=true;return result;}finally{pigEpisode('leave',row,completed);}}\n  function* pigOriginalInsert(gm, input) {`);
  replace('    managerVirtual(gm, 0x1c, index);','    managerVirtual(gm, 0x1c, index);pigEpisode(\'clear\',gm,index);');
  replace('    managerVirtual(gm, 0x38, 50, 2);',"    pigEpisode('written',gm,input,index);\n    managerVirtual(gm, 0x38, 50, 2);");
 }else{
  replace('  function copyGoal(gm, sourceIndex, destinationIndex) {',`  function copyGoal(gm,sourceIndex,destinationIndex){const row=pigEpisode('copyBefore',gm,sourceIndex,destinationIndex);try{const result=pigOriginalCopy.apply(this,arguments);pigEpisode('copyAfter',row);return result;}catch(error){pigEpisode('fault',error);throw error;}}\n  function pigOriginalCopy(gm, sourceIndex, destinationIndex) {`);
  replace('  function deleteGoal(gm, index, print, dispatch) {',`  function deleteGoal(gm, index, print, dispatch) {const row=pigEpisode('enter','delete',gm,index);let completed=false;try{const result=pigOriginalDelete.apply(this,arguments);completed=true;return result;}finally{pigEpisode('leave',row,completed);}}\n  function pigOriginalDelete(gm, index, print, dispatch) {`);
  replace('    else initializeGoal(slot(gm, 9));',"    else initializeGoal(slot(gm, 9));\n    pigEpisode('clear',gm,9);");
 }
 return `function pigEpisode(method,...args){const p=globalThis.__pigSelectedEpisode;if(!p)return;try{return p[method](...args);}catch(error){try{p.fault(error);}catch{}}}\n`+source;
}
