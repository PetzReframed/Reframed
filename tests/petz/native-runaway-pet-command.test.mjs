import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeRunawayPetCommand,NATIVE_RUNAWAY_PET_DIALOG} from '../../web/petz/native-runaway-pet-command.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createNativeApplicationSplashCrt} from '../../web/petz/native-application-splash-crt.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>typeof b==='string'?b:String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function fixture(count=3){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],shell={field38:ansi('C:\\Petz'),field550:0,field518:{},field540:{}},options={field34:0};
 const files=Array.from({length:count},(_,i)=>({path:`C:\\Petz\\Adopted Petz\\Pet${i}.pet`,bytes:Uint8Array.of(i,42,255),stat:{ctime:1,mtime:2}}));
 const fs=createBrowserRuntimeFilesystem({files,directories:['C:\\Petz','C:\\Petz\\Adopted Petz','C:\\Petz\\RunAway Petz'],currentDirectory:'C:\\Petz'});
 const ssv=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(32))).record(0,32);
 const world={...heap.hostServices,...fs.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,getNativeShellGlobalStorage:()=>({global668a84:ssv}),nextUnixTime:()=>1000,nextRandom:()=>0,getNativeNullSprite:()=>null,
  getNativeRunawayPetCommandStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeRunawayPetDialogStackBytes:n=>new Uint8Array(n).fill(0xa5),getSystemTime:out=>out.fill(1),
  writeNativeShellOption477ab0:(_store,key,bytes,size,type)=>{assert.deepEqual([key,size,type],['SSV Num Adopted',4,3]);events.push(['count',new DataView(bytes.buffer,bytes.byteOffset,4).getInt32(0,true)]);},
  sprintf:createNativeApplicationSplashCrt().hostServices.sprintf,global6658d0:{},global6626a8:null};
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors();registry.constructInfos();
 const infos=[];for(let i=0;i<count;i++){const row=registry.appendDescriptor();row.field0=3000+i;row.field2.set(ansi('Pet'+i));const info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world);info.field28=50;nativePetzInfoTraits(info.field9b0.field0)[7].field4=60;infos.push(info);registry.assignInfo(registry.appendInfo(),info);}
 const read=path=>{const f=world.fopen(path,'rb');if(!f)return null;const out=new Uint8Array(3);assert.equal(world.fread(out,1,3,f),3);world.fclose(f);return [...out];};
 const retire=()=>{registry.destroyInfos();registry.destroyDescriptors();for(const info of infos)createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(fs.diagnostics().openFiles,0);};
 return{heap,world,registry,infos,shell,options,ssv,fs,events,read,retire,api:createNativeRunawayPetCommand(world)};
}
test('missing and non-runaway commands return without dialog or filesystem mutations',()=>{const f=fixture(1);assert.equal(f.api.check(3900),true);nativePetzInfoTraits(f.infos[0].field9b0.field0)[7].field4=49;assert.equal(f.api.check(3000),true);assert.equal(f.shell.field550,0);assert.deepEqual(f.read('C:\\Petz\\Adopted Petz\\Pet0.pet'),[0,42,255]);f.retire();});

test('shared Shell zero-DWORD modal value opens the original runaway dialog before moving the file',()=>{
 const f=fixture(1),shell=createNativeShellStorage(f.heap.registerStaticStorage(new Uint8Array(0x764)));shell.field38.set(f.shell.field38);shell.field518=f.shell.field518;shell.field540=f.shell.field540;shell.field550=null;f.world.getShlGlobals=()=>shell;
 assert.equal(shell.field550,0,'scalar Shell storage coerces the null store to the original zero DWORD');
 const task=f.api.checkTask(3000),step=task.next();assert.equal(step.value.id,180);assert.equal(step.value.procedure,NATIVE_RUNAWAY_PET_DIALOG);assert.equal(shell.field550,1);assert.deepEqual(f.read('C:\\Petz\\Adopted Petz\\Pet0.pet'),[0,42,255]);assert.equal(f.fs.fileExists('C:\\Petz\\RunAway Petz\\Pet0.pet'),false);
 assert.deepEqual(task.next(0),{done:true,value:false});assert.equal(shell.field550,0);assert.equal(f.world.global66aa04,0);assert.deepEqual(f.read('C:\\Petz\\RunAway Petz\\Pet0.pet'),[0,42,255]);f.retire();
});

