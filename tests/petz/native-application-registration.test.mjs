import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeShellStorage,createNativeShellOptionsStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeOptionStorage} from '../../web/petz/native-option-storage.js';
import {createBrowserOptionPlatform} from '../../web/petz/browser-option-platform.js';
import {createNativePetIdentityInfo} from '../../web/petz/native-pet-identity-info.js';
import {initializeNativeApplicationRegistrationGlobals,createNativeApplicationRegistration,NATIVE_REGISTRATION_DIALOG} from '../../web/petz/native-application-registration.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),records=new Map(),platform=createBrowserOptionPlatform({storage:{getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)},namespace:'registration-test'}),world={...heap.hostServices,...platform.hostServices};
 const alloc=n=>heap.registerStaticStorage(new Uint8Array(n)),shell=createNativeShellStorage(alloc(0x764)),options=createNativeShellOptionsStorage(alloc(0x18c));
 world.global6658d0=createNativeOptionStorage(world).initialize(alloc(0x3000));initializeNativeApplicationRegistrationGlobals(world,heap);
 Object.assign(world,{getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>options,getNativeApplicationRegistrationStackBytes:n=>new Uint8Array(n).fill(0xa5),isdigit:n=>Number(n>=48&&n<=57),global66aa04:0,global66aa10:null});
 shell.field30=1;shell.field278=2;shell.field518={module:true};shell.field540={window:true};shell.field240.set(ansi('Alex'));
 return{heap,world,shell,options,platform,records,alloc,api:createNativeApplicationRegistration(world)};
}
test('complete original startup validates both EXE values through real client option writes and reads',()=>{
 const f=fixture(),seen=[],query=f.world.regQueryValueExA;
 f.world.regQueryValueExA=(...args)=>{seen.push(args[1]);return query(...args);};
 f.world.global6587ec=7;f.world.global6587ed=8;
 assert.equal(f.api.initialize(),true);assert.deepEqual(seen,['Serial Number Dogz','Serial Number Catz']);
 assert.equal(text(f.world.global658f50),'325420255979');assert.equal(f.shell.field550,0);assert.equal(f.options.field34,0);
 assert.equal(f.world.global6587ec,0);assert.equal(f.world.global6587ed,0);assert.equal(f.world.global668ba8,0);
 assert.deepEqual([...new Int32Array(f.world.global668b48.buffer,f.world.global668b48.byteOffset,12)],[3,2,5,4,2,0,2,5,5,9,7,9]);
 assert.equal(f.platform.diagnostics().openKeys,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('species gates only select their own validation while writes always precede every startup guard',()=>{
 for(const species of[0,1,2]){
  const f=fixture(),reads=[],query=f.world.regQueryValueExA;f.shell.field278=species;f.world.regQueryValueExA=(...a)=>{reads.push(a[1]);return query(...a);};f.api.initialize();
  assert.deepEqual(reads,species===0?['Serial Number Catz']:species===1?['Serial Number Dogz']:['Serial Number Dogz','Serial Number Catz']);
 }
 for(const guard of['flag2b','field30','field550']){
  const f=fixture();f.shell[guard]=guard==='field30'?0:1;f.world.global6587ec=9;f.world.regQueryValueExA=()=>{assert.fail('guard must precede option read');};
  assert.equal(f.api.initialize(),true);assert.equal(f.world.global6587ec,9);assert.equal(text(f.world.global658f50),'325420255979');
  const row=JSON.parse([...f.records.values()][0]);assert.equal(row.values.length,2);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('serial validator preserves original species predicates, cached digits and short-input prefix',()=>{
 const f=fixture();assert.equal(f.api.validate(ansi('214618779589'),1),true);assert.equal(f.api.validate(ansi('214618779589'),0),false);
 assert.equal(f.api.validate(ansi('325420255979'),0),true);assert.equal(f.api.validate(ansi('325420255979'),1),false);
 const before=f.world.global668b48.slice();assert.equal(f.api.validate(ansi('short'),0),false);assert.deepEqual(f.world.global668b48,before);
 f.world.global668ba8=1;f.world.isdigit=()=>{assert.fail('cached path must not classify input');};assert.equal(f.api.validate(null,0),true);assert.deepEqual(f.world.global668b48,before);
 f.world.global668ba8=0;f.world.isdigit=n=>Number(n>=48&&n<=57);
 for(const input of['111111111111','000000000000','aaaaaaaaaaaa','014618779589','214618779580'])assert.equal(f.api.validate(ansi(input),1),false);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('isdigit is captured once, gets signed ANSI bytes and reloads input after each callback',()=>{
 const f=fixture(),input=ansi('214618779589'),seen=[];input[0]=255;
 f.world.isdigit=n=>{seen.push(n);if(seen.length===1){input[0]=50;f.world.isdigit=()=>{assert.fail('must keep imported function capture');};}return 1;};
 assert.equal(f.api.validate(input,1),true);assert.equal(seen[0],-1);assert.equal(seen.length,12);assert.equal(new DataView(f.world.global668b48.buffer).getInt32(0,true),2);
});
function pets(f,names){
 const identity=createNativePetIdentityInfo(f.world),rows=f.alloc(names.length*16),pets=names.map((name,i)=>{
  const pet=f.alloc(0x5bbc0),label=identity.constructText(f.alloc(12)),ancestry=identity.constructAncestry(f.alloc(0x34));
  if(name)identity.adoptText(label,name);identity.setAncestryAdopter(ancestry,'Previous');
  f.heap.writePointer(pet,0x5bbb8,label);f.heap.writePointer(pet,0x5bbb4,ancestry);f.heap.writePointer(rows,i*16+12,pet);return{pet,label,ancestry};
 });f.world.global66aa10=rows;f.world.global66aa04=names.length;return pets;
}
function invalidRead(f){const query=f.world.regQueryValueExA;f.world.regQueryValueExA=(...a)=>a[1].startsWith('Serial Number')?2:query(...a);}
test('successful dialog writes username and updates only empty or original-default adopter names using real owned strings',()=>{
 const f=fixture(),entries=pets(f,['','Nobody','Other']),dialogs=[];f.shell.field278=1;invalidRead(f);
 f.world.dialogBoxParamA=(...a)=>{dialogs.push(a);f.world.global658f50.set(ansi('214618779589'));return 1;};
 f.world.loadNativeShellString441950=(module,id,buffer,size)=>{assert.equal(module,f.shell.field518);assert.equal(id,0x1c02);assert.equal(size,50);buffer.set(ansi('Nobody'));return 6;};
 assert.equal(f.api.initialize(),true);assert.deepEqual(dialogs,[[f.shell.field518,130,f.shell.field540,NATIVE_REGISTRATION_DIALOG,1]]);
 assert.deepEqual(entries.map(p=>text(p.label.field4)),['Alex','Alex','Other']);assert.deepEqual(entries.map(p=>text(p.ancestry.field10)),['Alex','Alex','Previous']);
 assert.notEqual(entries[0].label.field4,entries[0].ancestry.field10);assert.equal(f.options.field34,1);assert.equal(f.shell.field550,0);
 const username=JSON.parse([...f.records.values()][0]).values.find(v=>v.name==='LAST USER NAME ENTERED');assert.equal(username.type,1);assert.deepEqual(username.bytes,[65,108,101,120,0]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('dialog cancellation preserves the original incremented guard and skips remaining species',()=>{
 for(const species of[0,1,2])for(const result of[0,2,-1]){
  const f=fixture(),calls=[];invalidRead(f);f.shell.field278=species;f.world.dialogBoxParamA=(...a)=>{calls.push(a);return result;};
  assert.equal(f.api.initialize(),false);assert.equal(f.shell.field550,1);assert.equal(f.options.field34,1);assert.equal(calls.length,1);assert.equal(calls[0][1],species===0?131:130);assert.equal(calls[0][4],species===0?0:1);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('adopter update reloads PetzInfo backing after text allocation and stops at live registry count',()=>{
 const f=fixture(),entries=pets(f,['','']),originalRows=f.world.global66aa10,replacement=f.alloc(16);f.heap.writePointer(replacement,12,entries[1].pet);f.shell.field278=1;invalidRead(f);
 f.world.dialogBoxParamA=()=>1;f.world.loadNativeShellString441950=(_m,_id,b)=>{b.set(ansi('Nobody'));};
 const allocate=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>{f.world.global66aa10=replacement;f.world.global66aa04=1;return allocate(n);};
 assert.equal(f.api.initialize(),true);assert.notEqual(f.world.global66aa10,originalRows);assert.equal(text(entries[0].label.field4),'Alex');assert.equal(entries[1].label.field4,null);assert.equal(text(entries[0].ancestry.field10),'Previous');assert.equal(text(entries[1].ancestry.field10),'Alex');
});
test('native exceptions retire automatic frames while missing host services retain the reached prefix',()=>{
 const native=fixture(),error=Object.assign(Error('registry'),{nativeCode:9});native.world.regCreateKeyExA=()=>{throw error;};assert.throws(()=>native.api.initialize(),e=>e===error);assert.equal(native.heap.stackDiagnostics().frames,0);assert.equal(text(native.world.global658f50),'214618779589');
 const host=fixture();delete host.world.isdigit;assert.throws(()=>host.api.initialize(),/requires isdigit/);assert.equal(host.shell.field550,1);assert.equal(host.heap.stackDiagnostics().frames,2);assert.equal(host.platform.diagnostics().openKeys,0);
});
