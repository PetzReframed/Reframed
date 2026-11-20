import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeModuleUnloading} from '../../web/petz/native-module-unloading.js';
import {createNativeDisplaySurface} from '../../web/petz/native-display-surface.js';
import {createNativePaletteGlobals,createNativePaletteState,installNativePaletteServices} from '../../web/petz/native-palette-state.js';
import {loadNativePaletteResources} from '../../web/petz/native-palette-resources.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeLineScanlines} from '../../web/petz/native-line-scanlines.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativeScreenSurface} from '../../web/petz/native-screen-surface.js';
import {constructNativeWorldRenderer} from '../../web/petz/native-world-renderer-construction.js';
import {createNativeWorldCursor} from '../../web/petz/native-world-cursor.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';

// Caller-owned automatic bytes; original constructors initialize their fields.
export function installNativeWorldFrameScratch(world) {
  for(const name of ['SurfaceBrightness','GoalManagerRequest','PetLocomotion','SurfaceFill','SurfaceBlit','PetSocial','SocialRectangle','WorldFrameOutput','FramePublication','FrameActorDrawing','BallzDrawing','BallzLineDrawing','SurfaceLine','BallzPen','BallzPaint','BallzWhiskers','WhiskerLine','BallzIris','ClippedCircle','FilledCircle','ThinCircle','ThickCircle','CircleTexture','HighlightCircle','BallzDrawOrder'])world[`getNative${name}StackBytes`]=size=>new Uint8Array(size).fill(0xa5);
  // Explicit automatic-storage bytes for the autonomous goal/plan path. Native
  // constructors and callees initialize their own fields in these shared views.
  for(const name of [
   'PersonalityTraitScoring','SpriteAttitudes','PersonalityGoalScoring',
   'GoalCatnapFilter','GoalDefendToyFilter','GoalDigUpFilter','PetCandidateSelection',
   'GoalEatFilter','GoalFollowFilter','GoalGiftFilter','GoalGravityFilter',
   'GoalGroomFilter','GoalGroomCapturedFilter','GoalHoardFilter','GoalHairballFilter',
   'GoalIdleFilter','GoalBasketFilter','GoalHoopFilter','GoalMotheringFilter',
   'GoalNaughtyFilter','GoalNestingFilter','GoalNewbornFilter','GoalNurseFilter',
   'GoalPlayFetchFilter','GoalPlaySpriteFilter','GoalPropUsedFilter','GoalSharpenFilter',
   'GoalSinkDrinkFilter','GoalSleepFilter','GoalSniffFilter','GoalSnubFilter',
   'GoalSprayFilter','GoalStealFilter','GoalSuckleFilter','GoalSunFilter',
   'GoalSwitchFilter','GoalTossFilter','GoalTugFilter','GoalWatchCloudsFilter',
   'GoalWatchFilter','PetBiorhythmGoals','PetEventDispatch','CatMomentState','GoalStalkFilter',
   'GoalRunawayFilter','PetNoseTarget','GoalRollFilter','GoalRideFilter',
   'GoalRunAroundFilter','GoalPutToBedFilter','PetFetchPartner','GoalPushWithNoseFilter',
   'PetPlaySelection','PetPlayTargets','PetChewSelection','PersonalityPreferredTarget','SpriteHolderQuery',
   'PetTargetGate','PetCaseOpen','GoalLureMouseFilter','GoalMarkTerritoryFilter',
   'State11Actions','State11','PetCaseZSort','SocialApproach','TugGoal','PetFoodPreference','GoalFierceInfantFilter','PetGoalTargetConfig','PetGoalTargetInfo',
   'PetGoalTargetReadiness','PersonalityAffinity','GoalChewFilter','GoalChaseFilter',
   'GoalClimbFilter','GoalCursorAffection','GoalBuryFilter','GoalLedgeFilter',
   'GoalCandidateFilter','GoalManagerCandidates','PersonalityWillingness',
   'GoalManagerSelection','PetGoalPause','ScriptSpriteAttachment',
   'PetVocalization','SoundWave','WaveConversion','PetPeerReaction','WorldAdmissionPrelude','PetGoalSocialFilter',
   'PetCursorReaction','SwatPlan','AdoptionKitFaceoffPlan','AmbushPlan',
   'BasketPlan','BatEyesPlan','ChaseFlirtPlan','CircleTogetherPlan',
   'CursorAffectionPlan','DropSpriteState','DropZonePlan','EmotionalGoal',
   'EnterPetDoorPlan','GivingGiftsPlan','InvestigatePlan','LonelyPlan',
   'LookAtLoverPlan','NaughtyMessPlan','PetGoalNotification',
   'PetReinforcement','PetTargetReaction','PushWithNosePlan',
   'RunawayFlirtPlan','SleepGoal','SleepOnSpritePlan','SleepTogetherPlan',
   'SleepwalkGoal','StalkAttackPlan','State62','State63','State8',
  ])world[`getNative${name}StackBytes`]=size=>new Uint8Array(size).fill(0xa5);
  world.getNativeSoundPlaybackFxScratch=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  // Actor-first automatic-storage services reached by autonomous pet states/plans.
  for(const name of [
   'Pouncing','CatFightEndState','CatFightInitiatorState','CatFightResponse',
   'CatStalkingState','EnterBasketState','ExitDoorState','GroomOther',
   'InBasketState','MaltoScriptState','PetBasketHelpers',
   'PetLocomotionAdjustment','PetOppositeCorner','PetSleepTogetherGeometry',
   'PetSocialPair','PetSwattingSelection','PetViewportReturn',
   'PreStalkingState','RelationshipPredicate','SnagHanging','SnagPouncing',
   'State13','State21','TripAndSkidState','TurningToAngle',
   'WrestleTransition','WrestlingState',
  ])world[`getNative${name}StackBytes`]=(_actor,size)=>new Uint8Array(size).fill(0xa5);
  world.getNativeWorldSceneOrderScratch=size=>new Uint8Array(size).fill(0xa5);
}

