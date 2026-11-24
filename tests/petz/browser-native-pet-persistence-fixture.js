import {openBrowserNativePetStorage} from '../../web/petz/browser-native-pet-storage.js';
import {openBrowserFileLibrary} from '../../web/petz/browser-file-library.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativePetSaveCoordinator} from '../../web/petz/native-pet-save-coordinator.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
export async function verifyBrowserNativePetPersistence({world,heap,actor,descriptor,info,original,assert}){
 const unique=crypto.randomUUID(),name='native-live-heads-'+unique,library=await openBrowserFileLibrary({name:'native-live-blobs-'+unique});let store=await openBrowserNativePetStorage({library,name});
 const before=heap.diagnostics(),frames=heap.stackDiagnostics().frames,priorScratch=world.getNativePetSaveCoordinatorStackBytes,priorFlag=world.global6587d0;
 try{
  // The stored file is the pet's own (its descriptor's name), which the save below replaces.
  const file=String.fromCharCode(...descriptor.field2.subarray(0,descriptor.field2.indexOf(0)))+'.pet';
  const initial=await store.commit({name:file,bytes:original,stat:{ctime:10,mtime:20},expectedId:null}),fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz'],currentDirectory:'C:\\Petz'}),persistence=await createBrowserNativePetPersistence({store,filesystem:fs,now:()=>30000});
  world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n).fill(0xa5);world.global6587d0=0;
  const put=IDBObjectStore.prototype.put;let injected=false,retried=false;
  IDBObjectStore.prototype.put=function(...args){if(this.transaction.db.name===name&&!injected){injected=true;throw new DOMException('Injected quota failure','QuotaExceededError');}return put.apply(this,args);};
  try{assert.equal(await persistence.save(createNativePetSaveCoordinator(world).save(descriptor,info,1),{resolveRetry:async(intent,error)=>{assert.equal(intent.kind,'retry-dialog');assert.equal(error.name,'QuotaExceededError');assert.equal((await store.loadFiles())[0].id,initial.id);retried=true;return 4;}}),true);}finally{IDBObjectStore.prototype.put=put;}
  assert.equal(injected,true);assert.equal(retried,true);assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.stackDiagnostics().frames,frames);
  store.close();store=await openBrowserNativePetStorage({library,name});const files=await store.loadFiles(),saved=files[0].bytes;assert.equal(files.length,1);assert.notEqual(files[0].id,initial.id);assert.equal(files[0].stat.ctime,10);assert.equal(files[0].stat.mtime,30);assert.notDeepEqual(saved,original);
  const loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  assert.equal(createNativePetSaveDeserialization(reader).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);assert.equal(loaded.field48,info.field48);assert.notEqual(loaded.field5bb88,info.field5bb88);
  createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.stackDiagnostics().frames,frames);window.nativeDurabilityResult={savedBytes:saved.length,reopened:true,quotaRollback:true,nativeReload:true};
 }finally{world.getNativePetSaveCoordinatorStackBytes=priorScratch;if(priorFlag===undefined)delete world.global6587d0;else world.global6587d0=priorFlag;store.close();library.close();}
}
