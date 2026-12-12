import test from 'node:test';
import assert from 'node:assert/strict';
import {caseSkinRaster} from './fixtures/case-skin-raster.mjs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeApplicationStorage} from '../../web/petz/native-application-construction.js';
import {createNativeApplicationMenuCommand} from '../../web/petz/native-application-menu-command.js';
import {claimNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {createNativeImportSkin} from '../../web/petz/native-import-skin.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createBrowserReadonlyFilePlatform} from '../../web/petz/browser-readonly-file-platform.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {createNativeCaseSkinLoading,NATIVE_CASE_SKIN_CROPS} from '../../web/petz/native-case-skin-loading.js';
import {createNativeFilmstripFrames} from '../../web/petz/native-filmstrip-frames.js';

async function caseFixture(size=1,topDown=false){
 const {bmp:original,palette}=await caseSkinRaster(),changed=original.slice(),invalid=original.slice();
 // Keep the original bitmap and alter one real cropped pixel in the candidate.
 const [,left,top]=NATIVE_CASE_SKIN_CROPS[0],pixel=54+((599-top)*800+left)*3;changed.set([31,73,119],pixel);
 if(topDown){
  new DataView(changed.buffer,changed.byteOffset,changed.byteLength).setInt32(22,-600,true);
  const stride=800*3,rows=changed.slice(54,54+600*stride);
  for(let y=0;y<600;y++)changed.set(rows.subarray(y*stride,(y+1)*stride),54+(599-y)*stride);
 }
 new DataView(invalid.buffer,invalid.byteOffset,invalid.byteLength).setUint16(28,8,true); // unsupported bit depth
 const paths={old:'C:\\Petz\\Skinz\\Default.bmp',next:'C:\\Petz\\Skinz\\Imported.bmp',invalid:'C:\\Petz\\Skinz\\Invalid.bmp'};
 const malformed=original.slice();malformed.set([78,79],0);const huge=original.slice();new DataView(huge.buffer,huge.byteOffset,huge.byteLength).setInt32(18,0x7fffffff,true);
 const rejected=[{path:paths.invalid,bytes:invalid},{path:'C:\\Petz\\Skinz\\Malformed.bmp',bytes:malformed},{path:'C:\\Petz\\Skinz\\Truncated.bmp',bytes:original.slice(0,64)},{path:'C:\\Petz\\Skinz\\Huge.bmp',bytes:huge}];
 const files=createBrowserReadonlyFilePlatform({files:[{path:paths.old,bytes:original},{path:paths.next,bytes:changed},...rejected]}),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...heap.hostServices,...files.hostServices,nextRandom:()=>0,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>({flag18:1,field38:'C:\\Petz',field518:null}),updateInitGasGuage(){},getNativeBitmapDibPalette:()=>palette,getNativeCaseSkinLoadingStackBytes:n=>new Uint8Array(n),getNativeCaseSkinFrameStackBytes:n=>new Uint8Array(n),getNativeApplicationCommandStackBytes:n=>new Uint8Array(n)};
 const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc)),s=actor.execution;
 world.global66ab54=actor;world.resolveReferenceLinkHead=(a,o)=>a.execution['field'+o.toString(16)];
 initializeNativeFilmstripCache(world,heap);
 const strip=createNativeFilmstripLoading(world).construct(world.allocateNativePetConstruction(0x150),null);assert.equal(createNativeCaseSkinLoading(world).load(strip,paths.old),true);
 s.field3c24=strip;s.field3c60=size;Object.assign(s,{field140:100,field144:200,field148:300,field14c:400,flag3e3a:1,flag3e3b:1,flag3e3c:1});
 heap.bytes(actor,0x3e48,260).set(Uint8Array.from(paths.old+'\0',c=>c.charCodeAt(0)));
 return{heap,world,actor,s,strip,paths,files,rejected,api:createNativeImportSkin(world)};
}
const pathOf=f=>{const bytes=f.heap.bytes(f.actor,0x3e48,260);return String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));};
const rectOf=f=>[f.s.field140,f.s.field144,f.s.field148,f.s.field14c];

