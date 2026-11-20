import {createNativeGotoMenu} from './native-goto-menu.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
export function createNativeApplicationInterfaceStorage(raw){
 const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length<0x84)throw Error('Native application interface requires shared0x84-byte storage.');
 const views=createNativeHeapRecordViews(heap,raw);for(const at of[0,4,8,12,16,20,0x5c,0x60,0x64,0x6c])views.pointers.add(at);return views.record(0,0x84);
}
// Complete406740..406834 and407b80..407c4a. The constructor owns GDI
// objects; its native unwind destroys only the already-constructed vector.
export function createNativeApplicationInterfaceConstruction(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native application interface requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native application interface requires synchronous ${n}.`);return r;};
 function allocate(size){const p=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(size>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native application interface allocation failure'),{nativeCode:e.code});}
 function destroyVector(ui){const heap=nativeRuntimeMemoryFor(ui),count=ui.field70,base=ui.field6c;for(let i=0;i<count;i++){const p=heap.readPointer(base,i*4);if(!nil(p)){call('freeNativePetConstruction',p);heap.writePointer(base,i*4,null);}}if(!nil(ui.field6c)){call('freeNativePetConstruction',ui.field6c);ui.field6c=null;}}
 function checker(_ui,width,height){width|=0;height|=0;const remainder=width%8,pitch=remainder?(width-remainder+8)|0:width,p=allocate(Math.imul(pitch,height)),heap=nativeRuntimeMemoryFor(p),raw=heap.bytes(p),rowBytes=Math.trunc(pitch/8);for(let y=0;y<height;y++)raw.fill(y&1?0xaa:0x55,y*rowBytes,(y+1)*rowBytes);const bitmap=call('createBitmap',width,height,1,1,p);if(!nil(p))call('freeNativePetConstruction',p);return bitmap;}
 function construct(raw,module){const ui=createNativeApplicationInterfaceStorage(raw),heap=nativeRuntimeMemoryFor(ui);let vector=false;
  try{for(const at of[0,4,8,12,16,20,0x1c,0x20,0x24,0x28,0x2c,0x30,0x34,0x38,0x3c,0x40,0x44,0x58,0x5c,0x60,0x64,0x68,0x6c,0x70,0x74])heap.writePointer(ui,at,null);ui.flag18=0;ui.field6c=allocate(0);vector=true;ui.field78=0;ui.field7c=0;
   const color=world.getSysColor;if(typeof color!=='function')throw Error('Native application interface requires getSysColor.');const first=color.call(world,4),brush=world.createSolidBrush;if(typeof brush!=='function')throw Error('Native application interface requires createSolidBrush.');ui.field0=brush.call(world,first);ui.field4=brush.call(world,color.call(world,13));ui.field8=brush.call(world,0x02b79ef0);ui.fieldc=brush.call(world,0x02ffca82);ui.field10=checker(ui,256,256);ui.field14=call('loadBitmapA',module,507);return ui;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&vector)destroyVector(ui);throw e;}
 }
 //406840..406913; EH594850 destroys only the owned string vector.
 function destroy(raw){const ui=createNativeApplicationInterfaceStorage(raw);let vector=true;
  try{const first=ui.field0,remove=world.deleteObject;if(typeof remove!=='function')throw Error('Native application interface requires deleteObject.');
   for(const at of[0,4,8,12,16,20]){const key=`field${at.toString(16)}`,handle=at===0?first:ui[key];if(!nil(handle)){const result=remove.call(world,handle);if(result?.then)throw Error('Native application interface requires synchronous deleteObject.');ui[key]=null;}}
   if(world.clearNativeApplicationInterface408c90===undefined)createNativeGotoMenu(world).clear(ui);else call('clearNativeApplicationInterface408c90',ui);
   vector=false;destroyVector(ui);
  }catch(error){if(Number.isInteger(error?.nativeCode)&&vector)destroyVector(ui);throw error;}
 }
 return{construct,checker,destroy,hostServices:{destroyNativeApplicationInterface406840:destroy,nativeApplicationInitialize406740:construct,nativeApplicationInterface407b80:checker}};
}
