import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';

// Hart::Show4e8c00..4e8ded and singleton getter4e8490. Copies precede
// display-name shortening; the original does not bound strcpy to256 bytes.
export function createNativeHartMating(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native mating Hart requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native mating Hart requires synchronous ${name}.`);return value;};
 const use=(name,body,...args)=>world[name]===undefined?body(...args):call(name,...args);
 const frames=createNativeFilmstripFrames(world),playback=createNativeFilmstripPlayback(world);
 function invoke(actor,table,slot,...args){if(world.invokeNativeHartVirtual!==undefined)return call('invokeNativeHartVirtual',actor,table,slot,...args);if(table!==NATIVE_HART_TABLES.root)return call('invokeUnknownNativeHartVirtual',actor,table,slot,...args);const draw=createNativeAlpoDrawPoint(actor,world);if(slot===0x2c)return draw.setDrawRect(...args);if(slot===0x38)return draw.setDrawPoint(...args);throw Error('Native mating Hart requires recovered draw virtual.');}
 function show(actor,point,first,second,third){
  const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeHartMatingStackBytes',actor,36);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==36)throw Error('Native mating Hart requires36 automatic/argument bytes.');
  const raw=h.registerStackStorage(bytes),v=createNativeHeapRecordViews(h,raw),rect=v.record(0,16),s=actor.execution;
  const field=(p,offset)=>{if(p instanceof Uint8Array){const b=h.bytes(p,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return p[`field${offset.toString(16)}`];};
  const text=p=>{if(typeof p==='string'){const value=p.split('\0')[0];if([...value].some(c=>c.charCodeAt(0)>255))throw Error('Native mating Hart requires ANSI text.');return Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));}return nativeRuntimeMemoryFor(p)?.bytes(p)??p;};
  for(const[offset,value]of[[20,point],[24,first],[28,second],[32,third]])h.writePointer(raw,offset,typeof value==='string'?text(value):value);
  const length=p=>{const n=p.indexOf(0);if(n<0)throw Error('Native mating Hart requires terminated text.');return n;};
  function copy(offset,input,capturedCount){const source=text(input),count=capturedCount??(length(source)+1),destination=h.bytes(actor,offset,count),words=count>>>2;for(let i=0;i<words;i++){const at=i*4,value=new DataView(source.buffer,source.byteOffset+at,4).getUint32(0,true);new DataView(destination.buffer,destination.byteOffset+at,4).setUint32(0,value,true);}for(let i=words*4;i<count;i++)destination[i]=source[i];}
  const name=offset=>h.bytes(actor,offset),shorten=offset=>{const b=h.bytes(actor,offset+12,4);b[0]=46;b[1]=46;b[2]=46;b[3]=0;};
  try{
   use('addNativeMatingHartToCurrentArea',(manager,a,index)=>createNativeSceneMembership(world).addToCurrent(manager,a,index),world.global66a810,actor,-1);
   const strip=s.field3c24;
   if((use('findNativeHartFrame',frames.find,strip,'HartA')<<16>>16)>=0){const selected=use('findNativeHartFrame',frames.find,strip,'HartA');use('selectNativeHartFrame',frames.select,strip,selected);}
   use('selectNativeToyFilmstrip4351a0',playback.selectNamed,s.field3c24,'HartA');
   const film=s.field3c24,table=s.field0,bounds=use('getNativeHartNamedRectangle',frames.namedRectangle,film,rect,'HartA');invoke(actor,table,0x2c,bounds);
   const target=h.readPointer(raw,20),positionTable=s.field0,y=field(target,4),x=field(target,0);invoke(actor,positionTable,0x38,rect,x,y);
   const left=h.readPointer(raw,24);s.flag3b78=1;const counter=h.bytes(actor,0x3c7c,4);new DataView(counter.buffer,counter.byteOffset,4).setInt32(0,100,true);
   copy(0x3c80,left);copy(0x3d80,h.readPointer(raw,28));const last=text(h.readPointer(raw,32)),lastCount=length(last)+1;h.writePointer(raw,20,h.bytes(actor,0x3e80,256));copy(0x3e80,last,lastCount);
   const rightLength=length(name(0x3d80)),leftLength=length(name(0x3c80));
   if(((rightLength+leftLength)>>>0)>24){const nextRight=length(name(0x3d80)),nextLeft=length(name(0x3c80));if((nextLeft>>>0)>(nextRight>>>0)){shorten(0x3c80);if(length(name(0x3d80))>12)shorten(0x3d80);}else{shorten(0x3d80);if(length(name(0x3c80))>12)shorten(0x3c80);}}
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}
 }
 return{show,get:()=>world.global66ac48};
}

