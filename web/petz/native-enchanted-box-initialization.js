import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeEnchantedBoxTables} from './native-enchanted-box-construction.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
// Enchanted Box.toy14d0..1840. The finder is constructed/enumerated/retired
// even though this original body never reads its search results.
export function createNativeEnchantedBoxInitialization(world){
 const fail=n=>{throw Error(`Native Enchanted Box initialization requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 function initialize(actor){
  const h=nativeRuntimeMemoryFor(actor),s=actor.execution,module=s.field0.module,input=call('getNativeEnchantedBoxInitializationStackBytes',actor,1060);if(!(input instanceof Uint8Array)||input.length!==1060)fail('1060 automatic bytes');
  const raw=h.registerStackStorage(input),b=(o,n)=>h.bytes(raw,o,n),d=new DataView(b(0,1060).buffer,b(0,1060).byteOffset,1060),set=(o,v)=>d.setInt32(o,v,true),get=o=>d.getInt32(o,true),finder=b(524,536),files=createNativePetSaveFileList(world),films=createNativeFilmstripLoading(world);let stage=-1;
  const text=(out,value)=>{const bytes=ansi(value);if(bytes.length>out.length)fail('bounded native ANSI destination');out.set(bytes);return out;};
  const read=value=>{if(typeof value==='string')return value.split('\0')[0];const end=value.indexOf(0);if(end<0)fail('terminated ANSI source');return String.fromCharCode(...value.subarray(0,end));};
  const alloc=n=>{const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){h.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Enchanted Box allocation failed.'),{nativeCode:e.code});};
  const path=b(12,256),song=b(268,256);
  function film(field,name,armed){text(path,'\\Art\\Sprites\\Toyz\\EBox_A1\\'+name);const allocation=alloc(0x150);h.writePointer(raw,4,allocation);stage=armed;let strip=null;if(!nil(allocation)){strip=use('constructNativePetz5Filmstrip',(p,library)=>films.construct(p,library),allocation,s.field4);const tables=nativeEnchantedBoxTables(module);strip.field0=tables.film;strip.field8=tables.texture;}stage=0;s[field]=strip;use('loadNativePetz5Filmstrip',(p,name)=>films.load(p,name),strip,path);s[field].field112=0;}
  try{
   use('constructNativeEnchantedBoxFinder',p=>files.construct(p),finder);stage=0;
   film('field3c24','EBox_A1.spr',1);film('field3c60','EBox_A1_Away.spr',2);
   text(path,'\\Art\\Sprites\\Toyz\\EBox_A1\\Sounds_EBox_A1.txt');text(path,'\\Art\\Sprites\\Toyz\\EBox_A1\\BEvent_EBox_A1.txt');
   const member=s.field364c,table=member.field0,v=createNativeHeapRecordViews(h,h.owner(actor));v.pointers.add(0x3650);
   use('loadNativeEnchantedBoxBanner',(a,m,t,p,out)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,out),actor,member,table,path,v.record(0x3650,12));
   use('enumerateNativeEnchantedBoxFiles',(p,dir,pattern,depth)=>files.enumerate(p,dir,pattern,depth),finder,ansi('\\Resource\\Songz\\'),ansi('TYenchbx_jingle2.wav'),0);
   text(song,read(call('getShlGlobals').field38));text(song,read(song)+'\\Resource\\Songz\\');text(song,read(song)+'TYenchbx_jingle.wav');
   const needed=(s.field3ce4+1)|0,capacity=s.field3ce8;
   if(needed>capacity){set(4,needed);set(8,capacity<<1);set(0,1);const twice=get(8)<1?get(0):get(8),next=get(4)>twice?get(4):twice,old=s.field3ce0;s.field3ce8=next;h.writePointer(raw,0,old);const allocation=alloc(next<<8);let count=s.field3ce4;s.field3ce0=allocation;h.bytes(allocation,0,count<<8).fill(0);count=s.field3ce4;const source=h.readPointer(raw,0),destination=s.field3ce0;for(let i=0;i<count;i++){const a=h.bytes(source,i*256,256),out=h.bytes(destination,i*256,256),av=new DataView(a.buffer,a.byteOffset,256),ov=new DataView(out.buffer,out.byteOffset,256);for(let n=0;n<256;n+=4)ov.setUint32(n,av.getUint32(n,true),true);}const pending=h.readPointer(raw,0);if(!nil(pending)){call('freeNativePetConstruction',pending);h.writePointer(raw,0,null);}}
   const count=(s.field3ce4+1)|0,storage=s.field3ce0;s.field3ce4=count;const out=h.bytes(storage,(count-1)<<8,256);out.fill(0);const ov=new DataView(out.buffer,out.byteOffset,256),sv=new DataView(song.buffer,song.byteOffset,256);for(let n=0;n<256;n+=4)ov.setUint32(n,sv.getUint32(n,true),true);
   use('loadNativeEnchantedBoxSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,ansi('\\Art\\Sprites\\Toyz\\EBox_A1\\Sounds_EBox_A1.txt'));
   stage=-1;use('destroyNativeEnchantedBoxFinder',p=>files.destroy(p),finder);h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1||stage===2)call('freeNativePetConstruction',h.readPointer(raw,4));if(stage>=0)use('destroyNativeEnchantedBoxFinder',p=>files.destroy(p),finder);h.releaseStackStorage(raw);}throw e;}
 }
 return{initialize};
}
