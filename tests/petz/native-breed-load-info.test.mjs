import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {gameFilesAvailable,python} from './game-files.mjs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeResourceLibrary,createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeBreedLoadInfo,nativeLoadInfoRows,copyNativeLoadInfoBytes} from '../../web/petz/native-breed-load-info.js';

const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
function stringBlock(name='Alley Cat',alternate=''){
  const strings=Array(16).fill('');strings[8]='AC';strings[9]=name;strings[12]=alternate;
  const out=new Uint8Array(strings.reduce((n,s)=>n+2+s.length*2,0)),data=new DataView(out.buffer);let offset=0;
  for(const s of strings){data.setUint16(offset,s.length,true);offset+=2;for(const c of s){data.setUint16(offset,c.charCodeAt(0),true);offset+=2;}}
  return out;
}
function descriptor(rows=[{id:100,flags:1,name:'Alley Cat'}]){
  const out=new Uint8Array(4+rows.length*72),data=new DataView(out.buffer);data.setInt32(0,rows.length,true);
  rows.forEach((row,index)=>{const base=4+index*72;out.set(new TextEncoder().encode(row.name+'\0'),base+32);data.setInt32(base+64,row.id,true);data.setInt32(base+68,row.flags,true);});return out;
}
function fixture(rows){
  const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size).fill(0xa5)}),module={},resources=new Map([[6,stringBlock()],[10,descriptor(rows)]]),error={code:0,previousCode:0,parameter:''};
  let leases=0;const diagnostics=[];
  const world={...heap.hostServices,getNativeLoadInfoStackBytes:size=>new Uint8Array(size).fill(0xa5),
    getShlGlobals:()=>null,updateInitGasGuage(){},getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic:(...args)=>diagnostics.push(args),
    findResource(owner,id,type){assert.equal(owner,module);assert.equal(id,type===6?63:1003);return resources.get(type)??null;},
    sizeofResource:(_owner,row)=>row.length,loadResource(_owner,row){leases++;return row;},lockResource:row=>row,freeResource(){leases--;}};
  const libraries=createNativeResourceLibrary(world);world.getRawMemoryLibrary=library=>libraries.clone(library);world.getRawMemoryLibraryHandles=library=>libraries.handles(library);
  const api=createNativeBreedLoadInfo(world,heap),library=createBorrowedNativeResourceLibrary([module]),vector={field0:null,field4:0,field8:0};
  return {heap,world,api,library,vector,resources,error,diagnostics,libraries,get leases(){return leases;},parse:(type=1,path='C:\\Catz\\Alley Cat.cat')=>api.parse(vector,type,path,library),dispose(){if(vector.field0)world.freeNativePetConstruction(vector.field0);assert.equal(leases,0);assert.equal(heap.diagnostics().allocatedBytes,0);}};
}

test('native descriptor load retains stack padding, source flags, names and exact vector layout',()=>{
  const f=fixture();assert.equal(f.parse(),true);assert.equal(f.vector.field4,1);assert.equal(f.vector.field8,1);
  const row=nativeLoadInfoRows(f.vector.field0)[0];assert.equal(row.field0,100);assert.equal(text(row.field2),'AC');assert.equal(text(row.field102),'Alley Cat');assert.equal(text(row.field330),'Alley Cat');
  assert.equal(row.field308,0);assert.equal(row.field30c,-1);assert.equal(row.field310,1);assert.equal(row.field314,1);assert.equal(row.field318,0x0acb0003);
  assert.deepEqual([...row.backing.subarray(0x306,0x308)],[0xa5,0xa5]);assert.equal(f.leases,0);
  assert.equal(f.parse(),false,'duplicate first ID does not append');f.dispose();
});

test('variants grow real storage, copy retained rows and update per-variant identity',()=>{
  const f=fixture([{id:100,flags:1,name:'first'},{id:101,flags:2,name:'Variant A'},{id:100,flags:4,name:'Variant B'}]);
  assert.equal(f.parse(),true);assert.equal(f.vector.field4,3);assert.equal(f.vector.field8,4);
  const rows=nativeLoadInfoRows(f.vector.field0);assert.deepEqual(rows.slice(0,3).map(row=>[row.field0,row.field308,row.field314,text(row.field330)]),[[100,0,1,'Alley Cat'],[101,1,2,'Variant A'],[100,2,4,'Variant B']]);
  assert.deepEqual([...rows[2].backing.subarray(0x306,0x308)],[0xa5,0xa5]);f.dispose();
});

