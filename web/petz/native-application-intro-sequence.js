import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Entire419980..419d07. A suspended modal retains its native automatic frame
// and counters. Both drivers execute the same sequence; only runAsync permits
// a browser dialog promise. Dialog results always come from the platform.
export const NATIVE_INTRO_DIALOG=Object.freeze({address:0x419240});
const nil=x=>x===null||x===0,ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export function initializeNativeApplicationIntroGlobals(world,heap){
 const flags=heap.registerStaticStorage(new Uint8Array(2));
 for(const [i,name]of ['global658988','global658df8'].entries()){
  if(Object.hasOwn(world,name))throw Error(`Native Intro requires unclaimed ${name}.`);
  Object.defineProperty(world,name,{enumerable:true,get:()=>flags[i],set:value=>{flags[i]=value;}});
 }
}
export function createNativeApplicationIntroSequence(world,heap){
 const fail=n=>{throw Error(`Native application Intro sequence requires ${n}.`);};
 const capture=n=>{const fn=world[n];if(typeof fn!=='function')fail(n);return(...a)=>{const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;};};
 const call=(n,...a)=>capture(n)(...a),options=()=>call('getNativeApplicationGlobals'),shell=()=>call('getShlGlobals');
 const text=b=>{const end=b.indexOf(0);if(end<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,end));};
 function* sequence(mode,first,third){
  const bytes=call('getNativeApplicationIntroStackBytes',0x240);if(!(bytes instanceof Uint8Array)||bytes.length!==0x240)fail('actual0x240-byte automatic storage');
  const frame=heap.registerStackStorage(bytes),data=new DataView(frame.buffer,frame.byteOffset,frame.length),at=(o,n)=>heap.bytes(frame,o,n),word=o=>data.getInt32(o,true),put=(o,v)=>data.setInt32(o,v,true),buffer=at(0x40,256);
  put(0xc,10001);put(4,0);put(0x10,0);
  const done=value=>{heap.releaseStackStorage(frame);return value;};
  try{
   if(nil(options())||nil(options().field5c))return done(1);
   for(let i=0;i<10;i++)put(0x18+i*4,-1);
   let module=options().field5c;const load=capture('loadStringA');load(module,1004,buffer,256);
   const scan=capture('sscanf');scan(buffer,ansi('%d'),at(8,4));
   const species=shell().field278,base=species===0?1006:species===1?1005:1007;
   if((mode>>>0)<=2){load(options().field5c,base+[3,0,6][mode],buffer,256);scan(buffer,ansi('%d %d %d %d %d %d %d %d %d %d'),...Array.from({length:10},(_,i)=>at(0x18+i*4,4)));}
   if((mode>>>0)<=2){
    // Omit the retail gift advertisement before computing Previous and Next.
    const pages=Array.from({length:10},(_,i)=>word(0x18+i*4)).filter(id=>id!==2007&&(!world.hideIntroOrderPage||id!==word(8)));
    for(let i=0;i<10;i++)put(0x18+i*4,pages[i]??-1);
   }
   else if(mode===3||mode===4){if(mode===4)put(0x10,4);put(0x18,word(8));}
   call('setCursor',call('loadCursorA',null,32512));world.global658988=Number(first)&255;world.global658df8=Number(third)&255;
   load(options().field5c,1000,buffer,256);if(text(buffer)!=='(c) 2002 Ubi Soft Entertainment, Inc.')return done(10001);
   let owner=shell();owner.field550=((owner.field550??0)+1)|0;world.global6587ec=0;world.global6587ed=0;
   for(;;){
    const index=word(4),offset=0x18+index*4;put(0,word(0x10));if(index===0)put(0,word(0)|2);
    const next=word(offset+4),resource=call('findResourceA',options().field5c,next&65535,5);
    if(nil(resource)){const nextString=word(offset+4);if(!call('loadStringA',options().field5c,nextString,buffer,256)&&word(offset)!==word(8))put(0,word(0)|1);}
    if(word(offset)===word(8))put(0,word(0)|8);
    const parent=shell().field540,id=word(offset);module=options().field5c;let current=options();current.field34=(current.field34+1)|0;
    let result=yield[module,id&65535,parent,NATIVE_INTRO_DIALOG,word(0)];
    if(result===-1){
     const fallback=at(0x140,256);
     if(call('loadStringA',module,id,fallback,256)&&call('sscanf',fallback,ansi('%d'),at(0x14,4))===1){
      current=options();current.field34=(current.field34+1)|0;result=yield[module,word(0x14)&65535,parent,NATIVE_INTRO_DIALOG,word(0)];
     }
     if(result===-1){result=word(0xc);owner=shell();owner.field550=(owner.field550-1)|0;return done(result);}
    }
    put(0xc,result);
    if(result===10002){owner=shell();owner.field550=(owner.field550-1)|0;return done(result);}
    if(result===10000)put(4,(word(4)-1)|0);else if(result===1||result===2||result===10001)put(4,(word(4)+1)|0);
   }
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(frame);throw error;}
 }
 function run(mode,first,third){
  const iterator=sequence(mode,first,third);let step=iterator.next();
  while(!step.done){let result;try{result=call('dialogBoxParamA',...step.value);}catch(error){step=iterator.throw(error);continue;}step=iterator.next(result);}
  return step.value;
 }
 async function runAsync(mode,first,third){
  const iterator=sequence(mode,first,third);let step=iterator.next();
  while(!step.done){let result;try{if(typeof world.dialogBoxParamA!=='function')fail('dialogBoxParamA');result=await world.dialogBoxParamA(...step.value);}catch(error){step=iterator.throw(error);continue;}step=iterator.next(result);}
  return step.value;
 }
 // A WM_COMMAND native task (Help > How To Order, Help > Startup Screens) yields
 // each DialogBoxParamA as a {kind:'dialog'} intent, like the menu's other dialogs.
 function* task(mode,first,third){
  const iterator=sequence(mode,first,third);let step=iterator.next();
  while(!step.done){const [module,id,parent,procedure,param]=step.value;let result;try{result=yield Object.freeze({kind:'dialog',module,id,parent,procedure,param});}catch(error){step=iterator.throw(error);continue;}step=iterator.next(result);}
  return step.value;
 }
 return{run,runAsync,task,hostServices:{nativeApplicationInitialize419980:run}};
}
