import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeAdoptionDoor} from '../../web/petz/native-adoption-door.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null},module=NATIVE_TOY_RESOURCE_INVENTORY[1],actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3cdc),'yarn',module);return{world,actor,api:createNativeToySceneMembership(world)};}
test('film refresh projects canonical Case and Door parent owners before RTTI',()=>{
 for(const door of[false,true]){const f=fixture(),parent=door?createNativeAdoptionDoor(f.world).construct(f.world.allocateNativePetConstruction(0x3ca4)):createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc)),s=f.actor.execution;let casts=0;
 s.field3b64=parent.execution.field3430;s.flag3690=1;s.field3c24={};f.world.stepNativeToyFilmstrip435da0=()=>1;
 f.world.invokeNativeToySceneVirtual=(_a,_t,slot)=>{if(slot===0x28)return{field0:0,field4:0,field8:1,fieldc:1};};
 f.world.castNativeHost=(owner,host,type)=>{assert.equal(owner,parent);assert.equal(host,parent.execution.field3430);assert.equal(type,'AlpoSprite');casts++;return parent;};
 f.api.refresh(f.actor);assert.equal(casts,2);
 }
});
test('constructed ToySprite empty held reference and disabled film flag take actual Added branches',()=>{const f=fixture();f.actor.execution.flag3666=0;f.api.added(f.actor,{field10c:0});f.actor.execution.flag3666=1;f.actor.execution.field3c24=null;f.api.added(f.actor,{field10c:0});});
test('film refresh requires both native property sentinels and non-Crib host mode',()=>{const f=fixture(),s=f.actor.execution,calls=[];s.field3c24={};s.flag3666=1;s.field3ad4=-1;s.field3ad8=-1;f.world.invokeNativeToySceneVirtual=(actor,table,slot)=>calls.push([actor,table,slot]);f.api.added(f.actor,{field10c:3});assert.equal(calls.length,0);f.api.added(f.actor,{field10c:0});assert.deepEqual(calls,[[f.actor,s.field0,0x1f8]]);s.field3ad4=1;f.api.added(f.actor,{field10c:0});assert.equal(calls.length,1);});
test('nonempty held reference requires original Case lookup and override mutations are reloaded',()=>{const f=fixture(),s=f.actor.execution;s.field3c3c.fieldc={};assert.throws(()=>f.api.added(f.actor,{}),/global66ab54/);let base=0;f.world.invokeNativeToyAlpoAdded=()=>{base++;s.field3c24=null;};f.api.added(f.actor,{});assert.equal(base,1);});

test('Yarn removal clears its ten native pairs only after successful base removal',()=>{const f=fixture(),s=f.actor.execution;for(let i=0;i<20;i++)s[`field${(0x3c74+i*4).toString(16)}`]=i+1;s.field3c70=44;s.field3ccc=55;s.flag3666=0;f.api.removedBall(f.actor,{},0,0);for(let i=0;i<20;i++)assert.equal(s[`field${(0x3c74+i*4).toString(16)}`],0);assert.equal(s.field3c70,44);assert.equal(s.field3ccc,55);s.field3c74=19;s.field3c2c.fieldc={};assert.throws(()=>f.api.removedBall(f.actor,{},0,0),/global66ab54/);assert.equal(s.field3c74,19);});

test('Toy removal reloads Filmstrip and virtual table around playback callbacks',()=>{const f=fixture(),s=f.actor.execution,firstFilm={},secondFilm={},holder={},newTable={},calls=[];s.flag3666=1;s.field3c24=firstFilm;s.field3ad4=-1;s.field3ad8=-1;f.world.global66a338=holder;f.world.invokeNativeToySceneVirtual=(_actor,table,slot)=>{calls.push([table,slot]);return slot===0x21c?holder:undefined;};f.world.resetNativeToyFilmstrip435b00=(film,value)=>{assert.equal(film,firstFilm);assert.equal(value,0);s.field3c24=secondFilm;};f.world.selectNativeToyFilmstrip4351a0=(film,name)=>{assert.equal(film,secondFilm);assert.equal(name,'GrabbedA');s.field0=newTable;};f.api.removed(f.actor,{},0,0);assert.deepEqual(calls.slice(-2),[[newTable,0x21c],[newTable,0x1a0]]);});

test('Toy removal resting branch preserves explicit supplied sequence and never queries cursor',()=>{const f=fixture(),s=f.actor.execution,sequence=new Uint8Array([82,0]);s.flag3666=1;s.field3c24={};s.field3ad4=-1;s.field3ad8=-1;f.world.invokeNativeToySceneVirtual=(_actor,_table,slot)=>{assert.equal(slot,0x21c);return null;};let selected;f.world.resetNativeToyFilmstrip435b00=()=>{};f.world.selectNativeToyFilmstrip4351a0=(_film,name)=>{selected=name;};f.api.removed(f.actor,{},0,sequence);assert.equal(selected,sequence);});

test('canonical toy holder getter reads the real embedded reference and resting sequence',()=>{const f=fixture(),s=f.actor.execution;s.flag3666=1;s.field3c24={};s.field3ad4=-1;s.field3ad8=-1;let name;f.world.resetNativeToyFilmstrip435b00=()=>{};f.world.selectNativeToyFilmstrip4351a0=(_film,value)=>{name=value;};assert.equal(s.field3c2c.fieldc,null);f.api.removed(f.actor,{},0,0);assert.equal(name,'RestingA');});