test('invalid actual BMP preserves the live Case film, path, size, centre and button flags',async()=>{
 const f=await caseFixture(),before=f.heap.diagnostics(),rect=rectOf(f),pixels=f.strip.field148.field84[0].field8,copy=f.heap.bytes(pixels).slice();
 for(const candidate of f.rejected){
 assert.equal(f.api.apply(f.actor,candidate.path),false,candidate.path);
 assert.equal(f.s.field3c24,f.strip);assert.equal(pathOf(f),f.paths.old);assert.equal(f.s.field3c60,1);assert.deepEqual(rectOf(f),rect);
 assert.deepEqual([f.s.flag3e3a,f.s.flag3e3b,f.s.flag3e3c],[1,1,1]);assert.deepEqual(f.heap.bytes(pixels),copy);
 assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.files.diagnostics().openFiles,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('actual imported BMP replaces and frees the old film for all three Case sizes while retaining its centre',async()=>{
 for(let size=0;size<3;size++){
  const f=await caseFixture(size),oldPixels=f.strip.field148.field84[0].field8,copy=f.heap.bytes(oldPixels).slice();
  assert.equal(f.api.apply(f.actor,f.paths.next),true);
  assert.notEqual(f.s.field3c24,f.strip);assert.throws(()=>f.heap.bytes(f.strip),/freed/);assert.throws(()=>f.heap.bytes(oldPixels),/freed/);
  assert.equal(pathOf(f),f.paths.next);assert.equal(f.s.field3c60,size);const r=rectOf(f);assert.deepEqual([Math.trunc((r[0]+r[2])/2),Math.trunc((r[1]+r[3])/2)],[200,300]);
  const frames=createNativeFilmstripFrames(f.world),name=['SizeAA','SizeBA','SizeCA'][size],expected=frames.namedRectangle(f.s.field3c24,{},name);
  assert.deepEqual([r[2]-r[0],r[3]-r[1]],[expected.field8-expected.field0,expected.fieldc-expected.field4]);
  assert.equal(f.s.field3c24.fittedToolbar,true);
  for(const [button,width] of [['FitButtD',39],['FitButtC',23],['FitButtF',12],['FitButtE',11]]){
   const bounds=frames.namedRectangle(f.s.field3c24,{},button);
   assert.equal(bounds.field8-bounds.field0,width);
  }
  assert.equal(f.s.field3c24.field112,frames.find(f.s.field3c24,name));assert.notDeepEqual(f.heap.bytes(f.s.field3c24.field148.field84[0].field8),copy);
  const sprite=f.s.field3c24.field148.field84[0],headers=f.heap.bytes(sprite.field18),payload=f.heap.bytes(sprite.field8),start=new DataView(headers.buffer,headers.byteOffset,headers.byteLength).getUint32(12,true)+4;
  assert.equal(payload[start]&128,0);assert.deepEqual(Array.from(payload.subarray(start+1,start+4)),[31,73,119],'actual native payload contains the imported BGR pixel');
  assert.deepEqual([f.s.flag3e3a,f.s.flag3e3b,f.s.flag3e3c],[0,0,0]);assert.equal(f.s.flag137,1);
  assert.equal(f.files.diagnostics().openFiles,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('top-down and bottom-up imported BMPs produce identical Toy Case frames',async()=>{
 async function frames(topDown){
  const f=await caseFixture(1,topDown);
  assert.equal(f.api.apply(f.actor,f.paths.next),true);
  const strip=f.s.field3c24,groups=strip.field148.field84.slice(0,strip.field148.field88);
  assert.equal(strip.field14c,59); // 47 original frames and 12 fitted toolbar frames
  return groups.map(group=>Buffer.from(f.heap.bytes(group.field8)).toString('base64'));
 }
 const bottomUp=await frames(false);
 const topDown=await frames(true);
 assert.ok(bottomUp.every((pixels,i)=>topDown[i]===pixels)&&topDown.length===bottomUp.length,
  'all cropped sprite payloads must have identical rows in either BMP orientation');
});

test('native allocation exception unwinds apply scratch without changing the existing Case',async()=>{
 const f=await caseFixture(),before=f.heap.diagnostics(),error=Object.assign(Error('allocation failure'),{nativeCode:1});
 f.world.allocateNativePetConstruction=()=>{throw error;};
 assert.throws(()=>f.api.apply(f.actor,f.paths.next),e=>e===error);
 assert.equal(f.s.field3c24,f.strip);assert.equal(pathOf(f),f.paths.old);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('queued invalid import releases the actual Case reference before yielding its warning',async()=>{
 const f=await caseFixture(),queued=[],app=createNativeApplicationStorage(f.heap.registerStaticStorage(new Uint8Array(0x48))),head=f.s.field43b0;
 f.world.queueNativeApplicationTask=t=>queued.push(t);f.world.loadStringA=(_module,id,out,n)=>{assert.equal(id,0x20a4);assert.equal(n,512);out.set(Uint8Array.from('Invalid skin\0',c=>c.charCodeAt(0)));return 12;};
 assert.equal(createNativeApplicationMenuCommand(f.world).dispatch(app,null,20114,0),1);
 const task=claimNativeTaskContinuation(queued[0]);assert.equal(task.next().value.kind,'open-file');
 const warning=task.next(f.paths.invalid);assert.equal(warning.done,false);assert.equal(warning.value.kind,'message-box');assert.equal(warning.value.flags,0x30);
 assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.s.field3c24,f.strip);assert.equal(pathOf(f),f.paths.old);
 assert.deepEqual(task.next(1),{value:1,done:true});assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.files.diagnostics().openFiles,0);
});

test('native apply exception during picker resume retires its linked Case reference and both scratch frames',async()=>{
 const f=await caseFixture(),queued=[],app=createNativeApplicationStorage(f.heap.registerStaticStorage(new Uint8Array(0x48))),head=f.s.field43b0,error=Object.assign(Error('native allocation failure'),{nativeCode:1});
 f.world.queueNativeApplicationTask=t=>queued.push(t);createNativeApplicationMenuCommand(f.world).dispatch(app,null,20114,0);
 const task=claimNativeTaskContinuation(queued[0]);assert.equal(task.next().value.kind,'open-file');
 f.world.allocateNativePetConstruction=()=>{assert.notEqual(head.field4,head,'Case reference is live when apply starts');throw error;};
 assert.throws(()=>task.next(f.paths.next),e=>e===error);assert.equal(head.field4,head);assert.equal(head.field8,head);
 assert.equal(f.s.field3c24,f.strip);assert.equal(pathOf(f),f.paths.old);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Import Skinz command suspends for BMP selection and Cancel resumes without touching the Case',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),app=createNativeApplicationStorage(heap.registerStaticStorage(new Uint8Array(0x48))),queued=[];
 const world={getNativeApplicationCommandStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>({field38:'C:\\Petz'}),queueNativeApplicationTask:t=>queued.push(t)};
 assert.equal(createNativeApplicationMenuCommand(world).dispatch(app,null,20114,0),1);
 assert.equal(queued.length,1);assert.equal(heap.stackDiagnostics().frames,2);
 const task=claimNativeTaskContinuation(queued[0]),intent=task.next().value;
 assert.equal(intent.kind,'open-file');assert.equal(intent.filter,'24-bit BMP Files\0*.BMP\0\0');assert.equal(intent.initialDirectory,'C:\\Petz\\Skinz\\');assert.equal(intent.flags,0x1800);assert.equal(intent.maxFile,260);
 assert.deepEqual(task.next(null),{value:1,done:true});assert.equal(heap.stackDiagnostics().frames,0);
});
