import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {registerNativeScenePropTables,registerNativeScenePropModule} from './native-kitchen-prop-tables.js';
import {nativeSnowScenePropView} from './native-snow-scene-props.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {hasNativeParticleChecks} from './native-weather-dormancy.js';

const snowQueryServices=new WeakMap();
function queryServicesFor(world){
 if(!world||(typeof world!=='object'&&typeof world!=='function'))return{output:createNativeWorldFrameOutput(world),query:createNativeSceneCandidateQuery(world)};
 let services=snowQueryServices.get(world);
 if(services===undefined){services={output:createNativeWorldFrameOutput(world),query:createNativeSceneCandidateQuery(world)};snowQueryServices.set(world,services);}
 return services;
}

// EXE Sprite_Snow4f0000 is the invisible ground for dragging Snowballz out
// of the snow. SnowMaker and SnowFlake supply precipitation separately.
const t=address=>Object.freeze({address});
export const NATIVE_SNOW_SPRITE_TABLES=Object.freeze({root:t(0x5bc5a8),host:t(0x5bc574),member:t(0x5bc564),head:t(0x5bc554),vb:Object.freeze({address:0x5bc88c,field0:-0x130,field4:0x3b38}),hostVb:Object.freeze({address:0x5bc884,field0:-4,field4:0x834})});
registerNativeScenePropTables('snowground',NATIVE_SNOW_SPRITE_TABLES.root,NATIVE_SNOW_SPRITE_TABLES.host);
export const nativeSnowSpriteView=nativeSnowScenePropView; //identical3c74 owner/byte3c60/head3c68 layout
export function createNativeSnowSprite(world){
 const nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Snow ground requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Snow ground requires synchronous ${n}.`);return r;};
 const use=(n,defaultBody,...args)=>world[n]===undefined?defaultBody(...args):call(n,...args),shell=()=>call('getShlGlobals'),links=createNativeReferenceLink(world);
 function automatic(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSnowSpriteStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native Snow ground requires exact automatic bytes.');const raw=heap.registerStackStorage(bytes);try{const r=body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function install(actor){const s=actor.execution,t=NATIVE_SNOW_SPRITE_TABLES;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+(s.field130.field4+0x130).toString(16)].field0=t.head;}
 function construct(raw,virtualBase=1){const actor=nativeSnowSpriteView(raw),s=actor.execution,t=NATIVE_SNOW_SPRITE_TABLES;let head;if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head=s.field3c68;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(e){if(Number.isInteger(e?.nativeCode)&&head)createNativeReferenceHeadDestruction(world).destroy(head);throw e;}
  install(actor);for(const at of[0x3665,0x3667,0x3668,0x3669,0x366a,0x3c60])s['flag'+at.toString(16)]=0;return actor;
 }
 //4efbc0..4efc3f: no Filmstrip; InitAlpo, fixed ground bounds, AddAlpo only.
 function initialize(actor,id){actor=nativeSnowSpriteView(actor);return automatic(actor,0x448,(heap,raw,views)=>{const s=actor.execution,captured=s.field0,info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x18,0x430),id,'Snow');invoke(actor,captured,0x1f4,info,4);
  const table=s.field0;s.field3b6c=-60000;s.flag3b78=1;const bounds=views.record(8,16);bounds.field0=0;bounds.field4=300;bounds.field8=1024;bounds.fieldc=768;invoke(actor,table,0x2c,bounds);use('registerNativeSnowGround',a=>createNativePetUtilitySprites(a,world).register(a),actor);
 });}
 function allocate(heap,n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){heap.bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Snow ground allocation failed.'),{nativeCode:e.code});}
 //4efee0..4efffb: borrowed flags8 query, actual Match lifetime, stop at30
 //adjective2==51. Count and backing are reread after each property call.
 function canCreate(actor){return automatic(actor,0x2c,(heap,raw,views)=>{for(const at of[0x10,0x1c,0x20,0x24])views.pointers.add(at);const vector=views.record(0x10,12),predicate=views.record(0x1c,16),services=queryServicesFor(world),output=services.output;vector.field0=null;vector.field4=0;vector.field8=0;let stage=-1;
  try{vector.field0=allocate(heap,0);stage=0;output.constructPredicate(predicate,0);stage=1;
   const dormancy=world.nativeWeatherDormancy;
   const skip=dormancy?.enabled&&hasNativeParticleChecks(world)&&world.invokeNativeSnowSpriteVirtual===undefined&&
    world.isNativeSceneActorUnavailable===undefined&&world.invokeNativePetCandidateActorVirtual===undefined&&
    world.invokeNativeWorldScenePredicate===undefined?dormancy.collisionless:null;
   use('queryNativeSnowGroundCandidates',(scene,v,p,flags)=>services.query.query(scene,v,p,flags,skip,false,output.invokePredicate),world.global66a820,vector,predicate,8);stage=0;output.destroyPredicate(predicate);
   let found=0;for(let i=0;i<vector.field4&&found<30;i++){const candidate=heap.readPointer(vector.field0,i*4);if(invoke(candidate,candidate.execution.field0,0x18c,2)===51)found++;}const result=found<30;stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)output.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}throw e;}
 });}
 //4efd10..4efed3: latch a press, then require >20 pixels from previous
 //mouse coordinates. The new latch is written AFTER calculating the result.
 function dragged(actor){return automatic(actor,16,()=>{const s=actor.execution;let latched=false;if(s.flag3c60&&!shell().flag2da)s.flag3c60=0;
  if(nil(invoke(actor,s.field0,0x21c))&&nil(world.global66a094)&&nil(world.global66a0a4)&&shell().flag2da&&!shell().flag2db&&canCreate(actor)){
   const mouse=shell(),rect=invoke(actor,s.field0,0x28),x=mouse.field2f8;if(x>=rect.field0&&x<rect.field8){const y=mouse.field2fc;if(y>=rect.field4&&y<rect.fieldc){const parent=s.field3b64;if(!nil(parent)&&!nil(castNativeStartupArea(parent,world))&&nativeRuntimeMemoryFor(actor).token(actor)!==nativeRuntimeMemoryFor(actor).token(world.global66a0a4))links.assign(world.global66a098,actor);latched=true;}}
  }
  let result=false;if(s.flag3c60){const current=shell(),previous=shell(),dx=(previous.field300-current.field2f8)|0,dy=(previous.field304-current.field2fc)|0;result=Math.sqrt(dx*dx+dy*dy)>20;}
  if(latched)s.flag3c60=1;return result;
 });}
 //4efc40..4efd04: inherited clicks, both caps/gates, then actual DLLNew.
 function runClicks(actor,runAlpo){actor=nativeSnowSpriteView(actor);return automatic(actor,16,(heap,raw,views)=>{runAlpo(actor);if(!canCreate(actor)||!dragged(actor))return;actor.execution.flag3c60=0;call('setNativeAlpoInputCursor',world.global663238,5);const mouse=shell(),path=Uint8Array.from([...String.raw`\Resource\Toyz\Snowballz.toy`].map(c=>c.charCodeAt(0)).concat(0));
  const downloaded=use('loadNativeSnowGroundToy',(type,p,selector)=>createNativeDownloadLoading(world,heap).load(type,p,selector),2,path,0),toy=world.castNativeHostToyDownload===undefined&&(nil(downloaded)||nativeAdoptionBallKind(downloaded?.execution?.field0)==='snwb')?downloaded:call('castNativeHostToyDownload',downloaded,'XDownload','ToySprite');if(nil(toy))return;
  invoke(toy,toy.execution.field0,0x2d8,1,0);const y=mouse.field2fc,x=mouse.field2f8;invoke(toy,toy.execution.field0,0x38,views.record(8,8),x,y);use('moveNativeSnowGroundToyHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),toy);const captured=toy.execution.field0,cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');invoke(toy,captured,0x220,cursor,0);
 });}
 function invoke(actor,table,slot,...args){if(world.invokeNativeSnowSpriteVirtual!==undefined)return call('invokeNativeSnowSpriteVirtual',actor,table,slot,...args);
  if(table!==NATIVE_SNOW_SPRITE_TABLES.root){if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);if(slot===0x2d8)return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);}
  actor=nativeSnowSpriteView(actor);const s=actor.execution;if(slot===0)return deleteActor(actor,args[0]);if(slot===0x188)return 209;if(slot===0x2d8)return initialize(actor,...args);if(slot===0x74||slot===0x2b0||slot===0x1ac)return;if(slot===8||slot===0x1e4)return 1;
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);if(slot===0x21c)return s.field3c38;if(slot===0x18c)return s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)];if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}return call('invokeUnknownNativeSnowSpriteVirtual',actor,table,slot,...args);
 }
 function deleteActor(actor,flags=1){actor=nativeSnowSpriteView(actor);install(actor);createNativeAlpoDestruction(world).destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field3c68);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{construct,initialize,invoke,deleteActor,runClicks,dragged,canCreate};
}
registerNativeScenePropModule('snowground',{view:nativeSnowSpriteView,factory:createNativeSnowSprite});
