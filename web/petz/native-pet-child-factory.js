import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeDownloadRegistry} from './native-download-registry.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {nativeLoadInfoStorage,nativeLoadInfoRows,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeGenomeCopy} from './native-genome-copy.js';
import {createNativeAncestryCopy} from './native-ancestry-copy.js';
import {createNativeGenomeStartup} from './native-genome-startup.js';
import {createNativeLnzObjectCopy} from './native-lnz-object-copy.js';
import {createNativeLnzObjectConstruction} from './native-lnz-object-construction.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativePetNewInfo} from './native-pet-new-info.js';
import {createNativePetLnzLoading} from './native-pet-lnz-loading.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {createNativePetSavePreparation} from './native-pet-save-preparation.js';
import {createNativeReferenceLink,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {readNativeUnbornSire,stripNativeUnbornSireComment} from './native-unborn-sire.js';
import {randomSample} from './goal-selection.js';
// Pet child factory57eb70..57f186.1620 automatic bytes, including the copied
//1072-byte LoadInfo and owned temporary PetzInfo reference. No synthetic child.
export function createNativePetChildFactory(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet child factory requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet child factory requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const knownTable=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),known=a=>knownTable(a?.execution?.field0);
 // Saved unborn slots can retain their canonical raw allocation (4db94c reading).
 const lnzView=x=>x instanceof Uint8Array?createNativeLnzObjectConstruction(world).view(x):x;
 const text=value=>{if(typeof value==='string')return value.split('\0')[0];if(!(value instanceof Uint8Array))throw Error('Native child factory requires ANSI string backing.');const end=value.indexOf(0);if(end<0)throw Error('Native child factory requires terminated ANSI string.');return String.fromCharCode(...value.subarray(0,end));};
 function writeText(out,value){const s=text(value),bytes=Uint8Array.from([...s].map(c=>{const n=c.charCodeAt(0);if(n>255)throw Error('Native child factory requires single-byte text.');return n;}).concat(0));if(bytes.length>out.length)throw Error('Native child factory reached original fixed-buffer overflow boundary.');copyNativeLoadInfoBytes(out,bytes,bytes.length);}
 function virtual(actor,table,slot,...args){if(world.invokeNativePetChildFactoryVirtual!==undefined)return call('invokeNativePetChildFactoryVirtual',actor,table,slot,...args);if(!knownTable(table))return call('invokeUnknownNativePetChildFactoryVirtual',actor,table,slot,...args);if(slot===0x44c)return createNativePetNewInfo(actor,world).initialize(...args);if(slot===0x468)return call('initializeNativeBreedNormal',actor,...args);if(slot===0x474)return createNativePetPicture(world).capture(actor);if(slot===0x8fc)return createNativePetLnzLoading(actor,world).getBreedIndex(...args);return call('invokeUnknownNativePetChildFactoryVirtual',actor,table,slot,...args);}
 function create(mother,index){
  const heap=nativeRuntimeMemoryFor(mother),bytes=call('getNativePetChildFactoryStackBytes',mother,1620);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==1620)throw Error('Native child factory requires shared mother and1620 automatic bytes.');
  const stack=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,stack),at=(o,n)=>heap.bytes(stack,o,n),links=createNativeReferenceLink(world),identity=createNativePetIdentityInfo(world),genetics=createNativeGenomeStartup(mother,world);for(const o of[0,4,8,12])views.pointers.add(o);const ref=views.record(0,16),descriptor=nativeLoadInfoStorage(at(0x224,0x430)),candidate=at(0x1c,260),baseName=at(0x120,260);let active=-1,pending=null;
  const use=(name,f,...args)=>world[name]===undefined?f(...args):call(name,...args),retire=()=>{const next=ref.field4;active=-1;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}};
  function body(){
   const info=mother.execution.field4b64,type=mother.execution.field39a4,rawSlot=info['field'+(0x5bba0+index*4).toString(16)],sire=index>0&&!nil(rawSlot)?readNativeUnbornSire(world,lnzView(rawSlot),mother):null;
   try{
    const breed=(sire?.ancestry??info.field5bb94).fieldc;
    const found=use('findNativeChildBreed4bb790',(kind,name)=>createNativeDownloadRegistry(world,heap).find(kind,row=>Number(text(name)===text(row.field102))),type,breed);
    if(nil(found)){const state=call('getRawMemoryErrorState');state.parameter=text(breed).slice(0,1023);state.code=6;throw Object.assign(Error('Native child breed descriptor was not found.'),{nativeCode:6,parameter:state.parameter});}
    copyNativeLoadInfoBytes(descriptor,found,0x430);const selector=descriptor.field308;
    const loaded=use('loadNativeChildDownload463600',(kind,path,select)=>createNativeDownloadLoading(world,heap).load(kind,path,select),0,descriptor.field202,selector),child=nil(loaded)?null:known(loaded)?loaded:call('castNativePetChildDownload',loaded,0,0x63bf48,0x6477a0,0);
    if(nil(child))return null;
    pending=call('allocateNativePetConstruction',24);active=0;let genome=null;if(!nil(pending)){const source=sire?.genome??mother.execution.field4b64.field5bb90;genome=createNativeGenomeCopy(world).construct(pending,source);}active=-1;child.execution.field4b64.field5bb88=genome;
    // Original leak correction:57eca9/57ecd3 allocates/copies an ancestry
    // then57ecd8 overwrites its result without publication or release. Omit
    // that discarded owner; retain the actual recursive clone unchanged.
    const ancestrySource=sire?.ancestry??mother.execution.field4b64.field5bb94,ancestry=createNativeAncestryCopy(world).clone(ancestrySource),genderInfo=child.execution.field4b64,sex=Number((randomSample(()=>call('nextRandom'))>>2)%2!==0);genderInfo.flag5bbb0=sex;ancestry.flag31=sex;child.execution.field4b64.field5bbb4=ancestry;
    const sourceInfo=mother.execution.field4b64,destinationInfo=child.execution.field4b64,offspring=lnzView(sourceInfo['field'+(0x5bba0+index*4).toString(16)]);use('copyNativeChildLnz4c7450',(dst,src)=>createNativeLnzObjectCopy(world).assign(dst,src),destinationInfo.field1414,offspring);
    if(sire)stripNativeUnbornSireComment(world,destinationInfo.field1414);
    const motherInfo=mother.execution.field4b64,seed=lnzView(motherInfo['field'+(0x5bba0+index*4).toString(16)]).field5a75c;child.execution.field4b64.field4c=seed;
    let targetInfo=child.execution.field4b64;targetInfo.field5bb80=use('createNativeChildSpriteAttitudes',g=>genetics.createSpriteAttitudes(g),targetInfo.field5bb88);targetInfo=child.execution.field4b64;targetInfo.field5bb84=use('createNativeChildBehaviorAttitudes',g=>genetics.createBehaviorAttitudes(g),targetInfo.field5bb88);
    const guid=child.execution.field4b64.field5bbb4.field1c;copyNativeLoadInfoBytes(descriptor.field320,guid,16);descriptor.field0=use('allocateNativeChildId4ac930',n=>createNativeAlpoIdAllocation(mother,world).getUniqueId(n),3000);
    writeText(baseName,descriptor.field2);let number=2;
    for(;;){const format=world.formatNativePetChildName??((out,pattern,base,n)=>writeText(out,pattern.replace('%s',text(base)).replace('%d',String(n))));format.call(world,candidate,world.global6541e0??'\\Adopted Petz\\%s%d.pet',baseName,number);const file=call('fopen',candidate,'rb');if(!nil(file)){call('fclose',file);number=(number+1)|0;continue;}
     format.call(world,candidate,'%s%d',baseName,number);let i=0;for(;i<world.global66aa04;i++){const row=nativeLoadInfoRows(world.global66aa00)[i];if(call('stricmp',candidate,row.field2)===0)break;}if(i===world.global66aa04)break;number=(number+1)|0;
    }
    writeText(descriptor.field2,candidate);identity.setAncestryName(child.execution.field4b64.field5bbb4,descriptor.field2);
    let infoForAdopter=child.execution.field4b64,shell=call('getShlGlobals');identity.setAncestryAdopter(infoForAdopter.field5bbb4,shell.field240);
    const now=call('nextUnixTime',null);child.execution.field4b64.field5bbb4.field14=now;child.execution.field4b64.flag5bbb2=1;
    const registry=call('getNativePetRegistry'),row=registry.appendDescriptor();copyNativeLoadInfoBytes(row,descriptor,0x430);const infoRef=registry.appendInfo();registry.assignInfo(infoRef,child.execution.field4b64);
    virtual(child,child.execution.field0,0x44c,50);virtual(child,child.execution.field0,0x468,row,0);child.execution.flag3ea1=1;
    const motherSeedInfo=mother.execution.field4b64;motherSeedInfo.field4c=use('getNativeChildMotherSeed46dea0',lnz=>createNativePetLnzLoading(mother,world).getSeed(lnz),motherSeedInfo.field1414);
    ref.field8=ref;ref.field4=ref;const ownedInfo=child.execution.field4b64;active=2;ref.fieldc=null;ref.field0=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;if(!nil(ownedInfo)){ref.fieldc=ownedInfo;links.link(ref,ownedInfo.field1408);}
    const captured=ref.fieldc,parentInfo=mother.execution.field4b64,destination=parentInfo['field'+(0x5bc04+index*16).toString(16)];active=3;if(captured!==destination.fieldc){const next=destination.field4;if(next!==destination){next.field8=destination.field8;destination.field8.field4=destination.field4;destination.field8=destination;destination.field4=destination;}destination.fieldc=captured;if(!nil(captured)){const table=destination.field0;if(table?.address===0x5a79ec)links.link(destination,captured.field1408);else call('invokeNativePetChildInfoReference',destination,table,4,captured.field1408);}}retire();
    use('prepareNativePetsForSave4d9f00',()=>createNativePetSavePreparation(world).prepare());virtual(child,child.execution.field0,0x474,243);virtual(child,child.execution.field0,0x8fc,1);
    let lastInfo=child.execution.field4b64;shell=call('getShlGlobals');identity.adoptText(lastInfo.field5bbb8,shell.field240,-1);lastInfo=child.execution.field4b64;shell=call('getShlGlobals');identity.setAncestryAdopter(lastInfo.field5bbb4,shell.field240);child.execution.flag4917=1;return child;
   }finally{sire?.release();}
  }
  let result;try{result=body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(active===0||active===1)call('freeNativePetConstruction',pending);else if(active===2||active===3)links.destroy(ref,0);heap.releaseStackStorage(stack);}throw error;}heap.releaseStackStorage(stack);return result;
 }
 return{create,virtual};
}
