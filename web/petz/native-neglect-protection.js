import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';

// Browser-only timing ledger. Original pet bytes and care timestamps retain
// their native meaning; only neglect's two elapsed-day comparisons use credits.
export function createNeglectIntervalLedger({storage,key,now=Date.now,snapshot,policies}){
 let saved=null;try{saved=JSON.parse(storage?.getItem(key)??'null');}catch{}
 const valid=saved?.version===1&&saved.pets&&typeof saved.pets==='object'&&!Array.isArray(saved.pets)&&Number.isFinite(saved.checkpoint)&&Object.values(saved.pets).every(entry=>{
  if(!entry||!Array.isArray(entry.spans))return false;let end=-Infinity;
  return entry.spans.every(span=>{if(!Array.isArray(span)||span.length!==2||!span.every(Number.isFinite)||span[0]<end||span[1]<=span[0])return false;end=span[1];return true;});
 });
 let data=valid?saved:{version:1,checkpoint:0,offline:false,pets:{}};
 let started=false,closed=false,last=0,lastFlush=0,previous=[],putAway=false;
 const seconds=()=>Math.floor(now()/1000);
 function append(entry,start,end){
  if(!(end>start))return;
  const spans=entry.spans,lastSpan=spans[spans.length-1];
  if(lastSpan&&start<=lastSpan[1])lastSpan[1]=Math.max(lastSpan[1],end);
  else spans.push([start,end]);
 }
 function rows(){return snapshot();}
 function reconcile(current){
  const live=new Set(current.map(row=>row.key));
  for(const name of Object.keys(data.pets))if(!live.has(name))delete data.pets[name];
  for(const row of current){
   const entry=data.pets[row.key]??={spans:[]};
   if(!Array.isArray(entry.spans))entry.spans=[];
   if(row.minimum>0)entry.spans=entry.spans.filter(span=>span[1]>row.minimum);
  }
 }
 function write(){
  data.checkpoint=last;data.offline=policies().offline===true;
  try{storage?.setItem(key,JSON.stringify(data));}catch{}
  lastFlush=last;
 }
 function start(){
  if(started)return;started=true;last=seconds();previous=rows();
  // Only known pets and an explicitly recorded protected closed-game interval
  // receive offline credit. Importing a pet does not invent earlier history.
  if(data.offline===true&&last>data.checkpoint&&data.checkpoint>0)
   for(const row of previous){const entry=data.pets[row.key];if(entry&&Array.isArray(entry.spans))append(entry,data.checkpoint,last);}
  reconcile(previous);putAway=policies().putAway===true;write();
 }
 function tick(force=false){
  if(closed)return;start();const currentTime=seconds();
  if(!force&&currentTime===last)return;
  if(putAway&&currentTime>last)for(const row of previous)if(!row.active){const entry=data.pets[row.key];if(entry)append(entry,last,currentTime);}
  last=currentTime;previous=rows();reconcile(previous);putAway=policies().putAway===true;
  if(force||last-lastFlush>=5)write();
 }
 function elapsedSeconds(info,first,second){
  start();const row=previous.find(row=>row.info===info),entry=row&&data.pets[row.key];
  const elapsed=(second-first)|0;if(elapsed<=0||!entry)return elapsed;
  // Native time_t wraps in2038; anchor its signed DWORD near the real clock.
  const end=(second>>>0)+Math.round((last-(second>>>0))/4294967296)*4294967296,startTime=end-elapsed;
  let credit=0;for(const [a,b]of entry.spans)credit+=Math.max(0,Math.min(end,b)-Math.max(startTime,a));
  return Math.max(0,elapsed-credit);
 }
 return{start,tick,checkpoint:()=>tick(true),close(){if(closed)return;tick(true);closed=true;},elapsedSeconds};
}

export function createNativeNeglectProtection(world,{storage,key,now=Date.now}){
 const snapshot=()=>{
  const count=world.global66aa14??0,raw=world.global66aa10,h=nativeRuntimeMemoryFor(raw);
  if(count<=0||!h||!world.global66aa00)return[];
  const descriptors=nativeLoadInfoRows(world.global66aa00),active=new Set(),actors=world.global66a85c;
  if(actors&&world.global66a820){const memory=nativeRuntimeMemoryFor(actors);for(let i=0;i<(world.global66a860??0);i++){
   const actor=memory.readPointer(actors,i*4),s=actor?.execution;
   if(s&&(isNativeBreedVtable(s.field0)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(s.field0?.address))&&!(s.flag1c8&255)&&s.field3b58?.fieldc===world.global66a820&&s.field4b64)active.add(s.field4b64);
  }}
  const out=[];for(let i=0;i<count;i++){
   const info=h.readPointer(raw,i*16+12);if(!info)continue;
   const guid=descriptors[i]?.field320;if(!(guid instanceof Uint8Array))continue;
   const key=Array.from(guid.subarray(0,16),x=>x.toString(16).padStart(2,'0')).join('');
   out.push({key,info,active:active.has(info),minimum:Math.min(...[info.field30,info.field34,info.field38,info.field3c].map(x=>x>>>0))});
  }return out;
 };
 return createNeglectIntervalLedger({storage,key,now,snapshot,policies:()=>({putAway:world.nativeNeglectPutAway===true,offline:world.nativeNeglectOffline===true})});
}