test('refresh captures bounds even when clean and clears dirty before stepping live Filmstrip',()=>{const f=fixture(),s=f.actor.execution,calls=[],rect={field0:1,field4:2,field8:3,fieldc:4};s.flag3690=0;f.world.invokeNativeToySceneVirtual=(_a,_t,slot,...args)=>{calls.push([slot,...args]);if(slot===0x28)return rect;};f.api.refresh(f.actor);assert.deepEqual(calls,[[0x28]]);s.flag3690=1;const film={};s.field3c24=film;f.world.stepNativeToyFilmstrip435da0=(value,out)=>{assert.equal(s.flag3690,0);assert.equal(value,film);assert.deepEqual(out,rect);return 0;};f.api.refresh(f.actor);assert.deepEqual(calls.slice(-2),[[0x28],[0x1ac,0]]);});

test('refresh publishes stepped bounds then recasts live parent before dirty callback',()=>{const f=fixture(),s=f.actor.execution,parent={execution:{field0:{}}},one={},two={},calls=[];s.flag3690=1;s.field3c24={};s.field3b64=one;f.world.invokeNativeToySceneVirtual=(owner,table,slot,...args)=>{calls.push([owner,slot,...args]);if(slot===0x28)return{field0:1,field4:2,field8:3,fieldc:4};if(slot===0x2c)assert.equal(args[0].field8,90);};f.world.stepNativeToyFilmstrip435da0=(_film,rect)=>{rect.field8=90;return 1;};let casts=0;f.world.castNativeHost=(_actor,host,type)=>{assert.equal(type,'AlpoSprite');assert.equal(host,casts===0?one:two);s.field3b64=two;casts++;return parent;};f.api.refresh(f.actor);assert.equal(casts,2);assert.deepEqual(calls.slice(-2),[[parent,0x1ac,1],[f.actor,0x1ac,0]]);});


test('Alpo scene notifications retire original Case reference before reloading holder and broadcasting',()=>{
 for(const added of[false,true]){
  const f=fixture(),s=f.actor.execution,scene={},old={},fresh={},calls=[];s.field3c24=null;
  const key=added?'field3c48':'field3c38';s[key]=old;
  const previous={},next={},ref={fieldc:{execution:{field3430:scene}},field4:next,field8:previous};previous.field4=ref;next.field8=ref;
  f.world.getPetStartupCaseReference=()=>{s[key]=fresh;return ref;};
  f.world.notifyNativeToySceneEvent=(id,toy,holder,last)=>{assert.equal(next.field8,previous);assert.equal(previous.field4,next);calls.push([id,toy===f.actor,holder===fresh,last]);};
  f.api[added?'added':'removed'](f.actor,scene,0,0);
  assert.deepEqual(calls,[[added?1:0,true,true,0]]);
 }
});

test('Alpo scene notification excludes other Areas but still retires the temporary Case link',()=>{
 const f=fixture(),s=f.actor.execution;s.field3c38={};s.field3c24=null;let queries=0;
 const ref={fieldc:{execution:{field3430:{}}}},next={},previous={};Object.assign(ref,{field4:next,field8:previous});
 f.world.getPetStartupCaseReference=()=>{queries++;return ref;};f.world.notifyNativeToySceneEvent=()=>assert.fail('Other Area must not broadcast Case event');
 f.api.removed(f.actor,{},0,0);assert.equal(queries,1);assert.equal(next.field8,previous);assert.equal(previous.field4,next);
 s.field3c38=null;f.api.removed(f.actor,{},0,0);assert.equal(queries,1);
});
test('refresh treats canonical Area parent as negative Alpo RTTI and preserves its own geometry update',async()=>{const {NATIVE_AREA_TABLES}=await import('../../web/petz/native-area-construction.js');const f=fixture(),s=f.actor.execution,calls=[];s.flag3690=1;s.field3c24={};s.field3b64={field0:NATIVE_AREA_TABLES.crib};f.world.invokeNativeToySceneVirtual=(a,_t,slot,...args)=>{calls.push([a,slot,...args]);if(slot===0x28)return{field0:1,field4:2,field8:3,fieldc:4};};f.world.stepNativeToyFilmstrip435da0=()=>1;f.api.refresh(f.actor);assert.deepEqual(calls.map(row=>row[1]),[0x28,0x2c,0x1ac]);assert.equal(calls[2][2],0);s.flag3690=1;s.field3b64={field0:{...NATIVE_AREA_TABLES.crib}};assert.throws(()=>f.api.refresh(f.actor),/castNativeHost/);});
import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
test('film refresh of a toy carried by an actual Mouse reaches MouseSprite FixRects 4ad580 RET4',()=>{
 const f=fixture(),mouse=createNativeMouseSpriteConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3dd4)),before=JSON.stringify([mouse.execution.field140,mouse.execution.field144,mouse.execution.field148,mouse.execution.field14c]);
 assert.equal(f.api.invokeGeometry(mouse,NATIVE_MOUSE_SPRITE_TABLES.root,0x1ac,1),undefined);
 assert.equal(JSON.stringify([mouse.execution.field140,mouse.execution.field144,mouse.execution.field148,mouse.execution.field14c]),before);
 assert.throws(()=>f.api.invokeGeometry(mouse,{...NATIVE_MOUSE_SPRITE_TABLES.root},0x1ac,1),/invokeNativeToySceneVirtual/);
});
