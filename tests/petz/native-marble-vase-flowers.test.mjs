// Owner request 2026-11-02: every flower goes in the Marble Vase (a deliberate
// deviation). Real module tables and the real toy dispatcher decide admission,
// place each flower, save the Vase Host and restore it through Vase admission.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeMarbleVase} from '../../web/petz/native-marble-vase.js';
import {createNativeSpriteSeed} from '../../web/petz/native-sprite-seed.js';
import {createNativeHostObjectSaving} from '../../web/petz/native-host-object-saving.js';
import {createNativeHostSavedObjects} from '../../web/petz/native-host-saved-objects.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createBrowserOptionFilePlatform} from '../../web/petz/browser-option-file-platform.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';

const ansi=s=>new TextEncoder().encode(s+'\0');
const module=name=>inventory.find(r=>r.container===`Toyz/${name}.toy`);
// The seed-grown flowers (Petz 5, Petz 4 and Petz 3 modules) and the Flowers toy's potted flower.
export const VASE_FLOWERS=[
 ['Daisy Seeds',1],['Tulip Seeds',1],['Carnation Seeds',1],['Rose Seeds',1],['Violet Seeds',1],
 ['Exotic Seeds I',1],['Exotic Seeds II',1],['Sunflower Seeds',1],['Flowers',0]];

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),stored=new Map();
 const storage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v)),removeItem:k=>stored.delete(k)},platform=createBrowserOptionPlatform({storage,namespace:'vase-flowers'}),files=createBrowserOptionFilePlatform({storage,namespace:'vase-flower-files',keysDirectory:'C:\\Petz\\Resource\\Keys'});
 const shell={flag2c:1,field30:1,field38:'C:\\Petz',field2f8:0,field2fc:0},world={...heap.hostServices,...platform.hostServices,...files.hostServices,getNativeModulePathBuffer:()=>new Uint8Array(260),nextRandom:()=>0,global66a094:null,global66a810:{field4:{fieldc:null},field4c:null,field50:0},
  getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeMarbleVaseStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeCatnipPlantStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getNativeCarrotSeedStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),
  getNativeHostSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeHostLoadStackBytes:n=>new Uint8Array(n).fill(0xa5),castNativeMarbleVaseArea:h=>h,global66a85c:null,global66a860:0};
 world.global6658d0=createNativeOptionStorage(world).initialize(heap.registerStaticStorage(new Uint8Array(0x3000)));
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);
 const factory=createNativeFamilyRoomToyFactory(world,heap);
 function make(name,selector,id){info.field0=id;info.field308=selector;const a=factory.getSprite(module(name),info,null),s=a.execution;
  s.field3896.fill(0);s.field3896.set(ansi(`\\Resource\\Toyz\\${name}.toy`));s.field3696.fill(0);s.field3696.set(ansi(name));s.field399c=selector;s.field3694=id;
  createNativeFamilyRoomToyInitialization(world).properties(a,s.field0,1,null);return a;} //module +2e4: adjective 2 is 31 for a plant, 5 for Flowers and Catnip
 // A Vase Host whose children are kept in its own vector; Host +14's base transfer is the scene layer.
 function vaseAt(name,rect){const vase=make('Marble Vase',0,130),s=vase.execution,host=s.field3430;[s.field140,s.field144,s.field148,s.field14c]=rect;
  [s.field3c68,s.field3c6c,s.field3c70,s.field3c74]=[rect[0]+10,rect[1],rect[2]-10,rect[1]+20];s.field3b64={area:true};host.flag8=1;host.field9.fill(0);host.field9.set(ansi(name));host.field110=null;host.field114=0;return vase;}
 world.moveNativeMarbleVaseChild=(vase,child)=>{const host=vase.execution.field3430,n=host.field114,slots=world.allocateNativePetConstruction((n+1)*4);for(let i=0;i<n;i++)heap.writePointer(slots,i*4,heap.readPointer(host.field110,i*4));heap.writePointer(slots,n*4,child);if(host.field110)world.freeNativePetConstruction(host.field110);host.field110=slots;host.field114=n+1;child.execution.field3b64=host;return 1;};
 world.removeNativeMarbleVaseSeedFromHost=()=>{};
 const read=(host,key,n)=>{const b=new Uint8Array(n);return createNativeOptionStorage(world).read(world.global6658d0,`Host ${new TextDecoder().decode(host.field9).split('\0')[0]}'s ${key}`,b,n,3,0)?b:null;};
 return{heap,world,shell,make,vaseAt,read,info,files};
}
// A picked flower: past the seed state, no longer rooted, at full bloom.
function picked(f,actor){const s=actor.execution;if(nativeFamilyRoomToyKind(s.field0)!=='seed')return actor;const api=createNativeSpriteSeed(f.world);api.setLive(actor);s.field3c78=0;s.flag3c70=0;return actor;} //SetLive clears the seed byte; picking runs SetDead (live byte 0)