test('null-valued Shell modal projection takes the original zero guard before any file move',()=>{
 const f=fixture(1);f.shell.field550=null;assert.equal(f.world.getShlGlobals().field550,null);
 const task=f.api.checkTask(3000),step=task.next();assert.equal(step.value.id,180);assert.equal(step.value.procedure,NATIVE_RUNAWAY_PET_DIALOG);assert.equal(f.shell.field550,1);assert.deepEqual(f.read('C:\\Petz\\Adopted Petz\\Pet0.pet'),[0,42,255]);assert.equal(f.fs.fileExists('C:\\Petz\\RunAway Petz\\Pet0.pet'),false);
 assert.deepEqual(task.next(0),{done:true,value:false});assert.equal(f.shell.field550,0);assert.equal(f.world.global66aa04,0);assert.deepEqual(f.read('C:\\Petz\\RunAway Petz\\Pet0.pet'),[0,42,255]);f.retire();
});
test('dialog and durable move suspend the native frame before middle-row erasure and live count update',()=>{
 const f=fixture(),old=f.world.global66aa10,capacity=f.world.global66aa18;
 f.world.moveNativePetFileTask=function*(source,target){assert.equal(yield{kind:'file-move',source:text(source),target:text(target)},true);return f.fs.hostServices.moveFileA(source,target);};
 const task=f.api.checkTask(3001),dialog=task.next();assert.equal(dialog.value.procedure,NATIVE_RUNAWAY_PET_DIALOG);assert.equal(dialog.value.id,0xb4);assert.equal(dialog.value.param,1);assert.equal(f.shell.field550,1);assert.equal(f.options.field34,1);assert.equal(f.heap.stackDiagnostics().bytes,0x218);
 const move=task.next(0);assert.deepEqual(move.value,{kind:'file-move',source:'C:\\Petz\\Adopted Petz\\Pet1.pet',target:'C:\\Petz\\RunAway Petz\\Pet1.pet'});assert.equal(f.shell.field550,0);assert.equal(f.world.global66aa04,3);assert.equal(f.world.global66aa14,3);assert.deepEqual(f.read(move.value.source),[1,42,255]);
 assert.deepEqual(task.next(true),{done:true,value:false});assert.equal(f.read(move.value.source),null);assert.deepEqual(f.read(move.value.target),[1,42,255]);assert.deepEqual(f.registry.descriptorRows().slice(0,f.world.global66aa04).map(r=>text(r.field2)),['Pet0','Pet2']);assert.deepEqual(f.registry.infoRows().slice(0,f.world.global66aa14).map(r=>r.fieldc),[f.infos[0],f.infos[2]]);assert.equal(f.world.global66aa18,capacity);assert.notEqual(f.world.global66aa10,old);assert.throws(()=>f.heap.bytes(old),/freed/);assert.equal(f.infos[1].field1408.field4,f.infos[1].field1408);assert.equal(f.ssv.field14,2);f.retire();
});
test('last-row removal retains the existing allocation and retires only its reference',()=>{const f=fixture(1),old=f.world.global66aa10;f.shell.field550=2;assert.equal(f.api.check(3000),false);assert.equal(f.shell.field550,2);assert.equal(f.options.field34,0);assert.equal(f.world.global66aa10,old);assert.equal(f.world.global66aa14,0);assert.equal(f.ssv.field14,0);assert.equal(f.infos[0].field1408.field4,f.infos[0].field1408);f.retire();});
test('collision suffix starts at two, preserves occupied files and captures sprintf/fopen across retries',()=>{
 const f=fixture(1);f.shell.field550=1;for(const name of ['Pet0.pet','Pet02.pet'])f.fs.mountFile({path:'C:\\Petz\\RunAway Petz\\'+name,bytes:Uint8Array.of(9,9,9)});
 const format=f.world.sprintf,open=f.world.fopen;let calls=0;f.world.sprintf=(...args)=>{f.world.sprintf=()=>assert.fail('captured sprintf reloaded');return format(...args);};f.world.fopen=(...args)=>{calls++;f.world.fopen=()=>assert.fail('captured fopen reloaded');return open(...args);};
 assert.equal(f.api.check(3000),false);assert.equal(calls,2);f.world.fopen=open;assert.deepEqual(f.read('C:\\Petz\\RunAway Petz\\Pet0.pet'),[9,9,9]);assert.deepEqual(f.read('C:\\Petz\\RunAway Petz\\Pet02.pet'),[9,9,9]);assert.deepEqual(f.read('C:\\Petz\\RunAway Petz\\Pet03.pet'),[0,42,255]);f.retire();
});
test('failed move reports native two-string error and leaves both roster owners unchanged',()=>{
 const f=fixture(1);f.shell.field550=1;const before=f.world.global66aa10,old=f.world.global66aa00;
 f.world.moveFileA=()=>{f.fs.setLastError(5);return 0;};f.world.reportNativeRunawayMoveError401430=function*(...args){assert.deepEqual([args[0],text(args[1]),text(args[2]),...args.slice(3)],[40,'5 = Access is denied.\r\n','Pet0',0x1594,0x1595,0x84a50000,1]);yield{kind:'message-box'};};
 const task=f.api.checkTask(3000);assert.equal(task.next().value.kind,'message-box');assert.equal(f.heap.stackDiagnostics().frames,1);assert.deepEqual(task.next(1),{done:true,value:false});assert.equal(f.world.global66aa10,before);assert.equal(f.world.global66aa00,old);assert.equal(f.world.global66aa14,1);assert.equal(f.world.global66aa04,1);assert.deepEqual(f.read('C:\\Petz\\Adopted Petz\\Pet0.pet'),[0,42,255]);f.retire();
});
test('native suspended failure releases automatic storage but preserves the reached modal prefix',()=>{const f=fixture(1),task=f.api.checkTask(3000),error={nativeCode:7};task.next();assert.throws(()=>task.throw(error),e=>e===error);assert.equal(f.shell.field550,1);assert.equal(f.options.field34,1);assert.equal(f.world.global66aa04,1);f.retire();});

