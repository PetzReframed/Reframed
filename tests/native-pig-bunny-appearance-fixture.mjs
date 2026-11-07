// Browser regression helper: real public adoption constructs the pet. Only the
// first adult LnZ seed is a controlled input; parsing, textures and genetics run.
import {createNativeLnzLoading} from '../web/native-lnz-loading.js';
import {getNativeBreedVtableEvidence} from '../web/native-breed-startup-values.js';
const requireValue=(ok,message)=>{if(!ok)throw Error(message);};
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
export function installSeed(R,{breed,seed}){
 requireValue(['Pig','Bunny'].includes(breed)&&Number.isInteger(seed)&&seed>0,'Valid appearance breed/seed required');
 const {world}=R.owners,normal=world.initializeNativeBreedNormal;
 requireValue(typeof normal==='function'&&!world.pigBunnyAppearanceSeed,'Uninstrumented native initializer required');
 const probe={breed,seed,observed:[],completed:false,restore(){world.initializeNativeBreedNormal=normal;}};
 world.pigBunnyAppearanceSeed=probe;
 world.initializeNativeBreedNormal=function(actor,...args){
  const name=getNativeBreedVtableEvidence(actor.execution.field0)?.name;
  if(name!==`${breed}.${breed==='Pig'?'dog':'cat'}`)return normal.call(this,actor,...args);
  const prior=world.loadPetLnzMember;let first=true;
  world.loadPetLnzMember=function(owner,lnz,path,reference,inputSeed){
   const selected=owner===actor&&first;
   if(selected)first=false;
   const used=selected?seed:inputSeed;
   const row={path:text(path),inputSeed,usedSeed:used,savedText:lnz.field8b4!==null&&lnz.field8b4!==0};
   if(prior)prior.call(this,owner,lnz,path,reference,used);
   else createNativeLnzLoading(world).load(lnz,path,reference,used);
   row.resultSeed=lnz.field8b0.field104;probe.observed.push(row);
  };
  try{const result=normal.call(this,actor,...args);requireValue(!first,'Adult LnZ load reached');probe.completed=true;return result;}
  finally{if(prior===undefined)delete world.loadPetLnzMember;else world.loadPetLnzMember=prior;probe.restore();}
 };
 return{breed,seed};
}
function appearance(lnz,heap){
 const bytes=heap.bytes(lnz),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),word=o=>d.getInt32(o,true),n=word(8),added=word(12),total=n+added;
 const words=(at,count)=>Array.from({length:count},(_,i)=>word(at+i*4));
 const textures=Array.from({length:lnz.field8cc.field4},(_,i)=>{const texture=heap.readPointer(lnz.field8cc.field0,i*4);return text(heap.bytes(texture,0x18,260)).toLowerCase();});
 const balls=Array.from({length:n},(_,i)=>[0xdfd4,0xe7d4,0x1ca70,0xefd4,0x1d270,0xf7d4].map(at=>word(at+i*4)).concat(lnz.field8dc[i].field0));
 const paint=[];
 for(let ball=0;ball<total;ball++){
  const rows=lnz.field8dc[ball].field8;
  for(let i=0;i<rows.field4;i++){
   const raw=heap.bytes(rows.field0,i*144,144),v=new DataView(raw.buffer,raw.byteOffset,raw.length);
   paint.push([ball,...[0,8,16].map(o=>v.getFloat64(o,true)),...[0x18,0x1c,0x20,0x24,0x34,0x38,0x48].map(o=>v.getInt32(o,true)),v.getUint8(0x44)]);
  }
 }
 return{moves:Array.from({length:word(0x12904)},(_,i)=>words(0x12908+i*20,5)),balls,addBalls:Array.from({length:added},(_,i)=>words(0x15110+i*56,14)),scales:words(0x118fc,2),eyelids:[word(0x35c0),word(0x35c8)],textures,paint,omissions:Array.from(bytes.subarray(0x35cc,0x35cc+total)),linez:Array.from({length:word(0x37cc)},(_,i)=>words(0x37d4+i*40,10))};
}
export function signatureForInfo(info,heap){const aggregate=info.field1414;return{adult:appearance(aggregate.field1e274,heap),young:appearance(aggregate.field3c4e8,heap)};}
export function snapshotSample(R,{slot}){
 const {world,heap}=R.owners,s=world.global66aacc.execution;
 requireValue(slot===0||slot===1,'Actual preview slot required');
 const actor=s[`field${(0x3cf0+slot*16).toString(16)}`];requireValue(actor,'Preview created');
 const info=actor.execution.field4b64,signature=signatureForInfo(info,heap),probe=world.pigBunnyAppearanceSeed;
 requireValue(probe?.completed,'Seeded real initializer completed');
 const aggregate=info.field1414,seed=aggregate.field5a75c;
 requireValue(seed===probe.seed,'Stored seed matches controlled input');
 requireValue(probe.observed.length>=2&&probe.observed.every(r=>r.resultSeed===seed&&!r.savedText),'Fresh adult and young use same seed, not saved appearance');
 const names=signature.adult.textures.map(p=>p.split('\\').at(-1));
 const group=probe.breed==='Bunny'?(names.includes('bunnybrown2.bmp')?'brown':names[0]==='cottonwhite.bmp'?'white':names[1]==='terrypink.bmp'?'pink':'albino'):({190:'large',170:'normal',140:'dark'}[signature.adult.scales[0]]??'unknown');
 return{breed:probe.breed,seed,slot,group,observed:probe.observed,signature};
}
