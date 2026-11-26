// Explicit manual-appearance test setup, never a natural-genotype claim.
// Original fixture files are not written. Only imported in-memory parent LnZ is edited.
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
import {createNativeLnzObjectConstruction} from '../../web/petz/native-lnz-object-construction.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {openBrowserNativePetStorage} from '../../web/petz/browser-native-pet-storage.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativeLnzInputStream} from '../../web/petz/native-lnz-texture-row.js';
const nil=x=>x===null||x===undefined||x===0;
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// The iris outline colours the setup gives each parent, by role: the adult and the juvenile pair.
const COLORS=Object.freeze({male:{adult:[20,120],juvenile:[21,121]},female:{adult:[110,130],juvenile:[111,131]}});
// names: {male, female}, the names of the imported test cat pair, which the check passes. Returns colours by name.
function expectedFor(names){if(!names?.male||!names?.female||names.male===names.female)throw Error('The names of the imported male and female parents required');return{[names.male]:COLORS.male,[names.female]:COLORS.female};}
function pair(lnz){const indices=[lnz.field8a8,lnz.field8ac],count=(lnz.field8+lnz.fieldc)|0;if(indices[0]===indices[1]||indices.some(i=>!Number.isInteger(i)||i<0||i>=count||i>=512))throw Error('Actual distinct iris indices required');return{indices,colors:indices.map(i=>lnz.fielde7d4[i])};}
function aggregate(world,value){return value instanceof Uint8Array?createNativeLnzObjectConstruction(world).view(value):value;}
function materialized(world,value){const a=aggregate(world,value);return{adult:pair(a.field1e274),juvenile:pair(a.field3c4e8)};}
function actors(R){const {manager}=R.owners;return manager.actors.slice(0,manager.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution?.field0)&&!(a.execution.field39a8&0x200)&&!nil(a.execution.field4b64));}
function name(heap,info){return text(heap.bytes(info.field5bbb4.field8));}
function genome(world,info){const parts=[],writer=Object.assign(Object.create(world),{writeNativePetSaveStream:(_out,b,n)=>parts.push(b.slice(0,n))});createNativePetSaveWriting(writer).writeGenome(info.field5bb88,{});return Uint8Array.from(parts.flatMap(b=>[...b]));}
function equal(a,b){return a.length===b.length&&a.every((x,i)=>x===b[i]);}
export function editParentEyePairs(R,G,names){
 if(G.__eyePairEdit)throw Error('Manual parent eye setup may run only once');
 if(!R.debugOptions.status().paused)throw Error('Public Debug pause required before manual eye editing');
 const expected=expectedFor(names),{world,heap}=R.owners,parents=actors(R).filter(a=>Object.hasOwn(expected,name(heap,a.execution.field4b64)));
 if(parents.length!==2||new Set(parents.map(a=>name(heap,a.execution.field4b64))).size!==2)throw Error('Exactly the imported male and female parents required');
 G.__eyePairEdit={started:true,done:false,disclosure:'Manual imported-parent iris-outline editing; no offspring, genotype, position or RNG edits',parents:[]};
 for(const actor of parents){
  const info=actor.execution.field4b64,n=name(heap,info),a=aggregate(world,info.field1414);
  if(!nil(info.field5bb90))throw Error('Parents must not already be pregnant');
  const before=heap.bytes(info).slice(),genes=genome(world,info),allowed=new Set(),old=materialized(world,a);
  for(const [field,phase]of[['field1e274','adult'],['field3c4e8','juvenile']]){
   const lnz=a[field],indices=pair(lnz).indices,base=heap.bytes(lnz).byteOffset-heap.bytes(info).byteOffset;
   for(const offset of[0x8b4,...indices.map(i=>0xe7d4+i*4)])for(let j=0;j<4;j++)allowed.add(base+offset+j);
   if(lnz.field8b4)createNativeLnzSaveReading(world).clear(lnz);
   for(let side=0;side<2;side++)lnz.fielde7d4[indices[side]]=expected[n][phase][side];
  }
  const after=heap.bytes(info),changes=[];for(let i=0;i<before.length;i++)if(before[i]!==after[i]){if(!allowed.has(i))throw Error('Manual eye edit changed unrelated PetzInfo byte '+i);changes.push(i);}
  if(!equal(genes,genome(world,info)))throw Error('Manual eye edit must preserve exact original genome bytes');
  G.__eyePairEdit.parents.push({name:n,id:actor.execution.field3694&65535,before:old,after:materialized(world,a),changedByteOffsets:changes,genomeUnchanged:true,checkedGenomeBytes:genes.length});
 }
 G.__eyePairEdit.done=true;return JSON.parse(JSON.stringify(G.__eyePairEdit));
}
function liveState(world,heap,info){return{name:name(heap,info),pregnant:!nil(info.field5bb90),offspringCount:info.field5bb8c,appearance:materialized(world,info.field1414),unborn:Array.from({length:4},(_,i)=>info['field'+(0x5bba0+4*i).toString(16)]).map((a,i)=>nil(a)?null:{index:i,...materialized(world,a)})};}
export function inspectEyePairs(R,names){const expected=expectedFor(names),{world,heap}=R.owners;return actors(R).filter(a=>Object.hasOwn(expected,name(heap,a.execution.field4b64))).map(a=>({id:a.execution.field3694&65535,...liveState(world,heap,a.execution.field4b64)}));}

