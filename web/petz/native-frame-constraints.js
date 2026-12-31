import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeMouseTarget} from './native-mouse-target.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeDownloadAreaFootstep} from './native-download-area-footstep.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeAdoptionAreaTable,NATIVE_DOWNLOAD_AREA_TABLES} from './native-download-area-construction.js';
import { nativeStarterToyKind } from './native-adoption-starter-toy-construction.js';
import { isNativeBreedVtable } from './native-breed-startup-values.js';
import { castNativeStartupArea } from './native-pet-startup-world-references.js';
import { NATIVE_AREA_TABLES } from './native-area-construction.js';
import { NATIVE_SPECIAL_AREA_TABLES } from './native-special-area-construction.js';
import { isNativePlaypenAreaTable } from './native-playpen-area-tables.js';
import { createNativeFramePointVirtuals } from './native-frame-point-virtuals.js';
import { nativePettingModelBall } from './native-petting-contact.js';
import {createNativeEditorObjects} from './native-editor-objects.js';
import {isNativeAlpoSpriteTable} from './native-alpo-sprite-tables.js';

// ScriptSprite ConstrainRect485e20..486183 SHA256:
//15d07d7ce9220e3723b8c9cce54763f6b62b0c184e83d09a845fb00a16ae2aee.
//Contact4861d0..4863c6 SHA256:
//2d2ef714f6ef904b41290f151c31dae97f50a040a29543e5fe37b31f629af76c.
// Predicates57df30/57dfb0/57e000; frame mask486190; screen point47f0c0.
// All callbacks are synchronous. Unknown owner/scene virtuals receive their
// captured table via invokeUnknownNativeFrameConstraintVirtual(receiver,table,
// slot,...args). Scene bc receives a live point;10c receives(point,dog,kind,flag).
// Area, Crib and Desktop (5b7b10) use 4a5b50 for a zero horizon and 4cfdc0 for silent footsteps.
// Ground foot samples use actual actor+140, never the working context.drawRect.
// Speed pass: slot/address sets and loop tables are module constants (no
// per-call arrays); each callback is looked up once per call.
const KNOWN_ADDRESSES=new Set([0x5b7e28,0x5b88c0,0x5b92d8]),MOUSE_ZERO=new Set([0x18,0x60,0x64,0xe8]),TOY_ZERO=new Set([12,0x18,0x5c,0x60,0x64]);
const MOUSE_SLOTS=new Set([8,12,0x28,0x34,0xe4,0xec,0xf0,0xf8]),TOY_SLOTS=new Set([8,0x28,0x34,0xe4,0xf0]);
const EXCLUDED_5C=[16,13,10,17,49,43,44,45,46,47,48,65,50],EXCLUDED_64=[40,41,16,13];
const FEET=[[6,8],[7,16],[8,32],[9,64]],EDGES=[['left','right',true],['top','bottom',true],['right','left',false],['bottom','top',false]];
class PointView{constructor(p){this.p=p;}get field0(){return this.p.x;}get field4(){return this.p.y;}}
export function createNativeFrameConstraints(world, points = createNativeFramePointVirtuals(world)) {
 let footstep,petRestoredAdmission;
 const fail=name=>{throw new Error(`Native frame constraints require ${name}.`);};
 const call=(name,...args)=>{const callback=world?.[name];if(typeof callback!=='function')fail(name);const value=callback.call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||KNOWN_ADDRESSES.has(table?.address);
 const integer=value=>{if(!Number.isInteger(value)||value< -2147483648||value>4294967295)fail('native integer');return value;};
 const byte=value=>integer(typeof value==='boolean'?Number(value):value)&255;
 const shell=actor=>call('getScriptCallbackGlobals',actor);
 const scene=()=>{if(world.global66a820===undefined||world.global66a820===null)fail('live current scene');return world.global66a820;};
 const midpoint=(a,b)=>Math.trunc(((a+b)|0)/2)|0;
 function sceneVirtual(receiver,table,slot,...args){
  if(isNativePlaypenAreaTable(table)&&receiver?.babyzSurfaceMap){
   if(slot===0xbc)return (petRestoredAdmission??=createNativePetRestoredAdmission(world)).floor(receiver,table,new PointView(args[0]));
   if(slot===0x10c)return;
  }
  if(table===NATIVE_AREA_TABLES.root||table===NATIVE_AREA_TABLES.crib||
     table===NATIVE_SPECIAL_AREA_TABLES.screenSaver||table===NATIVE_SPECIAL_AREA_TABLES.fullscreen||
     table===NATIVE_SPECIAL_AREA_TABLES.transitory||isNativePlaypenAreaTable(table)){if(slot===0xbc)return 0;if(slot===0x10c)return;}
  if(table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table)||(isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table)))){const point=new PointView(args[0]);if(slot===0x10c)return (footstep??=createNativeDownloadAreaFootstep(world)).play(receiver,point,...args.slice(1));if(slot===0xbc){if(world.invokeNativeDownloadAreaFootstepVirtual===undefined)return (petRestoredAdmission??=createNativePetRestoredAdmission(world)).floor(receiver,table,point);return (footstep??=createNativeDownloadAreaFootstep(world)).invoke(receiver,table,slot,point);}}
  // Editor.env +bc imports DownloadArea::GetHorizonAt 4afd20; its +10c is Area_Editor::PlayFootstep 1000ee80.
  if(slot===0x10c&&isNativeEditorAreaTable(table))return createNativeEditorObjects(world).playFootstep(receiver,new PointView(args[0]),...args.slice(1));
  if(slot===0xbc&&isNativeEditorAreaTable(table)){const point=new PointView(args[0]);if(world.invokeNativeDownloadAreaFootstepVirtual===undefined)return (petRestoredAdmission??=createNativePetRestoredAdmission(world)).floor(receiver,table,point);return (footstep??=createNativeDownloadAreaFootstep(world)).invoke(receiver,table,slot,point);}
  if(world.invokeUnknownNativeFrameConstraintVirtual===undefined)throw Error(`Native frame constraints require scene virtual slot0x${slot.toString(16)} (${table?.module?.container??'EXE'}, table0x${Number(table?.rva??table?.address).toString(16)}).`);
  return call('invokeUnknownNativeFrameConstraintVirtual',receiver,table,slot,...args);
 }
 function invoke(actor,table,slot,...args){
  const mouse=table===NATIVE_MOUSE_SPRITE_TABLES.root;
  if(mouse){
   if(slot===0x4a4)return createNativeMouseTarget(world).target(actor);
   if(MOUSE_ZERO.has(slot))return 0;
   if(slot===0x5c){ // Mouse4cc420..4cc4b4; independent from Pet57df30.
    const s=actor.execution;
    if(s.field3d04===3){
     const target=invoke(actor,s.field0,0x4a4),own=points.invoke(actor,s.field0,0x34),other=points.invoke(target,target.execution.field0,0x34);
     if(own.y>((other.y-50)|0)&&own.x>((other.x-50)|0)&&own.x<((other.x+50)|0))return 0;
    }
    const first=shell(actor);if(first!==null&&first!==0&&byte(shell(actor).flag2b))return 0;
    return Number(s.field3d04!==2&&(s.field3d04!==7||byte(s.flag3d64)!==0));
   }
  }
  const toy = nativeStarterToyKind(table);
  if(toy && TOY_ZERO.has(slot))return 0;
  if(!known(table) && !(mouse&&MOUSE_SLOTS.has(slot)) && !(toy && TOY_SLOTS.has(slot)) && !(slot===0xf8&&isNativeAlpoSpriteTable(table)))return call('invokeUnknownNativeFrameConstraintVirtual',actor,table,slot,...args);
  const s=actor.execution;
  switch(slot){
   case 8:case 12:return 1;
   case 0x18:
    if(table?.address===0x5b88c0)return 0;
    if(table?.address===0x5b92d8)return 1;
    if(table?.address===0x5b7e28)fail('concrete species virtual18');
    return Number(call('isPetStartupGenomeDog',actor));
   case 0x5c:case 0x64:{
    const firstShell=shell(actor);
    if(firstShell!==null&&firstShell!==0&&byte(shell(actor).flag2b)!==0)return 0;
    if(byte(s.flag3e0c)!==0)return 0;
    const excluded=slot===0x5c?EXCLUDED_5C:EXCLUDED_64;
    return Number(!excluded.includes(s.field3d04));
   }
   case 0x60:{
    if(s.field3d04!==4)return 0;
    const action=s.field302c;
    const species=invoke(actor,s.field0,0x18c,1);
    if(species===1&&(action===111||action===190))return 0;
    const angle=invoke(actor,s.field0,0x374,actor);
    return Number(angle>80||angle< -80);
   }
   case 0x18c:return s[`field${(0x3ac4+(args[0]|0)*4).toString(16)}`];
   case 0x374:
    if(args[0]===actor)return s.field32dc; //4b6050 self's26c->10 true
    return call('invokeUnknownNativeFrameConstraintVirtual',actor,table,slot,...args);
   case 0xe8:return nativePettingModelBall(actor,world,args[0]);
   case 0xec:{
    const frame=s.field31b8,ballz=s.field3080;
    const raw=call('acquireRawFrame',actor,ballz,frame);
    const flags=integer(raw.fieldc)&0xffff;
    call('releaseRawFrame',actor,ballz,frame);
    return Number((flags&args[0])!==0);
   }
   case 0xf8:{ //ScriptSprite::GetBallPoint 47f0c0, the +f8 of every AlpoSprite class
    const ballz=s.field3080;
    const rect=points.invoke(actor,s.field0,0x28);
    return call('getGazeBallOffset',actor,ballz,0x31b8,rect,args[0]);
   }
   case 0x28:case 0x34:return points.invoke(actor,table,slot,...args);
   case 0xe4:return constrainFrameUpdateRect(actor,args[0]);
   case 0xf0:return contactFrameUpdate(actor,args[0]);
  }
  return call('invokeUnknownNativeFrameConstraintVirtual',actor,table,slot,...args);
 }
 function foot(actor,key){const table=actor.execution.field0;const ball=invoke(actor,table,0xe8,key);return invoke(actor,table,0xf8,ball);}
 function constrainFrameUpdateRect(actor,context){
  const s=actor.execution;
  if(!byte(invoke(actor,s.field0,8)))return;
  const host=s.field3b64;if(host===null||host===0)return;
  if(castNativeStartupArea(host,world)===null)return;
  const r=context.drawRect,point={x:0,y:0};
  if(byte(invoke(actor,s.field0,12))&&byte(invoke(actor,s.field0,0x5c))){
   const x=midpoint(r.right,r.left),top=r.top,y=midpoint(r.bottom,top),area=scene();
   point.x=x;point.y=y;
   const height=integer(sceneVirtual(area,area.field0,0xbc,point));
   if(r.top<height){
    let force=byte(invoke(actor,s.field0,0x60))!==0;
    if(!force){let bounds=shell(actor).field2ac;force=((r.right-bounds.left)|0)<5;
     if(!force){bounds=shell(actor).field2ac;force=((bounds.right-r.left)|0)<5;}}
    let correction=0;
    for(const [key,mask] of FEET){
     if(byte(invoke(actor,s.field0,0xec,mask))&&!force)continue;
     const sample=foot(actor,key);point.x=integer(sample.x)|0;const area=scene();point.y=integer(sample.y)|0;
     const ground=integer(sceneVirtual(area,area.field0,0xbc,point));
     correction=Math.max(correction,(ground-point.y)|0);
    }
    if(correction>0){const top=r.top,bottom=r.bottom;r.top=(top+correction)|0;r.bottom=(bottom+correction)|0;}
   }
  }
  //Each edge gets a fresh Shell; correction fetches it again after the test.
  for(const [edge,opposite,minimum] of EDGES){
   const bounds=shell(actor).field2ac,coordinate=r[opposite],limit=bounds[edge];
   if(minimum?coordinate>=limit:coordinate<=limit)continue;
   const next=shell(actor).field2ac[edge],other=r[edge],delta=(next-coordinate)|0;
   if(minimum){r[edge]=(other+delta)|0;r[opposite]=(coordinate+delta)|0;}
   else{r[opposite]=(coordinate+delta)|0;r[edge]=(other+delta)|0;}
  }
 }
 function contactFrameUpdate(actor,_ignoredMask){
  const s=actor.execution,flag=Number(!byte(invoke(actor,s.field0,0x64))),point={x:0,y:0};
  const cue=bit=>Number((s.field3068&(1<<(bit&31)))!==0);
  for(let key=6;key<=9;key++){
   const bit=key+13;
   if(!cue(bit)&&!cue(bit+4))continue;
   const value=foot(actor,key);point.x=integer(value.x)|0;point.y=integer(value.y)|0;
   const area=scene(),table=area.field0,kind=Number(!cue(bit));
   const dog=invoke(actor,s.field0,0x18);
   sceneVirtual(area,table,0x10c,point,dog,kind,flag);
  }
  if(cue(27)){
   const hold=invoke(actor,s.field0,0x34),x=hold.x;
   const rect=invoke(actor,s.field0,0x28),bottom=rect.bottom;
   const area=scene(),table=area.field0;point.x=x;point.y=bottom;
   const dog=invoke(actor,s.field0,0x18);
   sceneVirtual(area,table,0x10c,point,dog,2,flag);
  }
 }
 const hostServices={constrainFrameUpdateRect,contactFrameUpdate};
 return {invoke,hostServices,...hostServices};
}