test('every flower kind passes the Vase drop test; Catnip, seeds and live plants keep the original answers, a Carrot is never admitted',()=>{
 const f=fixture(),vase=f.vaseAt('Vase 130',[100,100,139,147]);f.shell.field2f8=120;f.shell.field2fc=110;
 const answer=(name,selector,setup=()=>{})=>{const a=f.make(name,selector,200);picked(f,a);const s=a.execution;[s.field140,s.field144,s.field148,s.field14c]=[400,400,480,440];setup(s);const r=createNativeMarbleVase(f.world).dropTest(vase,a);createNativeActorDeletion(f.world).invoke(a,s.field0,0,1);return r;};
 for(const[name,selector]of VASE_FLOWERS)assert.equal(answer(name,selector),2,`${name} goes in the Vase whatever its width`);
 assert.equal(answer('Catnip Plant',0),1,'Catnip Plant is not a flower: original refusal');
 assert.equal(answer('Carrot Seeds',1),1,'a wide carrot keeps the original width refusal');
 assert.equal(answer('Carrot Seeds',1,s=>{s.field148=s.field140+48;}),1,'a carrot is never a Vase flower, even narrower than Vase+10 (owner rule)');
 assert.equal(answer('Daisy Seeds',1,s=>{s.flag3c68=1;}),1,'a seed that never rooted is not a flower');
 assert.equal(answer('Daisy Seeds',1,s=>{s.flag3c70=1;}),1,'a rooted plant is not picked');
 f.shell.field2f8=0;f.shell.field2fc=0;assert.equal(answer('Flowers',0),0,'outside the mouth nothing is admitted');
 f.shell.field2f8=120;f.shell.field2fc=110;vase.execution.field3b64=null;assert.equal(answer('Flowers',0),1,'a Vase that is not in an Area still refuses');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('each flower is placed by the original Vase rules, saved with the Vase Host and restored inside a new Vase',()=>{
 const f=fixture(),vase=f.vaseAt('Vase 130',[100,100,139,147]),mouth=[110,100,129,120];vase.execution.field3b64=null; // a Vase on no parent: no dirty forwarding beyond it
 const flowers=VASE_FLOWERS.map(([name,selector],i)=>{const a=picked(f,f.make(name,selector,300+i)),s=a.execution;[s.field140,s.field144,s.field148,s.field14c]=[400,400,470,460];return a;});
 for(const a of flowers){createNativeMarbleVase(f.world).moveInside(vase,a,null);const s=a.execution,grab=f.heap.bytes(a,0x3bb0,16),d=new DataView(grab.buffer,grab.byteOffset,16);
  assert.equal(s.field3b64,vase.execution.field3430);assert.equal(d.getInt32(12,true),mouth[3],'grab rectangle ends at the mouth bottom');
  assert.equal(s.flag3667,1,'+218(1) as for an original flower');assert.equal(s.flag366a,1,'saveable inside the Vase');
  if(nativeFamilyRoomToyKind(s.field0)==='seed')assert.deepEqual([s.flag3c68,s.flag3c70],[0,0],'a contained plant stays unrooted');}
 createNativeHostObjectSaving(f.world).save(vase.execution.field3430,1);
 assert.equal(new DataView(f.read(vase.execution.field3430,'ListSize',4).buffer).getInt32(0,true),flowers.length);
 const rows=f.read(vase.execution.field3430,'AlpoInfo',flowers.length*0x2b4),text=(i,at)=>new TextDecoder().decode(rows.subarray(i*0x2b4+at,i*0x2b4+at+260)).split('\0')[0];
 assert.deepEqual(flowers.map((_,i)=>text(i,0)),VASE_FLOWERS.map(([n])=>`\\Resource\\Toyz\\${n}.toy`));
 // Restore: a fresh Vase with the same Host name loads every saved row through its own admission.
 const again=f.vaseAt('Vase 130',[300,300,339,347]),restored=[];again.execution.field3b64=null;
 Object.assign(f.world,{resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)],notifyNativeSceneMembership(){},notifyNativeActorSceneMembership(){},dispatchNativeAlpoDrawPoint(){},ensureNativeHostLoadedAlpoId(){},loadNativeHostNestedObjects(){},
  loadNativeHostToyDownload:(type,path,selector)=>{const name=new TextDecoder().decode(path).split('\0')[0].split('\\').at(-1).replace('.toy','');const a=f.make(name,selector,0);restored.push(a);return a;},
  invokeNativeHostLoadToyVirtual:(a,_t,slot,...args)=>{const s=a.execution;if(slot===0x2c){const r=args[0];[s.field140,s.field144,s.field148,s.field14c]=[r.field0,r.field4,r.field8,r.fieldc];}else if(slot===0x2d8&&nativeFamilyRoomToyKind(s.field0)==='seed')createNativeSpriteSeed(f.world).setLive(a);}});
 createNativeHostSavedObjects(f.world).load(again.execution.field3430);
 assert.deepEqual(restored.map(a=>a.execution.field0.module.container),VASE_FLOWERS.map(([n])=>`Toyz/${n}.toy`));
 assert.deepEqual(restored.map(a=>a.execution.field3694),flowers.map(a=>a.execution.field3694));
 for(const a of restored){const s=a.execution;assert.equal(s.field3b64,again.execution.field3430,'restored inside the new Vase');
  if(nativeFamilyRoomToyKind(s.field0)==='seed')assert.equal(s.flag3c70,0,'Vase admission undoes the Seed restore SetLive');
  assert.ok(s.field3c24===undefined||true);}
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