test('middle-row PetzNew failure preserves the already moved file and descriptor erase without publishing a null reference vector',()=>{
 const f=fixture(),old=f.world.global66aa10,capacity=f.world.global66aa18,state={},diagnostics=[];f.shell.field550=1;
 f.world.allocateNativePetConstruction=n=>{assert.equal(n,capacity*16);return null;};f.world.getRawMemoryErrorState=()=>state;
 f.world.reportRawMemoryDiagnostic=(...args)=>{assert.equal(state.code,1);diagnostics.push(args);state.code=17;};
 assert.throws(()=>f.api.check(3001),e=>e.nativeCode===17&&e.parameter===String(capacity*16));
 assert.deepEqual(diagnostics,[[0x63ac58,0x640a98,0x16f,1]]);assert.equal(f.world.global66aa10,old);assert.equal(f.world.global66aa14,3);assert.equal(f.world.global66aa18,capacity);
 assert.equal(f.world.global66aa04,2);assert.deepEqual(f.registry.descriptorRows().slice(0,2).map(r=>text(r.field2)),['Pet0','Pet2']);assert.deepEqual(f.registry.infoRows().slice(0,3).map(r=>r.fieldc),f.infos);
 assert.equal(f.read('C:\\Petz\\Adopted Petz\\Pet1.pet'),null);assert.deepEqual(f.read('C:\\Petz\\RunAway Petz\\Pet1.pet'),[1,42,255]);assert.deepEqual(f.events,[]);assert.equal(f.heap.stackDiagnostics().frames,0);f.retire();
});

test('middle-row PetzNew zeros the entire retained capacity before constructing remaining references',()=>{
 const f=fixture(),allocate=f.world.allocateNativePetConstruction;f.shell.field550=1;
 f.world.allocateNativePetConstruction=n=>{const raw=allocate(n);raw.fill(0xa5);return raw;};
 assert.equal(f.api.check(3001),false);const bytes=f.heap.bytes(f.world.global66aa10);assert.ok(bytes.subarray(f.world.global66aa14*16).every(x=>x===0));f.retire();
});

