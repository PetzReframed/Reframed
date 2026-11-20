import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseOptions,NATIVE_CASE_DEFAULT_TOYS} from '../../web/petz/native-case-options.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows,nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeCaseHostAdd} from '../../web/petz/native-case-host-add.js';
import {createNativeCaseDropTarget} from '../../web/petz/native-case-drop-target.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
// Real original-color factories and Case ownership routes; no removal virtual stub.
function setup(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0)}),registry=new Map(),shell={field278:0,flag2c4:0,flag2c:0,flag2d:1,field2f8:0,field2fc:0};
 const world={...heap.hostServices,nextRandom:()=>0,mapNativeLoadInfoId:n=>n,getNativeCaseOptionsStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>shell,
  loadNativeCaseFilmstripDownload:(type,path,selector)=>({selector}),castNativeCaseFilmstripDownload:value=>value,global66a094:null,global66a810:{field4c:null,field50:0},
  regOpenKeyExA:(a,b,c,d,h)=>{h.field0='settings';return 0;},regCloseKey:()=>0,regCreateKeyExA:(a,b,c,d,e,f,g,h)=>{h.field0='settings';return 0;},
  regSetValueExA:(h,name,z,type,bytes,size)=>{registry.set(name,bytes.slice(0,size));return 0;},
  regQueryValueExA:(h,name,z,t,out,count)=>{const v=registry.get(name);if(!v)return 2;out.set(v.subarray(0,Math.min(v.length,out.length)));return 0;}};
 for(const name of['Balloon','XmasBox','XmasDecoration','EasterEgg','EasterBasket'])world[`getNative${name}StackBytes`]=(_a,n)=>new Uint8Array(n);
 const caseActor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 world.global6658d0=world.allocateNativePetConstruction(0x3000);createNativeOptionStorage(world).initialize(world.global6658d0);
 world.global66a348=world.allocateNativePetConstruction(7*0x430);world.global66a34c=7;const ctor=createNativeBreedLoadInfo(world),rows=nativeLoadInfoRows(world.global66a348);
 for(let i=0;i<7;i++){const row=ctor.construct(rows[i],100+i);row.field314=2;row.field308=i;row.field202.set([...NATIVE_CASE_DEFAULT_TOYS[0][i]].map(c=>c.charCodeAt(0)));}
 const bytes=new Uint8Array(24),d=new DataView(bytes.buffer);d.setUint16(10,200,true);d.setUint16(8,100,true);
 caseActor.execution.field3c24={fieldc:1,field112:0,field148:{field88:1,field84:[{field10:'ToyzA',field14:0,field1c:1,field18:bytes}]}};
 createNativeCaseOptions(world).load(caseActor);world.writeNativeShellOption477ab0=(store,name,source,size)=>{registry.set(name,(source instanceof Uint8Array?source:heap.bytes(source)).slice(0,size));return 1;};
 const factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430)),made=[];
 // +39a8 is the LoadInfo flags word; the dispensed parts carry flags 1, without bit 1.
 const make=(name,selector,id,flags)=>{heap.bytes(info).fill(0);info.field308=selector;info.field0=id;const a=factory.getSprite(inventory.find(x=>x.container===`Toyz/${name}.toy`),info,null);a.execution.field39a8=flags;a.execution.field3694=id;a.execution.field3b64=null;made.push(a);return a;};
 const area={field0:'area',flag8:0,field110:null,field114:0,flag109:0,field10c:3};world.global66a820=area;world.global66ab54=caseActor;
 world.castNativeHost=(_a,h,type)=>h===area&&type==='Area'?h:null;
 const close=()=>{for(const a of made)if(!a.execution.flag1c8){a.execution.field3b64=null;createNativeActorDeletion(world).invoke(a,a.execution.field0,0,1);}world.freeNativePetConstruction(info);};
 return{heap,world,shell,caseActor,registry,make,area,close,add:createNativeCaseHostAdd(world),drop:createNativeCaseDropTarget(world)};
}
function place(f,item){const c=f.caseActor.execution,s=item.execution;[c.field140,c.field144,c.field148,c.field14c]=[100,500,300,700];[c.field3de8,c.field3dec,c.field3df0,c.field3df4]=[120,520,280,680];[s.field140,s.field144,s.field148,s.field14c]=[180,580,220,620];s.field3b64=f.area;}

for(const [color,id] of [['Red',10100],['Green',10101],['Blue',10102]])test(`${color} loose balloon enters Case via actual removal, attached balloon stays out`,()=>{
 const f=setup(),a=f.make(color+' Balloon',0,id,1),s=a.execution,c=f.caseActor.execution;
 assert.equal(nativeFamilyRoomToyKind(s.field0),'balloon');assert.equal(s.flag365d,0);assert.equal(s.flag366a,0);place(f,a);
 const rows=c.field3dcc,settings=[...f.registry];
 f.heap.writePointer(a,0x3c70,{});
 assert.notEqual(f.drop.accept(f.caseActor,a),2,'attached pump balloon is not loose');assert.equal(f.add.add(c.field3430,a,0),0);assert.equal(s.flag1c8,0);
 f.heap.writePointer(a,0x3c70,null);s.field3b64={};assert.notEqual(f.drop.accept(f.caseActor,a),2);assert.equal(f.add.add(c.field3430,a,0),0);
 s.field3b64=f.area;assert.equal(f.drop.accept(f.caseActor,a),2,'loose balloon accepts drag over Case');
 assert.equal(f.add.add(c.field3430,a,0),1);assert.equal(s.flag1c8,1,'actual Alpo removal marks actor');
 assert.equal(c.field3dcc,rows,'no unavailable Away icon is added');assert.deepEqual([...f.registry],settings);assert.equal(f.heap.stackDiagnostics().frames,0);f.close();
});