// Test parents and offspring, as saved, have ordinary materialized text after setup and
// native mixing. Parse their exact saved Eyes and Ballz Info columns; reject
// ambiguous overriding/variation sections instead of inventing rendered colors.
export function savedTextPair(bytes){
 const source=text(bytes).replace(/\r/g,''),sections=source.split(/^(?=\[)/m),get=heading=>{const rows=sections.filter(s=>s.startsWith(heading+'\n'));if(rows.length!==1)throw Error('Exactly one saved '+heading+' section required');return rows[0].slice(heading.length+1).split('\n').filter(s=>s.trim()&&!s.trim().startsWith(';'));};
 if(/\[Outline Color Override\]|\[Ballz Info Override\]|\[Variation/i.test(source))throw Error('Saved eye fixture requires unambiguous materialized colors');
 const numbers=line=>{const stream=createNativeLnzInputStream(Uint8Array.from([...line+'\0'].map(c=>c.charCodeAt(0)))),result=[];try{for(let i=0;i<2;i++){const cell={};stream.integer(cell);stream.skipComma();if(!Number.isInteger(cell.value))throw Error('Saved eye integer required');result.push(cell.value);}return result;}finally{stream.destroy();}};
 const eyes=get('[Eyes]');if(eyes.length!==2)throw Error('Two original Eyes rows required');const indices=numbers(eyes[1]),balls=get('[Ballz Info]');
 if(indices[0]===indices[1]||indices.some(i=>i<0||i>=balls.length))throw Error('Saved iris indices outside Ballz Info');
 return{indices,colors:indices.map(i=>numbers(balls[i])[1])};
}
function savedAggregate(world,value){const a=aggregate(world,value),read=lnz=>{if(!lnz.field8b4)throw Error('Actual saved LnZ stream required');return savedTextPair(world.getNativeLnzLoadingText(lnz.field8b4));};return{adult:read(a.field1e274),juvenile:read(a.field3c4e8)};}
export async function durableEyePairs(R,names){
 const expected=expectedFor(names),{world,heap}=R.owners,store=await openBrowserNativePetStorage(),files=await store.loadFiles();store.close();const result={};
 for(const file of files){const before=JSON.stringify(heap.diagnostics()),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  try{if(!createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1))||input.position!==file.bytes.length)throw Error('Complete fresh native deserialization required');if(Object.hasOwn(expected,name(heap,info)))result[file.name]={name:name(heap,info),bytes:file.bytes.length,pregnant:!nil(info.field5bb90),offspringCount:info.field5bb8c,appearance:savedAggregate(world,info.field1414),unborn:Array.from({length:4},(_,i)=>info['field'+(0x5bba0+i*4).toString(16)]).map((a,i)=>nil(a)?null:{index:i,...savedAggregate(world,a)})};}
  finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);}
  if(before!==JSON.stringify(heap.diagnostics()))throw Error('Fresh eye readback owners must retire exactly');
 }
 return result;
}
