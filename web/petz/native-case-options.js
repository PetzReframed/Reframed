import {createNativeDownloadFilmstrip} from './native-download-filmstrip.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeCaseGeometry} from './native-case-geometry.js';
const names=['Auto-Rolling Ball','Tennis Ball','Daisy Seeds','Jingle Ball','Music Box','Tulip Seeds','Water Spray Bottle','Cheese'];
export const NATIVE_CASE_DEFAULT_TOYS=Object.freeze([[0,2,3,4,5,6,7],[0,1,2,4,5,6],[0,1,2,3,4,5,6,7]].map(indices=>Object.freeze(indices.map(i=>`\\Resource\\Toyz\\${names[i]}.toy`))));
//Case4e49f0: persisted filename rows, species defaults, catalog descriptor copies,
//owned downloaded filmstrip pointers and scrollbar geometry. Registry/file I/O
//and XDownload->Petz5Filmstrip RTTI are actual platform/loader boundaries.
export function createNativeCaseOptions(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case options requires ${n}.`);return world[n](...a);},nil=x=>x===null||x===0;
 const text=b=>{if(typeof b==='string')return b.split('\0')[0];const end=b.indexOf(0);if(end<0)throw Error('Native Case options requires terminated ANSI text.');return String.fromCharCode(...b.subarray(0,end));};
 const div=(a,b)=>{a|=0;b|=0;if(b===0||(a===-2147483648&&b===-1))throw Error('Native Case options IDIV fault.');return Math.trunc(a/b)|0;};
 function remove(owner,name){if(world.retiringDormantRoom)return;const copied=text(name),h={field0:null},heap=nativeRuntimeMemoryFor(owner),path=text(heap.bytes(owner).subarray(0x2000));if(call('regOpenKeyExA',0x80000002,path,0,0xf003f,h)===0){call('regDeleteValueA',h.field0,copied);call('regCloseKey',h.field0);}}
 function load(actor){const s=actor.execution,heap=nativeRuntimeMemoryFor(s),owner=heap.owner(s),raw=heap.registerStackStorage(call('getNativeCaseOptionsStackBytes',320)),views=createNativeHeapRecordViews(heap,raw),data=new DataView(raw.buffer,raw.byteOffset,raw.length),av=createNativeHeapRecordViews(heap,owner);views.pointers.add(4);av.pointers.add(0x3dc8);av.pointers.add(0x3dd4);const filenames=views.record(4,12),descriptors=av.record(0x3dc8,12),strips=av.record(0x3dd4,12),loadInfo=createNativeBreedLoadInfo(world),frames=createNativeFilmstripFrames(world);let active=false;
  const allocate=size=>{const p=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(size|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Case options allocation failed'),{nativeCode:e.code});};
  const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
  const copy=(to,from,size)=>{const a=heap.bytes(to),b=heap.bytes(from),ad=new DataView(a.buffer,a.byteOffset,a.length),bd=new DataView(b.buffer,b.byteOffset,b.length);for(let i=0;i<size;i+=4)ad.setUint32(i,bd.getUint32(i,true),true);};
  function reserve(vector,wanted,stride){if(wanted<=vector.field8)return;const cap=Math.max(wanted,1,vector.field8<<1),old=vector.field0;vector.field8=cap;const p=allocate(Math.imul(cap,stride)),zeroCount=vector.field4;vector.field0=p;heap.bytes(p).fill(0,0,zeroCount*stride);if(stride===0x430)for(let i=0;i<zeroCount;i++)loadInfo.construct(nativeLoadInfoRows(p)[i]);const count=vector.field4,dest=vector.field0;if(count)copy(dest,old,count*stride);free(old);}
  const appendName=()=>{reserve(filenames,(filenames.field4+1)|0,260);const count=(filenames.field4+1)|0;filenames.field4=count;const row=heap.bytes(filenames.field0,(count-1)*260,260);row.fill(0);return row;};
  const read=(name,dest,size)=>createNativeOptionStorage(world).read(world.global6658d0,name,dest,size,3,0),write=(name,src,size)=>createNativeOptionWriting(world).write(world.global6658d0,name,src,size,3);
  function equalIgnoreCase(a,b){a=text(a);b=text(b);if([...a+b].some(c=>c.charCodeAt(0)>127))return call('compareNativeCaseOptionNames',a,b)===0;return a.toLowerCase()===b.toLowerCase();}
  try{data.setInt32(16,0,true);filenames.field0=null;filenames.field4=0;filenames.field8=0;filenames.field0=allocate(0);active=true;read('Case ListSize',raw.subarray(16,20),4);const stored=data.getInt32(16,true);if(stored>0){reserve(filenames,stored,260);const oldCount=filenames.field4;if(stored>oldCount)heap.bytes(filenames.field0).fill(0,oldCount*260,stored*260);const size=Math.imul(data.getInt32(16,true),260),destination=filenames.field0;filenames.field4=stored;read('Case NameInfo',destination,size);}
   const defaults=NATIVE_CASE_DEFAULT_TOYS[call('getShlGlobals').field278]??[];
   for(const path of defaults){let found=false;for(let i=0;i<(filenames.field4>>>0);i++)if(equalIgnoreCase(path,heap.bytes(filenames.field0,i*260,260))){found=true;break;}if(!found){const tmp=raw.subarray(60,320);for(let i=0;i<=path.length;i++)tmp[i]=i===path.length?0:path.charCodeAt(i);copy(appendName(),tmp,260);}}
   const extraToy=world.nativeCaseExtraToy?.();
   for(let i=0;i<world.global66a34c;i++){const info=nativeLoadInfoRows(world.global66a348)[i];if((info.field314&2)&&((info.field0<<16)>>16)<15000){let found=world.localCaseToys?.has(info.field0);for(let j=0;j<filenames.field4;j++)if(text(info.field202)===text(heap.bytes(filenames.field0,j*260,260))){found=true;break;}if(extraToy?.(info,found))found=true;if(found){reserve(descriptors,(descriptors.field4+1)|0,0x430);const count=(descriptors.field4+1)|0;descriptors.field4=count;const dest=nativeLoadInfoRows(descriptors.field0)[count-1];dest.backing.fill(0);loadInfo.construct(dest);copyNativeLoadInfoBytes(dest,info,0x430);}}}
   data.setInt32(16,filenames.field4,true);if(filenames.field4>0){write('Case ListSize',raw.subarray(16,20),4);const count=filenames.field4,pointer=filenames.field0;write('Case NameInfo',pointer,Math.imul(count,260));}else{remove(world.global6658d0,'Case ListSize');remove(world.global6658d0,'Case NameInfo');}
   for(let i=0;i<s.field3dcc;i++){const info=nativeLoadInfoRows(s.field3dc8)[i],selector=info.field308,path=info.field202,download=world.loadNativeCaseFilmstripDownload?call('loadNativeCaseFilmstripDownload',3,path,selector):createNativeDownloadLoading(world,heap).load(3,path,selector),strip=world.castNativeCaseFilmstripDownload?call('castNativeCaseFilmstripDownload',download,'XDownload','Petz5Filmstrip'):createNativeDownloadFilmstrip(world,heap).cast(download);reserve(strips,(strips.field4+1)|0,4);const count=(strips.field4+1)|0;strips.field4=count;heap.writePointer(strips.field0,(count-1)*4,null);heap.writePointer(strips.field0,(count-1)*4,strip);}
   const count=s.field3dcc,columns=s.field3dfc,quotient=div(count,columns);s.field3de4=(div(quotient,2)-div(s.field3df8,2))|0;s.field3e40=(div(s.field3dcc,columns)-1)|0;
   const record=offset=>Object.fromEntries([0,4,8,12].map(o=>[`field${o.toString(16)}`,0])), rectOut=record(28),frameOut=record(44);for(const[out,offset]of[[rectOut,28],[frameOut,44]])for(const o of[0,4,8,12])Object.defineProperty(out,`field${o.toString(16)}`,{get:()=>data.getInt32(offset+o,true),set:x=>data.setInt32(offset+o,x,true)});const rect=frames.namedRectangle(s.field3c24,rectOut,'ToyzA'),strip=s.field3c24,frame=frames.rectangle(strip,frameOut,strip.field112),left=frame.field0,draw=createNativeCaseGeometry(world).invoke(actor,s.field0,0x28),dx=(draw.field0-left)|0,start=(dx+rect.field0+5)|0,end=(dx+rect.field8-10)|0,scaled=Math.imul((end-start)|0,s.field3de4);s.field3e44=(div(scaled,s.field3e40)-dx+start)|0;call('getShlGlobals').flag2c4=1;
   free(filenames.field0);active=false;heap.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(active)free(filenames.field0);heap.releaseStackStorage(raw);}throw e;}
 }
 return{load,removeOption:remove};
}
