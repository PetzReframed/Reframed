import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS,buildNativePet} from './native-built-pet-fixture.js';
import {saveBrowserNativePets} from '../../web/petz/browser-native-save-pets.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createNativePetSaveAll} from '../../web/petz/native-pet-save-all.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createBrowserCrtTime} from '../../web/shared/browser-system-time.js';

// Save pets with a male cat out in the world and a female cat still in the Case;
// the test adopts both through the port's code (native-built-pet-fixture.js). No
// saved pet file is read. The original's whole-roster save, SaveAdoptedPets
// 4da0f0, writes every non-dependent registry PetzInfo in registry order: the
// Case pet's file comes from the PetzInfo LoadAdoptedPets 4d93d0 read for it.
// The reference is 4da0f0 itself run straight afterwards, as Close game runs it.
// save(owners) is the Save pets implementation under test; local/save-pets/
// runs the same check against the earlier world-pets-only selection.
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// The test cat pair: the male cat out in the room, the female cat in the Case.
const BUILT_CAT=BUILT_PETS.maleCat,BUILT_QUEEN=BUILT_PETS.femaleCat;
export async function checkSavePets(context,save){
 let outcome=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,primaryPet:BUILT_CAT,companionPet:BUILT_QUEEN,
  beforeCompanionAdmission:async({world,heap,shell,petRegistry,filesystem})=>{
   const prior=shell.flag2c,frames=heap.stackDiagnostics().frames;
   try{
    // The Family Room fixture starts below Application initialization: its final 402570 active byte.
    shell.flag2c=1;assert.ok(shell.field30);
    world.getNativePetSavePreparationStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativePetHistorySnapshotStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n).fill(0xa5);
    world.localtime=createBrowserCrtTime(heap).localtime;world.global6587d0=0;
    world.resolveNativeShellPath479330=(relative,flags)=>{assert.equal(relative,'\\Adopted Petz\\');assert.equal(flags,0);return 'C:\\Petz5\\Adopted Petz\\';};world.createDirectoryA=()=>false;
    const registry=world.global66a810,actors=heap.pointerWords(registry.field4c).slice(0,registry.field50);
    const rows=petRegistry.descriptorRows().map((row,index)=>({name:text(row.field2),info:petRegistry.infoRows()[index].fieldc}));
    const live=name=>actors.some(a=>a&&a.execution.field3694>=3000&&a.execution.field3694<=3999&&a.execution.field4b64&&text(a.execution.field4b64.field5bbb4.field8)===name&&!(a.execution.field39a8&0x200));
    assert.deepEqual(rows.map(r=>r.name).sort(),[BUILT_QUEEN.name,BUILT_CAT.name].sort());assert.ok(live(BUILT_CAT.name),'the male cat is out');assert.ok(!live(BUILT_QUEEN.name),'the female cat is in the Case');
    assert.ok(rows.every(r=>r.info&&!heap.bytes(r.info,0x5bbb2,1)[0]),'both registry rows hold a non-dependent PetzInfo');
    const expected=rows.map(r=>r.name+'.pet');
    let failNext=false;const commits=[],dialogs=[];
    const store={loadFiles:async()=>[],commit:async({name,bytes,stat})=>{if(failNext){failNext=false;throw Object.assign(Error('quota'),{name:'QuotaExceededError'});}commits.push({name,bytes:bytes.slice()});return{id:String(commits.length),path:'C:\\Petz5\\Adopted Petz\\'+name,stat};}};
    const persistence=await createBrowserNativePetPersistence({store,filesystem});
    const resolveRetry=async intent=>{dialogs.push([intent.functionAddress,text(intent.args[1])]);return 2;};
    const owners={world,heap,actors,descriptorRows:()=>petRegistry.descriptorRows(),persistence,resolveRetry};
    // 1. Save pets: every registry pet, in registry order, one status count each.
    const result=await save(owners);
    assert.deepEqual(commits.map(c=>c.name),expected,'Save pets writes the Case pet too, in registry order');
    assert.equal(result.saved,2);assert.ok(!result.cancelled);assert.equal(heap.stackDiagnostics().frames,frames);
    // 2. Bytes: what 4da0f0 writes when Close game runs it on the same roster.
    const reference=[],all=createNativePetSaveAll(world).saveAll();let step=all.next();while(!step.done){assert.equal(step.value.kind,'write');reference.push({name:step.value.name+'.pet',bytes:step.value.bytes.slice()});step=all.next(true);}
    assert.deepEqual(reference.map(c=>c.name),expected);
    for(const [index,file] of reference.entries())assert.deepEqual(commits[index].bytes,file.bytes,file.name+' matches 4da0f0 byte for byte');
    // 3. The Case pet's file is its registry PetzInfo, readable by fresh native owners and the Editor.
    const dam=rows.find(r=>r.name===BUILT_QUEEN.name),bytes=commits.find(c=>c.name===BUILT_QUEEN.name+'.pet').bytes,before=heap.diagnostics();
    const fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
    assert.equal(createNativePetSaveDeserialization(reader).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,bytes.length);
    assert.equal(fresh.field48,dam.info.field48);assert.deepEqual(heap.bytes(fresh,0x5bc44,64),heap.bytes(dam.info,0x5bc44,64));assert.deepEqual(heap.bytes(fresh.field5bbb4,0x1c,16),heap.bytes(dam.info.field5bbb4,0x1c,16));
    createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);
    const editor=await import('../../../Petz5OnlineEditor/web/pet-save.js'),original=(await buildNativePet(BUILT_QUEEN,await buildNativePet(BUILT_CAT))).bytes;
    for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(editor.inspectPetHeader(bytes)[key],editor.inspectPetHeader(original)[key]);assert.equal(editor.inspectPetAppearance(bytes).payloadChecksumVerified,true);
    // 4. Retry dialog 401380: a declined retry continues to the next pet (4da0f0 ignores 4d9d20's result).
    commits.length=0;failNext=true;const retried=await save(owners);
    assert.deepEqual(dialogs,[[0x401380,expected[0].slice(0,-4)]]);assert.deepEqual(commits.map(c=>c.name),expected.slice(1),'the remaining pet is still saved');
    assert.equal(retried.saved,1);assert.ok(retried.cancelled);assert.equal(heap.stackDiagnostics().frames,frames);
    outcome={files:expected,bytes:reference.map(c=>c.bytes.length),caseFileUnchanged:bytes.length===original.length&&bytes.every((b,i)=>b===original[i])};
   }finally{shell.flag2c=prior;}
  },
  afterLiveTicks:async()=>({async commitNativeWrite(intent){assert.equal(intent.kind,'write');}})});
 return outcome;
}
const current=({world,persistence,resolveRetry})=>saveBrowserNativePets(world,persistence,{resolveRetry});
test('Save pets saves the Case pet with the live pet through SaveAdoptedPets 4da0f0',async context=>{const outcome=await checkSavePets(context,current);if(outcome)context.diagnostic(JSON.stringify(outcome));});
