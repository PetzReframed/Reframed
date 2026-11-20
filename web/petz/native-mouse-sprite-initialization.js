import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
import {createNativeLnzConstruction} from './native-lnz-construction.js';
import {createNativeLnzLoading} from './native-lnz-loading.js';
import {createNativePetScriptLoading} from './native-pet-script-loading.js';
import {createNativeMouseStateMachine} from './native-mouse-state-machine.js';
import {createNativePetStateNames} from './native-pet-state-names.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeMouseSpriteTraits} from './native-mouse-sprite-traits.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {randomSample} from './goal-selection.js';
// Full4cb110..4cb5de. Actual Mouse/Cockroach LNZ and SCP inputs are required.
// Already published LnZ/state/utility owners are not rolled back on later errors.
export function createNativeMouseSpriteInitialization(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Mouse initialization requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Mouse initialization requires synchronous ${n}.`);return r;};
 const use=(address,f,...a)=>world[`nativeMouseInitialize${address}`]===undefined?f(...a):call(`nativeMouseInitialize${address}`,...a),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 function initialize(actor,id){const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;if(!heap)throw Error('Native Mouse initialization requires shared actor.');const bytes=call('getNativeMouseInitializationStackBytes',actor,0x434);if(!(bytes instanceof Uint8Array)||bytes.length!==0x434)throw Error('Native Mouse initialization requires actual0x434-byte scratch.');const stack=heap.registerStackStorage(bytes);let temporary=null,constructing=false;
  const allocate=n=>{const p=call('allocateNativePetConstruction',n);if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Mouse initialization allocation failed'),{nativeCode:e.code});};
  const virtual=(table,slot,...args)=>{if(world.invokeNativeMouseSpriteVirtual!==undefined)return call('invokeNativeMouseSpriteVirtual',actor,table,slot,...args);if(table!==NATIVE_MOUSE_SPRITE_TABLES.root)throw Error('Native Mouse initialization requires unknown actor virtual.');if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);if(slot===0x190){s[`field${(0x3ac4+args[0]*4).toString(16)}`]=args[1];return;}if(slot===0xd4){s.field3038=args[0];return;}if(slot===0x2b8)return ((randomSample(()=>call('nextRandom'))>>2)%100)<args[0]?1:0;throw Error('Native Mouse initialization requires actor virtual.');};
  const adapter=Object.create(world),links=createNativeReferenceLink(adapter);adapter.linkBallStateResource=(ref,table,target,offset)=>{if(table?.address!==0x5b75e0)return call('linkBallStateResource',ref,table,target,offset);links.link(ref,target.execution[`field${offset.toString(16)}`]);};
  const utility=createNativePetUtilitySprites(actor,world),controls=createNativeFudgerControls(actor,world),stateAPI=createNativeMouseStateMachine(world);
  const construct=(n,address,f,...a)=>{temporary=allocate(n);constructing=true;const p=nil(temporary)?null:use(address,f,temporary,...a);constructing=false;return p;};
  const aggregate=()=>s.field3080.fieldc.field184;
  try{
   const captured=s.field0,info=use('4c8f70',(raw,n,name)=>createNativeBreedLoadInfo(world).construct(raw,n,name),heap.bytes(stack,4,0x430),id,ansi('Mouse'));virtual(captured,0x1f4,info,0);
   use('4c0790',(host,...a)=>createNativeHostInitialization(actor,world).init(host,...a),s.field3430,3,1,1);virtual(s.field0,0x190,1,2);virtual(s.field0,0x190,36,100);
   const rand=world.nextRandom;if(typeof rand!=='function')throw Error('Native Mouse initialization requires nextRandom.');for(const [index,base]of[[8,40],[9,40],[10,45]]){const table=s.field0,sample=randomSample(()=>rand.call(world));virtual(table,0x190,index,((sample>>2)%11)+base);}
   temporary=allocate(0x1e274);constructing=true;const lnzOwner=nil(temporary)?null:use('46d9c0',(p,library)=>createNativeLnzConstruction(world).construct(createNativeLnzStorage(heap,p),library),temporary,s.field4);constructing=false;s.field3d44=lnzOwner;
   const refs=world.global66a7c0;let path;if(heap.readPointer(refs,12)===actor)path='\\PtzFiles\\Mouse\\mouse1.lnz';else if(heap.readPointer(refs,28)===actor)path='\\PtzFiles\\Mouse\\mouse2.lnz';else path='\\PtzFiles\\Mouse\\cockroach.lnz';
   use('470390',(lnz,name)=>createNativeLnzLoading(world).load(lnz,name,null,0),s.field3d44,ansi(path));s.flag3d5c=path.endsWith('cockroach.lnz')?1:0;if(s.flag3d5c)s.field3696.set(ansi('Cockroach'));
   const lnz=s.field3d44;s.field3d60=0;use('47c9f0',(path,lnz,name,size,mode)=>createNativeAlpoInitialization(actor,world).initScriptSprite(path,lnz,name,size,mode),ansi('\\PtzFiles\\Mouse\\'),lnz,ansi('Mouse'),0x3dd4,1);
   use('47d910',(path)=>createNativePetScriptLoading(actor,world).load(path,null,null,0),ansi('\\ptzfiles\\mouse\\mouse.scp'));
   s.field3d48=construct(0x48,'48fb80',p=>stateAPI.construct(p));const global=s.field3d48;use('4caa90',(m,a)=>stateAPI.invoke(m,m.field0,0x24,a),global,actor);
   for(const offset of [0x3da8,0x3db8]){const fresh=construct(0x3c6c,'4ead00',(p,flag)=>utility.construct(p,flag),1);links.assign(s[`field${offset.toString(16)}`],fresh);const receiver=s[`field${(offset+12).toString(16)}`],id=use('4ac930',start=>createNativeAlpoIdAllocation(actor,world).getUniqueId(start),4000);use('4eadf0',(p,id,name)=>utility.initialize(p,id,name),receiver,id,null);}
   virtual(s.field0,0xd4,3);use('4cba70',a=>createNativeMouseSpriteTraits(world).initialize(a),actor);
   for(const o of [0x298,0x350])controls.setDefaultAimRate(o,5000,3,90,0);controls.setLowerLim(0x298,-40);controls.setUpperLim(0x298,40);controls.setLowerLim(0x350,-50);controls.setUpperLim(0x350,50);controls.setDefaultAimRate(0x298,3000,3,90,0);
   controls.setFudgerNow(0xed0,aggregate().field118fc);controls.setFudgerNow(0xe18,aggregate().field11900);use('48fd10',(m,id,count)=>createNativePetStateNames(actor,world).load(m,id,count),actor.stateMachine,2000,9);
   controls.setLowerLim(0x298,-40);controls.setUpperLim(0x298,40);controls.setLowerLim(0x350,-50);controls.setUpperLim(0x350,50);controls.setDefaultAimRate(0x298,3000,3,90,0);controls.setAimRate(0x1e0,5000);
   const chance=s.flag3d5c?90:50,table=s.field0;s.flag3da0=0;s.flag3da1=0;s.flag3da3=virtual(table,0x2b8,chance);s.flag3da2=0;s.flag3da4=0;
   use('48ba90',name=>createNativeSoundStartup(actor,world).load(name),aggregate().field3240);use('4cdca0',a=>utility.register(a),actor);use('4cdec0',(manager,a,index)=>createNativeSceneMembership(world).addToCurrent(manager,a,index),world.global66a810,actor,-1);heap.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(constructing&&!nil(temporary))call('freeNativePetConstruction',temporary);heap.releaseStackStorage(stack);}throw error;}
 }
 return{initialize};
}