test('actual runaway collision loop sees committed cross-tab targets before probing the next suffix',async()=>{
 const f=fixture(1),source='C:\\Petz\\Adopted Petz\\Pet0.pet',base='C:\\Petz\\RunAway Petz\\Pet0.pet',second='C:\\Petz\\RunAway Petz\\Pet02.pet',third='C:\\Petz\\RunAway Petz\\Pet03.pet',unrelated='C:\\Petz\\Adopted Petz\\Other.pet',attempts=[],events=[];
 const initial={path:source,key:'pet0.pet',id:'source',bytes:Uint8Array.of(0,42,255),stat:{ctime:1,mtime:2}},heads=new Map([[source,initial]]);let loads=0;
 const store={loadFiles:async()=>{loads++;return [...heads.values()];},move:async({source:from,target,expectedId})=>{
  attempts.push(target);assert.ok(attempts.length<=3,'native collision retry must advance');assert.equal(from,source);assert.equal(expectedId,'source');
  if(heads.has(target))throw Object.assign(Error('committed destination exists in another tab'),{win32Error:183});
  assert.equal(f.fs.fileExists(source),true);assert.equal(f.fs.fileExists(target),false);const next={...heads.get(source),path:target,key:'runaway petz/pet03.pet'};heads.delete(source);heads.set(target,next);events.push(['commit',target]);return next;
 }};
 const persistence=await createBrowserNativePetPersistence({store,filesystem:f.fs});Object.assign(f.world,persistence.hostServices);f.shell.field550=1;
 for(const[path,id,byte]of[[base,'external-base',9],[second,'external-two',8],[unrelated,'unrelated',7]])heads.set(path,{...initial,path,id,bytes:Uint8Array.of(byte,byte,byte)});
 f.fs.subscribeDirectoryChanges(e=>events.push([e.action,e.path]));
 assert.equal(await persistence.save(f.api.checkTask(3000)),false);assert.deepEqual(attempts,[base,third]);assert.equal(loads,2);assert.equal(f.fs.fileExists(unrelated),false);
 assert.deepEqual(f.read(base),[9,9,9]);assert.deepEqual(f.read(second),[8,8,8]);assert.deepEqual(f.read(third),[0,42,255]);assert.equal(f.read(source),null);
 assert.deepEqual(events,[['add',base],['add',second],['commit',third],['remove',source],['add',third]]);assert.equal(f.world.global66aa04,0);assert.equal(f.world.global66aa14,0);f.retire();
});
test('runaway dialog formats four native arguments and captures palette selection during paint',()=>{
 const f=fixture(1),window={},events=[];f.world.getDlgItemTextA=(h,id,out,n)=>{assert.deepEqual([h,id,n],[window,0x492,512]);out.set(ansi('%s / %s / %s / %s'));};f.world.getNativeCasePetDisplayName4db140=i=>{assert.equal(i,0);return ansi('Display');};f.world.setDlgItemTextA=(h,id,out)=>events.push([h,id,text(out)]);
 assert.equal(f.api.procedure(window,0x110,0,0),1);assert.deepEqual(events,[[window,0x492,'Pet0 / Display / Pet0 / Pet0']]);
 f.world.global6626a8={};const first={},old={};f.world.beginPaint=(_h,p)=>{p.field0=first;};f.world.selectPalette=(dc,palette,flag)=>{events.push([dc,palette,flag]);f.world.selectPalette=()=>assert.fail('captured SelectPalette reloaded');return old;};f.world.realizePalette=dc=>{assert.equal(dc,first);};f.world.endPaint=(h,p)=>{assert.equal(h,window);assert.equal(p.field0,first);};assert.equal(f.api.procedure(window,0xf,0,0),0);assert.deepEqual(events.slice(1),[[first,f.world.global6626a8,0],[first,old,0]]);
 f.world.closeNativeIntroDialog401ef0=(h,result)=>{assert.deepEqual([h,result],[window,0]);events.push('closed');};assert.equal(f.api.procedure(window,0x111,0x10001,0),0);assert.equal(f.api.procedure(window,0x10,0,0),0);assert.equal(f.api.procedure(window,0x111,2,0),0);assert.equal(events.filter(e=>e==='closed').length,2);f.retire();
});