test('native rejection branches retire raw locks and cloned library ownership',()=>{
  for(const kind of ['empty','size','name','flag','toy','clo','missing']){
    const f=fixture([{id:kind==='toy'?15000:100,flags:kind==='flag'?0:1,name:'first'}]);
    if(kind==='empty')f.resources.set(10,descriptor([]));if(kind==='size')f.resources.set(10,new Uint8Array(77));
    if(kind==='name')f.resources.set(6,stringBlock('Other'));if(kind==='flag')f.world.getShlGlobals=()=>({field30:0});
    if(kind==='missing')f.resources.delete(10);
    assert.equal(f.parse(2,`Alley Cat.${kind==='toy'?'toy':kind==='clo'?'clo':'cat'}`),false,kind);
    assert.equal(f.vector.field4,0);assert.equal(f.leases,0);f.dispose();
  }
});

test('allocation failure preserves published capacity and unwinds native temporary ownership',()=>{
  const f=fixture();const allocate=f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction=size=>size===0x430?null:allocate(size);
  assert.throws(()=>f.parse(),error=>error.nativeCode===1);assert.deepEqual(f.vector,{field0:null,field4:0,field8:1});
  assert.deepEqual(f.diagnostics.at(-1),[0x63ac58,0x640a98,0x16f,1]);assert.equal(f.error.parameter,'1072');f.dispose();
});

test('footprint LoadInfo writes three ANSI names in place around ID mapping',t=>{
  const f=fixture(),raw=f.world.allocateNativePetConstruction(0x430);
  const initial=f.api.construct(raw);
  initial.field330.fill(0xa5);
  const name='F\xffot',mapped=[];
  f.world.mapNativeLoadInfoId=id=>{
    mapped.push([id,text(initial.field2),text(initial.field102),initial.field330[0]]);
    return 4002;
  };
  const from=t.mock.method(Uint8Array,'from');
  const result=f.api.construct(raw,4000,name+'\0\u2603');
  assert.equal(from.mock.callCount(),0);
  assert.deepEqual(mapped,[[4000,name,name,0xa5]]);
  assert.equal(result.field0,4002);
  assert.deepEqual([...result.field330.subarray(0,6)],[70,255,111,116,0,0]);
  for(const [invalid,error] of [['A\u2603',/ANSI bytes/],['a'.repeat(256),/bounded native copy/]]){
    assert.throws(()=>f.api.variant(result,invalid,123,0),error);
    assert.equal(text(result.field2),name);
  }
  f.world.freeNativePetConstruction(raw);f.dispose();
});

test('native copy reads each DWORD at its actual store boundary',()=>{
  const bytes=Uint8Array.from({length:16},(_,i)=>i);copyNativeLoadInfoBytes(bytes.subarray(2),bytes,12);
  assert.deepEqual([...bytes],[0,1,0,1,2,3,2,3,6,7,6,7,10,11,14,15]);
});

test('later variant allocation failure retains the first published row and capacity mutation',()=>{
  const f=fixture([{id:100,flags:1,name:'first'},{id:101,flags:1,name:'second'}]),allocate=f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction=size=>size===0x860?null:allocate(size);
  assert.throws(()=>f.parse(),error=>error.nativeCode===1);assert.equal(f.vector.field4,1);assert.equal(f.vector.field8,2);
  assert.equal(nativeLoadInfoRows(f.vector.field0)[0].field0,100);assert.equal(f.leases,0);f.dispose();
});

test('DLL wrapper deletes its supplied owned library after parser return',()=>{
  const f=fixture(),owned=f.libraries.clone(f.library);assert.equal(f.api.getLoadInfo(f.vector,1,'Alley Cat.cat',owned),owned);f.dispose();
});

test('all 32 original breed descriptors execute from unchanged RT_STRING and RCDATA bytes',{skip:!gameFilesAvailable},()=>{
  const rows=JSON.parse(execFileSync(python,['-c',`import json,base64
from pathlib import PureWindowsPath
from server.petz.import_assets import load_project_assets
s=load_project_assets()
s.root.source.warm([path.as_posix() for _,path in s.breeds.values()])
print(json.dumps([dict(path=str(PureWindowsPath('C:/Petz/Resource',path.relative_to(s.resource_root))),strings=base64.b64encode(s.pe(path).get('6','63')).decode(),data=base64.b64encode(s.pe(path).get('10','1003')).decode()) for _,path in s.breeds.values()]))`],{encoding:'utf8'}));
  assert.equal(rows.length,32);
  for(const original of rows){
    const f=fixture();f.resources.set(6,new Uint8Array(Buffer.from(original.strings,'base64')));f.resources.set(10,new Uint8Array(Buffer.from(original.data,'base64')));
    assert.equal(f.parse(1,original.path),true,original.path);assert.equal(f.vector.field4,1);
    const row=nativeLoadInfoRows(f.vector.field0)[0],data=new DataView(f.resources.get(10).buffer);
    assert.equal(row.field0,data.getInt16(0x44,true));assert.equal(row.field314,data.getInt32(0x48,true));assert.equal(row.field308,0);assert.ok(text(row.field330).length);f.dispose();
  }
});
