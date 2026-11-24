//1018:1061 enqueue,10c3 drain,12d7 expiry,1f44 clear. Callers supply the
//real synchronous platform operations; no silent audio fallback is provided.
//readTicks is GETTICKCOUNT milliseconds, not /17 ticks.
import{setupOddballzSoundTable}from './sound-table.js';
import{admitOddballzSound,oddballzSoundRowOwner}from './sound-admission.js';

// OSNDCLBK.DLL has 40 signed WORD counters followed by a separate WORD total
// at DS:0050. Its #3 reset clears a row only; the total changes in #4 and #5.
function createSoundCallbacks(){
 const counts=new Int16Array(41);
 function row(index){
  if(!Number.isInteger(index)||index<0||index>=40)throw Error('Sound callback requires a cache row from 0 to 39.');
  return index;
 }
 function decrementCallbackCount(index){counts[row(index)]--;counts[40]--;}
 return{
  getCallbackCount:index=>counts[row(index)],
  resetCallbackCount(index){counts[row(index)]=0;},
  incrementCallbackCount(index){counts[row(index)]++;counts[40]++;},
  decrementCallbackCount,
  getNumSamplesPlaying:()=>counts[40],
  sampleCallback(sample){
   if(sample===null)return;
   if(!Number.isInteger(sample.field20))throw Error('Sound completion requires the sample cache index DWORD.');
   const index=sample.field20>>>0;
   if(index<40)decrementCallbackCount(index);
  }
 };
}
//1018:0460 keeps callback reset between the row's two groups of stores.
export function createOddballzSoundSharedState(callbacks=createSoundCallbacks()){
 const {resetCallbackCount}=callbacks;
 if(typeof resetCallbackCount!=='function')throw Error('Shared sound requires resetCallbackCount.');
 const epoch=new Int16Array(1);
 const shared={callbacks,cache:Array.from({length:40},()=>({})),channels:new Array(3),
  get epoch(){return epoch[0];},set epoch(value){epoch[0]=value;},
  reinitialize(){
   shared.field6a5e=0;
   for(let i=0;i<40;i++){
    const row=shared.cache[i];
    row.id=-1;row.fieldc=0;row.sample=null;row.field0=-1;
    if(resetCallbackCount(i)?.then)throw Error('Shared sound requires synchronous resetCallbackCount.');
    row.field2=1;row.field4=0;row.field18=0;
   }
   shared.epoch=0;
   for(let i=0;i<3;i++)shared.channels[i]=null;
   shared.field6a72=0;
  }
 };
 shared.reinitialize();
 return shared;
}

//1018:00b0 constructs the queue and name-table owner;07b1 replaces only its
//table and shared cache IDs. These are actual shared owners, not a private
//cache per food. Playback/stop remain explicit Wave/HMI platform boundaries.
export function createOddballzSoundOwner(shared,{readTicks,play,onOverflow,random,stopBackend,platform}={}){
 if(!Array.isArray(shared?.cache)||shared.cache.length!==40||!Array.isArray(shared.channels)||shared.channels.length!==3)throw Error('Sound owner requires its shared40-row cache and three channels.');
 // 1018:10c3 passes slot zero to 1580 on this owner. Each queue retains
 // its own sound-name table and playback deadlines on a shared device.
 function playQueued(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const request={loop:v.getInt16(0,true),pan:v.getInt32(2,true),pitch:v.getInt32(6,true),volume:v.getInt32(10,true),
   id:v.getInt16(14,true),filenameFlag:bytes[16]};
  if(request.filenameFlag){
   const end=bytes.indexOf(0,16);
   request.filename=String.fromCharCode(...bytes.subarray(16,end<0?bytes.length:end));
  }
  return owner.admit(request,platform.readShell());
 }
 const playback=play===undefined&&typeof platform?.readShell==='function'?playQueued:play;
 const owner=createOddballzSoundQueue({readTicks,play:playback,onOverflow,readEpoch:()=>shared.epoch});
 owner.requestDefaults={field3a:0,field3c:0,field40:100,field44:100,field48:0,field4a:0};
 owner.nameCount=0;owner.table=null;
 shared.field6a5c=0;
 owner.random=random;
 // Port addition: ownSamplesOnly, when the owner has one and it answers true, makes this owner's stop silence only
 // the samples it started itself (cat-sound.js: a creature while several creatures are out). The original's stop,
 // which every other owner and a lone creature keep, stops every sample of the device (1018:1f55) and tells every
 // owner's queue through the shared word that its sounds are over; an owner that stops only its own clears its own.
 owner.ownSamplesOnly=null;
 // Port addition: true for a creature's owner (cat-sound.js). The cache rows it loads are then found by the file
 // they hold as well as by the sound's number (sound-admission.js rowFiles).
 owner.rowsByFile=false;
 owner.stopBackend=stopBackend??(platform?()=>stopSoundDevice(shared,platform,owner.ownSamplesOnly?.()?owner:null):undefined);
 owner.writeEpoch=value=>{
  if(owner.ownSamplesOnly?.()){owner.primaryId=-1;owner.secondaryId=-1;}
  else shared.epoch=value;
 };
 owner.setup=(bytes,stageRoot)=>{
  for(let i=0;i<40;i++)shared.cache[i].id=-1;
  return setupOddballzSoundTable(owner,bytes,stageRoot);
 };
 owner.stop=()=>stopOddballzSound(owner.table,owner);
 owner.admit=(request,shell)=>admitOddballzSound(owner,shared,request,shell,platform,readTicks);
 // 1018:1061 copies the request into the queue before invoking callbacks.
 // Only the indexed header is consumed. Reuse its packing buffer on later cues.
 let indexed,header;
 owner.enqueueIndexed=request=>{
  if(!indexed){indexed=new Uint8Array(0x110);header=new DataView(indexed.buffer);}
  header.setInt16(0,request.loop,true);header.setInt32(2,request.pan,true);
  header.setInt32(6,request.pitch,true);header.setInt32(10,request.volume,true);
  header.setInt16(14,request.id,true);
  owner.enqueue(indexed);
 };
 return owner;
}

