import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
import {createNativeLnzConstruction} from './native-lnz-construction.js';
import {createNativeLnzDestruction} from './native-lnz-destruction.js';
import {prepareNativePetzInfoDescriptors} from './native-petz-info-storage.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
// Standalone LnZObject4c7100..4c71fa, descriptor46d910..46d933.
export function createNativeLnzObjectConstruction(world){
 const nil=x=>x===null||x===0,contexts=new WeakMap(),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native LnZ object construction requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native LnZ object construction requires synchronous ${n}.`);return r;};
 function view(raw){const h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native LnZ object construction requires shared aggregate.');let root=contexts.get(raw);if(!root){const c=createNativeHeapRecordViews(h,raw);root=createNativeLnzStorage(h,raw,0,0x5a764,c);c.embed(root,'field1e274',createNativeLnzStorage(h,raw,0x1e274,0x1e274,c));c.embed(root,'field3c4e8',createNativeLnzStorage(h,raw,0x3c4e8,0x1e274,c));c.pointers.add(0x5a760);contexts.set(raw,root);}return root;}
 function construct(raw){const out=view(raw),lnz=createNativeLnzConstruction(world),destroy=createNativeLnzDestruction(world),parts=[out,out.field1e274,out.field3c4e8];let stage=-1,descriptor=null;
  try{for(let i=0;i<3;i++){if(world.constructNativePetzInfoLnz===undefined)lnz.construct(parts[i],null);else call('constructNativePetzInfoLnz',parts[i],null);stage=i;}out.field5a75c=0;for(const part of parts){if(world.resetNativePetzInfoLnz===undefined)lnz.reset(part);else call('resetNativePetzInfoLnz',part);}
   descriptor=call('allocateNativePetConstruction',0xdd8);stage=3;if(!nil(descriptor)){const h=nativeRuntimeMemoryFor(descriptor),d=prepareNativePetzInfoDescriptors(descriptor);for(let i=0;i<18;i++)h.bytes(descriptor,i*0xc4,0xc4).fill(0);d.fielddc8=null;stage=4;d.fielddcc.field0=null;d.fielddcc.field4=0;d.fielddcc.field8=2;d.fielddcc.field0=call('allocateNativePetConstruction',16);out.field5a760=d;}else out.field5a760=null;return out;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage>=4){const library=descriptor.fielddc8;if(!nil(library)){createNativeResourceLibrary(world).deleteLibrary(library,1);descriptor.fielddc8=null;}}if(stage>=3)call('freeNativePetConstruction',descriptor);for(let i=Math.min(stage,2);i>=0;i--)destroy.destroy(parts[i]);}throw error;}
 }
 return{construct,view};
}