// Shared Node/Edge world-frame integration, using caller-owned real display and palette inputs.
export async function runNativeWorldFrameFixture({context,runAlley,assert,loadPaletteInputs,createDisplayContext,beforeTicks,tickCount=55}) {
 let output,window,surface,published=[],exits=[],result;
 await runAlley(context,true,true,async({world,heap,shell,actor,provider})=>{
  const queueViews=createNativeHeapRecordViews(heap,heap.registerStaticStorage(new Uint8Array(12)));queueViews.pointers.add(0);const queue=queueViews.record(0,12);world.getNativeResourceLibraryModuleQueue=()=>queue;world.registerNativeExitHandler=callback=>{exits.push(callback);return 0;};createNativeModuleUnloading(world).initialize();
  const cursor=createNativeWorldCursor(world);Object.assign(world,cursor.hostServices);world.global663238=cursor.constructManager(world.allocateNativePetConstruction(0x13c));cursor.initializeManager(world.global663238);
  world.global663500=createNativeWorldRendererSurfaces(world).constructSurface(world.allocateNativePetConstruction(0xac));world.global668e30=constructNativeWorldRenderer(world.allocateNativePetConstruction(0xbc),world);
  world.global6626b0=world.getDC(window);createNativeDisplaySurface(world).initialize(world.global663500);
  world.global663328=createNativeScreenSurface(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(96)));world.global663530=heap.registerStaticStorage(new Uint8Array(8385));world.global66561c=0;world.global668e20=128;world.global6443bc=0x3f800000;
  createNativeWorldRendererSurfaces(world).initialize(world.global668e30,1,1);
  installNativeWorldFrameScratch(world);
  createNativeLineScanlines(world).constructGlobals(heap.registerStaticStorage(new Uint8Array(12)),heap.registerStaticStorage(new Uint8Array(96)));Object.assign(world,createNativeBallzDrawing(world).hostServices);
  if(beforeTicks)await beforeTicks();
  const beforeTick=shell.field368,beforePetTick=actor.execution.field3e1c,rects=[],update=createNativeWorldUpdate(shell,world);for(let i=0;i<tickCount;i++){try{update.update();}catch(error){if(error instanceof Error)error.message=`Native world tick ${i+1}: ${error.message}`;throw error;}assert.equal(actor.execution.field3e1c,beforePetTick+i+1,`Native pet must remain active at world tick ${i+1}`);rects.push([actor.execution.field140,actor.execution.field144,actor.execution.field148,actor.execution.field14c]);}
  assert.equal(shell.field368,beforeTick+tickCount);assert.notDeepEqual(rects[0],rects.at(-1));assert.ok(rects.slice(0,20).every(r=>r[0]>=639),'initial native entrance starts beyond the visible window');assert.ok(rects.slice(20).some(r=>r[0]<639&&r[2]>0&&r[1]<480&&r[3]>0),'native locomotion moves the actor bounds into the viewport');
  assert.ok(published.length>0);assert.deepEqual([published[0].x,published[0].y,published[0].image.width,published[0].image.height],[0,0,640,480]);assert.ok(published[0].image.data.every((v,i)=>i%4===3?v===255:v===0),'first visible crop is correctly black while actor enters from outside');
  result={ticks:tickCount,petTicks:actor.execution.field3e1c-beforePetTick,rects,publications:published.length,coloredPublications:published.filter(row=>row.image.data.some((v,i)=>i%4!==3&&v!==0)).length};
  const bitmap=surface.bitmapForSurface(world.global668e30.fieldc),pixels=surface.bitmapPixels(bitmap);assert.ok(pixels.some(v=>v!==0&&v!==165),'actual source surface contains rasterized pet colors, not only initial allocator bytes');assert.equal(provider.diagnostics().outstandingLoads,0);assert.equal(world.global6626a8,null);assert.equal(exits.length,1);assert.equal(world.releaseDC(window,world.global6626b0),1);
 },0,async({world,heap,shell})=>{
  output=await loadPaletteInputs();
  const resources=await loadNativePaletteResources({fetchImpl:async()=>({ok:true,json:async()=>output.packet})});surface=createBrowserSurfacePlatform(heap);window={kind:'actual-test-canvas-window'};surface.bindWindow(window,createDisplayContext((image,x,y)=>published.push({image,x,y})));surface.setDesktopWindow(window);shell.field540=window;
  Object.assign(world,surface.hostServices,resources.hostServices,createNativePaletteGlobals());world.global662cb0=heap.registerStaticStorage(new Uint8Array(1064));world.global662cd8=heap.bytes(world.global662cb0,0x28,1024); /*theirIdealBitmap 662cb0: the header, then the palette 662cd8, as browser-native-application.js*/installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:output.colors}));const state=createNativePaletteState(world,world);installNativePaletteServices(world,state);state.ensurePalette();state.initializeTables();assert.equal(world.global6626a8,null);
 });
 return result;
}
