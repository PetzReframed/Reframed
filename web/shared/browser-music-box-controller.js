// Plain-data runtime facade. run serializes every read/write behind the native
// task owner; UI and worker messages never carry or dereference native actors.
export function createMusicBoxJukeboxController({run,onOpen}){
 let serial=0,current=null,closed=false;
 function open(control){if(closed)return;const snapshot=control.snapshot();if(!snapshot.available)return;current={id:++serial,control};onOpen({session:serial,...snapshot});}
 function access(id,operation){return run(()=>{
  if(closed||!current||current.id!==id)return{available:false};
  const selected=current;if(!selected.control.snapshot().available){current=null;return{available:false};}
  const result=operation(selected.control);return{session:id,...result};
 });}
 function snapshot(id){return access(id,control=>control.snapshot());}
 function command(id,action,index){
  if(!['play','pause','stop','previous','next','select','repeat'].includes(action))return Promise.reject(TypeError('Unknown Music Box control.'));
  // Repeat: 0 off, 1 all, 2 one.
  if(action==='repeat'&&![0,1,2].includes(index))return Promise.reject(RangeError('Invalid Music Box repeat.'));
  if(action==='select'&&(!Number.isInteger(index)||index<0))return Promise.reject(RangeError('Invalid Music Box track.'));
  return access(id,control=>{const snapshot=control.snapshot();if(action==='select'&&index>=snapshot.tracks.length)return snapshot;return control.command(action,index);});
 }
 function dispose(){closed=true;current=null;}
 return Object.freeze({open,snapshot,command,dispose});
}