export function createOddballzSoundQueue({readTicks,readEpoch,play,onOverflow}={}){
 const callbacks={readTicks,readEpoch,play,onOverflow};
 for(const [name,fn]of Object.entries(callbacks))if(typeof fn!=='function')throw Error(`Sound queue requires ${name}.`);
 const call=(name,...args)=>{const result=callbacks[name](...args);if(result?.then)throw Error(`Sound queue requires synchronous ${name}.`);return result;};
 const words=new Int16Array([0,-1,-1,0]),deadlines=new Uint32Array(2),slots=new Array(30);
 //Native request slots include unwritten trailing bytes. Materialize only after a
 //complete0x110-byte copy, then keep its storage identity through compaction.
 const q={
  get count(){return words[0];},set count(value){words[0]=value;},
  get primaryId(){return words[1];},set primaryId(value){words[1]=value;},
  get secondaryId(){return words[2];},set secondaryId(value){words[2]=value;},
  get epoch(){return words[3];},set epoch(value){words[3]=value;},
  get primaryDeadline(){return deadlines[0];},set primaryDeadline(value){deadlines[0]=value;},
  get secondaryDeadline(){return deadlines[1];},set secondaryDeadline(value){deadlines[1]=value;},
  expire(){
   if(q.epoch===(call('readEpoch')<<16>>16)){
    if(q.secondaryDeadline!==0&&q.secondaryId>=0){const now=call('readTicks')>>>0;if(q.secondaryDeadline<now)q.secondaryId=-1;}
    if(q.primaryDeadline!==0&&q.primaryId>=0){const now=call('readTicks')>>>0;if(q.primaryDeadline<now)q.primaryId=-1;}
   }else{
    q.secondaryId=-1;q.primaryId=-1;q.epoch=call('readEpoch');
   }
  },
  enqueue(record){
   if(q.count<30){
    if(q.count<0)throw Error('Unsupported negative sound queue insertion index.');
    if(!(record instanceof Uint8Array)||record.length!==0x110)throw Error('Sound queue requires a complete272-byte request.');
    const at=q.count;q.count=at+1;
    if(slots[at])slots[at].set(record);else slots[at]=new Uint8Array(record);
   }else call('onOverflow');
   q.drain();
  },
  drain(){
   q.expire();
   if(q.count!==0&&q.primaryId<0&&q.secondaryId<0){
    call('play',slots[0]);
    //Any normal playback status consumes one request. A thrown callback leaves
    //the queue as it stands. The count is deliberately read AFTER playback;
    //a callback can enqueue or clear, and native WORD decrement is not clamped.
    q.count=q.count-1;
    for(let i=0;i<q.count;i++)slots[i].set(slots[i+1]);
   }
  },
  clear(){q.count=0;}
 };
 return q;
}

//1018:1f55 and its caller at1f12. A disabled or unavailable HMI driver goes
//straight to SNDPLAYSOUND(NULL,0). Only a ready driver reads the init flag.
// only (port addition): the owner whose samples alone are stopped, where the device mixes; null stops them all.
function stopSoundDevice(shared,platform,only=null){
 function word(value,name){
  if(!Number.isInteger(value))throw Error(`Sound stop requires integer ${name}.`);
  return value&0xffff;
 }
 function call(name,...args){
  const fn=platform[name];
  if(typeof fn!=='function')throw Error(`Sound stop requires ${name}.`);
  const result=fn.apply(platform,args);
  if(result?.then)throw Error(`Sound stop requires synchronous ${name}.`);
  return result;
 }
 if(word(shared.field0d92,'field0d92')===0&&word(call('hmiDriverReady'),'hmiDriverReady')!==0&&word(shared.field6a74,'field6a74')!==0){
  const handle=word(call('hmiDriverHandle'),'hmiDriverHandle');
  if(only===null)call('stopAllSamples',handle);
  // A row's first word is the handle of the sample it is playing, -1 when it plays none (1018:1580).
  // A sample that has ended keeps its row's handle until the row is retired, and the mixer gives the handle out
  // again meanwhile: the device stops it only while it still plays this row's sample.
  else for(const row of shared.cache)if(oddballzSoundRowOwner(row)===only&&row.field0!==-1&&row.sample)call('stopSample',row.field0,row.sample);
 }else call('playWave',null,0);
}

//1018:1f02: the loaded name-table pointer gates backend stop, not rand.
//Do not clear the queue, free the table, or update
//the owner's223e epoch here:12d7 observes the shared0d96 WORD later.
export function stopOddballzSound(table,context){
 if(table!==null&&typeof table!=='object')throw Error('Sound stop requires an explicit table or null.');
 if(table!==null){
  const stop=context?.stopBackend;
  if(typeof stop!=='function')throw Error('Sound stop requires stopBackend for a loaded table.');
  if(stop.call(context)?.then)throw Error('Sound stop requires synchronous stopBackend.');
 }
 const random=context?.random,next=random?.next;
 if(typeof next!=='function')throw Error('Sound stop requires its live random source.');
 const value=next.call(random);
 if(!Number.isInteger(value))throw Error('Sound stop RNG must return a synchronous integer.');
 const write=context?.writeEpoch;
 if(typeof write!=='function')throw Error('Sound stop requires writeEpoch.');
 if(write.call(context,value<<16>>16)?.then)throw Error('Sound stop requires synchronous writeEpoch.');
}
