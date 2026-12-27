import { drawModel, lineVertices, prepareTraceModel, projectModel, createNativeDepthOrder, stepNativeDepthOrder,
  createNativeDepthOrderState, updateNativeDepthOrderGroups, stepNativeDepthOrderState, setNativeDepthOrderGroup } from "/shared/renderer.js";
import { YawMotion, advanceAim, normalizePetzAngle, nativeFudgerChannels, setNativeFudgerTargets, stepNativeFudger, setNativeFudgerSwing,
  setNativeFudgerAlignmentTargets, initializeNativeFudgerAlignment } from "/petz/motion.js";
import { sampleTexture, texturePlacement } from "/shared/texture-placement.js";
import { remapIndividualTexture } from "/petz/individual-model.js";
import { NativeRandom } from "/petz/goal-selection.js";
import { NativeFuzzLookup, NATIVE_FUZZ_SAMPLE_COUNT, nativeBallSize, rasterNativeBall } from "/shared/ball-surface.js";
import { NativeLineFuzzLookup, NativeSurfaceLookups, nativeLineGeometry, nativeLineViewport, rasterNativeLine, rasterNativeWhisker } from "/shared/line-surface.js";
import { NATIVE_COLOR_STATE_BYTES, readNativeColorState, nativePaintballColor, applyNativeColorState,
  createNativeShadeState, stepNativeShadeState, nativeShadedColor, nativeShadeMaterials, nativeSignedRound } from "/petz/color-state.js";
import { nativePaintballGeometry, preparePaintballFrames } from "/shared/paintball-geometry.js";
import { paintballClipGeometry, rasterNativePaintball, preparePaintballRendering } from "/petz/paintball-surface.js";
import { rawOrientationTrace, rotationBasis, rotateRawPoint, rotateNativeAddedOffset, rotateHeadPoint,
  rotateNativeActorPoint, nativeActorTilt, transformNativeActorPoint } from "/shared/texture-orientation.js";
import { BaseTexturePreview, bodyTextureRequests, rawAttachmentModel, prepareBodyModel,
  nativeFrameBounds, nativeShadeFrame, prepareNativeShading, prepareNativeDepthOrder, prepareNativeAddedActivity, prepareNativeGroupTimeline,
  setNativeAddedGroupGeometry, stepNativeAddedPose, stepNativeFrameRadii, nativeLookGeometry, moveNativeDrawRect, nativeBallStatesEqual,
  NativeFrameBoundsCache, moveNativeDrawRectFromStates, moveNativeGluedDrawRectFromStates, readNativeLookState, readNativeWhiskerCounter, withNativeLookState,
  nativeFrameSelection, stepNativeSecondaryFrames, startNativeLayeredAction, selectNativeSecondaryVariant,
  initializeNativeScriptSelector, resetNativeScriptSelectorCursor, readNativeScriptOperand,
  prepareNativeFrameSequence, prepareNativeFrameProgram, readNativeStackOperand,
  applyNativeFudgerTarget, NATIVE_PRIMARY_LIMITS, prepareNativePrimaryProgram, prepareNativeStoredAction,
  stepNativePrimaryCommands, stepNativePrimaryDispatch, stepNativeFudgers, stepNativeSwing, stepNativePostFudgerGeometry,
  stepNativePostGeometryMotion, stepNativeSceneConstraints, dispatchNativeSceneContacts,
  sampleNativeAreaSurface, consumeNativeDownloadAreaContact, rasterNativeFootSprite,
  setNativeActorDrawRect, setNativeActorHoldPoint, stepNativePostPublicationTail, stepNativePrimaryUpdate,
  copyNativeBallStateSnapshot, readNativeTransformState, readNativeEyeSizeOffsets, prepareNativeBallStateTimeline } from "/petz/texture-body.js";
import { eyelidExpressionTargets, eyelidPose, nativeCircleRows, eyelidRows, eyelidExtentRows, irisPosition, rasterEye, rasterNativeEye,
  stepBlink, blinkTrace, eyelidAimTrace, petEyelidUpdateTrace, irisGazeOffset, irisAimTrace,
  nativeBallScreenPoint, irisTargetFromScreen, headTargetFromScreen, refreshTrackedLookTargets,
  applyScriptLookCommand, retargetScriptLookAfterGlue } from "/petz/eyelids.js";

const results = [];
test("individual indexed remaps cover all source indices and 140 target colors without mutation", () => {
  const palette=Array.from({length:256},(_,i)=>`#${[i,255-i,(i*17)&255].map(v=>v.toString(16).padStart(2,"0")).join("")}`);
  const indices=Uint8Array.from({length:256},(_,i)=>i);
  const remaps=Uint8Array.from({length:140*256},(_,i)=>((i>>8)+10+(i&255))&255);
  const before=remaps.slice(),source={width:16,height:16,indices,remaps};
  for(let color=10;color<150;color++) {
    const image=remapIndividualTexture(source,color,palette);
    assert(image.width===16 && image.height===16,"Remapping changed tile dimensions");
    for(let pixel=0;pixel<256;pixel++) {
      const value=(color+pixel)&255,offset=pixel*4;
      assert(image.data[offset]===value && image.data[offset+1]===255-value &&
        image.data[offset+2]===((value*17)&255) && image.data[offset+3]===255,"Incorrect remap row, palette or alpha");
    }
  }
  assert(indices.every((value,i)=>value===i) && remaps.every((value,i)=>value===before[i]),"Source bytes mutated");
  const maximum=remapIndividualTexture({...source,width:256,height:256,indices:new Uint8Array(65536)},149,palette);
  assert(maximum.data.length===262144,"Native tile limit was not accepted");
});
test("individual indexed remaps reject malformed sources, colors and missing palette entries", () => {
  const source={width:1,height:1,indices:new Uint8Array([0]),remaps:new Uint8Array(140*256)};
  const rejects=(tile,color,palette)=> {
    let failed=false;
    try {remapIndividualTexture(tile,color,palette);} catch(error) {
      if(!(error instanceof Error) || !error.message.startsWith("Individual ")) throw error;
      failed=true;
    }
    assert(failed,"Invalid remap input was accepted");
  };
  for(const tile of [null,{...source,width:0},{...source,height:257},{...source,width:1.5},
    {...source,indices:new Uint8Array(2)},{...source,indices:[0]},
    {...source,remaps:new Uint8Array(140*256-1)},{...source,remaps:[]}]) rejects(tile,10,["#000000"]);
  for(const color of [9,150,10.5,"10",NaN]) rejects(source,color,["#000000"]);
  for(const palette of [null,[],["red"],new Array(256),Array(257).fill("#000000")]) rejects(source,10,palette);
  rejects({...source,remaps:new Uint8Array(140*256).fill(1)},10,["#000000"]);
});
function depthOrderFrame(depths, extra = {}) {
  return { depths, threshold: 4, headBall: -1, eyeBalls: [-1, -1], mouthBalls: [-1, -1, -1, -1], ...extra };
}
function depthGroups(addedGroups, values, headBalls = []) {
  return { addedGroups, groupActivity:Array.from({length:16},(_,group)=>values[group]??0), headBalls };
}
function depthDraw(depths, extra = {}) {
  return {...depthOrderFrame(depths),forceReset:false,...extra};
}
function addedGroupFixture() {
  return { state:createNativeDepthOrderState(2,5),definitions:[
    {addGroup:0,offset:[3,-3,1],sizeValue:5,sizeReference:null},
    {addGroup:1,offset:[8,-8,4],sizeValue:10,sizeReference:null},
    {addGroup:0,offset:[-5,5,-1],sizeValue:7,sizeReference:1},
  ],geometry:{offsets:[[90,91,92],[80,81,82],[70,71,72]],diameters:[91,81,71],addedActivity:[-9,-8,-7]} };
}
function cachedRadiusFixture() {
  return {
    definitions:[{sizeReference:0},{sizeReference:null}],
    geometry:{diameters:[-50,4],addedActivity:[-1,50]},
    frame:{baseBallCount:2,activeCount:4,baseDiameters:[200,10],sizeOffsets:[0,0,9,99],
      radii:[9,9,-12,100],scale:256,drawSmallBalls:true,
      changes:[{ball:0,delta:2},{ball:0,delta:0}],eyeOffsets:[{ball:0,delta:-10},{ball:1,delta:3}]},
  };
}
test("cached native radii apply records and eye offsets before unclamped references", () => {
  const {definitions,geometry,frame}=cachedRadiusFixture(),before=JSON.stringify({definitions,geometry,frame});
  const result=stepNativeFrameRadii(definitions,geometry,frame);
  assert(result.radii.join()==="64,8,40,51","Cached reference, activity, fatness or last-wins record ordering differs");
  assert(geometry.addedActivity[0]<0 && result.radii[2]>0,"Inactive referenced radius was incorrectly forced to zero");
  const repeated=stepNativeFrameRadii(definitions,geometry,result);
  assert(repeated.radii.join()===result.radii.join(),"Frame changes accumulated across draws");
  const reset=stepNativeFrameRadii(definitions,geometry,{...result,changes:[],
    eyeOffsets:[{ball:-1,delta:0},{ball:-1,delta:0}]});
  assert(reset.radii.join()==="64,5,50,51","Frame changes or eye deltas leaked into later frames");
  assert(JSON.stringify({definitions,geometry,frame})===before,"Radius update mutated its inputs");
});
test("group-scaled own diameters and preserved reference caches feed final radii independently", () => {
  const fixture=addedGroupFixture();
  fixture.geometry.diameters[2]=6;
  const frame={baseBallCount:2,activeCount:5,baseDiameters:[20,30],sizeOffsets:[0,0,0,0,999],
    radii:[0,0,0,0,0],scale:256,drawSmallBalls:true,changes:[],
    eyeOffsets:[{ball:-1,delta:0},{ball:-1,delta:0}]};
  let result=setNativeAddedGroupGeometry(fixture.state,fixture.definitions,fixture.geometry,
    {group:0,value:50,force:true,headBalls:[4]});
  const half=stepNativeFrameRadii(fixture.definitions,result.geometry,{...frame,activeCount:result.state.activeCount});
  assert(half.radii.join()==="10,15,1,0,21","Geometry percentage was reapplied or reference cache used definition size/fatness");
  result=setNativeAddedGroupGeometry(result.state,fixture.definitions,result.geometry,
    {group:0,value:0,force:true,headBalls:[4]});
  const off=stepNativeFrameRadii(fixture.definitions,result.geometry,{...half,activeCount:result.state.activeCount});
  assert(off.radii.join()==="10,15,0,0,21" && result.geometry.addedActivity[2]===0,
    "Inactive head-eligible reference was suppressed or mistaken for positive activity");
});
test("native radius prefix clamp leaves scratch tails untouched through shrink and growth", () => {
  const {definitions,geometry,frame}=cachedRadiusFixture();
  const small=stepNativeFrameRadii(definitions,geometry,{...frame,activeCount:2});
  assert(small.radii.join()==="64,8,-12,100","Unvisited tail was initialized or clamped");
  const grown=stepNativeFrameRadii(definitions,geometry,{...small,activeCount:4});
  assert(grown.radii.join()==="64,8,40,51","Grown extent failed to recompute cached radii");
  small.radii[2]=0;
  assert(frame.radii[2]===-12,"Scratch radii were shared");
});
test("native radius arithmetic preserves fixed-point overflow short wrapping and small-ball order", () => {
  const definitions=[{sizeReference:0}],geometry={diameters:[1],addedActivity:[1]};
  const frame={baseBallCount:1,activeCount:2,baseDiameters:[65534],sizeOffsets:[0,0],radii:[0,0],
    scale:256,drawSmallBalls:false,changes:[],eyeOffsets:[{ball:0,delta:1},{ball:0,delta:65536}]};
  assert(stepNativeFrameRadii(definitions,geometry,frame).radii.join()==="0,0",
    "Eye/reference short wrapping or two sequential eye offsets differ");
  for(const scale of [0,-1,2147483647]) {
    const input={...frame,baseDiameters:[2],scale,drawSmallBalls:true,
      eyeOffsets:[{ball:-1,delta:0},{ball:-1,delta:0}]};
    assert(stepNativeFrameRadii(definitions,{diameters:[0],addedActivity:[0]},input).radii.join()==="1,1",
      "Small-ball correction did not precede reference replacement");
    assert(stepNativeFrameRadii(definitions,{diameters:[0],addedActivity:[0]},
      {...input,drawSmallBalls:false}).radii.join()==="0,0","Disabled small-ball correction changed");
  }
  assert(stepNativeFrameRadii([], {diameters:[],addedActivity:[]},
    {...frame,activeCount:1,radii:[0],sizeOffsets:[0],baseDiameters:[8388608],drawSmallBalls:true,
      eyeOffsets:[{ball:-1,delta:0},{ball:-1,delta:0}]}).radii[0]===1,"Signed multiply overflow lost");
});
test("cached native radius validation rejects malformed snapshots without partial writes", () => {
  const {definitions,geometry,frame}=cachedRadiusFixture(),before=JSON.stringify({definitions,geometry,frame});
  for(const patch of [{activeCount:1},{activeCount:5},{baseDiameters:Array(2)},{radii:[0,0,32768,0]},
    {sizeOffsets:[0,0,0,.5]},{changes:[{ball:2,delta:0}]},{changes:[{ball:0,delta:32768}]},
    {eyeOffsets:[{ball:2,delta:0},{ball:-1,delta:0}]},{eyeOffsets:Array(2)},
    {scale:2147483648},{drawSmallBalls:1}]) {
    let rejected=false;try {stepNativeFrameRadii(definitions,geometry,{...frame,...patch});} catch {rejected=true;}
    assert(rejected,"Malformed native radius frame accepted");
  }
  for(const args of [[[{sizeReference:2},{sizeReference:null}],geometry,frame],
    [definitions,{...geometry,diameters:Array(2)},frame],
    [definitions,{...geometry,addedActivity:[0,NaN]},frame]]) {
    let rejected=false;try {stepNativeFrameRadii(...args);} catch {rejected=true;}
    assert(rejected,"Malformed native radius metadata accepted");
  }
  assert(JSON.stringify({definitions,geometry,frame})===before,"Failed radius update mutated snapshots");
});

test("native added offset rotation accepts signed32 caches without widening existing raw pose inputs", () => {
  assert(rotateNativeAddedOffset([16777217,0,0],[0,64,0]).join()==="0,0,-1","Native signed32 multiply/shift wrapping differs");
  assert(rotateNativeAddedOffset([-16777217,0,0],[0,64,0]).join()==="0,0,1","Negative wide offset wrapping differs");
  assert(rotateNativeAddedOffset([2147483647,-2147483648,0],[0,0,0]).join()==="2147483647,-2147483648,0",
    "Zero-angle path truncated cached offsets");
  assert(rotateNativeAddedOffset([17,-23,41],[1,1,1]).join()==="16,-24,40","Raw staged rotation changed");
  for(const [point,rotation] of [[[2147483648,0,0],[0,0,0]],[[0,0,0],[128,0,0]],[Array(3),[0,0,0]]]) {
    let rejected=false;try {rotateNativeAddedOffset(point,rotation);} catch {rejected=true;}
    assert(rejected,"Malformed cache rotation accepted");
  }
  let rejected=false;try {rotateRawPoint([65536,0,0],[0,0,0]);} catch {rejected=true;}
  assert(rejected,"Existing raw point bounds were widened");
});
test("native added poses inherit immediate parent rotations and retain unvisited scratch slots", () => {
  const definitions=[{parent:0},{parent:1},{parent:1}];
  const geometry={offsets:[[17,-23,41],[0,0,0],[2,3,4]],addedActivity:[50,1,0]};
  const frame={baseBallCount:1,activeCount:3,points:[[1,2,3],[9,9,9],[8,8,8],[77,88,99]],
    rotations:[[1,1,1],[2,2,2],[3,3,3],[-3,-2,-1]]};
  const before=JSON.stringify({definitions,geometry,frame});
  const result=stepNativeAddedPose(definitions,geometry,frame);
  assert(result.points[1].join()==="17,-22,43" && result.points[2].join()==="17,-22,43",
    "Cached offsets or zero-offset parent copy differ");
  assert(result.rotations[1].join()==="1,1,1" && result.rotations[2].join()==="1,1,1","Chained rotations compounded");
  assert(result.points[3].join()==="77,88,99" && result.rotations[3].join()==="-3,-2,-1","Unvisited suffix was initialized");
  const grown=stepNativeAddedPose(definitions,geometry,{...result,activeCount:4});
  assert(grown.points[3].join()==="20480,20480,20480" && grown.rotations[3].join()==="-3,-2,-1",
    "Inactive visited slot failed to reset XYZ or lost stale rotations");
  assert(JSON.stringify({definitions,geometry,frame})===before,"Pose update mutated input snapshots");
  result.points[0][0]=0;result.rotations[3][0]=0;
  assert(frame.points[0][0]===1 && frame.rotations[3][0]===-3,"Untouched rows were not detached");
});
test("native group commands feed cached pose offsets without scaling twice or filtering inactive parents", () => {
  const fixture=addedGroupFixture(),definitions=fixture.definitions.map((ball,index)=>({...ball,parent:index===0?0:index+1}));
  const command={group:0,value:50,force:true,headBalls:[]};
  const first=setNativeAddedGroupGeometry(fixture.state,definitions,fixture.geometry,command);
  const frame={baseBallCount:2,activeCount:first.state.activeCount,
    points:[[32767,-32768,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]],rotations:Array.from({length:5},()=>[0,0,0])};
  const pose=stepNativeAddedPose(definitions,first.geometry,frame);
  assert(pose.points[2].join()==="-32767,32766,1","Half activity was reapplied or short wrapping differs");
  assert(pose.points[3].join()==="20480,20480,20480" && pose.points[4].join()==="20477,20483,20479",
    "Active child did not use its inactive parent's current scratch record");
  const second=setNativeAddedGroupGeometry(first.state,definitions,first.geometry,{...command,group:1,value:100});
  const active=stepNativeAddedPose(definitions,second.geometry,{...pose,activeCount:second.state.activeCount});
  assert(active.points[3].join()==="-32759,32758,5" && active.points[4].join()==="-32762,32761,4",
    "Newly activated nonzero group failed to rebuild its chain");
});
test("native added poses preserve inactive rotations through shrink and reactivation", () => {
  const definitions=[{parent:0}],geometry={offsets:[[1,0,0]],addedActivity:[1]};
  const frame={baseBallCount:1,activeCount:2,points:[[0,0,0],[5,6,7]],rotations:[[0,64,0],[3,4,5]]};
  const on=stepNativeAddedPose(definitions,geometry,frame);
  const off=stepNativeAddedPose(definitions,{...geometry,addedActivity:[-1]},on);
  assert(off.rotations[1].join()==="0,64,0" && off.points[1].join()==="20480,20480,20480","Inactive record lost prior rotation");
  const shrunk=stepNativeAddedPose(definitions,geometry,{...off,activeCount:1});
  assert(shrunk.points[1].join()===off.points[1].join(),"Inactive suffix was recomputed");
  const again=stepNativeAddedPose(definitions,geometry,{...shrunk,activeCount:2,rotations:[[0,0,0],shrunk.rotations[1]]});
  assert(again.points[1].join()==="1,0,0" && again.rotations[1].join()==="0,0,0","Reactivation reused stale parent rotation");
});
test("native added poses reject invalid prefixes parents and scratch caches atomically", () => {
  const definitions=[{parent:0}],geometry={offsets:[[1,0,0]],addedActivity:[1]};
  const frame={baseBallCount:1,activeCount:2,points:[[0,0,0],[1,2,3]],rotations:[[0,0,0],[1,2,3]]};
  const before=JSON.stringify({definitions,geometry,frame});
  const cases=[
    [definitions,geometry,{...frame,activeCount:0}],[definitions,geometry,{...frame,activeCount:3}],
    [[{parent:1}],geometry,frame],[Array(1),geometry,frame],
    [definitions,{...geometry,offsets:[Array(3)]},frame],
    [definitions,{...geometry,addedActivity:[.5]},frame],
    [definitions,geometry,{...frame,points:[[32768,0,0],[1,2,3]]}],
    [definitions,geometry,{...frame,rotations:[[0,0,0],[128,0,0]]}],
  ];
  for(const args of cases) {
    let rejected=false;try {stepNativeAddedPose(...args);} catch {rejected=true;}
    assert(rejected,"Malformed added pose accepted");
  }
  assert(JSON.stringify({definitions,geometry,frame})===before,"Invalid pose committed partial state");
});

test("native signed rounding preserves half boundaries and rejects unsafe integer conversion", () => {
  for(const [value,expected] of [[.5,1],[-.5,-1],[.49999999999999994,0],[-.49999999999999994,0],
    [2147483647.25,2147483647],[-2147483648.25,-2147483648],[-0,0]]) {
    assert(Object.is(nativeSignedRound(value),expected),"Native signed rounding boundary differs");
  }
  for(const value of [NaN,Infinity,-Infinity,2147483647.5,-2147483648.5,"1"]) {
    let rejected=false;try {nativeSignedRound(value);} catch {rejected=true;}
    assert(rejected,"Unsafe native rounding accepted");
  }
});
test("native added-group geometry resets matching definitions and preserves referenced diameter caches", () => {
  const fixture=addedGroupFixture(),before=JSON.stringify(fixture),command={group:0,value:50,force:false,headBalls:[]};
  const result=setNativeAddedGroupGeometry(fixture.state,fixture.definitions,fixture.geometry,command);
  assert(result.updated && result.geometry.offsets.map(row=>row.join()).join(";")==="2,-2,1;80,81,82;-3,3,-1",
    "Native group offset rounding or selection differs");
  assert(result.geometry.diameters.join()==="3,81,71","Own diameter scaling overwrote a reference or another group");
  assert(result.geometry.addedActivity.join()==="50,0,50","Setter did not refresh all added activity slots");
  const repeat=setNativeAddedGroupGeometry(result.state,fixture.definitions,result.geometry,{...command,force:true});
  assert(JSON.stringify(repeat.geometry)===JSON.stringify(result.geometry),"Forced update compounded previously scaled geometry");
  const restored=setNativeAddedGroupGeometry(repeat.state,fixture.definitions,repeat.geometry,{...command,value:100});
  assert(restored.geometry.offsets[0].join()==="3,-3,1" && restored.geometry.offsets[2].join()==="-5,5,-1" &&
    restored.geometry.diameters.join()==="5,81,71","Full activity did not restore original definitions");
  assert(JSON.stringify(fixture)===before,"Group geometry update mutated its inputs");
});
test("native added-group geometry honors no-op and lock guards before changing any cache", () => {
  const fixture=addedGroupFixture(),command={group:1,value:0,force:false,headBalls:[]};
  const skipped=setNativeAddedGroupGeometry(fixture.state,fixture.definitions,fixture.geometry,command);
  assert(!skipped.updated && JSON.stringify(skipped.geometry)===JSON.stringify(fixture.geometry),"Skipped update refreshed stale caches");
  const forced=setNativeAddedGroupGeometry(fixture.state,fixture.definitions,fixture.geometry,{...command,force:true});
  assert(forced.updated && forced.geometry.offsets[1].join()==="0,0,0" &&
    forced.geometry.diameters.join()==="91,0,71" && forced.geometry.addedActivity.join()==="0,0,0",
    "Forced zero activity failed to refresh geometry and activity caches");
  const locked=updateNativeDepthOrderGroups(fixture.state,depthGroups([0,1,0],[-1,0]));
  const unchanged=setNativeAddedGroupGeometry(locked,fixture.definitions,fixture.geometry,{...command,group:0,value:100,force:true});
  assert(!unchanged.updated && JSON.stringify(unchanged.geometry)===JSON.stringify(fixture.geometry),"Locked group recomputed geometry");
  skipped.geometry.offsets[0][0]=0;skipped.geometry.diameters[0]=0;skipped.geometry.addedActivity[0]=0;
  assert(fixture.geometry.offsets[0][0]===90 && fixture.geometry.diameters[0]===91 &&
    fixture.geometry.addedActivity[0]===-9,"Skipped update returned shared geometry arrays");
});
test("native group geometry reinterprets the raw activity word as unsigned only for its scale", () => {
  const definitions=[{addGroup:0,offset:[-1,0,1],sizeValue:1,sizeReference:null}];
  const geometry={offsets:[[0,0,0]],diameters:[0],addedActivity:[0]};
  const result=setNativeAddedGroupGeometry(createNativeDepthOrderState(1,2),definitions,geometry,
    {group:0,value:-1,force:true,headBalls:[]});
  assert(result.geometry.offsets[0].join()==="-42949673,0,42949673" && result.geometry.diameters[0]===42949673,
    "Native scale used signed activity rather than the zero-extended raw word");
  assert(result.geometry.addedActivity[0]===-1 && result.state.groupActivity[0]===-1 &&
    result.state.activeCount===1,"Unsigned scale leaked into signed activity/eligibility");
});
test("native group geometry rejects malformed caches and rolls back staged order state on overflow", () => {
  const fixture=addedGroupFixture(),before=JSON.stringify(fixture),command={group:0,value:200,force:true,headBalls:[]};
  for(const patch of [{offset:[2147483647,0,0]},{offset:[0,0,0],sizeValue:2147483647},
    {offset:Array(3)},{offset:[0,.5,0]},{sizeReference:2},{sizeReference:undefined},{addGroup:16}]) {
    const definitions=fixture.definitions.map((ball,index)=>index===0?{...ball,...patch}:ball);
    let rejected=false;try {setNativeAddedGroupGeometry(fixture.state,definitions,fixture.geometry,command);} catch {rejected=true;}
    assert(rejected,"Invalid or overflowing group geometry accepted");
  }
  for(const patch of [{offsets:[]},{offsets:Array(3)},{diameters:[0,0]},{diameters:Array(3)},
    {addedActivity:Array(3)},{addedActivity:[0,0,2147483648]}]) {
    let rejected=false;try {setNativeAddedGroupGeometry(fixture.state,fixture.definitions,{...fixture.geometry,...patch},command);} catch {rejected=true;}
    assert(rejected,"Malformed group geometry cache accepted");
  }
  const references=fixture.definitions.map(ball=>({...ball,offset:[0,0,0],sizeValue:2147483647,sizeReference:0}));
  const result=setNativeAddedGroupGeometry(fixture.state,references,fixture.geometry,command);
  assert(result.geometry.diameters.join()===fixture.geometry.diameters.join(),"Referenced slots unnecessarily scaled overflowing own sizes");
  assert(JSON.stringify(fixture)===before,"Failed group geometry update committed order or cache changes");
});

test("native group commands skip unchanged values unless forced without confusing setter force with draw reset", () => {
  const initial=createNativeDepthOrderState(2,3),command={group:1,value:0,force:false,addedGroups:[1],headBalls:[]};
  const skipped=setNativeDepthOrderGroup(initial,command);
  assert(!skipped.updated && JSON.stringify(skipped.state)===JSON.stringify(initial),
    "Unchanged command committed group masks or altered pending state");
  const forced=setNativeDepthOrderGroup(initial,{...command,force:true});
  assert(forced.updated && forced.state.groupMasks.join()==="0,0" && forced.state.pendingReset,
    "Forced unchanged command did not execute the group observation");
  const drawn=stepNativeDepthOrderState(forced.state,depthDraw([0,0,0]));
  const refreshed=setNativeDepthOrderGroup(drawn,{...command,force:true});
  assert(refreshed.updated && !refreshed.state.pendingReset,"Setter force incorrectly forced a zero-threshold draw");
  assert(initial.groupActivity.every(value=>value===0) && initial.groupMasks.join()==="-1,-1","Command mutated constructor state");
});
test("native current minus-one group lock precedes both equality and force checks", () => {
  const observed=updateNativeDepthOrderGroups(createNativeDepthOrderState(2,3),depthGroups([1],[1,-1]));
  const locked=stepNativeDepthOrderState(observed,depthDraw([0,0,0])),before=JSON.stringify(locked);
  for(const value of [-1,0,100]) for(const force of [false,true]) {
    const result=setNativeDepthOrderGroup(locked,{group:1,value,force,addedGroups:[1],headBalls:[]});
    assert(!result.updated && JSON.stringify(result.state)===before,"Locked group accepted a forced or changed command");
    result.state.groupActivity[1]=0;result.state.groupMasks[0]=99;result.state.order[0]=99;
    assert(JSON.stringify(locked)===before,"Skipped command returned shared mutable state");
  }
  const otherNegative=updateNativeDepthOrderGroups(createNativeDepthOrderState(2,3),depthGroups([1],[1,-2]));
  assert(setNativeDepthOrderGroup(otherNegative,{group:1,value:1,force:false,addedGroups:[1],headBalls:[]}).updated,
    "A negative value other than minus one was treated as locked");
});
test("native group commands update one raw word and feed sign resets, declared masks and lock transitions", () => {
  let state=updateNativeDepthOrderGroups(createNativeDepthOrderState(2,3),depthGroups([1],[1,0]));
  state=stepNativeDepthOrderState(state,depthDraw([0,0,0]));
  const original=JSON.stringify(state),metadata={addedGroups:[1],headBalls:[]};
  const activated=setNativeDepthOrderGroup(state,{...metadata,group:1,value:50,force:false});
  assert(activated.updated && activated.state.activeCount===3 && activated.state.pendingReset &&
    activated.state.groupActivity.join()===[1,50,...Array(14).fill(0)].join(),"Command failed to update exactly its activity word");
  const drawn=stepNativeDepthOrderState(activated.state,depthDraw([0,0,0]));
  const magnitude=setNativeDepthOrderGroup(drawn,{...metadata,group:1,value:75,force:false});
  assert(magnitude.updated && !magnitude.state.pendingReset,"Positive magnitude update reset ordering");
  const unused=setNativeDepthOrderGroup(magnitude.state,{...metadata,group:15,value:47,force:false});
  assert(unused.updated && unused.state.groupActivity[15]===47 && !unused.state.pendingReset &&
    unused.state.groupMasks.join()==="3,0","Unused activity storage affected declared group masks");
  const lock=setNativeDepthOrderGroup(unused.state,{...metadata,group:1,value:-1,force:false});
  assert(lock.updated && lock.state.groupActivity[1]===-1 && lock.state.activeCount===2 &&
    lock.state.pendingReset,"Minus-one write did not update order-side state");
  assert(!setNativeDepthOrderGroup(lock.state,{...metadata,group:1,value:0,force:true}).updated,
    "Forced command unlocked a stored minus-one value");
  assert(JSON.stringify(state)===original,"Command chain mutated an earlier state");
});
test("native group command validation and all lifecycle branches preserve detached activity storage", () => {
  const initial=createNativeDepthOrderState(2,3),before=JSON.stringify(initial);
  const command={group:1,value:1,force:false,addedGroups:[1],headBalls:[]};
  for(const patch of [{group:-1},{group:16},{group:.5},{value:2147483648},{value:-2147483649},{value:NaN},
    {force:1},{force:undefined},{addedGroups:[]},{headBalls:[3]}]) {
    let rejected=false;try {setNativeDepthOrderGroup(initial,{...command,...patch});} catch {rejected=true;}
    assert(rejected,"Invalid group command accepted");
  }
  for(const groupActivity of [undefined,Array(15).fill(0),Array(16),Array(16).fill(NaN)]) {
    let rejected=false;try {setNativeDepthOrderGroup({...initial,groupActivity},command);} catch {rejected=true;}
    assert(rejected,"Invalid current activity storage accepted");
  }
  assert(JSON.stringify(initial)===before,"Invalid command changed its input");
  const observation=depthGroups([1],[1,1]),observed=updateNativeDepthOrderGroups(initial,observation);
  observation.groupActivity[1]=99;
  assert(observed.groupActivity[1]===1,"Observation retained input activity storage");
  const drawn=stepNativeDepthOrderState(observed,depthDraw([0,0,0]));
  drawn.groupActivity[1]=99;
  assert(observed.groupActivity[1]===1 && initial.groupActivity[1]===0,"Draw retained previous activity storage");
});

test("native reset state starts with identity storage, base-only prefix and a pending zero-threshold draw", () => {
  for(const [base,total] of [[0,2],[257,300],[3,2],[2,513],[1,undefined],[1,1.5]]) {
    let rejected=false;try {createNativeDepthOrderState(base,total);} catch {rejected=true;}
    assert(rejected,"Invalid lifecycle storage size accepted");
  }
  const initial=createNativeDepthOrderState(2,4);
  assert(initial.order.join()==="0,1,2,3" && initial.activeCount===2,"Initial lifecycle prefix/storage differs");
  assert(initial.groupMasks.join()==="-1,-1" && initial.pendingReset,"Initial reset cache differs");
  const observed=updateNativeDepthOrderGroups(initial,depthGroups([1,2],[1,1,1]));
  assert(observed.activeCount===4 && observed.groupMasks.join()==="7,0" && observed.pendingReset,"Initial group observation differs");
  const drawn=stepNativeDepthOrderState(observed,depthDraw([0,1,2,3]));
  assert(drawn.order.join()==="3,2,1,0" && !drawn.pendingReset,"First draw did not consume exactly one zero-threshold reset");
  assert(initial.order.join()==="0,1,2,3" && initial.groupMasks.join()==="-1,-1","Initialization or observation was mutated");
});
test("native group magnitude changes retain four-unit ordering while explicit presentation resets sort at zero", () => {
  const groups=depthGroups([1],[100,100]);
  let state=updateNativeDepthOrderGroups(createNativeDepthOrderState(2,3),groups);
  state=stepNativeDepthOrderState(state,depthDraw([0,1,2]));
  const changed=updateNativeDepthOrderGroups(state,depthGroups([1],[1,37]));
  assert(!changed.pendingReset && changed.order.join()==="2,1,0","Positive magnitude change caused an ordering reset");
  const normal=stepNativeDepthOrderState(changed,depthDraw([-2,1,0]));
  assert(normal.order.join()==="2,1,0","Ordinary draw ignored the four-unit deadband");
  const forced=stepNativeDepthOrderState(changed,depthDraw([-2,1,0],{forceReset:true}));
  assert(forced.order.join()==="1,2,0" && !forced.pendingReset,"Explicit reset was not consumed at zero threshold");
  const next=stepNativeDepthOrderState(forced,depthDraw([0,0,1]));
  assert(next.order.join()==="1,2,0","Forced reset leaked into the next draw");
});
test("native group resets remain latched when activity and prefix changes are undone before drawing", () => {
  const groups=depthGroups([1,2],[1,1,1]),draw=depthDraw([0,1,2,3]);
  let state=updateNativeDepthOrderGroups(createNativeDepthOrderState(2,4),groups);
  state=stepNativeDepthOrderState(state,draw);
  const off=updateNativeDepthOrderGroups(state,depthGroups([1,2],[1,1,0]));
  assert(off.order.join()==="0,2,1,3" && off.activeCount===3 && off.pendingReset,
    "Group observation sorted instead of only repairing the prefix");
  const back=updateNativeDepthOrderGroups(off,groups);
  assert(back.groupMasks.join()===state.groupMasks.join() && back.order.join()==="0,2,1,3" && back.pendingReset,
    "Returning to old group signs erased an unconsumed reset or restored an old permutation");
  const drawn=stepNativeDepthOrderState(back,draw);
  assert(drawn.order.join()==="3,2,1,0" && !drawn.pendingReset,"Latched reset did not affect the eventual draw");
  const repeat=stepNativeDepthOrderState(updateNativeDepthOrderGroups(
    updateNativeDepthOrderGroups(state,depthGroups([1,2],[1,1,0])),groups),draw);
  assert(JSON.stringify(repeat)===JSON.stringify(drawn),"Multiple-update draw replay differs");
});
test("native group masks cover declared gaps but ignore storage beyond the highest added group", () => {
  let state=updateNativeDepthOrderGroups(createNativeDepthOrderState(2,4),depthGroups([1,2],[1,0,0],[3]));
  assert(state.activeCount===4,"Inactive native head-flag exception did not retain the prefix");
  state=stepNativeDepthOrderState(state,depthDraw([0,0,0,0]));
  const activities=Array(16).fill(0);activities[0]=1;activities[15]=100;
  const unused=updateNativeDepthOrderGroups(state,{addedGroups:[1,2],groupActivity:activities,headBalls:[3]});
  assert(!unused.pendingReset && unused.groupMasks.join()==="1,0","Undeclared storage activity changed the masks");
  activities[1]=1;
  const sameCount=updateNativeDepthOrderGroups(unused,{addedGroups:[1,2],groupActivity:activities,headBalls:[3]});
  assert(sameCount.activeCount===4 && sameCount.pendingReset,"Sign change was ignored because the prefix length stayed fixed");
  const high=updateNativeDepthOrderGroups(createNativeDepthOrderState(1,2),depthGroups([15],Array(16).fill(1)));
  assert(high.groupMasks.join()==="65535,0","Declared group gaps or stock bit 15 were lost");
  const none=updateNativeDepthOrderGroups(createNativeDepthOrderState(2,2),depthGroups([],Array(16).fill(1)));
  assert(none.groupMasks.join()==="0,0" && none.activeCount===2,"No-addition model read undeclared group activity");
  const negative=updateNativeDepthOrderGroups(createNativeDepthOrderState(1,2),depthGroups([0],[-1]));
  assert(negative.activeCount===1 && negative.groupMasks.join()==="0,0","Negative activity was treated as active");
});
test("native group lifecycle rejects malformed observations and failures preserve pending state", () => {
  const state=createNativeDepthOrderState(2,3),groups=depthGroups([1],[1,1]),before=JSON.stringify(state);
  for(const patch of [{groupActivity:Array(15).fill(0)},{groupActivity:Array(17).fill(0)},
    {groupActivity:Array(16)},{groupActivity:Array(16).fill(2147483648)},
    {addedGroups:[]},{addedGroups:[16]},{addedGroups:[-1]},{addedGroups:[.5]},
    {headBalls:[3]},{headBalls:[0,0]},{headBalls:Array(1)}]) {
    let rejected=false;try {updateNativeDepthOrderGroups(state,{...groups,...patch});} catch {rejected=true;}
    assert(rejected,"Invalid native group observation accepted");
  }
  for(const patch of [{pendingReset:1},{groupMasks:[0]},{groupMasks:Array(2)},
    {activeCount:1},{activeCount:4},{order:[2,1,0]},{baseBallCount:257}]) {
    let rejected=false;try {updateNativeDepthOrderGroups({...state,...patch},groups);} catch {rejected=true;}
    assert(rejected,"Malformed lifecycle state accepted");
  }
  for(const frame of [undefined,depthOrderFrame([0,0,0]),depthDraw([0,0]),depthDraw([0,0,0],{forceReset:1})]) {
    let rejected=false;try {stepNativeDepthOrderState(state,frame);} catch {rejected=true;}
    assert(rejected,"Invalid native draw consumed reset state");
  }
  assert(JSON.stringify(state)===before,"Failed observation/draw consumed the pending reset");
  for(const invalid of [null,undefined]) {
    let rejected=false;try {updateNativeDepthOrderGroups(state,invalid);} catch {rejected=true;}
    assert(rejected,"Missing group observation accepted");
  }
  const observed=updateNativeDepthOrderGroups(state,groups),drawn=stepNativeDepthOrderState(observed,depthDraw([0,1,2]));
  drawn.order[0]=99;drawn.groupMasks[0]=99;
  assert(!observed.order.includes(99) && observed.groupMasks[0]!==99 && state.groupMasks[0]===-1,
    "Lifecycle results share order or mask arrays");
});

test("native depth order initializes detached identity slots through the 512-ball limit", () => {
  const first=createNativeDepthOrder(512),second=createNativeDepthOrder(512);
  assert(first.every((value,index)=>value===index),"Initial order is not identity");
  first.reverse();
  assert(second[0]===0 && second[511]===511,"Initial depth orders share storage");
  assert(stepNativeDepthOrder([0],depthOrderFrame([-32768])).join()==="0","Single-slot order differs");
});
test("native depth order uses strict four-unit hysteresis and retains previous ties", () => {
  let order=createNativeDepthOrder(2);
  for(const [depth,expected] of [[4,"0,1"],[5,"1,0"],[0,"1,0"],[-4,"1,0"],[-5,"0,1"]]) {
    order=stepNativeDepthOrder(order,depthOrderFrame([0,depth]));
    assert(order.join()===expected,"Depth hysteresis lost the previous ordering or used an inclusive threshold");
  }
  assert(stepNativeDepthOrder([0,1],depthOrderFrame([0,4],{threshold:0})).join()==="1,0",
    "Zero-threshold reset did not sort a small positive difference");
  assert(stepNativeDepthOrder([1,0],depthOrderFrame([7,7],{threshold:0})).join()==="1,0",
    "Zero-threshold sort replaced persistent ties with index order");
  assert(stepNativeDepthOrder([0,1],depthOrderFrame([-32768,32767])).join()==="1,0",
    "Signed-short depth difference wrapped before comparison");
});
test("native depth order repeats whole adjacent passes and includes every slot", () => {
  const depths=Array.from({length:512},(_,index)=>index*6-1536),original=createNativeDepthOrder(512);
  const order=stepNativeDepthOrder(original,depthOrderFrame(depths));
  assert(order.every((value,index)=>value===511-index),"Bubble passes stopped early or discarded slots");
  assert(original.every((value,index)=>value===index),"Depth ordering mutated its input");
  assert(stepNativeDepthOrder([0,1,2],depthOrderFrame([0,3,6])).join()==="0,1,2",
    "Local deadband was replaced with a global comparison or intermediate slots were filtered");
  for(const a of [-1,0,1]) for(const b of [-1,0,1]) for(const c of [-1,0,1]) {
    const values=[a,b,c], prior=[2,0,1];
    const expected=prior.slice().sort((x,y)=>values[y]-values[x]);
    assert(stepNativeDepthOrder(prior,depthOrderFrame(values,{threshold:0})).join()===expected.join(),
      "Zero-threshold result differs from stable descending depth");
  }
});
test("native prefix repair swaps first eligible tail entries without filtering or resetting ties", () => {
  const initial=[4,2,0,5,1,3],frame=depthOrderFrame(Array(6).fill(0),{activeCount:3,threshold:0});
  const shrunk=stepNativeDepthOrder(initial,frame);
  assert(shrunk.join()==="1,2,0,5,4,3","Native repair was replaced with stable filtering or identity initialization");
  const grown=stepNativeDepthOrder(shrunk,{...frame,activeCount:5});
  assert(grown.join()==="1,2,0,3,4,5","Growing prefix lost its stored tail or previous tie order");
  assert(initial.join()==="4,2,0,5,1,3" && shrunk.join()==="1,2,0,5,4,3","Prefix repair mutated prior states");
  const reversed=[5,4,3,2,1,0];
  const small=stepNativeDepthOrder(reversed,{...frame,activeCount:2});
  assert(small.join()==="1,0,3,2,5,4","Repair did not restart its tail search for each displaced slot");
  assert(stepNativeDepthOrder(small,{...frame,activeCount:6}).join()===small.join(),"Growth reset tied slots to identity");
});
test("native prefix sorting excludes tail depths and repairs before signed depth and face ordering", () => {
  const frame=depthOrderFrame([0,9,3,32767,-32768,100],{activeCount:3,threshold:0});
  const result=stepNativeDepthOrder([4,2,0,5,1,3],frame);
  assert(result.join()==="1,2,0,5,4,3","Stored tail depths participated in prefix sorting");
  const eyes=depthOrderFrame([4,3,2,0,32767,32767],{
    activeCount:4,threshold:0,headBall:0,eyeBalls:[1,2],mouthBalls:[3,-1,-1,-1],
  });
  const initial=[5,1,2,3,4,0],prepared=stepNativeDepthOrder(initial,eyes);
  assert(prepared.join()==="0,1,2,3,4,5","Face corrections or prefix repair moved inactive tail IDs");
  const mouth=depthOrderFrame(Array(9).fill(0),{
    activeCount:7,threshold:0,headBall:4,eyeBalls:[5,6],mouthBalls:[0,1,2,3],
  });
  assert(stepNativeDepthOrder([2,3,1,0,4,5,8,7,6],mouth).join()==="0,2,1,3,4,5,6,7,8",
    "Mouth schedule did not consume the repaired prefix positions");
});
test("native prefix schedules replay shrink and growth without sharing or discarding state", () => {
  const initial=Array.from({length:512},(_,index)=>511-index);
  const depths=Array.from({length:512},(_,index)=>index%17-8);
  const schedule=[512,67,1,256,68,512,67];
  const run=()=>{
    let order=initial;
    return schedule.map(activeCount=>order=stepNativeDepthOrder(order,depthOrderFrame(depths,{activeCount,threshold:0})));
  };
  const first=run(),second=run();
  assert(JSON.stringify(first)===JSON.stringify(second),"Prefix transition replay differs");
  first.forEach((order,frame)=>{
    const count=schedule[frame];
    assert(order.length===512 && new Set(order).size===512,"Prefix transition lost stored slots");
    assert(order.slice(0,count).every(ball=>ball<count) && order.slice(count).every(ball=>ball>=count),
      "Prefix transition retained an out-of-prefix ID");
    assert(order.slice(1,count).every((ball,index)=>depths[order[index]]>=depths[ball]),
      "Zero-threshold transition did not sort the repaired prefix");
    assert(stepNativeDepthOrder(order,depthOrderFrame(depths,{activeCount:count})).join()===order.join(),
      "Unchanged four-unit step disturbed repaired order");
  });
  first[0][0]=-1;
  assert(!first[1].includes(-1) && !second[0].includes(-1) && initial[0]===511,"Prefix timeline arrays alias each other");
});
test("native prefix transitions reject invalid counts, out-of-prefix keys and unprepared four-unit steps", () => {
  const initial=[2,1,0],frame=depthOrderFrame([0,0,0],{activeCount:2,threshold:0}),before=JSON.stringify(frame);
  for(const patch of [{activeCount:0},{activeCount:4},{activeCount:1.5},{activeCount:null},{activeCount:NaN},
    {activeCount:true},{headBall:2},{eyeBalls:[0,2]},{mouthBalls:[0,-1,-1,2]},{threshold:4}]) {
    let rejected=false;try {stepNativeDepthOrder(initial,{...frame,...patch});} catch {rejected=true;}
    assert(rejected,"Invalid active-prefix transition accepted");
  }
  assert(initial.join()==="2,1,0" && JSON.stringify(frame)===before,"Failed prefix repair mutated its inputs");
  assert(stepNativeDepthOrder([1,0,2],{...frame,threshold:4}).join()==="1,0,2",
    "Valid persisted prefix incorrectly required another zero-threshold step");
});
test("native eye order repairs second then first eye and requires head, both eyes and jaw", () => {
  const frame=depthOrderFrame([4,3,2,0],{headBall:0,eyeBalls:[1,2],mouthBalls:[3,-1,-1,-1]});
  assert(stepNativeDepthOrder([1,2,0,3],frame).join()==="0,1,2,3","Eye repair order differs");
  for(const extra of [{headBall:-1},{eyeBalls:[-1,2]},{eyeBalls:[1,-1]},{mouthBalls:[-1,3,2,1]}]) {
    assert(stepNativeDepthOrder([1,2,0,3],{...frame,...extra}).join()==="1,2,0,3",
      "Incomplete native face keys did not bypass all face corrections");
  }
  for(const depths of [[3,3,3,0],[0,1,2,0]]) {
    assert(stepNativeDepthOrder([1,2,0,3],{...frame,depths}).join()==="1,2,0,3",
      "Eye repair ignored its strictly-closer depth condition");
  }
});
test("native mouth correction preserves the fixed growing-prefix schedule rather than fully sorting", () => {
  const frame=depthOrderFrame(Array(7).fill(0),{headBall:4,eyeBalls:[5,6],mouthBalls:[0,1,2,3]});
  const initial=[2,3,1,0,4,5,6],once=stepNativeDepthOrder(initial,frame);
  assert(once.join()==="0,2,1,3,4,5,6","Mouth correction was replaced with a complete sort");
  const twice=stepNativeDepthOrder(once,frame);
  assert(twice.join()==="0,1,2,3,4,5,6","Subsequent mouth repair lost persistent positions");
  assert(stepNativeDepthOrder(twice,frame).join()===twice.join(),"Settled mouth correction changed");
  for(let slot=1;slot<4;slot++) {
    const mouthBalls=frame.mouthBalls.slice();mouthBalls[slot]=-1;
    assert(stepNativeDepthOrder(initial,{...frame,mouthBalls}).join()===initial.join(),"Incomplete mouth keys enabled mouth repair");
  }
});
test("native order replay is immutable and histories inside the deadband remain distinct", () => {
  const frames=[[0,9,-2],[0,4,-2],[1,1,1],[0,-5,8]].map(depths=>depthOrderFrame(depths));
  const before=JSON.stringify(frames),initial=createNativeDepthOrder(3);
  const run=()=>{let order=initial;return frames.map(frame=>(order=stepNativeDepthOrder(order,frame)));};
  const first=run(),second=run();
  assert(JSON.stringify(first)===JSON.stringify(second),"Depth order replay differs");
  assert(JSON.stringify(frames)===before && initial.join()==="0,1,2","Order replay mutated geometry or initial state");
  first[0][0]=99;
  assert(second[0][0]!==99 && !first[1].includes(99),"Order frame arrays are shared");
  const frame=depthOrderFrame([0,4]);
  assert(stepNativeDepthOrder([0,1],frame).join()!==stepNativeDepthOrder([1,0],frame).join(),
    "Order was recomputed from scratch instead of preserving history");
});
test("native order rejects incomplete permutations, invalid depths and ambiguous face inputs", () => {
  const frame=depthOrderFrame([0,1]),initial=[0,1],before=JSON.stringify(frame);
  for(const count of [0,513,-1,1.5,undefined]) {
    let rejected=false;try {createNativeDepthOrder(count);} catch {rejected=true;}
    assert(rejected,"Invalid native slot count accepted");
  }
  for(const order of [[],[0,0],[0,2],[0,-1],Array(2),[0,.5],null]) {
    let rejected=false;try {stepNativeDepthOrder(order,frame);} catch {rejected=true;}
    assert(rejected,"Invalid native permutation accepted");
  }
  for(const extra of [{depths:[0]},{depths:[0,32768]},{depths:[-32769,0]},{depths:Array(2)},
    {depths:[0,NaN]},{depths:[0,.5]},{threshold:-1},{threshold:1},{threshold:undefined},
    {headBall:2},{headBall:-2147483649},{eyeBalls:[0]},{eyeBalls:Array(2)},
    {mouthBalls:[-1,-1,-1]},{mouthBalls:[-1,-1,2,-1]},{mouthBalls:undefined}]) {
    let rejected=false;try {stepNativeDepthOrder(initial,{...frame,...extra});} catch {rejected=true;}
    assert(rejected,"Invalid native ordering frame accepted");
  }
  assert(initial.join()==="0,1" && JSON.stringify(frame)===before,"Invalid order inputs were mutated");
});

function depthOrderModel() {
  const palette=Array(256).fill("#555555");palette[10]="#ff0000";palette[11]="#00ff00";
  const frames=[[0,0,0,0,0,0],[0,3,6,0,0,0],[0,3,9,0,0,0]].map(depths=>depths.map(z=>[0,0,z]));
  return {
    baseBallCount:6,palette,frames,frameRadii:frames.map(()=>Array(6).fill(6)),
    frameRotations:frames.map(()=>Array.from({length:6},()=>[0,0,0])),
    balls:Array.from({length:6},(_,index)=>({radius:6,visible:index===0 || index===2,
      colorIndex:index===2?11:10,color:palette[index===2?11:10],texture:-1,fuzz:0,outline:-1,outlineColor:"#000000"})),
    lines:[],paintballs:[],attachments:{balls:[],lines:[]},shading:{referenceBalls:[-1,-1]},
    depthOrder:{headBall:-1,mouthBalls:[-1,-1,-1,-1]},
    eyes:{right:{ball:1,iris:4,color:palette[10],irisColor:palette[10]},
      left:{ball:3,iris:5,color:palette[10],irisColor:palette[10]},
      lidColor:palette[10],colorIndex:10,defaultColorIndex:10,material:0},
  };
}
function groupTimelineFixture() {
  const base=depthOrderModel();
  const additions=[{...base.balls[0],parent:0,offset:[3,-3,4],sizeValue:8,sizeReference:null,addGroup:0,omitted:false},
    {...base.balls[0],parent:0,offset:[0,0,6],sizeValue:4,sizeReference:0,addGroup:1,omitted:false,visible:false}];
  const commands=[
    [{group:0,value:100,force:false},{group:1,value:100,force:false}],
    [{group:0,value:0,force:false},{group:0,value:100,force:false}],
    [{group:0,value:50,force:false}],
    [{group:0,value:50,force:false},{group:1,value:0,force:false}],
    [{group:0,value:50,force:true}],[],
    [{group:0,value:-1,force:false}],
    [{group:0,value:100,force:true},{group:1,value:100,force:false}],
  ];
  const pose=()=>({points:[[0,0,5],[0,0,3],[0,0,1],[0,0,0],[0,0,-2],[0,0,-9],[99,99,99],[99,99,99]],
    rotations:Array.from({length:8},()=>[0,0,0])});
  const model={...base,balls:[...base.balls.map(ball=>({...ball,omitted:!ball.visible})),...additions],
    attachments:{balls:additions,lines:[]},attachmentMode:"raw-parent-offsets",headRotation:{pivot:0,balls:[0,6]},
    frames:commands.map(()=>pose().points),frameRotations:commands.map(()=>pose().rotations),frameRadii:commands.map(()=>Array(8).fill(6))};
  const input={projections:false,state:createNativeDepthOrderState(6,8),
    geometry:{offsets:additions.map(ball=>ball.offset.slice()),diameters:[8,4],addedActivity:[0,0]},
    frames:commands.map((commands,index)=>({commands,pose:pose(),headRotation:index===2?[0,64,0]:[0,0,0],
      pointScale:index===2?128:256,forceReset:index===5,
      sizing:{baseDiameters:Array(6).fill(12),sizeOffsets:Array(8).fill(0),radii:Array(8).fill(0),scale:256,
        drawSmallBalls:true,changes:[],eyeOffsets:[{ball:-1,delta:0},{ball:-1,delta:0}]}}))};
  return {model,input};
}
test("group timelines latch between-draw command resets and keep setter force separate", () => {
  const {model,input}=groupTimelineFixture(),before=JSON.stringify({model,input});
  const result=prepareNativeGroupTimeline(model,input),prepared=result.model;
  assert(prepared.nativeGroupTimeline.map(frame=>frame.threshold).join()==="0,0,4,0,4,0,0,0",
    "Command batches lost reset latches or confused setter force with draw reset");
  assert(prepared.nativeDepthOrder.activeCounts.join()==="8,8,8,7,7,7,7,8","Group extent history differs");
  assert(prepared.nativeGroupTimeline[3].updated.join()==="false,true" &&
    prepared.nativeGroupTimeline[7].updated.join()==="false,true","Equality or locked command guards were lost");
  assert(result.state.groupActivity[0]===-1 && !result.state.pendingReset,"Final state did not consume the draw reset");
  assert(JSON.stringify(prepareNativeGroupTimeline(model,input))===JSON.stringify(result),"Timeline replay is nondeterministic");
  assert(JSON.stringify({model,input})===before,"Timeline preparation mutated initial snapshots");
});
test("group timeline coordinates use scaled caches then head rotation and retain inactive scaling Z", () => {
  const {model,input}=groupTimelineFixture(),result=prepareNativeGroupTimeline(model,input).model;
  assert(result.frames[2][6].join()==="1,1,3","Head rotation or point scaling ran before cached attachment construction");
  assert(result.frames[6][6].join()==="20480,20480,-9","Inactive scaling guessed a Z sentinel instead of retaining the prior local");
  assert(result.frames[3][7].join()==="99,99,99" && result.frameRadii[3][7]===0,"Unvisited scratch tail was rewritten");
  assert(result.frameRadii[2][6]===2 && result.frameRadii[2][7]===10,"Own cache scaling or preserved reference diameter differs");
  assert(result.frameAddedActivity[6].join()==="-1,0" && result.headRotationFrames[2].join()==="0,64,0" &&
    result.headRotationBalls.join()==="0,6","Material activity or head basis inputs were not connected");
  assert(result.frameRotations[2][6].join()==="0,0,0","Head rotation replaced raw parent bytes");
});
test("cached poses split projection passes without rebuilding already-created children", () => {
  const definitions=[{parent:1},{parent:2}],geometry={offsets:[[10,0,0],[10,0,0]],addedActivity:[100,100]};
  const frame={baseBallCount:2,activeCount:4,points:[[10,0,0],[30,0,0],[99,99,99],[99,99,99]],
    rotations:Array.from({length:4},()=>[0,0,0])};
  const projections=[{anchor:1,target:2,percent:200},{anchor:0,target:1,percent:50},{anchor:2,target:1,percent:50}];
  const before=JSON.stringify({definitions,geometry,frame,projections});
  const result=stepNativeAddedPose(definitions,geometry,frame,projections);
  assert(result.points.map(point=>point[0]).join()==="10,30,40,40","Projection pass split or child rebuilding differs");
  assert(stepNativeAddedPose(definitions,geometry,frame).points.map(point=>point[0]).join()==="10,30,40,50",
    "Projection opt-out changed attachment construction");
  assert(JSON.stringify(result.rotations)===JSON.stringify(frame.rotations) &&
    JSON.stringify({definitions,geometry,frame,projections})===before,"Projection changed rotations or source snapshots");
});
test("added projection pass uses inactive sentinels and can read or write beyond the eligible prefix", () => {
  const definitions=[{parent:0},{parent:1}],geometry={offsets:[[1,2,3],[4,5,6]],addedActivity:[0,-1]};
  const frame={baseBallCount:2,activeCount:3,points:[[10,20,30],[30,40,50],[9,9,9],[100,200,300]],
    rotations:[[0,0,0],[1,2,3],[4,5,6],[7,8,9]]};
  const result=stepNativeAddedPose(definitions,geometry,frame,[
    {anchor:2,target:0,percent:0},{anchor:0,target:3,percent:50},{anchor:3,target:1,percent:0},
  ]);
  assert(result.points[0].join()==="20480,20480,20480" && result.points[2].join()==="20480,20480,20480",
    "Inactive anchor was filtered out of projection");
  assert(result.points[1].join()==="10290,10340,10390" && result.points[3].join()==="10290,10340,10390",
    "Stored-tail endpoint was skipped or read before the preceding projection");
  assert(JSON.stringify(result.rotations)===JSON.stringify(frame.rotations),"Inactive or tail projection overwrote rotation bytes");
});
test("cached pose projection retains signed multiply division and word wrapping", () => {
  const definitions=[{parent:0}],geometry={offsets:[[20,-20,0]],addedActivity:[1]};
  const frame={baseBallCount:1,activeCount:2,points:[[32760,-32760,-1],[0,0,0]],rotations:[[0,0,0],[0,0,0]]};
  const result=stepNativeAddedPose(definitions,geometry,frame,[
    {anchor:0,target:1,percent:2147483647},{anchor:1,target:1,percent:-2147483648},
  ]);
  assert(result.points[1].join()==="-32121,32121,-1","Projection overflow, truncation or self-reference differs");
  for(const projections of [Array(1),Array(513).fill({anchor:0,target:1,percent:100}),
    [{anchor:0,target:2,percent:100}],[{anchor:0,target:1,percent:.5}]]) {
    let rejected=false;try {stepNativeAddedPose(definitions,geometry,frame,projections);} catch {rejected=true;}
    assert(rejected,"Malformed projection rows were accepted");
  }
});
test("group timeline applies both projection passes before head scale and draw ordering", () => {
  const {model,input}=groupTimelineFixture();
  model.projections=[{anchor:0,target:6,percent:200},{anchor:0,target:2,percent:0}];
  const before=JSON.stringify({model,input});
  const projected=prepareNativeGroupTimeline(model,{...input,projections:true}).model;
  assert(projected.frames[2][6].join()==="2,2,4" && projected.frames[2][2].join()==="0,0,2",
    "Projection ran after head rotation or point scaling");
  assert(projected.projectionStats.base===1 && projected.projectionStats.added===1 &&
    projected.projectionStats.excluded===0,"Projection pass counts differ");
  const off=prepareNativeGroupTimeline({...model,projectionStats:{base:99,added:99,excluded:99}},input).model;
  assert(off.frames[2][6].join()==="1,1,3" && off.projectionStats===undefined,"Opt-out retained projection geometry or stale counts");
  assert(projected.frameRadii[2].join()===off.frameRadii[2].join() &&
    JSON.stringify(projected.frameRotations)===JSON.stringify(off.frameRotations),"Projection changed radius or raw rotations");
  assert(JSON.stringify({model,input})===before,"Projected timeline mutated inputs");
  for(const projections of [undefined,null,Array(1),[{anchor:8,target:0,percent:100}]]) {
    let rejected=false;try {prepareNativeGroupTimeline({...model,projections},{...input,projections:true});} catch {rejected=true;}
    assert(rejected,"Enabled timeline silently ignored missing or invalid projections");
  }
});
test("group timeline renderer accepts changing prefixes and replays prepared orders exactly", () => {
  const {model,input}=groupTimelineFixture(),result=prepareNativeGroupTimeline(model,input).model;
  const options={fur:new NativeFuzzLookup(()=>0),eyelids:{leftClosure:0,rightClosure:0,leftSlant:0,rightSlant:0}};
  const preview=new BaseTexturePreview(result,new Map(),options),ctx=new OffscreenCanvas(96,96).getContext("2d");
  preview.draw(ctx,0,false);const first=ctx.getImageData(0,0,96,96).data;
  for(let frame=1;frame<result.frames.length;frame++) preview.draw(ctx,frame,false);
  preview.draw(ctx,0,false);
  assert(ctx.getImageData(0,0,96,96).data.every((value,index)=>value===first[index]),"Changing-prefix draw replay differs");
  for(const activeCounts of [[],Array(8),Array(8).fill(5),Array(8).fill(9)]) {
    let rejected=false;try {new BaseTexturePreview({...result,nativeDepthOrder:{...result.nativeDepthOrder,activeCounts}},new Map(),options);}
    catch {rejected=true;}
    assert(rejected,"Malformed active prefix timeline accepted");
  }
});
test("group timeline late failures preserve prior state and reject inferred transform schedules", () => {
  const {model,input}=groupTimelineFixture(),before=JSON.stringify({model,input});
  for(const patch of [{projections:true},{frames:Array(8)},{frames:input.frames.slice(1)},
    {frames:input.frames.map((row,index)=>index===7?{...row,pointScale:.5}:row)},
    {frames:input.frames.map((row,index)=>index===7?{...row,commands:[{group:16,value:1,force:false}]}:row)},
    {frames:input.frames.map((row,index)=>index===7?{...row,sizing:{...row.sizing,scale:NaN}}:row)},
    {frames:input.frames.map((row,index)=>index===7?{...row,headRotation:[0,129,0]}:row)}]) {
    let rejected=false;try {prepareNativeGroupTimeline(model,{...input,...patch});} catch {rejected=true;}
    assert(rejected,"Invalid timeline input was accepted");
  }
  const definitions=model.attachments.balls.map((ball,index)=>index===1?{...ball,offset:[2147483647,0,0]}:ball);
  let rejected=false;
  try {prepareNativeGroupTimeline({...model,attachments:{...model.attachments,balls:definitions}},
    {...input,frames:input.frames.map((row,index)=>index===7?{...row,commands:[{group:1,value:200,force:true}]}:row)});}
  catch {rejected=true;}
  assert(rejected && JSON.stringify({model,input})===before,"Overflow committed a partial timeline or changed original definitions");
});

test("prepared native order uses full pose slots and immutable sequential zero/four thresholds", () => {
  const model=depthOrderModel(),before=JSON.stringify(model),ordered=prepareNativeDepthOrder(model);
  assert(ordered.nativeDepthOrder.frames[0].join()==="0,1,2,3,4,5","First prepared order differs");
  assert(ordered.nativeDepthOrder.activeCount===6,"Base-only ordering prefix differs");
  assert(ordered.nativeDepthOrder.frames[1].join()==="0,1,2,3,4,5","Hidden intermediate slot was removed before sorting");
  assert(ordered.nativeDepthOrder.frames[2].join()==="2,0,1,3,4,5","Later order did not consume previous state");
  assert(JSON.stringify(model)===before,"Order preparation mutated the input model");
  const face={...model,depthOrder:{headBall:0,mouthBalls:[2,-1,-1,-1]}};
  face.frames=model.frames.map(()=>[[0,0,4],[0,0,3],[0,0,0],[0,0,2],[0,0,0],[0,0,0]]);
  const prepared=prepareNativeDepthOrder(face);
  let state=createNativeDepthOrder(6);
  face.frames.forEach((points,frame)=>{
    state=stepNativeDepthOrder(state,{depths:points.map(p=>p[2]),threshold:frame===0?0:4,
      headBall:0,eyeBalls:[1,3],mouthBalls:[2,-1,-1,-1]});
    assert(prepared.nativeDepthOrder.frames[frame].join()===state.join(),"Native right/left eye field order was reversed");
  });
  test("prepared native order excludes inactive tails but retains head-flag exceptions and interior slots", () => {
    const make=(groups,members=[])=>{
      const base=depthOrderModel();
      const added=groups.map(group=>({...base.balls[0],visible:false,addGroup:group,parent:0}));
      return {...base,balls:[...base.balls,...added],attachments:{balls:added,lines:[]},attachmentMode:"raw-parent-offsets",
        headRotation:{balls:members,pivot:0},
        frames:base.frames.map(points=>[...points,...groups.map(()=>[0x5000,0x5000,0x5000])]),
        frameRadii:base.frameRadii.map(row=>[...row,...groups.map(()=>0)]),
        frameRotations:base.frameRotations.map(row=>[...row,...groups.map(()=>[0,0,0])])};
    };
    for(const [groups,members,count] of [[[1,1],[],6],[[1,1],[6],7],[[1,1],[7],8],[[1,0,1],[],8],[[0,1],[],7]]) {
      const model=make(groups,members),before=JSON.stringify(model),ordered=prepareNativeDepthOrder(model);
      assert(ordered.nativeDepthOrder.activeCount===count,"Native prefix ignored activity or a retained head flag");
      for(const order of ordered.nativeDepthOrder.frames) {
        assert(order.slice(0,count).every(id=>id<count),"Inactive tail entered the sorted prefix");
        assert(order.slice(count).every((id,index)=>id===count+index),"Unsorted tail lost its initial storage order");
        assert(order.length===model.balls.length && new Set(order).size===order.length,"Prefix preparation discarded slots");
      }
      assert(JSON.stringify(model)===before,"Prefix preparation mutated its source");
    }
    const inactive=make([1,1]),omittedActive=make([1,0,1]);
    assert(prepareNativeDepthOrder(omittedActive).nativeDepthOrder.activeCount===8,
      "Hidden zero-radius active attachment did not extend the prefix");
    for(const headRotation of [undefined,{balls:[6,6]},{balls:[8]},{balls:Array(2)}]) {
      let rejected=false;try {prepareNativeDepthOrder({...inactive,headRotation});} catch {rejected=true;}
      assert(rejected,"Inactive prefix accepted missing or malformed native head flags");
    }
  });
});
test("prepared order changes exact native occlusion with replay, shading compatibility and opt-out", () => {
  const model=depthOrderModel(),ordered=prepareNativeDepthOrder(model),before=JSON.stringify(ordered);
  const settings={fur:new NativeFuzzLookup(()=>0),eyelids:{leftClosure:0,rightClosure:0,leftSlant:0,rightSlant:0}};
  const ctx=new OffscreenCanvas(64,64).getContext("2d"),placement={x:32,y:32,viewScale:1};
  const pixel=()=>ctx.getImageData(32,26,1,1).data.join();
  const legacy=new BaseTexturePreview(model,new Map(),settings),native=new BaseTexturePreview(ordered,new Map(),settings);
  legacy.draw(ctx,1,false,placement);assert(pixel()==="255,0,0,255","Legacy fixture is not red in front");
  native.draw(ctx,1,false,placement);assert(pixel()==="0,255,0,255","Prepared slot order did not put green in front");
  const first=ctx.getImageData(0,0,64,64).data;
  native.draw(ctx,2,true,placement);assert(pixel()==="255,0,0,255","Later frame did not change native occlusion");
  native.draw(ctx,1,true,placement);
  assert(ctx.getImageData(0,0,64,64).data.every((v,i)=>v===first[i]),"Nonsequential native order/texture replay differs");
  new BaseTexturePreview(prepareNativeShading(ordered,0),new Map(),settings).draw(ctx,1,false,placement);
  assert(pixel()==="0,255,0,255","Shading preparation discarded native order");
  legacy.draw(ctx,1,false,placement);assert(pixel()==="255,0,0,255","Opt-out retained prepared ordering");
  assert(JSON.stringify(ordered)===before,"Native draw mutated the prepared timeline");
  for(const patch of [{visible:false},{whiskerTip:true}]) {
    const hidden={...ordered,balls:ordered.balls.map((ball,index)=>index===2?{...ball,...patch}:ball)};
    new BaseTexturePreview(hidden,new Map(),settings).draw(ctx,1,false,placement);
    assert(pixel()==="255,0,0,255","Native order bypassed a draw filter");
  }
  const zero={...ordered,frameRadii:ordered.frameRadii.map(row=>row.map((radius,index)=>index===2?0:radius))};
  new BaseTexturePreview(zero,new Map(),settings).draw(ctx,1,false,placement);
  assert(pixel()==="255,0,0,255","Zero radius was not filtered after ordering");
});
test("prepared ordering rejects stale geometry, incomplete timelines and unsupported display modes", () => {
  const model=depthOrderModel(),ordered=prepareNativeDepthOrder(model);
  const settings={fur:new NativeFuzzLookup(()=>0),eyelids:{leftClosure:0,rightClosure:0,leftSlant:0,rightSlant:0}};
  for(const patch of [{depthOrder:undefined},{depthOrder:{headBall:6,mouthBalls:[-1,-1,-1,-1]}},
    {depthOrder:{headBall:-1,mouthBalls:Array(4)}},{eyes:undefined},{frameRadii:undefined},
    {attachments:{balls:[{radius:1}],lines:[]}},{motionFrames:[]},{frameGlueBalls:[]}]) {
    let rejected=false;try {prepareNativeDepthOrder({...model,...patch});} catch {rejected=true;}
    assert(rejected,"Unsupported ordering input accepted");
  }
  for(const operation of [()=>prepareNativeDepthOrder(ordered),()=>prepareBodyModel(ordered),
    ()=>new BaseTexturePreview(ordered,new Map(),{...settings,fur:null}),
    ()=>new BaseTexturePreview(ordered,new Map(),{...settings,eyelids:null}),
    ...[null,[],Array(3),[[0,0,2,3,4,5],[0,1,2,3,4,5],[0,1,2,3,4,5]]].map(frames=>
      ()=>new BaseTexturePreview({...ordered,nativeDepthOrder:{...ordered.nativeDepthOrder,frames}},new Map(),settings)),
    ...[undefined,null,5,7,1.5].map(activeCount=>
      ()=>new BaseTexturePreview({...ordered,nativeDepthOrder:{...ordered.nativeDepthOrder,activeCount}},new Map(),settings)),
    ()=>new BaseTexturePreview(ordered,new Map(),settings).draw(new OffscreenCanvas(64,64).getContext("2d"),0,false,{angle:1})]) {
    let rejected=false;try {operation();} catch {rejected=true;}
    assert(rejected,"Invalid prepared order/display combination accepted");
  }
});

function shadeFrame(depths, extra = {}) {
  return { depths, baseBallCount: depths.length, addedActivity: [], referenceBalls: [0, 1],
    depthScale: 36, contrast: 40, ...extra };
}
test("native shade initialization owns all 512 zero shades and sentinel offsets", () => {
  const first=createNativeShadeState(), second=createNativeShadeState();
  assert(first.shades.length===512 && first.shades.every(value=>value===0),"Initial shade array differs");
  assert(first.depthOffsets.length===512 && first.depthOffsets.every(value=>value===9999),"Initial depth sentinels differ");
  first.shades[511]=6;first.depthOffsets[511]=1;
  assert(second.shades[511]===0 && second.depthOffsets[511]===9999,"Shade initialization shares arrays");
});
test("native shade production truncates reference midpoints and rounds signed halves away from zero", () => {
  for(const first of [-1,1]) {
    const frame=shadeFrame([first,0,0,1,10,-10,11,-11,100,-100]);
    const result=stepNativeShadeState(createNativeShadeState(),frame);
    assert(result.shades.slice(0,10).join()===[first,0,0,1,5,-5,6,-6,6,-6].join(),"Signed midpoint, rounding or clamp differs");
    assert(result.depthOffsets.slice(0,10).join()===frame.depths.join(),"Rounded midpoint shifted depth offsets");
    assert(result.depthOffsets[10]===9999,"Unused shade slots were initialized by a short frame");
  }
  const initial=createNativeShadeState();
  const half=stepNativeShadeState(initial,shadeFrame([0,0,1],{depthScale:120,contrast:390}));
  assert(half.shades[2]===1,"Exact positive half was not rounded up");
  const below=stepNativeShadeState(initial,shadeFrame([0,0,75,-75],{depthScale:3762,contrast:99}));
  assert(below.shades[2]===0 && below.shades[3]===0,"Binary64 values below a half were rounded by adding 0.5");
  const negativeScale=stepNativeShadeState(initial,shadeFrame([0,0,1],{depthScale:-36}));
  assert(negativeScale.shades[2]===-1,"Signed native depth denominator was replaced with its magnitude");
});
test("native shade deadband retains both shade and last accepted offset at ten but updates at eleven", () => {
  const initial=createNativeShadeState(), frame=shadeFrame([0,0,0],{depthScale:100,contrast:0});
  let state=stepNativeShadeState(initial,frame);
  for(const [depth,shade,cached] of [[10,0,0],[11,1,11],[21,1,11],[22,3,22],[11,1,11],[1,1,11],[0,0,0]]) {
    state=stepNativeShadeState(state,{...frame,depths:[0,0,depth]});
    assert(state.shades[2]===shade && state.depthOffsets[2]===cached,"Deadband advanced its cache or used the wrong boundary");
  }
  state=stepNativeShadeState(state,{...frame,depths:[0,0,11]});
  const same=stepNativeShadeState(state,{...frame,depths:[0,0,11],depthScale:1,contrast:100});
  assert(JSON.stringify(same)===JSON.stringify(state),"Changing shading parameters bypassed the depth deadband");
  const translated=stepNativeShadeState(state,{...frame,depths:[100,100,111]});
  assert(JSON.stringify(translated)===JSON.stringify(state),"Common depth translation changed relative shading");
  const sentinel=stepNativeShadeState(initial,{...frame,depths:[0,0,9999]});
  assert(sentinel.shades[2]===0 && sentinel.depthOffsets[2]===9999,"The native 9999 sentinel was treated as a forced-update flag");
});
test("native shades preserve disabled references, zero scales and inactive added groups without aliasing", () => {
  const frame=shadeFrame([0,0,11],{baseBallCount:2,addedActivity:[1]}), initial=createNativeShadeState();
  const active=stepNativeShadeState(initial,frame), before=JSON.stringify(active);
  for(const extra of [{referenceBalls:[-1,1]},{referenceBalls:[0,-2147483648]},{depthScale:0},
    {addedActivity:[0]},{addedActivity:[-3]}]) {
    const next=stepNativeShadeState(active,{...frame,depths:[0,0,-100],...extra});
    assert(JSON.stringify(next)===before,"Disabled shading cleared or refreshed persistent state");
    next.shades[2]=0;next.depthOffsets[2]=0;
    assert(JSON.stringify(active)===before,"Unchanged shading returned aliased arrays");
  }
  assert(initial.shades[2]===0 && initial.depthOffsets[2]===9999,"Active update mutated input state");
});
test("native shades cover signed-short extremes, all 512 slots and deterministic timeline replay", () => {
  const depths=Array(512).fill(32767);depths[511]=-32768;
  const frame=shadeFrame(depths,{baseBallCount:67,addedActivity:Array(445).fill(1)});
  const first=stepNativeShadeState(createNativeShadeState(),frame);
  assert(first.shades[511]===-6 && first.depthOffsets[511]===-65535,"Last added slot or signed-short subtraction differs");
  const opposite=stepNativeShadeState(first,{...frame,depths:depths.map(value=>value===32767?-32768:32767)});
  assert(opposite.shades[511]===6 && opposite.depthOffsets[511]===65535,"Opposite signed-short edge differs");
  assert(JSON.stringify(stepNativeShadeState(opposite,frame))===JSON.stringify(first),"Replayed shade timeline differs");
});
test("native shade state rejects incomplete frames, sparse slots and unsafe rounding without mutation", () => {
  const state=createNativeShadeState(), frame=shadeFrame([0,0,1]), before=JSON.stringify(state);
  for(const extra of [{depths:[0,0,32768]},{depths:[0,0,-32769]},{depths:[0,,1]},
    {depths:[]},{baseBallCount:0},{baseBallCount:257},{addedActivity:undefined},{addedActivity:[1]},
    {referenceBalls:[0,3]},{referenceBalls:[0]},{referenceBalls:[0,.5]},
    {depthScale:undefined},{depthScale:.5},{contrast:NaN},{contrast:2147483648},
    {depths:[0,0,32767],depthScale:1,contrast:2147483647}]) {
    let rejected=false;try { stepNativeShadeState(state,{...frame,...extra}); } catch { rejected=true; }
    assert(rejected,"Malformed shade frame or unsafe conversion accepted");
    assert(JSON.stringify(state)===before,"Failed shading changed the caller's state");
  }
  for(const invalid of [null,{...state,shades:Array(511).fill(0)},{...state,shades:Array(512).fill(7)},
    {...state,depthOffsets:Array(512).fill(-65536)},{...state,depthOffsets:new Array(512)}]) {
    let rejected=false;try { stepNativeShadeState(invalid,frame); } catch { rejected=true; }
    assert(rejected,"Malformed persistent shade state accepted");
  }
});
test("shared native shade resolution preserves all circle aliases and palette families", () => {
  for(let color=0;color<256;color++) for(const shade of [-2147483648,-6,0,6,2147483647]) {
    const first=10+Math.trunc((color-10)/10)*10;
    const expected=color>=10 && color<150 ? Math.max(first,Math.min(first+9,(color+shade)|0)) : color;
    const result=nativeShadedColor(color,shade);
    assert(result.colorIndex===expected && result.paletteIndex===({0:245,255:244,8:7,9:248}[expected]??expected),
      "Shared shade resolution changed band bounds or circle aliases");
  }
  for(const [color,shade] of [[-1,0],[256,0],[65,NaN],[65,.5],[65,2147483648]]) {
    let rejected=false;try { nativeShadedColor(color,shade); } catch { rejected=true; }
    assert(rejected,"Invalid shade or palette color accepted");
  }
});
test("prepared native parent shade state reaches paint groups without accumulating previous colors", () => {
  const state=stepNativeShadeState(createNativeShadeState(),shadeFrame([0,0,11,-11]));
  const groups=Array(15).fill(-1), definition={colorIndex:65,colorGroup:1};
  assert(nativePaintballColor(definition,groups,state.shades[2]).colorIndex===69,"Positive parent shading missed paint");
  assert(nativePaintballColor(definition,groups,state.shades[3]).colorIndex===60,"Negative parent shading missed paint");
  groups[1]=105;
  assert(nativePaintballColor(definition,groups,state.shades[2]).colorIndex===109,"Group selection followed shading instead of preceding it");
  groups[1]=-1;
  assert(nativePaintballColor(definition,groups,0).colorIndex===65 && definition.colorIndex===65,"Shading overwrote the paint definition");
});
test("native material shading bypasses eyes but not masked bodies and averages raw line endpoint shades", () => {
  const palette=Array.from({length:256},(_,i)=>`#${i.toString(16).padStart(6,"0")}`);
  const model={palette,balls:[65,75,85,95,65,85].map(colorIndex=>({colorIndex,color:palette[colorIndex],outlineColor:"#123456"})),
    eyes:{left:{ball:0,iris:2},right:{ball:1,iris:3},lidColor:palette[95]},
    lines:[-1,-2,125].map(colorIndex=>({start:4,end:5,colorIndex,leftColor:"#010203",rightColor:"#040506"})),
    paintballs:[{ball:0,colorIndex:65,colorGroup:-1},{ball:4,colorIndex:25,colorGroup:1}]};
  const shades=Array(512).fill(6);shades[5]=-3;
  const before=JSON.stringify(model), material=nativeShadeMaterials(model,shades);
  assert(material.balls.slice(0,4).map(ball=>ball.colorIndex).join()==="65,75,85,95","Eye/iris definitions were shaded");
  assert(material.balls[4].colorIndex===69 && material.balls[5].colorIndex===82,"Ordinary body shade differs");
  assert(material.lines.map(line=>line.textureColorIndex).join()==="66,86,126","Lines copied an endpoint shade or shaded twice");
  assert(material.lines.map(line=>line.textureBall).join()==="4,5,","Explicit line unexpectedly inherited a coat");
  assert(material.paintballs[0].colorIndex===69,"Eye-parent paint incorrectly inherited the eye shading bypass");
  const mask=Array(512).fill(0);mask[4]=255;
  const groups=Array(15).fill(-1);groups[1]=105;
  const masked=nativeShadeMaterials({...model,nativeColorState:{ballMask:mask,groupColors:groups}},shades);
  assert(masked.balls[4].colorIndex===69,"Snapshot mask disabled ordinary body shading");
  assert(masked.lines[2].textureBall===5 && masked.lines[2].textureColorIndex===86,"A masked endpoint did not select the native end-ball override");
  assert(masked.paintballs[1].colorIndex===109,"Group override did not precede parent shading");
  assert(masked.balls[4].outlineColor==="#123456" && masked.lines[0].leftColor==="#010203" &&
    masked.lines[0].rightColor==="#040506" && JSON.stringify(model)===before,"Shading mutated edge colors or source definitions");
});
test("native material plans reject missing raw colors and malformed shade or snapshot state", () => {
  const palette=Array(256).fill("#000000"), model={palette,balls:[{colorIndex:65}],lines:[],paintballs:[]};
  const shades=Array(512).fill(0);
  for(const [value,values] of [[model,Array(511).fill(0)],[model,Array(512).fill(7)],
    [{...model,balls:[{}]},shades],[{...model,palette:Array(245).fill("#000000"),balls:[{colorIndex:0}]},shades],
    [{...model,lines:[{start:0,end:0}]},shades],[{...model,paintballs:[{ball:1,colorIndex:65,colorGroup:-1}]},shades],
    [{...model,nativeColorState:{ballMask:new Array(512),groupColors:Array(15).fill(-1)}},shades]]) {
    let rejected=false;try { nativeShadeMaterials(value,values); } catch { rejected=true; }
    assert(rejected,"Malformed native material plan accepted");
  }
});
test("native color snapshots decode exact fields, signed values and nonzero byte offsets without mutation", () => {
  const buffer = new Uint8Array(NATIVE_COLOR_STATE_BYTES + 7), bytes = buffer.subarray(3,3+NATIVE_COLOR_STATE_BYTES);
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  bytes.set([1,0,0xa5,0x5a]);view.setInt32(4,-1,true);bytes[8]=255;bytes[0x207]=2;
  for(let i=0;i<15;i++) view.setInt32(0x208+i*4,i===14?-2147483648:i+10,true);
  for(let i=0;i<512;i++) view.setInt32(0x244+i*4,i===511?2147483647:i-1,true);
  const before=buffer.slice(), state=readNativeColorState(bytes);
  assert(state.header.join()==="1,0,165,90" && state.lidColor===-1,"Snapshot header or lid differs");
  assert(state.ballMask.length===512 && state.ballMask[0]===255 && state.ballMask[511]===2,"Ball mask bytes were normalized or shifted");
  assert(state.groupColors.length===15 && state.groupColors[0]===10 && state.groupColors[14]===-2147483648,"Group table bounds/sign differ");
  assert(state.ballColors.length===512 && state.ballColors[0]===-1 && state.ballColors[511]===2147483647,"Ball color table differs");
  state.groupColors[0]=99;state.ballMask[0]=0;
  assert(buffer.every((v,i)=>v===before[i]),"Decoded color snapshot aliases its input buffer");
  for(const invalid of [null,Array(NATIVE_COLOR_STATE_BYTES).fill(0),new Uint8Array(NATIVE_COLOR_STATE_BYTES-1),
    new Uint8Array(NATIVE_COLOR_STATE_BYTES+1),new Int8Array(NATIVE_COLOR_STATE_BYTES)]) {
    let rejected=false;try { readNativeColorState(invalid); } catch { rejected=true; }
    assert(rejected,"Malformed color snapshot accepted");
  }
});
test("native paint color definitions and runtime groups use distinct alias stages and reset on each draw", () => {
  const groups=Array(15).fill(-1);
  for(const [input,base,runtime] of [[0,244,245],[255,245,244],[8,248,7],[9,7,248]]) {
    const definition={colorIndex:input,colorGroup:14}, before=JSON.stringify(definition);
    groups[14]=-1;
    assert(nativePaintballColor(definition,groups,0).paletteIndex===base,"Definition alias differs");
    groups[14]=input;
    assert(nativePaintballColor(definition,groups,0).paletteIndex===runtime,"Runtime override incorrectly used parser aliases");
    groups[14]=-17;
    assert(nativePaintballColor(definition,groups,0).paletteIndex===base && JSON.stringify(definition)===before,
      "Negative group retained the previous draw override");
  }
  groups[0]=65;
  assert(nativePaintballColor({colorIndex:45,colorGroup:-2147483648},groups,2).colorIndex===47,"Negative binding used group zero");
});
test("native paint shade offsets clamp to both band edges after signed addition", () => {
  const groups=Array(15).fill(-1), definition={colorIndex:65,colorGroup:0};
  for(const [shade,expected] of [[0,65],[4,69],[-5,60],[5,69],[-6,60],[2147483647,60],[-2147483648,60]]) {
    assert(nativePaintballColor(definition,groups,shade).colorIndex===expected,"Native shade-band selection differs");
  }
  for(let color=10;color<150;color++) for(const shade of [-10,-1,0,1,10]) {
    groups[0]=color;
    const first=10+Math.floor((color-10)/10)*10, candidate=color+shade;
    assert(nativePaintballColor(definition,groups,shade).colorIndex===
      Math.max(first,Math.min(first+9,candidate)),"Palette-band boundary differs");
  }
  for(const color of [9,150,244,255]) {
    groups[0]=color;
    assert(nativePaintballColor(definition,groups,2147483647).colorIndex===color,"Non-shaded color changed");
  }
});
test("native paint color resolution consumes decoded groups and rejects missing or unsafe state", () => {
  const bytes=new Uint8Array(NATIVE_COLOR_STATE_BYTES),view=new DataView(bytes.buffer);
  for(let i=0;i<15;i++) view.setInt32(0x208+i*4,-1,true);
  view.setInt32(0x208+4,105,true);
  const definition={colorIndex:15,colorGroup:1}, state=readNativeColorState(bytes);
  assert(nativePaintballColor(definition,state.groupColors,2).colorIndex===107,"Decoded group state did not reach paint resolution");
  for(const [mark,groups,shade] of [
    [{...definition,colorGroup:15},state.groupColors,0],
    [{...definition,colorGroup:undefined},state.groupColors,0],
    [{...definition,colorIndex:256},state.groupColors,0],
    [definition,new Array(15),0], [definition,Array(14).fill(-1),0],
    [definition,state.groupColors,.5], [definition,state.groupColors,2147483648],
    [definition,Array(15).fill(256),0],
  ]) {
    let rejected=false;try { nativePaintballColor(mark,groups,shade); } catch { rejected=true; }
    assert(rejected,"Incomplete or unsafe native color state accepted");
  }
});
function colorSnapshotFixture() {
  const palette=Array.from({length:256},(_,i)=>`#${i.toString(16).padStart(6,"0")}`);
  const ball=index=>({colorIndex:index,color:palette[index]});
  const line=(start,end,textureBall)=>({start,end,textureBall,color:"#123456"});
  const model={baseBallCount:4,palette,balls:[ball(10),ball(20),ball(30),ball(40)],
    lines:[line(0,1,0),line(0,1,1),line(0,1,null)],
    attachments:{balls:[ball(50)],lines:[line(0,4,4)]},
    eyes:{left:{ball:0,iris:2},right:{ball:1,iris:3},colorIndex:91,defaultColorIndex:91,lidColor:palette[91],material:2}};
  const bytes=new Uint8Array(NATIVE_COLOR_STATE_BYTES),view=new DataView(bytes.buffer);
  view.setInt32(4,-1,true);
  for(let i=0;i<15;i++) view.setInt32(0x208+i*4,-1,true);
  return {model,bytes,view};
}
test("native color snapshot restores active fills across base/added balls, inherited lines and eyes", () => {
  const {model,bytes,view}=colorSnapshotFixture(),before=JSON.stringify(model);
  for(const [id,color] of [[0,0],[2,8],[4,105]]) {bytes[8+id]=2;view.setInt32(0x244+id*4,color,true);}
  view.setInt32(0x244+4,2147483647,true);
  view.setInt32(4,255,true);
  view.setInt32(0x208,65,true);
  const result=applyNativeColorState(model,bytes);
  assert(result.balls[0].colorIndex===0 && result.balls[0].color===model.palette[245],"Active ball aliases differ");
  assert(result.balls[1].colorIndex===20 && result.balls[1].color===model.balls[1].color,"Inactive slot applied invalid raw color");
  assert(result.attachments.balls[0].colorIndex===105 && result.attachments.lines[0].color===model.palette[105],
    "Added ball or its inherited line missed the snapshot");
  assert(result.lines[0].color===model.palette[245] && result.lines[1].color===model.palette[20] &&
    result.lines[2].color==="#123456","Inherited or explicit line color differs");
  assert(result.eyes.left.color===model.palette[245] && result.eyes.left.irisColor===model.palette[7] &&
    result.eyes.lidColor===model.palette[244] && result.eyes.defaultColorIndex===91,"Eye color synchronization or original lid color lost");
  assert(result.nativeColorState.groupColors[0]===65 && JSON.stringify(model)===before,"Snapshot state was not preserved immutably");
  bytes.fill(0);view.setInt32(4,-1,true);
  for(let i=0;i<15;i++) view.setInt32(0x208+i*4,-1,true);
  const restored=applyNativeColorState(result,bytes);
  assert(restored.eyes.lidColor===model.palette[91] && restored.balls[0].colorIndex===0,
    "Negative lid did not restore original color or inactive ball reset to breed defaults");
  assert(result.nativeColorState.groupColors[0]===65,"Later input buffer changes mutated prior snapshot");
});
test("native color snapshot handles merged attachments and rejects unsafe active state", () => {
  const {model,bytes,view}=colorSnapshotFixture();
  const merged={...model,balls:[...model.balls,...model.attachments.balls],lines:[...model.lines,...model.attachments.lines]};
  bytes[12]=255;view.setInt32(0x244+4*4,8,true);
  const result=applyNativeColorState(merged,bytes);
  assert(result.balls[4].color===model.palette[7] && result.attachments.balls[0].color===result.balls[4].color,
    "Combined and partitioned added color copies diverged");
  for(const bad of [
    {...model,palette:new Array(256)}, {...model,balls:new Array(4)},
    {...model,eyes:{...model.eyes,defaultColorIndex:undefined}},
    {...model,lines:[{...model.lines[0],textureBall:2}]},
    {...model,attachments:{...model.attachments,balls:new Array(1)}},
    {...model,balls:[...model.balls,...model.attachments.balls,...model.attachments.balls]},
  ]) {
    let rejected=false;try { applyNativeColorState(bad,bytes); } catch { rejected=true; }
    assert(rejected,"Malformed snapshot geometry accepted");
  }
  for(const [offset,color] of [[4,256],[0x244+4*4,-1]]) {
    const invalid=bytes.slice();new DataView(invalid.buffer).setInt32(offset,color,true);
    let rejected=false;try { applyNativeColorState(model,invalid); } catch { rejected=true; }
    assert(rejected,"Unsafe active snapshot color accepted");
  }
  view.setInt32(0x244+4*4,255,true);
  assert(applyNativeColorState({...model,palette:model.palette.slice(0,255)},bytes).attachments.balls[0].color===model.palette[244],
    "255-entry palette rejected a valid alias");
  view.setInt32(0x244+4*4,254,true);
  let rejected=false;
  try { applyNativeColorState({...model,palette:model.palette.slice(0,245)},bytes); } catch { rejected=true; }
  assert(rejected,"Missing resolved palette entry was accepted");
});
const neutralEyes = { leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 };
const blinkState = { countdown: 0, closed: false, special: false, leftClosure: 20, rightClosure: 40, savedClosure: 0 };
const blinkContext = { shellField30: 0, asleep: false, fullness: 50, fatness: 50 };
const petEyeOptions = { initialCountdown: 0, closeSample: 0, reopenSample: 0, lastScriptFrame: -1 };
function nativeFudgerFixture() {
  return Array.from({ length: 59 }, (_, index) => ({ fudgeMode: index % 3, mode: "drift",
    value: 17, target: -12, velocity: 3, rate: 20, acceleration: 10,
    damping: .9, braking: 0, aimEnabled: false, resetTarget: 8 }));
}
function steppingFudger(patch = {}) {
  return { fudgeMode: 0, mode: "idle", forceTarget: false, value: 999, previousValue: -77,
    target: 100, min: -0x80000000, max: 0x7fffffff, velocity: 0, rate: 20,
    acceleration: 10, damping: .9, braking: 0, aimEnabled: true, drift: 0, ...patch };
}
test("native pending alignment targets preserve modes and raw targets without angular normalization", () => {
  const channels = Array.from({ length: 59 }, () => steppingFudger({ fudgeMode: 1, mode: "coast",
    alignment: { pending: false, target: 7, accumulated: 9 } }));
  const before = JSON.stringify(channels), result = setNativeFudgerAlignmentTargets(channels, 59, 600);
  assert(result.selected.join() === "6,7" && result.channels[6].alignment.target === 600 &&
    result.channels[7].alignment.pending && result.channels[6].alignment.accumulated === 9 &&
    result.channels[6].mode === "coast" && result.channels[5] === channels[5] &&
    JSON.stringify(channels) === before, "Alignment setup normalized the target, switched mode or mutated channels");
});
test("native alignment initialization preserves angular versus reversed linear differences", () => {
  for (const [fudgeMode, value, target, difference] of [[0, 30, 10, 20], [2, 30, 10, 20],
    [1, 0, 600, 344], [1, 120, -120, 16], [0, -0x80000000, 1, 0x7fffffff], [7, 30, 10, 0]]) {
    const channel = steppingFudger({ fudgeMode, value, forceTarget: true, velocity: 7,
      alignment: { pending: true, target, accumulated: 999, elapsed: 8, steps: 9, increment: -5 } });
    const before = JSON.stringify(channel), result = initializeNativeFudgerAlignment(channel, 4);
    assert(result.mode === "align" && !result.alignment.pending && result.alignment.target === target &&
      result.alignment.steps === 4 && result.alignment.elapsed === 0 && result.alignment.accumulated === 0 &&
      result.alignment.increment === difference / 4 && result.forceTarget && result.velocity === 7 &&
      result.value === value && JSON.stringify(channel) === before, "Alignment initialization changed native arithmetic or unrelated state");
  }
});
test("native alignment initialization ignores inactive requests but rejects active zero-step division", () => {
  const inactive = { alignment: { pending: false } };
  assert(initializeNativeFudgerAlignment(inactive, 0) === inactive &&
    initializeNativeFudgerAlignment(inactive) === inactive, "Inactive alignment required unused channel fields or steps");
  const channel = steppingFudger({ value: 30, alignment: { pending: true, target: 10 } });
  assert(initializeNativeFudgerAlignment(channel, -2).alignment.increment === -10, "Signed step count was clamped");
  for (const [candidate, steps] of [[channel, 0], [channel, 1.5], [{}, 3],
    [{ ...channel, alignment: { pending: true, target: .5 } }, 3]]) {
    let error;
    try { initializeNativeFudgerAlignment(candidate, steps); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Invalid alignment initialization silently succeeded");
  }
});
test("idle Fudgers seed authoritative input without history refresh or clamps", () => {
  const channel = steppingFudger({ min: -10, max: 10, velocity: 7 }), before = JSON.stringify(channel);
  const result = stepNativeFudger(channel, 300);
  assert(result.value === 300 && result.state.value === 300 && result.state.previousValue === -77 &&
    result.state.velocity === 7 && !result.updated && JSON.stringify(channel) === before, "Idle caller gate differs");
});
test("suspended Fudgers refresh history and clamp without normalizing or clearing velocity", () => {
  const result = stepNativeFudger(steppingFudger({ mode: "suspended", fudgeMode: 1, max: 280, velocity: 7 }), 300);
  assert(result.value === 280 && result.state.previousValue === 300 && result.state.velocity === 7 &&
    result.state.mode === "suspended" && result.updated, "Suspended mode used the idle fast path");
});
test("forced targets bypass mode and aim gates but retain velocity and outer clamps", () => {
  for (const mode of ["idle", "aim", "unreconstructed-spring"]) {
    const result = stepNativeFudger(steppingFudger({ mode, fudgeMode: 1, forceTarget: true,
      aimEnabled: false, target: 300, max: 290, velocity: 7 }), -20);
    assert(result.value === 290 && result.state.previousValue === -20 && !result.state.forceTarget &&
      result.state.velocity === 7 && result.state.mode === mode, "Forced target was normalized or changed controller mode");
  }
});
test("disabled aim retains raw input and velocity but still applies outer clamps", () => {
  const result = stepNativeFudger(steppingFudger({ mode: "aim", fudgeMode: 2, aimEnabled: false,
    max: 270, velocity: 8 }), 300);
  assert(result.value === 270 && result.state.velocity === 8 && result.state.previousValue === 300,
    "Aim bypass normalized or applied inclusive aim limits");
});
test("native circular and linear-angle aiming diverge across the wrap boundary", () => {
  for (const [fudgeMode, expected] of [[0, -110], [1, 126], [2, -110], [3, -130]]) {
    const result = stepNativeFudger(steppingFudger({ mode: "aim", fudgeMode, target: 120 }), -120);
    assert(result.value === expected, "Native aim difference mode differs");
  }
});
test("native minimum-angle differences retain positive half-turn ties and single subtraction", () => {
  for (const [value, target, expected] of [[0, 128, 10], [128, 0, -118], [0, 650, 10], [-200, -100, 66]]) {
    const result = stepNativeFudger(steppingFudger({ mode: "aim", fudgeMode: 1, target }), value);
    assert(result.value === expected, "Native MinDiffAngle was replaced with a generic modulo");
  }
});
test("linear aim differences wrap signed32 before selecting acceleration", () => {
  const result = stepNativeFudger(steppingFudger({ mode: "aim", target: 0x7fffffff,
    rate: 1, acceleration: 1 }), -1);
  assert(result.value === -2 && result.state.velocity === -.9, "Signed target subtraction did not wrap");
});
test("inclusive aim limits clear velocity even when the output exactly equals a bound", () => {
  for (const sign of [-1, 1]) {
    const result = stepNativeFudger(steppingFudger({ mode: "aim", target: sign * 100, min: -10, max: 10 }), 0);
    assert(result.value === sign * 10 && result.state.velocity === 0, "Exact aim limit retained velocity");
  }
  const inverted = stepNativeFudger(steppingFudger({ mode: "aim", min: 20, max: -20 }), 0);
  assert(inverted.value === -20 && inverted.state.velocity === 0, "Inverted native bounds were reordered");
});
test("outer limits are sequential and never clear drifting velocity", () => {
  const result = stepNativeFudger(steppingFudger({ mode: "drift", drift: 10, min: 20, max: -20, velocity: 7 }), 0);
  assert(result.value === -20 && result.state.velocity === 7, "Outer clamp order or velocity changed");
});
test("drift wraps signed addition and normalizes only angular FudgeModes", () => {
  for (const [fudgeMode, expected] of [[0, 140], [1, -116], [2, -116], [3, 140]]) {
    const result = stepNativeFudger(steppingFudger({ mode: "drift", fudgeMode, drift: 20 }), 120);
    assert(result.value === expected && result.state.mode === "drift", "Drift normalization differs");
  }
  assert(stepNativeFudger(steppingFudger({ mode: "drift", drift: 1 }), 0x7fffffff).value === -0x80000000,
    "Linear drift did not wrap signed32");
});
test("alignment uses differences of truncated totals and preserves fractional state immutably", () => {
  const original = steppingFudger({ mode: "align", velocity: 7,
    alignment: { steps: 4, elapsed: 0, accumulated: 0, increment: -.75, pending: false } });
  const before = JSON.stringify(original), values = [];
  let channel = original, value = 10;
  for (let i = 0; i < 4; i++) {
    const result = stepNativeFudger(channel, value);
    channel = result.state; value = result.value; values.push(value);
  }
  assert(values.join() === "10,9,8,7" && channel.mode === "idle" && channel.velocity === 7 &&
    channel.alignment.elapsed === 4 && channel.alignment.accumulated === -3 &&
    channel.alignment.pending === false && JSON.stringify(original) === before, "Alignment accumulated or truncated incorrectly");
});
test("alignment normalizes angular output and wraps elapsed counters before completion comparison", () => {
  const result = stepNativeFudger(steppingFudger({ mode: "align", fudgeMode: 2,
    alignment: { steps: 0x7fffffff, elapsed: 0x7fffffff, accumulated: .5, increment: 10.5 } }), 120);
  assert(result.value === -125 && result.state.alignment.elapsed === -0x80000000 && result.state.mode === "align",
    "Alignment normalization or signed elapsed overflow differs");
  const wrapped = stepNativeFudger(steppingFudger({ mode: "align",
    alignment: { steps: 1, elapsed: 0, accumulated: 0, increment: 1 } }), 0x7fffffff);
  assert(wrapped.value === -0x80000000 && wrapped.state.mode === "idle", "Alignment output failed to wrap");
});
test("coasting rounds half away and preserves residual velocity after sign changes", () => {
  for (const sign of [-1, 1]) {
    const result = stepNativeFudger(steppingFudger({ mode: "coast", velocity: sign * .5,
      coastDeceleration: 2 }), 0);
    assert(result.value === sign && result.state.velocity === sign * -1.5 && result.state.mode === "idle",
      "Coasting rounded, damped or zeroed residual velocity incorrectly");
  }
});
test("coasting distinguishes positive-to-zero from negative-to-zero completion", () => {
  const positive = stepNativeFudger(steppingFudger({ mode: "coast", velocity: 2, coastDeceleration: 2 }), 0);
  const negative = stepNativeFudger(steppingFudger({ mode: "coast", velocity: -2, coastDeceleration: 2 }), 0);
  const next = stepNativeFudger(negative.state, negative.value);
  assert(positive.state.mode === "idle" && negative.state.mode === "coast" &&
    negative.state.velocity === 0 && next.state.mode === "idle" && next.state.velocity === 2 &&
    next.value === -2, "Coasting zero-sign asymmetry was lost");
});
test("coasting adds drift after angular normalization and negates deceleration as signed32", () => {
  const result = stepNativeFudger(steppingFudger({ mode: "coast", fudgeMode: 1,
    velocity: 10, coastDeceleration: 2, drift: -20 }), 120);
  assert(result.value === -146 && result.state.velocity === 8, "Coasting drift was normalized or damped");
  const wrapped = stepNativeFudger(steppingFudger({ mode: "coast", velocity: 1,
    coastDeceleration: -0x80000000 }), 0);
  assert(wrapped.state.velocity === -2147483647 && wrapped.state.mode === "idle", "Signed deceleration negation differs");
});
test("swing setup floors length and damping and resets angular velocity only when the mode changes", () => {
  const initial = steppingFudger({ target: 70, velocity: 9, fudgeMode: 1 });
  const before = JSON.stringify(initial), first = setNativeFudgerSwing(initial, 300, false, -1, -2);
  assert(first.target === 300 && first.mode === "swing" && first.swing.previousTarget === 300 &&
    first.swing.velocity === 0 && first.swing.length === 5 && first.swing.damping === .001 &&
    first.velocity === 9 && first.value === initial.value && JSON.stringify(initial) === before,
    "Swing setup normalized its target, changed pose/aim velocity or missed its native minimums");
  const continued = setNativeFudgerSwing({ ...first, swing: { ...first.swing, velocity: .25 } }, 310, false, 20, .2);
  assert(continued.swing.previousTarget === 300 && continued.swing.velocity === .25 &&
    continued.swing.length === 20 && continued.swing.damping === .2, "Same-mode setup erased target delta or angular momentum");
  const changed = setNativeFudgerSwing(continued, 320, true, 20, .2);
  assert(changed.mode === "swing-alt" && changed.swing.previousTarget === 320 && changed.swing.velocity === 0,
    "Changing the native mode flag retained old pendulum velocity");
});
test("both native swing modes share gravity, target-displacement and damped angular integration", () => {
  const cases = [
    [0,0,0,0,20,.1,0,0], [64,0,0,0,20,.1,54,-.5], [-64,0,0,0,20,.1,-54,.5],
    [0,10,0,0,20,.1,14,-.22360679774997896], [20,5,0,.125,30,.05,27,-.0766389030819368],
    [256,0,0,1,20,.1,295,.9000000000000001],
  ];
  for (const mode of ["swing", "swing-alt"]) for (const [value,target,previousTarget,velocity,length,damping,output,nextVelocity] of cases) {
    const channel = steppingFudger({ mode, target, fudgeMode: 1, velocity: 7,
      swing: { previousTarget, velocity, length, damping } }), before = JSON.stringify(channel);
    const result = stepNativeFudger(channel, value);
    assert(result.value === output && Math.abs(result.state.swing.velocity - nextVelocity) < 1e-12 &&
      result.state.swing.previousTarget === previousTarget && result.state.velocity === 7 &&
      result.state.previousValue === value && result.state.mode === mode && JSON.stringify(channel) === before,
      "Swing used aim velocity, normalized angles, changed its target history or integrated the wrong terms");
  }
});
test("swing clamps output without erasing angular velocity and forced targets bypass missing swing state", () => {
  const channel = steppingFudger({ mode: "swing", min: -10, max: 10, target: 0,
    swing: { previousTarget: 0, velocity: 0, length: 20, damping: .1 } });
  const result = stepNativeFudger(channel, 64);
  assert(result.value === 10 && result.state.swing.velocity === -.5, "Output limits erased swing momentum");
  const forced = stepNativeFudger(steppingFudger({ mode: "swing", forceTarget: true, target: 7 }), 64);
  assert(forced.value === 7 && !forced.state.forceTarget, "Forced output incorrectly entered the swing handler");
  const wrapped = stepNativeFudger({ ...channel, min: -1000, max: 1000, target: -0x80000000,
    swing: { ...channel.swing, previousTarget: 0x7fffffff } }, 0);
  const deltaOne = stepNativeFudger({ ...channel, min: -1000, max: 1000, target: 1 }, 0);
  assert(wrapped.value === deltaOne.value && wrapped.state.swing.velocity === deltaOne.state.swing.velocity,
    "Swing target displacement did not wrap as signed32");
});
test("swing rejects missing history, invalid parameters and overflowing numeric output", () => {
  const channel = steppingFudger({ mode: "swing", target: 0,
    swing: { previousTarget: 0, velocity: 0, length: 20, damping: .1 } });
  for (const patch of [{ swing: undefined }, { swing: { ...channel.swing, length: 4 } },
    { swing: { ...channel.swing, velocity: Infinity } }, { swing: { ...channel.swing, damping: 0 } },
    { swing: { ...channel.swing, velocity: 1e308, damping: 1e308 } }]) {
    let error;
    try { stepNativeFudger({ ...channel, ...patch }, 0); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Malformed swing state returned a success-shaped result");
  }
  for (const run of [
    () => setNativeFudgerSwing(steppingFudger({ mode: "swing" }), 0, false, 20, .1),
    () => setNativeFudgerSwing(channel, 0, 1, 20, .1),
    () => setNativeFudgerSwing(channel, 0, false, .5, .1),
    () => setNativeFudgerSwing(channel, 0, false, 20, NaN),
  ]) {
    let error;
    try { run(); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Invalid swing setup silently defaulted state");
  }
});
test("moving swing targets preserve mirrored trajectories and independent controller histories over repeated updates", () => {
  for (const alternate of [false, true]) {
    let positive = steppingFudger({ target: 0 }), negative = steppingFudger({ target: 0 });
    let value = 64, opposite = -64;
    const tail = [];
    for (let tick = 0; tick < 256; tick++) {
      const target = tick < 64 ? tick * 3 : tick < 128 ? (128 - tick) * 3 : 0;
      const before = JSON.stringify([positive, negative]);
      const forward = setNativeFudgerSwing(positive, target, alternate, 20, .1);
      const reverse = setNativeFudgerSwing(negative, -target, alternate, 20, .1);
      assert(JSON.stringify([positive, negative]) === before, "Moving target setup mutated the previous tick");
      assert(forward.swing.previousTarget === (tick ? positive.target : target) &&
        forward.swing.velocity === (tick ? positive.swing.velocity : 0),
        "Repeated target setup lost the previous target or angular momentum");
      const first = stepNativeFudger(forward, value), second = stepNativeFudger(reverse, opposite);
      assert(first.value === -second.value &&
        Math.abs(first.state.swing.velocity + second.state.swing.velocity) < 1e-12 &&
        first.state.swing !== forward.swing && second.state.swing !== reverse.swing,
        "Mirrored swing diverged or shared mutable controller history");
      positive = first.state; negative = second.state;
      value = first.value; opposite = second.value;
      if (tick >= 240) tail.push(value);
    }
    assert(tail.join() === "38,82,104,109,103,88,60,16,-38,-82,-104,-109,-103,-88,-60,-16",
      "Native discrete swing was stabilized or snapped to rest after its target stopped moving");
  }
});
test("native aim preserves its own 10000-iteration stopping-distance cap", () => {
  let calls = 0;
  const result = advanceAim({ value: 0, target: 50015001, velocity: 10001,
    rate: 20000, acceleration: 1, damping: 1, braking: 0 }, 50015001, () => calls++);
  assert(calls === 10000 && result.value === 10002 && result.velocity === 10002,
    "Native capped estimate was rejected or replaced with a full stopping-distance estimate");
});
test("native Fudger validation rejects missing state, unsupported modes and invalid conversions", () => {
  for (const patch of [{ forceTarget: undefined }, { min: undefined }, { previousValue: undefined },
    { mode: "spring" }, { mode: "drift", drift: .5 }, { mode: "aim", aimEnabled: undefined },
    { mode: "aim", acceleration: 0 }, { mode: "coast", velocity: Infinity, coastDeceleration: 1 },
    { mode: "coast", velocity: 0x80000000, coastDeceleration: 1 },
    { mode: "align", alignment: { steps: 2, elapsed: 0, accumulated: 0, increment: Infinity } },
    { mode: "align", alignment: { steps: 2, elapsed: 0, accumulated: 0x7fffffff, increment: 1 } }]) {
    const channel = steppingFudger(patch), before = JSON.stringify(channel);
    let error;
    try { stepNativeFudger(channel, 0); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify(channel) === before, "Invalid Fudger input succeeded or mutated input");
  }
});
test("native Fudger work failures propagate without publishing partial state", () => {
  const channel = steppingFudger({ mode: "aim", velocity: 15 }), before = JSON.stringify(channel);
  const failure = new Error("Fudger work budget exhausted");
  let calls = 0, caught;
  try { stepNativeFudger(channel, 20, () => { if (++calls === 2) throw failure; }); } catch (error) { caught = error; }
  assert(caught === failure && JSON.stringify(channel) === before, "Controller swallowed work failure or mutated input");
});
test("native Fudger selectors select individual channels, exact groups and the all-channel group", () => {
  for (let selector = 0; selector < 59; selector++) {
    assert(nativeFudgerChannels(selector).join() === String(selector), "Individual selector was treated as a group");
  }
  for (const [selector, expected] of [[59,[6,7]],[60,[8,9]],[61,[19,20]],
    [72,Array.from({length:59},(_,index)=>index)]]) {
    assert(nativeFudgerChannels(selector).join() === expected.join(), "Native grouped selector differs");
  }
  for (const selector of [...Array.from({length:10},(_,index)=>62+index),73,2147483647]) {
    assert(nativeFudgerChannels(selector).length === 0, "Native empty selector acquired guessed channels");
  }
  const selected = nativeFudgerChannels(59);
  selected[0] = 0;
  assert(nativeFudgerChannels(59).join() === "6,7", "Returned selection aliases shared state");
});
test("native aim target writes preserve dynamics and normalize only FudgeModes one and two", () => {
  const channels = nativeFudgerFixture();
  channels[3].fudgeMode = 3; channels[4].fudgeMode = -1;
  const before = JSON.stringify(channels);
  for (const [target, angular] of [[-2147483648,0],[-384,-128],[-129,127],[-128,-128],
    [0,0],[128,128],[129,-127],[384,128],[2147483647,-1]]) {
    const result = setNativeFudgerTargets(channels,72,target);
    assert(result.selected.length === 59, "All-channel target missed a slot");
    for (let index = 0; index < 59; index++) {
      const old = channels[index], expected = [1,2].includes(old.fudgeMode) ? angular : target;
      assert(JSON.stringify(result.channels[index]) === JSON.stringify({ ...old,mode:"aim",target:expected }),
        "SetAimTarget changed a current output, velocity, defaults, enable flag or linear target");
      assert(result.channels[index] !== old, "Changed channel aliases source");
    }
  }
  assert(JSON.stringify(channels) === before, "Target setter mutated inputs");
});
test("selector 59 changes only eyelid closure targets without clamping or retaining a previous selection", () => {
  const channels = nativeFudgerFixture();
  channels[6].fudgeMode = channels[7].fudgeMode = 0;
  const first = setNativeFudgerTargets(channels,59,2147483647);
  assert(first.selected.join() === "6,7" &&
    first.channels[6].target === 2147483647 && first.channels[7].target === 2147483647,
  "Closure targets were clamped or angle-normalized");
  for (let index = 0; index < 59; index++) if (![6,7].includes(index)) {
    assert(first.channels[index] === channels[index], "Closure group changed an unrelated channel");
  }
  const second = setNativeFudgerTargets(first.channels,0,30);
  assert(second.selected.join() === "0" && second.channels[6] === first.channels[6] &&
    second.channels[7] === first.channels[7], "Requested-channel list accumulated across commands");
  const empty = setNativeFudgerTargets(second.channels,62,-9);
  assert(empty.selected.length === 0 && empty.channels.every((channel,index)=>channel===second.channels[index]),
    "Verified empty selection changed channel state");
});
test("native target command resolves selector then shared target exactly once even for an empty selection", () => {
  const channels = nativeFudgerFixture(), samples = [4,8];
  const result = applyNativeFudgerTarget(channels,
    [9,0x4000003a,0x4000002f,59,60,0x4000002f,129,131,100],1,()=>samples.shift());
  assert(samples.length === 0 && result.cursor === 8 && result.selector === 60 && result.target === 131 &&
    result.selected.join() === "8,9" && result.channels[8].target === -125 && result.channels[9].target === 131,
  "Target was resampled per channel, operands reversed or native kind ignored");
  let draws = 0;
  const empty = applyNativeFudgerTarget(Array(59).fill(null),
    [0x4000003a,0x4000002f,62,62,0x4000002f,30,30],0,()=>{draws++;return 0;});
  assert(draws === 2 && empty.selected.length === 0 && empty.cursor === 7,
    "Empty selection skipped operand evaluation or accessed inactive channels");
});
test("native Fudger dispatch rejects missing selected state and unsafe selectors without partial writes", () => {
  const channels = nativeFudgerFixture(), before = JSON.stringify(channels);
  const missing = [...channels]; missing[7] = null;
  const calls = [
    ...[-1,-2147483648,1.5,NaN,2147483648].map(selector=>()=>nativeFudgerChannels(selector)),
    () => setNativeFudgerTargets([],59,30),
    () => setNativeFudgerTargets(missing,59,30),
    () => setNativeFudgerTargets(channels.map(channel=>({...channel,fudgeMode:undefined})),0,30),
    () => setNativeFudgerTargets(channels,0,2147483648),
    () => applyNativeFudgerTarget(channels,[0x4000003b,59,30],0),
    () => applyNativeFudgerTarget(channels,[0x4000003a,59],0),
    () => applyNativeFudgerTarget(channels,[0x4000003a,59,0x4000002f,0,100],0),
    () => applyNativeFudgerTarget(channels,[0x4000003a,59,0x4000002f,0,100],0,()=>Promise.resolve(0)),
  ];
  for (const call of calls) {
    let rejected = false; try { call(); } catch { rejected = true; }
    assert(rejected,"Invalid native target command produced a partial success");
  }
  let draws = 0, rejected = false;
  try { applyNativeFudgerTarget(channels,[0x4000003a,0x4000002f,59,59,0x4000002f,0,100],0,
    ()=>{if(++draws===2)throw new Error("Random provider unavailable");return 0;}); }
  catch(error) { rejected = error.message === "Random provider unavailable"; }
  assert(rejected && draws === 2 && JSON.stringify(channels) === before,
    "Provider failure was hidden, draws rolled back or source state changed");
});
const lookContext = { neck: { x: 0, y: 0 }, reverse: false, distanceDivisor: 24,
  bodyAlignment: 0, trackingMode: 0, facing: 0, yawLimits: { min: -64, max: 64 } };
const previousLook = { head: { yaw: 12, pitch: -8 }, iris: { mode: 2, x: 7, y: -9 } };
const trackedLookInput = {
  tracked: { holdPoint: { x: 76, y: 100 }, drawBottom: 300 }, eyesOnly: false,
  geometry: { neckBall: { x: 20, y: 10 }, frameOrigin: { x: 10, y: 20 },
    drawOrigin: { x: 90, y: 110 }, drawBottom: 200 },
  context: { reverse: false, distanceDivisor: 24, bodyAlignment: 100,
    trackingMode: 1, yawLimits: { min: -64, max: 64 } },
};
function scriptLookState() {
  return { defaultDistanceDivisor: 24, distanceDivisor: 7, headMode: 9, gazeMode: 0,
    eyesOnly: true, tracked: trackedLookInput.tracked, lookAtUserPending: false,
    channels: Object.fromEntries(["headYaw", "headPitch", "irisX", "irisY", "headRoll"].map(key =>
      [key, { mode: "drift", target: 33, value: 17, velocity: 3, aimEnabled: false,
        rate: 20, acceleration: 10, damping: .9, braking: 0 }])) };
}
test("script look forward resets tracking and targets without resetting channel dynamics or roll", () => {
  const state = scriptLookState(), before = JSON.stringify(state);
  const next = applyScriptLookCommand(state, "lookFoward0", null, () => { throw new Error("Unexpected random draw"); });
  assert(next.distanceDivisor === 24 && next.headMode === 0 && next.gazeMode === 1 &&
    next.eyesOnly === false && next.tracked === null && next.lookAtUserPending === false,
  "ResetHeadEyes fields or forward mode differ");
  for (const key of ["headYaw", "headPitch", "irisX", "irisY"]) {
    assert(JSON.stringify(next.channels[key]) === JSON.stringify({ ...state.channels[key], mode: "aim", target: 0 }),
      "SetAimTarget changed current output, velocity, rate or enable flag");
    assert(next.channels[key] !== state.channels[key], "Changed channel aliases its source");
  }
  assert(JSON.stringify(next.channels.headRoll) === JSON.stringify(state.channels.headRoll), "SCP forward reset character-level roll");
  assert(JSON.stringify(state) === before, "Look command mutated its source");
});
test("script look at user negates current body yaw including both signed endpoints", () => {
  for (let bodyYaw = -128; bodyYaw <= 128; bodyYaw++) {
    const next = applyScriptLookCommand(scriptLookState(), "lookAtUser0", { bodyYaw },
      () => { throw new Error("Unexpected random draw"); });
    assert(next.channels.headYaw.target === -bodyYaw && next.channels.headPitch.target === 0 &&
      next.channels.irisX.target === 0 && next.channels.irisY.target === 0 &&
      next.gazeMode === 2 && next.lookAtUserPending && next.tracked === null,
    "User look used a screen point, alignment cache or incorrect head/iris mode");
  }
});
test("random script look uses two ordered raw draws and shell bounds with reset divisor and facing zero", () => {
  const state = scriptLookState(), before = JSON.stringify(state);
  const input = { shellRect: { left: -20, top: 10, right: 81, bottom: 65 },
    geometry: trackedLookInput.geometry,
    context: { ...trackedLookInput.context, distanceDivisor: 1, neck: { x: 900, y: 900 }, facing: 1 } };
  const samples = [123 * 4 + 3, 67 * 4 + 2];
  const next = applyScriptLookCommand(state, "lookAtRandomPt0", input, () => samples.shift());
  const expected = headTargetFromScreen({ x: 2, y: 22 }, { ...trackedLookInput.context,
    neck: { x: 100, y: 100 }, facing: 0, distanceDivisor: 24 });
  assert(samples.length === 0 && next.channels.headYaw.target === expected.head.yaw &&
    next.channels.headPitch.target === expected.head.pitch && next.channels.irisX.target === -9 &&
    next.channels.irisY.target === -7 && next.gazeMode === 1 && next.distanceDivisor === 24,
  "Shell sampling, reset divisor or native geometry conversion differs");
  assert(JSON.stringify(state) === before, "Random command mutated state");
});
test("random script look exhausts raw samples with exclusive edges and no research RNG substitution", () => {
  const state = scriptLookState(), shellRect = { left: -50, top: -80, right: 51, bottom: 89 };
  const input = { shellRect, geometry: trackedLookInput.geometry, context: lookContext };
  for (let raw = 0; raw < 32768; raw++) {
    let draws = 0;
    const next = applyScriptLookCommand(state, "lookAtRandomPt0", input, () => ++draws === 1 ? raw : 32767 - raw);
    const target = { x: -50 + (raw >> 2) % 101, y: -80 + ((32767 - raw) >> 2) % 169 };
    const expected = headTargetFromScreen(target, { ...lookContext, neck: { x: 100, y: 100 } });
    assert(draws === 2 && next.channels.headYaw.target === expected.head.yaw &&
      next.channels.headPitch.target === expected.head.pitch &&
      next.channels.irisX.target === expected.iris.x && next.channels.irisY.target === expected.iris.y,
    "Raw draw count/order, shift or rectangle modulus differs");
  }
  let draws = 0;
  const next = applyScriptLookCommand({ ...state, defaultDistanceDivisor: 0 }, "lookAtRandomPt0",
    { ...input, shellRect: { left: 100, top: 100, right: 101, bottom: 101 } }, () => { draws++; return 32767; });
  assert(draws === 2 && next.channels.headYaw.target === 0 && next.channels.irisX.target === 0,
    "One-pixel/coincident rectangle skipped draws or divided by zero");
});
test("look-at-user glue retarget is per call, sticky across later look commands and strictly outside six units", () => {
  const user = applyScriptLookCommand(scriptLookState(), "lookAtUser0", { bodyYaw: 126 });
  const forward = applyScriptLookCommand(user, "lookFoward0");
  assert(forward.lookAtUserPending && forward.gazeMode === 1, "Later forward command cleared the per-call flag");
  for (const headingDifference of [-7, -6, 0, 6, 7]) {
    const motion = new YawMotion();
    motion.yaw = 126;
    if (Math.abs(headingDifference) > 6) motion.correctFrameHeading(headingDifference);
    const next = retargetScriptLookAfterGlue(forward, { headingDifference, bodyYaw: motion.yaw });
    assert(next.channels.headYaw.target === (Math.abs(headingDifference) > 6 ? -motion.yaw : 0),
      "Glue retarget ignored the strict threshold or corrected wrapped yaw");
    assert(next.gazeMode === 1 && next.channels.headPitch.target === 0 &&
      next.channels.headYaw.value === 17 && next.channels.headYaw.velocity === 3 && next.lookAtUserPending,
    "Glue retarget advanced channels, changed gaze mode or consumed the per-call flag");
  }
  const fresh = { ...forward, lookAtUserPending: false };
  assert(retargetScriptLookAfterGlue(fresh, { headingDifference: 7 }) === fresh &&
    retargetScriptLookAfterGlue(forward, { headingDifference: 6 }) === forward,
  "Skipped retarget read an unused body yaw");
  assert(forward.channels.headYaw.target === 0, "Glue retarget mutated prior state");
});
test("script look clears tracking before the existing tracked-target refresh", () => {
  const next = applyScriptLookCommand(scriptLookState(), "lookAtUser0", { bodyYaw: 64 });
  const targets = { head: { yaw: next.channels.headYaw.target, pitch: next.channels.headPitch.target },
    iris: { mode: next.gazeMode, x: next.channels.irisX.target, y: next.channels.irisY.target } };
  const refreshed = refreshTrackedLookTargets(targets, { tracked: next.tracked });
  assert(refreshed.refreshed === "none" && JSON.stringify(refreshed.targets) === JSON.stringify(targets),
    "Previously tracked sprite overwrote the script command or null tracking reset targets");
});
test("script look rejects missing facts, invalid raw samples and unsupported numerical domains", () => {
  const state = scriptLookState();
  const input = { shellRect: { left: 0, top: 0, right: 20, bottom: 20 },
    geometry: trackedLookInput.geometry, context: lookContext };
  const calls = [
    () => applyScriptLookCommand(state, "LookForward"),
    ...[null, {}, { ...state, defaultDistanceDivisor: .5 }, { ...state, lookAtUserPending: 0 },
      { ...state, channels: {} }].map(bad => () => applyScriptLookCommand(bad, "lookFoward0")),
    ...[undefined, NaN, .5, -129, 129].map(bodyYaw => () => applyScriptLookCommand(state, "lookAtUser0", { bodyYaw })),
    ...[undefined, {}, { left: 0, top: 0, right: 0, bottom: 1 },
      { left: 1, top: 0, right: 0, bottom: 1 }, { left: -2147483648, top: 0, right: 0, bottom: 1 }]
      .map(shellRect => () => applyScriptLookCommand(state, "lookAtRandomPt0", { ...input, shellRect }, () => 0)),
    ...[-1, .5, 32768, Promise.resolve(0)].map(sample =>
      () => applyScriptLookCommand(state, "lookAtRandomPt0", input, () => sample)),
    () => applyScriptLookCommand(state, "lookAtRandomPt0", input),
    () => applyScriptLookCommand(state, "lookAtRandomPt0", { ...input, geometry: null }, () => 0),
    () => applyScriptLookCommand(state, "lookAtRandomPt0", { ...input, context: null }, () => 0),
    () => applyScriptLookCommand({ ...state, defaultDistanceDivisor: 0 }, "lookAtRandomPt0", input, () => 0),
    () => retargetScriptLookAfterGlue(state, { headingDifference: NaN }),
    () => retargetScriptLookAfterGlue({ ...state, lookAtUserPending: true }, { headingDifference: 7, bodyYaw: 129 }),
  ];
  for (const call of calls) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Invalid script look input produced a guessed result");
  }
  let draws = 0, rejected = false;
  try { applyScriptLookCommand(state, "lookAtRandomPt0", input, () => { if (++draws === 2) throw new Error("RNG unavailable"); return 0; }); }
  catch (error) { rejected = error.message === "RNG unavailable"; }
  assert(rejected && draws === 2, "Random provider failure was hidden or extra samples consumed");
});
test("tracked look refresh uses hold-point and pre-easing neck geometry, not rectangle center", () => {
  const refreshed = refreshTrackedLookTargets(previousLook, trackedLookInput);
  assert(JSON.stringify(refreshed.neck) === '{"x":100,"y":100}', "Neck did not use frame/draw translation");
  assert(JSON.stringify(refreshed.target) === '{"x":76,"y":100}', "Virtual hold point was replaced by a guessed center");
  assert(refreshed.refreshed === "head" && refreshed.facing === 1, "Behind relation was inverted");
  assert(refreshed.targets.head.yaw === -94 && refreshed.targets.head.pitch === 0 &&
    refreshed.targets.iris.mode === 1 && refreshed.targets.iris.x === -2 && refreshed.targets.iris.y === 0,
  "Tracked target conversion did not consume the sampled geometry");
  const override = refreshTrackedLookTargets(previousLook, { ...trackedLookInput,
    context: { ...trackedLookInput.context, neck: { x: 900, y: 900 }, facing: -1 } });
  assert(JSON.stringify(override) === JSON.stringify(refreshed), "Caller-supplied neck/facing overrode the native geometry");
});
test("tracked pet depth uses strict rectangle-bottom comparisons and equal depth selects automatic facing", () => {
  for (const [drawBottom, facing, yaw] of [[199, -1, 22], [200, 0, 22], [201, 1, -94],
    [-0x80000000, -1, 22], [0x7fffffff, 1, -94]]) {
    const result = refreshTrackedLookTargets(previousLook, { ...trackedLookInput,
      tracked: { ...trackedLookInput.tracked, drawBottom } });
    assert(result.facing === facing && result.targets.head.yaw === yaw, "Native before/behind/equal-depth choice differs");
  }
  const equal = refreshTrackedLookTargets(previousLook, { ...trackedLookInput,
    tracked: { ...trackedLookInput.tracked, drawBottom: 200 },
    context: { ...trackedLookInput.context, bodyAlignment: 64 } });
  assert(equal.facing === 0 && equal.targets.head.yaw === -58, "Equal depth bypassed the existing alignment threshold");
});
test("eyes-only tracking does not require depth or head context and preserves both head targets", () => {
  const result = refreshTrackedLookTargets(previousLook, {
    tracked: { holdPoint: { x: 450, y: -130 } }, eyesOnly: true,
    geometry: { ...trackedLookInput.geometry, drawBottom: undefined }, context: { reverse: false },
  });
  assert(result.refreshed === "eyes" && result.facing === null, "Eye-only path attempted depth comparison");
  assert(JSON.stringify(result.targets) === '{"head":{"yaw":12,"pitch":-8},"iris":{"mode":1,"x":35,"y":-23}}',
    "Eye tracking reset or refreshed head targets");
  assert(result.targets.head !== previousLook.head, "Retained head target aliases input");
});
test("missing tracked sprite retains targets rather than calling null-target setters", () => {
  const result = refreshTrackedLookTargets(previousLook, { tracked: null });
  assert(result.refreshed === "none" && result.neck === null && result.target === null && result.facing === null,
    "Absent tracking still sampled geometry");
  assert(JSON.stringify(result.targets) === JSON.stringify(previousLook), "Losing a tracked sprite reset targets or gaze mode");
  result.targets.head.yaw = 99;
  result.targets.iris.x = 99;
  assert(previousLook.head.yaw === 12 && previousLook.iris.x === 7, "No-refresh state is shared");
  assert(headTargetFromScreen(null).head.yaw === 0 && irisTargetFromScreen(null).mode === 1,
    "Explicit null-target setter behavior was changed to match the no-tracked-sprite gate");
});
test("moving actor geometry refreshes iris targets before each composed aim step without clearing velocity", () => {
  const targetXs = [], outputXs = [], velocities = [];
  let previous = previousLook, channel = { value: 0, velocity: 0 };
  for (const x of [20, 40, 60]) {
    const result = refreshTrackedLookTargets(previous, { ...trackedLookInput, eyesOnly: true,
      tracked: { holdPoint: { x: 500, y: 100 } },
      geometry: { ...trackedLookInput.geometry, neckBall: { x, y: 10 } } });
    targetXs.push(result.targets.iris.x);
    channel = advanceAim({ ...channel, target: result.targets.iris.x,
      rate: 10, acceleration: 10, damping: .9, braking: 0 });
    outputXs.push(channel.value);
    velocities.push(channel.velocity);
    previous = result.targets;
  }
  assert(JSON.stringify(targetXs) === "[40,38,36]" && JSON.stringify(outputXs) === "[10,20,36]",
    "Target refresh used stale or post-easing geometry");
  assert(JSON.stringify(velocities) === "[9,9,0]", "Refresh cleared iris velocity between updates");
  const held = refreshTrackedLookTargets(previous, { tracked: null });
  assert(held.targets.iris.x === 36, "Tracking loss invented a neutral target");
});
test("tracked refresh is isolated across head, eye-only and tracking-loss transitions", () => {
  const previous = Object.freeze({ head: Object.freeze({ ...previousLook.head }), iris: Object.freeze({ ...previousLook.iris }) });
  const input = Object.freeze({ ...trackedLookInput, tracked: Object.freeze({ ...trackedLookInput.tracked,
    holdPoint: Object.freeze({ ...trackedLookInput.tracked.holdPoint }) }) });
  const head = refreshTrackedLookTargets(previous, input);
  const eyes = refreshTrackedLookTargets(head.targets, { ...input, eyesOnly: true, context: { reverse: true } });
  const held = refreshTrackedLookTargets(eyes.targets, { tracked: null });
  assert(head.targets.head.yaw === eyes.targets.head.yaw && eyes.targets.iris.x === 2 &&
    JSON.stringify(held.targets) === JSON.stringify(eyes.targets), "Refresh transition changed unrelated state");
  const repeat = refreshTrackedLookTargets(previous, input);
  head.targets.head.yaw = 99;
  head.targets.iris.x = 99;
  head.neck.x = 99;
  head.target.x = 99;
  assert(repeat.targets.head.yaw === -94 && eyes.targets.head.yaw === -94 && repeat.neck.x === 100 &&
    input.tracked.holdPoint.x === 76, "Refresh snapshots share caller or prior result data");
});
test("tracked refresh rejects missing snapshots and invalid active inputs without guessing", () => {
  const calls = [
    ...[null, {}, { ...previousLook, head: { yaw: 129, pitch: 0 } }, { ...previousLook, iris: { mode: 3, x: 0, y: 0 } },
      { ...previousLook, iris: { mode: 1, x: 32768, y: 0 } }]
      .map(previous => () => refreshTrackedLookTargets(previous, trackedLookInput)),
    ...[null, {}, { tracked: undefined }, { tracked: {} }, { ...trackedLookInput, eyesOnly: 1 },
      { ...trackedLookInput, geometry: null }, { ...trackedLookInput, context: null },
      { ...trackedLookInput, tracked: { holdPoint: { x: NaN, y: 0 }, drawBottom: 1 } },
      { ...trackedLookInput, tracked: { holdPoint: { x: 0, y: 0 } } },
      { ...trackedLookInput, geometry: { ...trackedLookInput.geometry, drawBottom: 0x80000000 } },
      { ...trackedLookInput, geometry: { ...trackedLookInput.geometry, neckBall: { x: .5, y: 0 } } }]
      .map(input => () => refreshTrackedLookTargets(previousLook, input)),
  ];
  for (const call of calls) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Malformed tracked refresh produced a success-shaped snapshot");
  }
});
test("native ball screen lookup subtracts frame origin before adding draw origin", () => {
  const ball = Object.freeze({ x: 120, y: -40 }), frame = Object.freeze({ x: 20, y: -60 });
  const draw = Object.freeze({ x: 400, y: 300 });
  const neck = nativeBallScreenPoint(ball, frame, draw);
  assert(JSON.stringify(neck) === '{"x":500,"y":320}', "Native frame/draw translation differs");
  assert(JSON.stringify(irisTargetFromScreen({ x: 525, y: 285 }, { neck, reverse: false })) ===
    '{"mode":1,"x":2,"y":-3}', "Target conversion used model zero rather than the translated neck");
  assert(JSON.stringify(nativeBallScreenPoint({ x: 1, y: -1 }, { x: 0, y: 0 },
    { x: 0x7fffffff, y: -0x80000000 })) === '{"x":-2147483648,"y":2147483647}', "Native screen addition did not wrap");
  assert(ball.x === 120 && frame.y === -60 && draw.x === 400, "Screen lookup mutated input geometry");
});
test("iris screen targets divide neck-minus-target by negative ten with truncation", () => {
  for (const [delta, expected] of [[-11, 1], [-10, 1], [-9, 0], [0, 0], [9, 0], [10, -1], [11, -1],
    [-65535, 6553], [65535, -6553]]) {
    for (const reverse of [false, true]) {
      const result = irisTargetFromScreen({ x: -delta, y: delta }, { ...lookContext, reverse });
      const x = reverse ? -expected : expected;
      assert(result.mode === 1 && result.x === x && result.y === -x, "Iris truncation, sign or reversal differs");
      assert(!Object.is(result.x, -0) && !Object.is(result.y, -0), "Native integer zero retained a JS sign");
    }
  }
  const wrapped = irisTargetFromScreen({ x: 0x7fffffff, y: -0x80000000 },
    { neck: { x: -0x80000000, y: 0x7fffffff }, reverse: false });
  assert(wrapped.x === 0 && wrapped.y === 0, "Native delta subtraction did not wrap before range validation");
});
test("null targets zero only the requested channels without requiring projected geometry", () => {
  assert(JSON.stringify(irisTargetFromScreen(null)) === '{"mode":1,"x":0,"y":0}', "Null eye target differs");
  assert(JSON.stringify(headTargetFromScreen(null)) ===
    '{"head":{"yaw":0,"pitch":0},"iris":{"mode":1,"x":0,"y":0}}', "Null head target changed roll or omitted iris targets");
  const coincident = headTargetFromScreen({ x: 0, y: 0 },
    { ...lookContext, distanceDivisor: 0, bodyAlignment: 100, trackingMode: 1, facing: -1 });
  assert(coincident.head.yaw === 0 && coincident.head.pitch === 0, "Coincident target subtracted alignment or divided by zero");
  const near = headTargetFromScreen({ x: -1, y: 0 }, { ...lookContext, bodyAlignment: 30 });
  assert(near.head.yaw === -30, "Noncoincident zero-magnitude target incorrectly used the coincident branch");
});
test("head target radial magnitude divides before multiplying and clamps at 64", () => {
  for (const [distance, yaw] of [[23, 0], [24, 6], [25, 6], [47, 6], [48, 12], [263, 60], [264, 64], [65535, 64]]) {
    const target = headTargetFromScreen({ x: -distance, y: 0 }, lookContext);
    assert(target.head.yaw === yaw && target.head.pitch === 0, "Distance quantization or magnitude cap differs");
    assert(JSON.stringify(target.iris) === JSON.stringify(irisTargetFromScreen({ x: -distance, y: 0 }, lookContext)),
      "Head target uses different iris conversion within the supported domain");
  }
  const negative = headTargetFromScreen({ x: -48, y: 0 }, { ...lookContext, distanceDivisor: -24 });
  assert(negative.head.yaw === -12 && negative.iris.x === -4, "Signed divisor changed iris targets or lost signed magnitude");
  assert(headTargetFromScreen({ x: -65535, y: 0 }, { ...lookContext, distanceDivisor: -1 }).head.yaw === -64,
    "Negative radial magnitude was not capped");
});
test("head target quadrants, reversal and vertical direction use the native neck delta", () => {
  for (const [x, y, yaw, pitch] of [
    [24, 0, 6, 0], [-24, 0, -6, 0], [0, 24, 0, 6], [0, -24, 0, -6],
    [71, 71, 16, 16], [-71, 71, -16, 16], [-71, -71, -16, -16], [71, -71, 16, -16],
    [300, 400, 38, 51], [-300, 400, -38, 51],
  ]) {
    const target = { x: -x, y: -y };
    const result = headTargetFromScreen(target, lookContext);
    assert(result.head.yaw === yaw && result.head.pitch === pitch, "Head target quadrant or truncation differs");
    const reversed = headTargetFromScreen(target, { ...lookContext, reverse: true });
    assert(reversed.head.yaw === -yaw && reversed.head.pitch === -pitch, "Reverse flag failed to negate both target axes");
  }
});
test("tracking mode one honors explicit facing and the strict absolute-alignment threshold", () => {
  for (const [bodyAlignment, facing, expected] of [
    [100, 1, -36], [100, -1, -36], [64, 0, 0], [65, 0, -1], [-64, 0, 128], [-65, 0, -127],
  ]) {
    const result = headTargetFromScreen({ x: -264, y: 0 }, { ...lookContext, trackingMode: 1, bodyAlignment, facing });
    assert(result.head.yaw === expected, "Tracking facing/64-unit threshold differs");
  }
  for (const [facing, expected] of [[1, -94], [-1, 22], [0, 22]]) {
    assert(headTargetFromScreen({ x: -24, y: 0 },
      { ...lookContext, trackingMode: 1, bodyAlignment: 100, facing }).head.yaw === expected,
    "Explicit facing did not override the automatic choice");
  }
});
test("mode-zero yaw seam correction preserves strict 130 and 64 comparisons rather than clamping", () => {
  for (const [x, bodyAlignment, expected] of [
    [-264, -66, -126], [-264, -67, 64], [264, 66, 126], [264, 67, -64],
    [-264, -128, -64], [264, 128, 64],
  ]) {
    assert(headTargetFromScreen({ x, y: 0 }, { ...lookContext, bodyAlignment }).head.yaw === expected,
      "Yaw seam correction threshold differs");
  }
  const atSeam = { ...lookContext, bodyAlignment: 100 };
  assert(headTargetFromScreen({ x: 264, y: 0 }, atSeam).head.yaw === -64, "Mode zero missed its lower seam correction");
  for (const trackingMode of [1, 2, -1]) {
    const result = headTargetFromScreen({ x: 264, y: 0 }, { ...atSeam, trackingMode, facing: 1 });
    assert(result.head.yaw === 92, "Nonzero mode incorrectly used mode-zero bounds");
  }
  const unusual = headTargetFromScreen({ x: 264, y: 0 },
    { ...atSeam, yawLimits: { min: -300, max: 64 } });
  assert(unusual.head.yaw === -44, "Native negative seam branch was replaced with an ordinary lower-bound clamp");
});
test("screen target helpers compose with iris aiming and do not mutate or alias explicit inputs", () => {
  const context = Object.freeze({ ...lookContext, neck: Object.freeze({ x: 100, y: 100 }),
    yawLimits: Object.freeze({ min: -64, max: 64 }) });
  const point = Object.freeze({ x: 450, y: -130 });
  const targets = headTargetFromScreen(point, context);
  assert(targets.iris.x === 35 && targets.iris.y === -23, "Screen target units differ from iris aim units");
  assert(JSON.stringify(irisAimTrace({ x: 0, y: 0 }, targets.iris, 3).map(({ x, y }) => [x, y])) ===
    "[[10,-10],[20,-23],[35,-23]]", "Converted target does not compose with the existing iris solver");
  const again = headTargetFromScreen(point, context);
  targets.head.yaw = 99;
  targets.iris.x = 99;
  assert(again.iris.x === 35 && context.neck.x === 100 && point.x === 450, "Targets share caller or prior result state");
});
test("screen target helpers reject malformed geometry and unsupported numerical domains", () => {
  const point = { x: 1, y: 0 };
  const calls = [
    () => nativeBallScreenPoint({ x: 32768, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }),
    () => nativeBallScreenPoint({ x: 0, y: 0 }, null, { x: 0, y: 0 }),
    () => nativeBallScreenPoint({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0x80000000, y: 0 }),
    ...[undefined, {}, { x: NaN, y: 0 }, { x: .5, y: 0 }, { x: 0x80000000, y: 0 },
      { x: 65536, y: 0 }, { x: 0, y: -65536 }].flatMap(target => [
      () => irisTargetFromScreen(target, lookContext), () => headTargetFromScreen(target, lookContext)]),
    ...[null, {}, { neck: point, reverse: 0 }, { ...lookContext, neck: { x: Infinity, y: 0 } }]
      .flatMap(context => [() => irisTargetFromScreen(point, context), () => headTargetFromScreen(point, context)]),
    ...[{ distanceDivisor: 0 }, { distanceDivisor: .5 }, { bodyAlignment: 129 }, { trackingMode: "1" },
      { facing: NaN }, { yawLimits: null }, { yawLimits: { min: 10, max: -10 } },
      { yawLimits: { min: -0x80000001, max: 0 } }].map(invalid =>
      () => headTargetFromScreen(point, { ...lookContext, ...invalid })),
  ];
  for (const call of calls) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Invalid screen target input received invented output");
  }
});
test("normal pet update slice blinks before state-script eyelid easing", () => {
  const updates = Array.from({ length: 7 }, (_, shellFrame) => ({ shellFrame, scriptResults: [0] }));
  const trace = petEyelidUpdateTrace(neutralEyes, neutralEyes, updates, petEyeOptions);
  assert(JSON.stringify(trace.map(frame => frame.eyes.leftClosure)) === "[83,51,39,20,20,20,20]",
    "Native blink-before-state-script feedback or retained velocity differs");
  assert(JSON.stringify(trace.map(frame => frame.afterBlink.eyes.leftClosure)) === "[100,83,51,20,20,20,20]",
    "Blink snapshot ran after the Fudgers");
  assert(JSON.stringify(trace.map(frame => frame.countdown)) === "[2,1,0,30,29,28,27]", "Blink call count differs");
  assert(Math.abs(trace[0].velocities.leftClosure + 15) < 1e-10 &&
    Math.abs(trace[1].velocities.leftClosure + 28.5) < 1e-10,
    "Script calls lost closure velocity");
  assert(trace[3].transition === "opened" && trace[3].velocities.leftClosure === 0,
    "Reopen feedback did not reach the aim solver");
  const explicit = eyelidAimTrace(neutralEyes, neutralEyes, 7, petEyeOptions);
  assert(explicit[0].eyes.leftClosure === 100 && explicit[1].eyes.leftClosure === 83,
    "Existing explicit aim-before-blink experiment changed");
});
test("same-tick script gate neither advances channels nor suppresses a separate blink call", () => {
  const trace = petEyelidUpdateTrace(neutralEyes, neutralEyes, [
    { shellFrame: 10, scriptResults: [0, 1] },
    { shellFrame: 10, scriptResults: [0] },
    { shellFrame: 11, scriptResults: [0] },
  ], petEyeOptions);
  assert(trace[0].scriptCalls[0].result === 0 && trace[0].scriptCalls[1].result === null &&
    trace[0].scriptCalls[1].skipped && trace[1].scriptCalls[0].skipped, "Stamp did not guard repeated attempts");
  assert(trace[0].lastScriptFrame === 10 && trace[1].lastScriptFrame === 10 && trace[2].lastScriptFrame === 11,
    "Wrong stamp retained");
  assert(trace[0].eyes.leftClosure === 83 && trace[1].eyes.leftClosure === 83 && trace[2].eyes.leftClosure === 51,
    "Skipped script advanced or reset the Fudgers");
  assert(trace[1].countdown === 1 && trace[2].countdown === 0, "Script gate incorrectly gated blinking");
  const held = petEyelidUpdateTrace(neutralEyes, neutralEyes, [{ shellFrame: 10, scriptResults: [0] }],
    { ...petEyeOptions, lastScriptFrame: 10 });
  assert(held[0].eyes.leftClosure === 100 && held[0].velocities.leftClosure === 0,
    "Explicit initial same-tick stamp was ignored");
});
test("completion bit allows repeated script updates before a non-completion stamps the tick", () => {
  const trace = petEyelidUpdateTrace(neutralEyes, neutralEyes, [
    { shellFrame: 7, scriptResults: [1, 3, 2, 0] },
    { shellFrame: 8, scriptResults: [] },
  ], petEyeOptions);
  assert(JSON.stringify(trace[0].scriptCalls.map(call => call.eyes.leftClosure)) === "[83,51,39,39]",
    "Multiple base-script calls were collapsed to one rendered-frame step");
  assert(JSON.stringify(trace[0].scriptCalls.map(call => call.skipped)) === "[false,false,false,true]",
    "Gate used whole-result truthiness rather than bit zero");
  assert(trace[0].lastScriptFrame === 7 && trace[1].lastScriptFrame === 7 &&
    trace[1].eyes.leftClosure === 39 && trace[1].countdown === 1, "No-script update invented an aim step or stamp");
  const completed = petEyelidUpdateTrace(neutralEyes, neutralEyes,
    [{ shellFrame: 7, scriptResults: [1, -1] }], petEyeOptions);
  assert(completed[0].lastScriptFrame === -1, "Completion-only calls wrote a stamp");
});
test("normal eye slice preserves asymmetry until blink and copies every exposed snapshot", () => {
  const eyes = Object.freeze({ ...neutralEyes, rightClosure: 40 });
  const updates = Object.freeze([
    Object.freeze({ shellFrame: 0x7fffffff, scriptResults: Object.freeze([0]) }),
    Object.freeze({ shellFrame: -0x80000000, scriptResults: Object.freeze([0]) }),
  ]);
  const options = Object.freeze({ ...petEyeOptions, initialCountdown: 1 });
  const trace = petEyelidUpdateTrace(eyes, eyes, updates, options);
  assert(trace[0].eyes.rightClosure === 40 && trace[1].afterBlink.eyes.rightClosure === 100 &&
    !trace[1].scriptCalls[0].skipped, "Asymmetry or signed tick rollover changed");
  assert(JSON.stringify(trace) === JSON.stringify(petEyelidUpdateTrace(eyes, eyes, updates, options)),
    "Trace depends on previous calls");
  trace[0].afterBlink.eyes.leftClosure = 91;
  trace[0].scriptCalls[0].eyes.leftClosure = 92;
  trace[0].scriptCalls[0].velocities.leftClosure = 93;
  trace[0].eyes.leftClosure = 94;
  assert(eyes.leftClosure === 20 && trace[1].eyes.leftClosure === 83 && trace[0].velocities.leftClosure === 0,
    "Snapshots alias inputs, one another or subsequent updates");
});
test("normal eye slice rejects malformed, sparse and over-budget scheduling inputs", () => {
  const update = { shellFrame: 0, scriptResults: [0] };
  for (const [initial, target, updates, options] of [
    [null, neutralEyes, [update], petEyeOptions],
    [neutralEyes, { ...neutralEyes, leftClosure: 101 }, [update], petEyeOptions],
    [neutralEyes, neutralEyes, [], petEyeOptions],
    [neutralEyes, neutralEyes, new Array(1), petEyeOptions],
    [neutralEyes, neutralEyes, Array(257).fill(update), petEyeOptions],
    [neutralEyes, neutralEyes, [{ shellFrame: 0, scriptResults: new Array(1) }], petEyeOptions],
    [neutralEyes, neutralEyes, [{ shellFrame: 0, scriptResults: Array(33).fill(0) }], petEyeOptions],
    ...[null, {}, { shellFrame: 0 }, { shellFrame: 0.5, scriptResults: [] },
      { shellFrame: 0x80000000, scriptResults: [] }, { shellFrame: 0, scriptResults: [NaN] },
      { shellFrame: 0, scriptResults: [0x80000000] }].map(bad => [neutralEyes, neutralEyes, [bad], petEyeOptions]),
    ...[null, {}, { ...petEyeOptions, lastScriptFrame: undefined }, { ...petEyeOptions, closeSample: 32768 },
      { ...petEyeOptions, reopenSample: -1 }, { ...petEyeOptions, initialCountdown: 257 }]
      .map(bad => [neutralEyes, neutralEyes, [update], bad]),
  ]) {
    let rejected = false;
    try { petEyelidUpdateTrace(initial, target, updates, options); } catch { rejected = true; }
    assert(rejected, "Malformed pet eye schedule was accepted");
  }
  const boundary = petEyelidUpdateTrace(neutralEyes, neutralEyes,
    Array.from({ length: 256 }, (_, shellFrame) => ({ shellFrame, scriptResults: Array(32).fill(1) })), petEyeOptions);
  assert(boundary.length === 256 && boundary.every(frame => frame.scriptCalls.length === 32),
    "Valid research budget boundary rejected");
});
test("native iris aim retains velocity and captures targets using eye-specific defaults", () => {
  const trace = irisAimTrace({x:0,y:0}, {x:35,y:-23}, 5);
  assert(JSON.stringify(trace.map(({x,y}) => [x,y])) === "[[10,-10],[20,-23],[35,-23],[35,-23],[35,-23]]",
    "Eye rate, acceleration, retained damping or capture differs");
  assert(trace.every(frame => frame.mode === 1), "Iris aiming lost the offset mode");
  const mirrored = irisAimTrace({x:0,y:0}, {x:-35,y:23}, 5);
  assert(mirrored.every((frame,i) => frame.x === -trace[i].x && frame.y === -trace[i].y), "Signed iris aiming differs");
  const linear = irisAimTrace({x:200,y:-200}, {x:235,y:-223}, 3);
  assert(linear[2].x === 235 && linear[2].y === -223, "Eye channels were angle-normalized");
  const distant = irisAimTrace({x:0,y:0}, {x:32767,y:-32767}, 256);
  assert(distant[255].x === 2560 && distant[255].y === -2560, "Long iris target was clamped or snapped");
});
test("iris aim captures explicit initial state without mutating inputs or sharing frames", () => {
  const initial = Object.freeze({x:12,y:-4}), target = Object.freeze({x:12,y:-4});
  const trace = irisAimTrace(initial, target, 2);
  assert(JSON.stringify(trace) === JSON.stringify(irisAimTrace(initial,target,2)), "Iris aim depends on previous calls");
  trace[0].x = 90;
  assert(trace[1].x === 12 && initial.x === 12, "Iris frames share state");
  assert(irisAimTrace({x:32767,y:-32767},{x:32767,y:-32767},1)[0].x === 32767, "Valid boundary rejected");
});
test("iris aiming rejects malformed coordinates and frame counts", () => {
  for (const [initial,target,frames] of [
    [null,{x:0,y:0},1], [{x:0,y:0},null,1], [{x:0,y:0},{x:32768,y:0},1],
    [{x:0,y:0},{x:0,y:-32768},1], [{x:1.5,y:0},{x:0,y:0},1],
    [{x:0,y:NaN},{x:0,y:0},1], [{x:0,y:0},{x:0},1],
    [{x:0,y:0},{x:0,y:0},0], [{x:0,y:0},{x:0,y:0},257],
    [{x:0,y:0},{x:0,y:0},1.5],
  ]) {
    let rejected = false;
    try { irisAimTrace(initial,target,frames); } catch { rejected = true; }
    assert(rejected, "Invalid iris aim was accepted");
  }
});
test("native gaze modes preserve animation, add offsets before clamping, or center the iris", () => {
  const offset = Object.freeze([30, -40]);
  assert(JSON.stringify(irisGazeOffset(offset)) === "[30,-40]", "Default gaze changed animation");
  assert(JSON.stringify(irisGazeOffset(offset, { mode: 0 })) === "[30,-40]", "Mode zero changed animation");
  assert(JSON.stringify(irisGazeOffset(offset, { mode: 1, x: -30, y: 40 })) === "[0,0]", "Offsets did not cancel before clamping");
  assert(JSON.stringify(irisGazeOffset(offset, { mode: 2 })) === "[0,0]", "Mode two did not discard the animated offset");
  const open = { closure: 0, angle: null };
  assert(JSON.stringify(irisPosition(10, irisGazeOffset(offset, { mode: 1, x: -30, y: 40 }), open)) === "[0,0]",
    "Gaze offsets were applied after radial clamping");
  assert(JSON.stringify(irisPosition(5, irisGazeOffset([3,4], { mode: 1, x: 3, y: 4 }), open)) === "[3,4]",
    "Combined offset did not clamp to the eye radius");
  assert(JSON.stringify(irisGazeOffset([0x7fffffff, -0x80000000], { mode: 1, x: 1, y: -1 })) ===
    "[-2147483648,2147483647]", "Native signed addition differs");
  assert(irisGazeOffset(offset) !== offset && offset[0] === 30, "Gaze reused or mutated its input");
});
test("centered iris still follows closing lids and excessive combined offsets fail explicitly", () => {
  const centered = irisGazeOffset([23, -17], { mode: 2 });
  assert(JSON.stringify(irisPosition(10, centered, { closure: 80, angle: 0 })) === "[0,6]",
    "Center mode incorrectly bypassed closing-lid displacement");
  let rejected = false;
  try { irisPosition(10, irisGazeOffset([32767,0], { mode: 1, x: 1, y: 0 }), { closure: 0, angle: null }); }
  catch (error) { rejected = /Iris offset/.test(error.message); }
  assert(rejected, "Unsupported combined offset was silently accepted");
});
test("gaze validation rejects malformed modes, coordinates and sparse animation offsets", () => {
  for (const [offset, gaze] of [
    [[0,0], {mode:3}], [[0,0], {mode:"1",x:0,y:0}], [[0,0], {}],
    [[0,0], {mode:1,x:1.5,y:0}], [[0,0], {mode:1,x:32768,y:0}],
    [[0,0], {mode:1,x:0,y:NaN}], [[0,0], {mode:1}],
    [[0], null], [new Array(2), {mode:2}], [[Infinity,0], {mode:2}],
  ]) {
    let rejected = false;
    try { irisGazeOffset(offset, gaze); } catch { rejected = true; }
    assert(rejected, "Malformed native gaze input was accepted");
  }
});
test("linear eyelid aim preserves native closure rates and slower slant overshoot", () => {
  const closed = eyelidAimTrace(neutralEyes, eyelidExpressionTargets(neutralEyes, "closed"), 6);
  assert(JSON.stringify(closed.map(frame => frame.eyes.leftClosure)) === "[37,69,81,100,100,100]", "Closure acceleration/capture differs");
  assert(closed.every(frame => frame.eyes.leftSlant === 10 && frame.countdown === null && !frame.closed), "Aim-only trace enabled blinking or changed held slants");
  const sad = eyelidAimTrace(neutralEyes, eyelidExpressionTargets(neutralEyes, "sad"), 12);
  assert(sad.every(frame => frame.eyes.leftClosure === 30 && frame.eyes.rightClosure === 30), "Nearby closure target failed native capture");
  assert(JSON.stringify(sad.map(frame => frame.eyes.leftSlant)) === "[13,19,28,33,41,45,45,42,40,40,40,40]", "Slant acceleration, overshoot or damping differs");
  assert(sad.every(frame => frame.eyes.leftSlant === frame.eyes.rightSlant), "Equal channels diverged");
  const wide = eyelidAimTrace(neutralEyes, eyelidExpressionTargets(neutralEyes, "wide"), 3);
  assert(JSON.stringify(wide.map(frame => frame.eyes.leftClosure)) === "[3,0,0]", "Opening motion differs");
});
test("linear aim kernel does not normalize values and preserves half-away rounding and work failures", () => {
  const settings = { rate: 50, acceleration: 50 / 3, damping: .9, braking: 0, velocity: 0 };
  assert(advanceAim({ ...settings, value: 200, target: 300 }).value === 217, "Linear value was angle-normalized");
  assert(advanceAim({ ...settings, value: -200, target: -300 }).value === -217, "Negative linear value differs");
  for (const sign of [-1, 1]) {
    const next = advanceAim({ ...settings, value: 0, target: sign * 20, rate: 2.5, acceleration: 2.5 });
    assert(next.value === sign * 3 && next.velocity === sign * 2.25, "Signed half rounding or damping differs");
  }
  const input = Object.freeze({ ...settings, value: 20, target: 100, velocity: 15 });
  const failure = new Error("Aim work exhausted");
  let caught;
  try { advanceAim(input, 80, () => { throw failure; }); } catch (error) { caught = error; }
  assert(caught === failure && input.velocity === 15, "Shared aim solver swallowed failure or mutated state");
});
test("explicit eyelid-before-blink ordering feeds closure back while preserving channel velocity", () => {
  const options = { initialCountdown: 4, closeSample: 0, reopenSample: 0 };
  const trace = eyelidAimTrace(neutralEyes, neutralEyes, 10, options);
  assert(JSON.stringify(trace.map(frame => frame.eyes.leftClosure)) === "[20,20,20,20,100,83,51,20,20,20]", "Blink was incorrectly held at 100 or Fudgers ran after it");
  assert(trace[5].closed && trace[5].countdown === 1 && trace[7].transition === "opened", "Fudger updates changed blink scheduling");
  const asymmetric = { ...neutralEyes, rightClosure: 40 };
  const restored = eyelidAimTrace(asymmetric, asymmetric, 10, options);
  assert(restored[7].eyes.rightClosure === 20 && restored[8].eyes.rightClosure === 26 && restored[9].eyes.rightClosure === 40,
    "Blink restoration lost the retained right-channel velocity");
  const blinkOnly = blinkTrace(neutralEyes, 10, options);
  assert(blinkOnly[5].eyes.leftClosure === 100 && blinkOnly[6].eyes.leftClosure === 100, "Existing blink-only mode changed");
});
test("eyelid aim traces are deterministic, isolated and converge for every expression", () => {
  const initial = Object.freeze({ ...neutralEyes });
  for (const expression of ["normal", "closed", "wide", "sad", "mean", "pleased", "tired"]) {
    const target = Object.freeze(eyelidExpressionTargets(initial, expression));
    const trace = eyelidAimTrace(initial, target, 256);
    assert(JSON.stringify(trace) === JSON.stringify(eyelidAimTrace(initial, target, 256)), "Aim trace depends on previous calls");
    assert(JSON.stringify(trace[255].eyes) === JSON.stringify(target), `Expression failed to settle: ${expression}`);
    trace[0].eyes.leftClosure = -1;
    assert(trace[1].eyes.leftClosure !== -1 && initial.leftClosure === 20, "Aim frames share source or output state");
  }
});
test("invalid eyelid aim input and malformed blink timing fail explicitly", () => {
  for (const attempt of [
    () => eyelidAimTrace(null, neutralEyes, 1),
    () => eyelidAimTrace(neutralEyes, { ...neutralEyes, leftClosure: 101 }, 1),
    () => eyelidAimTrace(neutralEyes, { ...neutralEyes, rightSlant: NaN }, 1),
    () => eyelidAimTrace(neutralEyes, neutralEyes, 0),
    () => eyelidAimTrace(neutralEyes, neutralEyes, 257),
    () => eyelidAimTrace(neutralEyes, neutralEyes, 1, {}),
    () => eyelidAimTrace(neutralEyes, neutralEyes, 1, { initialCountdown: 0, closeSample: 0, reopenSample: 32768 }),
    () => advanceAim({ value: 0, target: 1, velocity: 0, rate: 10, acceleration: 0, damping: .9, braking: 0 }),
  ]) {
    let failed = false;
    try { attempt(); } catch { failed = true; }
    assert(failed, "Invalid controller input was accepted");
  }
});
test("native blink counter transitions only after a zero-count update and restores the saved left closure to both eyes", () => {
  const untouched = JSON.stringify(blinkState);
  let draws = 0;
  const random = () => { draws++; return 0; };
  const noSound = () => { throw new Error("Unexpected blink sound"); };
  let result = stepBlink(blinkState, blinkContext, random, noSound);
  assert(result.transition === "closed" && result.state.countdown === 2, "Closing timer differs");
  assert(result.state.leftClosure === 100 && result.state.rightClosure === 100 && result.state.savedClosure === 20, "Closing state differs");
  for (const countdown of [1, 0]) {
    result = stepBlink(result.state, blinkContext, random, noSound);
    assert(result.transition === null && result.state.closed && result.state.countdown === countdown, "Blink changed on a decrement-only call");
  }
  assert(draws === 1, "Countdown consumed random values");
  result = stepBlink(result.state, blinkContext, random, noSound);
  assert(result.transition === "opened" && !result.state.closed && result.state.countdown === 30, "Reopening timer differs");
  assert(result.state.leftClosure === 20 && result.state.rightClosure === 20, "Native single-value restoration differs");
  assert(draws === 2 && JSON.stringify(blinkState) === untouched, "Blink mutated its input or consumed extra random values");
});
test("native blink duration sampling is exhaustive over the MSVCRT sample domain", () => {
  const noSound = () => { throw new Error("Unexpected sound"); };
  for (let sample = 0; sample <= 32767; sample++) {
    let calls = 0;
    const random = () => { calls++; return sample; };
    const close = stepBlink(blinkState, blinkContext, random, noSound);
    assert(close.state.countdown === (sample >> 2) % 2 + 2, "Close sample mapping differs");
    const open = stepBlink({ ...close.state, countdown: 0 }, blinkContext, random, noSound);
    assert(open.state.countdown === (sample >> 2) % 100 + 30 && calls === 2, "Reopen sample mapping differs");
  }
});
test("special blink sound precedes chance draws, including callback random consumption", () => {
  const sequence = [396, 123, 196, 16];
  const events = [];
  const random = () => { const value = sequence.shift(); events.push(value); return value; };
  const result = stepBlink({ ...blinkState, closed: true, special: true, savedClosure: 13 },
    { ...blinkContext, shellField30: 1, fullness: 100 }, random, kind => {
      events.push(`sound ${kind}`);
      random();
    });
  assert(JSON.stringify(events) === '[396,"sound 10",123,196,16]', "Native sound/random ordering changed");
  assert(result.state.countdown === 258 && !result.state.special && result.state.leftClosure === 13, "Special blink branch differs");
  const samples = [0, 200, 20], sounds = [];
  const boundary = stepBlink({ ...blinkState, closed: true, special: true },
    { ...blinkContext, shellField30: -1 }, () => samples.shift(), kind => sounds.push(kind));
  assert(boundary.state.countdown === 30 && boundary.state.special && sounds[0] === 10, "Strict 50%/5% boundaries differ");
});
test("reopening sound gates use fullness 98 or fatness 90 and preserve native fallback precedence", () => {
  for (let fullness = 0; fullness <= 100; fullness++) {
    for (let fatness = 0; fatness <= 100; fatness++) {
      let draws = 0;
      const sounds = [];
      stepBlink({ ...blinkState, closed: true }, { ...blinkContext, fullness, fatness },
        () => { draws++; return 0; }, kind => sounds.push(kind));
      const eligible = fullness >= 98 || fatness >= 90;
      assert(draws === (eligible ? 2 : 1) && sounds.length === (eligible ? 1 : 0), "Need threshold or sample count differs");
      if (eligible) assert(sounds[0] === 4, "Wrong fallback sound type");
    }
  }
  for (const context of [{ ...blinkContext, shellField30: 0, fullness: 98 },
    { ...blinkContext, shellField30: 1, asleep: true, fatness: 90 }]) {
    const samples = [0, 36], sounds = [];
    stepBlink({ ...blinkState, closed: true, special: true }, context, () => samples.shift(), kind => sounds.push(kind));
    assert(JSON.stringify(sounds) === "[4]", "Suppressed special branch did not fall through to need branch");
  }
  const samples = [0, 40], sounds = [];
  stepBlink({ ...blinkState, closed: true }, { ...blinkContext, fullness: 98 }, () => samples.shift(), kind => sounds.push(kind));
  assert(sounds.length === 0, "Chance 10 included its upper endpoint");
});
test("special blink chance results are independent and retain exact boundary behavior", () => {
  for (const doubleSample of [196, 199, 200, 203]) {
    for (const clearSample of [16, 19, 20, 23]) {
      const samples = [0, doubleSample, clearSample], sounds = [];
      const result = stepBlink({ ...blinkState, closed: true, special: true },
        { ...blinkContext, shellField30: 1 }, () => samples.shift(), kind => sounds.push(kind));
      assert(result.state.countdown === (doubleSample < 200 ? 60 : 30), "Doubling boundary differs");
      assert(result.state.special === (clearSample >= 20), "Independent special-flag chance differs");
      assert(samples.length === 0 && JSON.stringify(sounds) === "[10]", "Special branch skipped an independent chance");
    }
  }
});
test("positive blink countdown preserves external eye updates and callback failures propagate without input mutation", () => {
  const unexpected = () => { throw new Error("Countdown invoked callback"); };
  const holding = { ...blinkState, closed: true, special: true, countdown: 1, leftClosure: 63, rightClosure: 71 };
  const held = stepBlink(holding, { ...blinkContext, shellField30: 1, fullness: 100 }, unexpected, unexpected);
  assert(held.state.leftClosure === 63 && held.state.rightClosure === 71 && held.state.countdown === 0, "Countdown reasserted closed eyes");
  const opening = { ...holding, countdown: -1 }, before = JSON.stringify(opening);
  const failure = new Error("Controlled callback failure");
  for (const failingCallback of ["random", "sound", "post-sound-random"]) {
    let draws = 0, sounds = 0, caught;
    try {
      stepBlink(opening, { ...blinkContext, shellField30: 1 }, () => {
        draws++;
        if (failingCallback === "random" || (failingCallback === "post-sound-random" && draws === 2)) throw failure;
        return 0;
      }, () => { sounds++; if (failingCallback === "sound") throw failure; });
    } catch (error) { caught = error; }
    assert(caught === failure && JSON.stringify(opening) === before, "Callback failure was swallowed or mutated input");
    assert(sounds === (failingCallback === "random" ? 0 : 1), "External callback effects were unexpectedly reordered");
  }
});
test("bounded blink traces preserve slants and exact close/reopen frame indices", () => {
  const eyes = { ...neutralEyes, rightClosure: 40, leftSlant: -17, rightSlant: 23 };
  const trace = blinkTrace(eyes, 40, { initialCountdown: 0, closeSample: 0, reopenSample: 0 });
  assert(JSON.stringify(trace.flatMap((value, frame) => value.transition ? [[frame, value.transition]] : [])) ===
    '[[0,"closed"],[3,"opened"],[34,"closed"],[37,"opened"]]', "Blink trace scheduling differs");
  assert(trace.every(frame => frame.eyes.leftSlant === -17 && frame.eyes.rightSlant === 23), "Blink changed slants");
  assert(trace[3].eyes.leftClosure === 20 && trace[3].eyes.rightClosure === 20 && eyes.rightClosure === 40, "Restore or source immutability differs");
  trace[0].eyes.leftSlant = 0;
  assert(trace[1].eyes.leftSlant === -17, "Trace frames share mutable state");
});
test("blink input failures are explicit and do not return partially changed state", () => {
  const before = JSON.stringify(blinkState);
  for (const attempt of [
    () => stepBlink({ ...blinkState, closed: 1 }, blinkContext, () => 0, () => {}),
    () => stepBlink(blinkState, { ...blinkContext, fatness: 101 }, () => 0, () => {}),
    () => stepBlink(blinkState, blinkContext, () => 32768, () => {}),
    () => stepBlink(blinkState, blinkContext, () => NaN, () => {}),
    () => stepBlink(blinkState, blinkContext, () => 0, null),
    () => blinkTrace(neutralEyes, 257, { initialCountdown: 0, closeSample: 0, reopenSample: 0 }),
    () => blinkTrace(neutralEyes, 1, { initialCountdown: -1, closeSample: 0, reopenSample: 0 }),
    () => blinkTrace(neutralEyes, 1, { initialCountdown: 0, closeSample: 0, reopenSample: -1 }),
  ]) {
    let failed = false;
    try { attempt(); } catch { failed = true; }
    assert(failed, "Invalid blink input was accepted");
  }
  assert(JSON.stringify(blinkState) === before, "Failed blink call mutated state");
});
test("native fuzz lookup consumes every size-row-level sample once and shifts without changing widths", () => {
  let calls = 0;
  const lookup = new NativeFuzzLookup(() => (calls++ * 4) % 32768);
  assert(calls === 58695 && calls === NATIVE_FUZZ_SAMPLE_COUNT, "Native lookup draw count changed");
  for (let size = 1; size <= 129; size++) for (let fuzz = 0; fuzz < 8; fuzz++) {
    const plain = lookup.rows(size, 0), rows = lookup.rows(size, fuzz);
    const amplitude = Math.min(fuzz, Math.floor((size + 1) / 2) - 1);
    for (let row = 0; row < size; row++) {
      const sampleIndex = (size * (size - 1) / 2 + row) * 7 + fuzz - 1;
      const shift = fuzz ? (sampleIndex % 8192) % (amplitude + 1) - Math.floor(amplitude / 2) : 0;
      assert(rows[row].start === plain[row].start + shift &&
        rows[row].end - rows[row].start === plain[row].end - plain[row].start, "Fuzz changed row width or sample order");
    }
    assert(Object.isFrozen(rows) && rows.every(Object.isFrozen) && rows === lookup.rows(size, fuzz), "Lookup is mutable or unstable");
  }
  assert(calls === 58695, "Drawing rows consumed fresh randomness");
});
test("native selector, fur, lazy line fuzz, stack operands and whisker twitch share one CRT stream", () => {
  const random=new NativeRandom(1),samples=[];
  const nextRandom=()=>{const value=random.next();samples.push(value);return value;};
  const selector=initializeNativeScriptSelector(0,nextRandom);
  assert(samples.length===150 && selector.values[0]===10 && selector.values[149]===4647,
    "Selector initialization lost its raw shifted CRT draws");
  const fur=new NativeFuzzLookup(nextRandom);
  assert(samples.length===58845 && samples[150]===6422 && samples[58844]===24198,
    "Ball fuzz did not continue the shared CRT stream after the selector");
  fur.rows(64,7);fur.rows(64,0);
  const line=new NativeLineFuzzLookup(nextRandom),offsets=line.offsets(4,3);
  assert(samples.length===58849 && offsets.join()==="0,2,-1,-1",
    "Lazy line fuzz restarted or replaced the shared random stream");
  line.offsets(4,3);line.offsets(4,0);
  const operand=readNativeStackOperand([0x4000002f,10,20],0,nextRandom);
  assert(operand.sample===5281 && operand.value===11 && samples.length===58850,
    "Native stack operand did not consume the next shifted CRT value");
  const options={a:{x:0,y:0},b:{x:10,y:0},color:"#123456"};
  rasterNativeWhisker({...options,twitch:{counter:5,nextRandom}});
  const image=rasterNativeWhisker({...options,twitch:{counter:6,nextRandom}});
  assert(samples.length===58851 && samples[58850]===15605 && image.height===2 && image.offsetY===0,
    "Whisker twitch did not consume exactly the next shared raw sample");
  const checkpoint=random.state;
  const selected=readNativeScriptOperand([0x4000002f,1,100],0,selector);
  assert(selected.sample===10 && selected.value===11 && random.state===checkpoint,
    "Stored script-selector reads consumed fresh global randomness");
  assert(random.next()===1735,"Shared stream ended at the wrong position");
});
test("native port lookup ownership initializes ball fuzz once and survives ports and shared-stream reseeds", () => {
  const random=new NativeRandom(1);let draws=0;
  const lookups=new NativeSurfaceLookups(()=>{draws++;return random.next();});
  const disabled=lookups.forPort(false);
  assert(draws===0 && random.state===1 && disabled.fur===null,"Port without circle offsets eagerly initialized ball fuzz");
  disabled.lineFur.offsets(4,0);
  assert(draws===0,"Zero-fuzz line capacity consumed a random sample");
  const first=lookups.forPort(true),second=lookups.forPort(true);
  assert(draws===NATIVE_FUZZ_SAMPLE_COUNT && first.fur===second.fur &&
    first.lineFur===second.lineFur && first.lineFur===disabled.lineFur,"Another port regenerated global circle/line lookups");
  const rows=first.fur.rows(64,7),offsets=first.lineFur.offsets(4,3);
  assert(draws===NATIVE_FUZZ_SAMPLE_COUNT+4,"First nonzero line fuzz did not allocate lazily");
  random.reseed(1);
  const recreated=lookups.forPort(true),withoutBalls=lookups.forPort(false);
  assert(recreated.fur===first.fur && recreated.fur.rows(64,7)===rows && withoutBalls.fur===null &&
    withoutBalls.lineFur===first.lineFur && first.lineFur.offsets(4,3).join()===offsets.join() &&
    random.state===1,"Reseeding or changing port flags invalidated native lookup history");
  const grown=recreated.lineFur.offsets(5,3);
  assert(draws===NATIVE_FUZZ_SAMPLE_COUNT+8 && grown.slice(0,4).join()===offsets.join() && grown[4]===1 &&
    random.next()===19169,"Growing a shared line table failed to preserve old rows and use the reseeded stream for new rows");
  recreated.fur=null;
  assert(lookups.forPort(true).fur===first.fur,"Caller mutated the process-owned lookup through its port descriptor");
});
test("native port lookup initialization rejects malformed flags and never publishes a partial fuzz table", () => {
  for(const provider of [null,undefined,1,{}]) {
    let rejected=false;try {new NativeSurfaceLookups(provider);} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected,"Native surface ownership accepted an implicit random source");
  }
  let draws=0,fail=true;
  const failure=new Error("surface random source failed");
  const lookups=new NativeSurfaceLookups(()=>{draws++;if(fail && draws===17) throw failure;return 0;});
  for(const flag of [null,undefined,0,1,"true",{}]) {
    let rejected=false;try {lookups.forPort(flag);} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected && draws===0,"Invalid port flag consumed random input");
  }
  const line=lookups.forPort(false).lineFur;
  let caught=null;try {lookups.forPort(true);} catch(error) {caught=error;}
  assert(caught===failure && draws===17 && lookups.forPort(false).lineFur===line,"Failed circle initialization published state or replaced line ownership");
  fail=false;
  const completed=lookups.forPort(true);
  assert(draws===17+NATIVE_FUZZ_SAMPLE_COUNT && completed.fur.rows(129,7).length===129 &&
    completed.lineFur===line && lookups.forPort(true).fur===completed.fur,"Explicit retry used a partial circle table or reset sibling state");
});
test("native fuzz validates raw providers and propagates errors without retry", () => {
  for (const invalid of [-1, 32768, 1.5, NaN, Promise.resolve(1)]) {
    let calls = 0, rejected = false;
    try { new NativeFuzzLookup(() => { calls++; return invalid; }); } catch { rejected = true; }
    assert(rejected && calls === 1, "Invalid lookup sample was replaced or retried");
  }
  const failure = Error("lookup source failed");
  let calls = 0, caught;
  try { new NativeFuzzLookup(() => { if (++calls === 17) throw failure; return 0; }); } catch (error) { caught = error; }
  assert(caught === failure && calls === 17, "Raw provider failure was swallowed");
});
test("native ball sizing clamps fuzz and combined sampling extent using native limits", () => {
  for (const fuzz of [-1, 0, 1, 7, 20]) {
    const level = Math.max(0, Math.min(7, fuzz)), sized = nativeBallSize(64, fuzz);
    assert(sized.fuzz === level && sized.extent === 128 - level && sized.size === 127 - level &&
      sized.diameter === 127, "Combined fuzz/diameter limit differs");
    assert(nativeBallSize(0, fuzz).diameter === 0, "Zero-radius balls acquired a sampling window");
  }
  for (const [radius, fuzz] of [[65, 0], [-1, 0], [1.5, 0], [1, undefined], [1, 1.5], [1, 0x80000000]]) {
    let rejected = false;
    try { nativeBallSize(radius, fuzz); } catch { rejected = true; }
    assert(rejected, "Invalid native sizing accepted");
  }
});
test("native outline modes select distinct left, right and thickness-dependent borders", () => {
  const lookup = new NativeFuzzLookup(() => 0);
  for (const [outline, expected] of [[-1, "FFFFFFF."], [-2, "FFFFFFE."], [0, "EFFFFFF."],
    [1, "EFFFFFE."], [2, "EFFFFFE."], [3, "EEFFFEE."], [4, "EEEFEEE."], [0x40000000, "EEEEEEE."]]) {
    const result = rasterNativeBall({ radius: 4, fuzz: 0, color: "#ff0000", outlineColor: "#0000ff", outline, lookup });
    const row = Array.from({ length: 8 }, (_, x) => {
      const at = (3 * result.width + x) * 4;
      return !result.data[at + 3] ? "." : result.data[at] ? "F" : "E";
    }).join("");
    assert(row === expected, `Native outline ${outline} differs: ${row}`);
    if (outline === 2) {
      for (let x = 0; x < result.width; x++) {
        const at = (6 * result.width + x) * 4;
        assert(!result.data[at + 3] || result.data[at + 2] === 255, "Thick outline omitted its solid cap");
      }
    }
  }
});
test("native left-edge outlines shift texture texels but right and two-sided outlines do not", () => {
  const lookup = new NativeFuzzLookup(() => 0);
  const source = { width: 256, height: 1, data: new Uint8ClampedArray(1024) };
  for (let x = 0; x < 256; x++) source.data.set([x, 42, 0, 255], x * 4);
  for (const [outline, firstX, expectedRed] of [[0, 1, 125], [-2, 0, 125], [1, 1, 126]]) {
    const result = rasterNativeBall({ radius: 3, fuzz: 0, color: "#ff0000", outlineColor: "#0000ff", outline, lookup, source });
    const at = (2 * result.width + firstX) * 4;
    assert(result.data[at] === expectedRed && result.data[at + 1] === 42, "Outline texture start advanced incorrectly");
  }
  const options = { radius: 1, fuzz: 0, color: "#ff0000", outlineColor: "#0000ff", outline: 1, lookup };
  const flat = rasterNativeBall(options), textured = rasterNativeBall({ ...options, source });
  assert(flat.data.filter((_, i) => i % 4 === 3 && flat.data[i]).length === 1 &&
    textured.data.filter((_, i) => i % 4 === 3 && textured.data[i]).length === 2 &&
    textured.data.slice(0, 8).join() === "0,0,255,255,0,0,255,255",
    "Lost the native one-pixel textured two-edge write");
});
test("fuzzy thick outlines use the inner lookup and native asymmetric left-edge clamp", () => {
  let calls = 0, low = 0, high = 0;
  const lookup = new NativeFuzzLookup(() => calls++ % 3 ? 0 : 32764);
  for (const radius of [4, 8, 16, 32, 64]) for (const fuzz of [3, 7]) for (const outline of [2, 3, 4]) {
    const result = rasterNativeBall({ radius, fuzz, outline, color: "#ff0000", outlineColor: "#0000ff", lookup });
    const { size } = nativeBallSize(radius, fuzz), inset = outline - 1, padding = Math.ceil(fuzz / 2);
    const outer = lookup.rows(size, fuzz), inner = size > 2 * inset ? lookup.rows(size - 2 * inset, fuzz) : [];
    for (let row = 0; row < size; row++) {
      const middle = inner[row - inset], span = outer[row], width = span.end - span.start;
      let first = span.start, last = first;
      if (middle) {
        const count = middle.end - middle.start, difference = width - count;
        const candidate = middle.start - span.start + inset;
        low += candidate < 1;
        high += candidate >= 1 && candidate > difference;
        first += candidate < 1 ? 1 : candidate > difference ? difference : candidate;
        last = first + count;
      }
      for (let x = span.start; x < Math.max(span.end, last); x++) {
        const at = ((size - 1 - row) * result.width + x + padding) * 4;
        assert(result.data[at + 3] === 255 && result.data[at] === (x >= first && x < last ? 255 : 0),
          "Fuzzy border used a concentric smooth circle or lost its native clamp");
      }
    }
  }
  assert(low > 0 && high > 0 && calls === 58695,
    `Clamp branches or stable lookup reuse were not exercised: low=${low}, high=${high}, draws=${calls}`);
});
const nativeLineFixture = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, startRadius: 4, endRadius: 4,
  startWidth: 1, endWidth: 1, fuzz: 0, color: "#123456" };
const paintGeometryFixture = { parentExtent: 21, sizePercent: 50, direction: [0, 0, -3] };
test("paintball geometry uses parent extent minus one, normalized direction and integer percentages", () => {
  const result = nativePaintballGeometry(paintGeometryFixture);
  assert(result.point.join() === "0,0,-10" && result.diameter === 10 && result.extent === 11 &&
    JSON.stringify(result.bounds) === '{"left":-5,"top":-5,"right":6,"bottom":6}', "Front-facing paintball size or centering changed");
  const angled = nativePaintballGeometry({ parentExtent: 20, sizePercent: 55, direction: [1,0,-1] });
  assert(angled.point.join() === "6,0,-6" && angled.diameter === 6 &&
    JSON.stringify(angled.bounds) === '{"left":3,"top":-3,"right":10,"bottom":4}', "Parent radius or projected percentage rounded too early");
});
test("projected paintballs cull the back, tangent and sub-two-pixel projected diameters", () => {
  for (const direction of [[0,0,1],[1,0,0],[1,0,-.15]]) {
    assert(nativePaintballGeometry({ ...paintGeometryFixture, direction }) === null, "Hidden/tiny projected marking was retained");
  }
  for (const parentExtent of [0,1,2,3,4]) {
    assert(nativePaintballGeometry({ ...paintGeometryFixture, parentExtent }) === null, "Too-small parent received a marking");
  }
  assert(nativePaintballGeometry({ ...paintGeometryFixture, parentExtent: 5 }).extent === 3, "Smallest supported parent was culled");
  assert(nativePaintballGeometry({ ...paintGeometryFixture, sizePercent: 0, project: false }) === null, "Zero-sized marking was rendered");
});
test("unprojected rear paintballs move beyond the rim instead of scaling down or flipping forward", () => {
  for (const sign of [-1, 1]) {
    const result = nativePaintballGeometry({ ...paintGeometryFixture, direction: [3 * sign, 0, 4], project: false });
    assert(result.point.join() === [6 * sign, 0, 8].join() && result.center.join() === [18 * sign, 0].join() &&
      result.extent === 11, "Rear-rim placement ignored positive depth or changed marking size");
  }
  assert(nativePaintballGeometry({ ...paintGeometryFixture, direction: [0,0,1], project: false }) === null,
    "Rear pole with no planar direction was accepted");
  assert(nativePaintballGeometry({ ...paintGeometryFixture, direction: [1,0,0], project: false }).center[0] === 10,
    "Disabling projection still culled the tangent");
});
test("paintball offsets round halves away from zero before raw and head rotations", () => {
  for (const sign of [-1,1]) {
    const result = nativePaintballGeometry({ parentExtent: 11, sizePercent: 50,
      direction: [sign,sign * Math.sqrt(3),0], project: false });
    assert(result.point.join() === [3 * sign,4 * sign,0].join(), "Paintball half case used asymmetric JS rounding");
  }
  const result = nativePaintballGeometry({ ...paintGeometryFixture, project: false,
    rotation: [0,64,0], headRotation: [0,0,64] });
  assert(result.point.join() === "0,10,0", "Head rotation ran before the raw parent transform");
});
test("paintball actor yaw follows raw and head rotations before projection and rear-rim placement", () => {
  const result = nativePaintballGeometry({ ...paintGeometryFixture, project: false,
    rotation: [0,0,64], headRotation: [0,64,0], actorYaw: 64 });
  assert(result.point.join() === "0,-10,0", "Actor yaw ran before the head transform");
  const diagonal = nativePaintballGeometry({ ...paintGeometryFixture, actorYaw: 32 });
  assert(diagonal.point.join() === "-8,0,-8" && diagonal.diameter === 8,
    "Actor yaw lost fixed-point rounding before projected sizing");
  for (const actorYaw of [-128, -64, 64, 128]) {
    assert(nativePaintballGeometry({ ...paintGeometryFixture, actorYaw }) === null,
      "Actor yaw did not cull tangent/back-facing projected paint");
  }
  const rear = nativePaintballGeometry({ ...paintGeometryFixture, actorYaw: 96, project: false });
  assert(rear.point.join() === "-8,0,7" && rear.center.join() === "-17,0",
    "Actor yaw did not feed the native unprojected rear-rim path");
  const camera = nativePaintballGeometry({ ...paintGeometryFixture, actorYaw: 64, cameraAngle: -90 });
  assert(camera.point.join() === "0,0,-10" && camera.diameter === 10,
    "Preview camera did not follow the native actor transform before culling");
});
test("paintball frame preparation follows radii, fuzz, head membership and hidden parents immutably", () => {
  const model = { balls: [{ visible: true, fuzz: 7 }, { visible: false, fuzz: 0 }],
    paintballs: [{ ball: 0, sizePercent: 50, direction: [0,0,-1], project: false },
      { ball: 1, sizePercent: 50, direction: [0,0,-1], project: true }],
    frameRadii: [[64,64],[0,64],[11,64]],
    frameRotations: [[[0,0,0],[0,0,0]],[[0,0,0],[0,0,0]],[[0,64,0],[0,0,0]]],
    headRotationBalls: [0], headRotationFrames: [[0,0,0],[0,0,0],[0,0,64]] };
  const before = JSON.stringify(model), frames = preparePaintballFrames(model);
  assert(frames.length === 3 && frames[0][0].point.join() === "0,0,-60" && frames[0][0].extent === 61,
    "Paintball size ignored the parent fuzz-capped extent");
  assert(frames[1][0] === null && frames.every(frame => frame[1] === null) && frames[2][0].point.join() === "0,10,0",
    "Hidden/zero-size parents or frame/head rotations were mishandled");
  assert(JSON.stringify(model) === before && JSON.stringify(preparePaintballFrames(model)) === JSON.stringify(frames),
    "Paintball preparation mutated its source or depended on previous frames");
});
test("paintball frame preparation follows actor turns and rebuilds camera history immutably", () => {
  const model = { balls: [{ visible: true, fuzz: 0 }],
    paintballs: [{ ball: 0, sizePercent: 50, direction: [0,0,-1], project: true }],
    frameRadii: [[11],[11],[11]], frameRotations: [[[0,0,0]],[[0,0,0]],[[0,0,0]]],
    motionFrames: [{ yaw: 0 }, { yaw: 64 }, { yaw: 128 }] };
  const before = JSON.stringify(model), neutral = preparePaintballFrames(model);
  assert(neutral[0][0] !== null && neutral[1][0] === null && neutral[2][0] === null,
    "Actor motion did not reach paint visibility");
  const turned = preparePaintballFrames(model, -90);
  assert(turned[0][0] === null && turned[1][0].point.join() === "0,0,-10" && turned[2][0] === null,
    "Camera changes retained stale paint culling");
  assert(JSON.stringify(model) === before && JSON.stringify(preparePaintballFrames(model)) === JSON.stringify(neutral),
    "Camera preparation advanced state or mutated input");
});
test("paintball geometry and frame inputs fail explicitly when malformed or outside the supported envelope", () => {
  assert(nativePaintballGeometry({ ...paintGeometryFixture, sizePercent: 150 }).diameter === 30,
    "Oversized paintball percentage was rejected");
  assert(nativePaintballGeometry({ ...paintGeometryFixture, sizePercent: -25, project: false }) === null,
    "Negative paintball percentage was not culled");
  for (const patch of [{ parentExtent: 129 }, { parentExtent: .5 }, { sizePercent: 2147483648 }, { sizePercent: -2147483649 },
    { sizePercent: .5 }, { direction: [0,0,0] }, { direction: [NaN,0,1] }, { direction: new Array(3) },
    { project: 0 }, { rotation: [0,128,0] }, { headRotation: [0,129,0] },
    { actorYaw: 129 }, { actorYaw: -129 }, { actorYaw: .5 }, { cameraAngle: Infinity }]) {
    let rejected = false;
    try { nativePaintballGeometry({ ...paintGeometryFixture, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid paintball geometry was accepted");
  }
  const model = { balls: [{ visible: false, fuzz: 0 }], frameRadii: [[4]], frameRotations: [[[0,0,0]]],
    paintballs: [{ ball: 0, sizePercent: 50, direction: [0,0,-1], project: true }] };
  for (const patch of [{ frameRadii: undefined }, { frameRadii: [[65]] }, { frameRadii: [new Array(1)] },
    { frameRotations: [new Array(1)] }, { paintballs: [{ ...model.paintballs[0], ball: 1 }] },
    { paintballs: [{ ...model.paintballs[0], direction: [0,0,0] }] }, { paintballs: new Array(513) },
    { paintballs: null }, { headRotationBalls: null },
    { headRotationBalls: [0] }, { headRotationBalls: [1], headRotationFrames: [[0,0,0]] },
    { motionFrames: [{ yaw: 129 }] }, { motionFrames: [{ yaw: .5 }] },
    { motionFrames: [{}] }, { motionFrames: new Array(1) }, { motionFrames: [] }]) {
    let rejected = false;
    try { preparePaintballFrames({ ...model, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid or unsupported paintball frame state was silently accepted");
  }
});
const lineTextureFixture = { width: 3, height: 5, data: new Uint8ClampedArray(3 * 5 * 4) };
for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
  lineTextureFixture.data.set([x, y, x + y, 255], (y * 3 + x) * 4);
}
const paintMaterial = { ball: 0, sizePercent: 100, direction: [0,0,-1], project: false,
  color: "#00ff00", colorIndex: 65, outlineColor: "#ff0000", outline: -1, fuzz: 0, texture: -1, colorGroup: -1 };
const paintLookup = new NativeFuzzLookup(() => 32764);
test("native paintballs intersect both circle spans and retain the empty final row", () => {
  const parent = { radius: 3, fuzz: 0, outline: -1 };
  const coverage = image => Array.from({ length: image.height }, (_, y) =>
    Array.from({ length: image.width }, (_, x) => image.data[(y * image.width + x) * 4 + 3] ? "1" : "0").join("")).join(",");
  const render = direction => rasterNativePaintball({ parent, mark: paintMaterial, lookup: paintLookup,
    geometry: nativePaintballGeometry({ parentExtent: 6, sizePercent: 100, direction, project: false }) });
  const full = render([0,0,-1]), right = render([1,0,0]), down = render([0,1,0]);
  assert(coverage(full) === "011100,111110,111110,111110,011100,000000" && full.paintedPixels === 21,
    "Full paint did not match native parent coverage");
  assert(coverage(right) === "000100,001110,001110,001110,000100,000000" && right.paintedPixels === 11,
    "Side paint leaked outside the parent or used a circular Canvas clip");
  assert(coverage(down) === "000000,000000,011100,111110,011100,000000", "Vertical clipping was off by one row");
});
test("paint clipping uses parent outline insets, not parent alpha or a smaller fuzzy circle", () => {
  for (const fuzz of [0,1,3,7]) for (const outline of [-2,-1,0,1,3]) {
    const parent = { radius: 8, fuzz, outline };
    const geometry = nativePaintballGeometry({ parentExtent: 16, sizePercent: 100, direction: [0,0,-1], project: false });
    const paint = rasterNativePaintball({ parent, geometry, mark: { ...paintMaterial, fuzz }, lookup: paintLookup });
    const rows = paintLookup.rows(15, fuzz), padding = Math.ceil(fuzz / 2), inset = Math.max(0, outline - 1);
    for (let y = 0; y < paint.height; y++) for (let x = 0; x < paint.width; x++) {
      const span = rows[14-y];
      const covered = y >= inset && y < 15-inset && span && x-padding >= span.start+inset && x-padding < span.end-inset;
      assert(Boolean(paint.data[(y*paint.width+x)*4+3]) === Boolean(covered), "Parent clipping lost its row inset/fuzz rule");
    }
  }
  const parent = { radius: 64, fuzz: 0, outline: -1 };
  const clip = paintballClipGeometry(parent, { extent: 127, bounds: { left: -65, top: -65, right: 62, bottom: 62 } }, 7);
  assert(clip.extent === 121 && clip.left === -61 && clip.top === -61, "Fuzz cap did not recenter with signed truncation");
});
test("flat paintball thick outlines share independent inner fuzz and fall back to edge-only tiny fills", () => {
  const parent = { radius: 8, fuzz: 0, outline: -1 };
  const geometry = { extent: 8, bounds: { left: -4, top: -4, right: 4, bottom: 4 } };
  const image = rasterNativePaintball({ parent, geometry, mark: { ...paintMaterial, outline: 3 }, lookup: paintLookup });
  let green = 0, red = 0;
  for (let at = 0; at < image.data.length; at += 4) {
    if (!image.data[at+3]) continue;
    if (image.data[at+1]) green++; else red++;
  }
  assert(green === 9 && red === 28, "Paintball outline thickness or inner circle coverage changed");
  const tiny = rasterNativePaintball({ parent, geometry, mark: { ...paintMaterial, outline: 9 }, lookup: paintLookup });
  assert(tiny.data.every((value, i) => i%4!==1 || value===0), "Fully covered paint still retained interior fill");
});
test("large paint uses the last available inner circle and keeps the fill beyond the table", () => {
  const parent = { radius: 64, fuzz: 0, outline: -1 };
  const geometry = nativePaintballGeometry({ ...paintMaterial, parentExtent: 128 });
  const draw = outline => rasterNativePaintball({ parent, geometry, mark: { ...paintMaterial, outline }, lookup: paintLookup });
  const largest = draw(0), beyond = draw(-2);
  assert(largest.data.some((value, i) => i % 4 === 0 && value === 255), "The 129-row circle lost its paint edge");
  assert(beyond.paintedPixels === largest.paintedPixels && beyond.data.every((value, i) => i % 4 !== 0 || !value),
    "A missing inner circle fabricated an edge or discarded paint pixels");
});
test("textured paint clips advance source X without restarting, stretching or retaining flat outlines", () => {
  const parent = { radius: 3, fuzz: 0, outline: -1 };
  const geometry = nativePaintballGeometry({ parentExtent: 6, sizePercent: 100, direction: [-1,0,0], project: false });
  const image = rasterNativePaintball({ parent, geometry, mark: { ...paintMaterial, outline: 3 },
    lookup: paintLookup, source: lineTextureFixture });
  assert(image.placement.x === 125 && image.placement.y === 125 && image.paintedPixels === 11, "Paint coat window changed");
  const at = (2*image.width)*4;
  assert([...image.data.slice(at,at+4)].join() === "1,2,3,255", "Clipped texture restarted from the first child texel");
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) {
    const to = (y*image.width+x)*4;
    if (!image.data[to+3]) continue;
    const sx = (125+x+2)%3, sy = 4-((125+4-y)%5);
    assert([...image.data.slice(to,to+4)].join() === [sx,sy,sx+sy,255].join(), "Paint coat lost bottom-up orientation");
  }
});
test("paint texture offsets persist across culled frames and rebase after native placement", () => {
  const model = { balls: [{ radius: 10, visible: true, fuzz: 0, outline: -1 }],
    paintballs: [{ ...paintMaterial, direction: [0,0,1], project: true, texture: 1 }],
    frameRadii: [[10],[10],[10],[10]],
    frameRotations: [[[0,0,0]],[[0,0,0]],[[0,-128,0]],[[0,-128,0]]] };
  const pixels = new Map([["1:65",lineTextureFixture]]);
  const parentTextures = new Map([[0,{ trace: Array.from({length:4},()=>({deltaX:1000,deltaY:0})) }]]);
  const before = JSON.stringify(model), prepared = preparePaintballRendering(model,pixels,parentTextures);
  assert(prepared.frames[0][0] === null && prepared.frames[1][0] === null && prepared.frames[2][0].horizontal === 3000,
    "Culled marks reset or skipped parent angle accumulation");
  assert(prepared.frames[2][0].placement.rebased &&
    prepared.frames[3][0].horizontal === prepared.frames[2][0].placement.horizontal+1000,
    "Paint offset did not retain placement rebasing");
  assert(JSON.stringify(model) === before &&
    JSON.stringify(preparePaintballRendering(model,pixels,parentTextures).frames) === JSON.stringify(prepared.frames),
    "Paint texture replay mutated source geometry or depended on prior rendering");
});
test("viewport-rejected paint parents freeze offsets while back-facing marks still advance them", () => {
  const model={balls:[{radius:10,visible:true,fuzz:0,outline:-1}],
    paintballs:[{...paintMaterial,direction:[0,0,1],project:true,texture:1}],
    frameRadii:[[10],[10],[10],[10]],frameRotations:[[[0,0,0]],[[0,0,0]],[[0,-128,0]],[[0,-128,0]]]};
  const pixels=new Map([["1:65",lineTextureFixture]]);
  const traces=new Map([[0,{trace:Array.from({length:4},()=>({deltaX:1000,deltaY:0}))}]]);
  const admission=[[true],[false],[true],[true]],before=JSON.stringify({model,admission});
  const result=preparePaintballRendering(model,pixels,traces,0,admission);
  assert(result.frames[0][0]===null && result.frames[1][0]===null && result.frames[2][0].horizontal===2000,
    "Parent rejection advanced paint offsets or back-facing geometry incorrectly froze them");
  assert(result.frames[3][0].horizontal===result.frames[2][0].placement.horizontal+1000,
    "Re-entry discarded native texture rebasing");
  assert(JSON.stringify(result.frames)===JSON.stringify(preparePaintballRendering(model,pixels,traces,0,admission).frames) &&
    JSON.stringify({model,admission})===before,"Admission changed inputs or replay");
  for(const invalid of [[],new Array(4),[[true],[false],[true]],[[true],[0],[true],[true]],
    [[true],[true,true],[true],[true]]]) {
    let rejected=false;
    try {preparePaintballRendering(model,pixels,traces,0,invalid);} catch(error) {
      if(error.message!=="Paintball parent admission requires one boolean per ball and geometry frame.") throw error;
      rejected=true;
    }
    assert(rejected,"Malformed parent-admission timeline was accepted");
  }
});
test("paintball pixels reject unsupported materials, malformed sources and invalid clipping bounds", () => {
  const parent = { radius: 3, fuzz: 0, outline: -1 };
  const geometry = nativePaintballGeometry({ parentExtent: 6, sizePercent: 100, direction: [0,0,-1], project: false });
  for (const patch of [{ mark: { ...paintMaterial, outline: -5 } }, { mark: { ...paintMaterial, color: "green" } },
    { parent: { ...parent, outline: -4 } }, { source: { ...lineTextureFixture, data: [] } },
    { geometry: { ...geometry, extent: 129 } }, { geometry: { ...geometry, bounds: { ...geometry.bounds, right: 99 } } }]) {
    let rejected = false;
    try { rasterNativePaintball({ parent, geometry, mark: paintMaterial, lookup: paintLookup, ...patch }); }
    catch { rejected = true; }
    assert(rejected, "Invalid paint input silently produced a fallback marking");
  }
  assert(rasterNativePaintball({ parent, geometry: null, mark: paintMaterial, lookup: paintLookup }) === null,
    "A culled marking was rendered");
});
test("transparent coat samples stay transparent on clipped paint and connecting lines", () => {
  const source = { width: 1, height: 1, data: new Uint8ClampedArray([1, 2, 3, 0]) };
  const parent = { radius: 3, fuzz: 0, outline: -1 };
  const geometry = nativePaintballGeometry({ parentExtent: 6, sizePercent: 100, direction: [0,0,-1], project: false });
  const paint = rasterNativePaintball({ parent, geometry, mark: paintMaterial, lookup: paintLookup, source });
  assert(paint.paintedPixels > 0 && paint.data.every((value, index) => index % 4 !== 3 || !value),
    "Paint replaced a transparent texel with an opaque color");
  const line = rasterNativeLine({ ...nativeLineFixture, source, lookup: new NativeLineFuzzLookup(() => 0),
    outline: 0, leftColor: "#ff0000", rightColor: "#0000ff" });
  assert(line.data[3] === 255 && line.data[7] === 0 && line.data[line.width * 4 - 1] === 255,
    "A line must keep its solid edges around a transparent texture");
});
test("native line coats center odd rectangular windows in a bottom-up repeated 256 tile", () => {
  const lookup = new NativeLineFuzzLookup(() => 0), before = lineTextureFixture.data.slice();
  const image = rasterNativeLine({ ...nativeLineFixture, lookup, source: lineTextureFixture });
  assert(image.width === 11 && image.height === 7 && image.placement.x === 122 && image.placement.y === 124,
    "Line coat was centered in the small source bitmap or a square ball window");
  assert([...image.data.slice(0, 8)].join() === "2,4,6,255,0,4,4,255" &&
    [...image.data.slice(-4)].join() === "0,0,0,255", "Odd crop rounding, bottom-up orientation or repetition changed");
  const even = rasterNativeLine({ ...nativeLineFixture, b: { x: 9, y: 0 }, lookup, source: lineTextureFixture });
  assert(even.placement.x === 123 && [...even.data.slice(0, 4)].join() === "0,4,4,255", "Even crop was shifted");
  const wide = rasterNativeLine({ ...nativeLineFixture, b: { x: 255, y: 0 }, lookup, source: lineTextureFixture });
  assert(wide.width === 256 && wide.placement.x === 0, "Rectangular line sampling inherited the 128-pixel ball limit");
  assert(lineTextureFixture.data.every((value, i) => value === before[i]), "Line rendering modified source pixels");
});
test("textured line mode zero preserves sides without the ball mode-zero texel displacement", () => {
  const lookup = new NativeLineFuzzLookup(() => 0), options = { ...nativeLineFixture, lookup, source: lineTextureFixture };
  const normal = rasterNativeLine(options);
  const edged = rasterNativeLine({ ...options, outline: 0, leftColor: "#ff0000", rightColor: "#0000ff" });
  for (let y = 0; y < edged.height; y++) for (let x = 0; x < edged.width; x++) {
    const at = (y * edged.width + x) * 4;
    const expected = x === 0 ? [255, 0, 0, 255] : x === edged.width - 1 ? [0, 0, 255, 255] : normal.data.slice(at, at + 4);
    assert(expected.every((value, i) => value === edged.data[at + i]), "Line coat shifted or overwrote its side colors");
  }
  const thin = rasterNativeLine({ ...options, b: { x: 2, y: 4 }, startRadius: 1, endRadius: 1,
    outline: 0, leftColor: "#ff0000", rightColor: "#0000ff" });
  for (let at = 0; at < thin.data.length; at += 4) {
    if (thin.data[at + 3]) assert([...thin.data.slice(at, at + 4)].join() === "255,0,0,255",
      "A one/two-pixel row sampled the coat instead of the left edge color");
  }
});
test("textured line fuzz samples actual shifted X positions before straight mode-one sides", () => {
  const image = rasterNativeLine({ ...nativeLineFixture, b: { x: 0, y: 4 }, startRadius: 1, endRadius: 1,
    fuzz: 7, outline: 1, source: lineTextureFixture, leftColor: "#ff0000", rightColor: "#0000ff",
    lookup: new NativeLineFuzzLookup(() => 32764) });
  assert(image.placement.x === 124 && image.placement.y === 125, "Fuzz padding was excluded from the texture window");
  for (let y = 0; y < 5; y++) {
    const side = (y * 8 + 3) * 4, fill = (y * 8 + 7) * 4;
    assert([...image.data.slice(side, side + 4)].join() === "0,0,255,255", "Texturing replaced straight side overlays");
    assert([...image.data.slice(fill, fill + 4)].join() === [2, y, 2 + y, 255].join(),
      "Coat stretched with fuzz or did not sample the displaced pixel");
  }
});
test("native line coats reject malformed pixels and oversized windows before consuming fuzz", () => {
  let draws = 0;
  const lookup = new NativeLineFuzzLookup(() => draws++), options = { ...nativeLineFixture, lookup, fuzz: 1 };
  for (const patch of [{ source: {} }, { source: { ...lineTextureFixture, width: 0 } },
    { source: { ...lineTextureFixture, width: 257 } }, { source: { ...lineTextureFixture, data: [] } },
    { source: { ...lineTextureFixture, data: new Uint8ClampedArray(4) } },
    { source: lineTextureFixture, b: { x: 256, y: 0 } },
    { source: lineTextureFixture, b: { x: 0, y: 256 }, startRadius: 1, endRadius: 1 }]) {
    let rejected = false;
    try { rasterNativeLine({ ...options, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid line coat silently fell back to flat fill or stretched pixels");
  }
  assert(draws === 0, "Invalid coats advanced the line fuzz stream");
});
test("native lines use odd diameters, integer percentages, pixel-center offsets and symmetric rounding", () => {
  const geometry = nativeLineGeometry(nativeLineFixture);
  assert(geometry.width === 11 && geometry.height === 7 && geometry.left === -1 && geometry.top === -4,
    "Native line size still used Canvas radius-based widths");
  assert(JSON.stringify(geometry.vertices) === JSON.stringify([{x:-1,y:2},{x:-1,y:-4},{x:9,y:-4},{x:9,y:2}]),
    "Native quadrilateral vertex order or pixel-center offset changed");
  const wide = nativeLineGeometry({ ...nativeLineFixture, startRadius: 64, endRadius: 64, startWidth: .95, endWidth: .95 });
  assert(wide.startWidth === 120 && wide.height === 121 && wide.top === -61, "Half-integer offsets did not round away from zero");
  const tapered = nativeLineGeometry({ ...nativeLineFixture, startWidth: 0 });
  assert(tapered.startWidth === 1 && tapered.vertices[0].y === -1 && tapered.vertices[1].y === -1,
    "A single zero-percent end was not promoted to one pixel");
});
test("native lines skip zero radii, coincident points and two subpixel widths", () => {
  for (const patch of [{ startRadius: 0 }, { endRadius: 0 }, { b: { x: 0, y: 0 } },
    { startWidth: 0, endWidth: 0 }, { startWidth: .01, endWidth: .01 }]) {
    assert(nativeLineGeometry({ ...nativeLineFixture, ...patch }) === null, "Inactive native line was not suppressed");
  }
});
test("native line viewport clamps vertices before rebuilding bounds and texture placement", () => {
  const viewport={left:0,top:-2,right:6,bottom:2},before=JSON.stringify(viewport);
  const geometry=nativeLineGeometry({...nativeLineFixture,viewport});
  assert(JSON.stringify(geometry.vertices)===JSON.stringify([{x:0,y:1},{x:0,y:-2},{x:5,y:-2},{x:5,y:1}]) &&
    geometry.left===0 && geometry.top===-2 && geometry.width===6 && geometry.height===4,
    "Line vertices were intersected/cropped instead of independently clamped");
  const lookup=new NativeLineFuzzLookup(()=>0);
  const image=rasterNativeLine({...nativeLineFixture,lookup,source:lineTextureFixture,viewport});
  const plain=rasterNativeLine({...nativeLineFixture,lookup,source:lineTextureFixture});
  assert(image.placement.x===125 && image.placement.y===126 && image.data.slice(0,4).join()==="2,0,2,255",
    "Clamped line did not recenter its native texture window");
  const crop=(2*plain.width+1)*4;
  assert(image.data.slice(0,4).some((v,i)=>v!==plain.data[crop+i]),"Clamping incorrectly matched a crop of the original coat");
  const shifted=rasterNativeLine({...nativeLineFixture,a:{x:100,y:-100},b:{x:110,y:-100},lookup,source:lineTextureFixture,
    viewport:{left:100,top:-102,right:106,bottom:-98}});
  assert(shifted.offsetX===image.offsetX && shifted.offsetY===image.offsetY &&
    shifted.data.every((v,i)=>v===image.data[i]) && JSON.stringify(viewport)===before,"Viewport translation changed pixels or input bounds");
});
test("native line viewport retains edge strips but rejects a four-vertex point collapse", () => {
  const viewport={left:0,top:-10,right:10,bottom:10};
  const strip=nativeLineGeometry({...nativeLineFixture,a:{x:-30,y:0},b:{x:-20,y:0},viewport});
  assert(strip.width===1 && strip.height===7 && strip.vertices.every(point=>point.x===0),
    "Entirely off-port vertices were discarded instead of clamped to an edge strip");
  let draws=0;
  const lookup=new NativeLineFuzzLookup(()=>{draws++;return 4;});
  const collapsed=rasterNativeLine({...nativeLineFixture,a:{x:-30,y:-30},b:{x:-20,y:-30},fuzz:3,viewport,lookup});
  assert(collapsed===null && draws===0,"Point collapse allocated a fuzzy raster or consumed randomness");
  assert(nativeLineGeometry({...nativeLineFixture,viewport:{left:0,top:0,right:1,bottom:1}})===null,
    "A one-pixel port rendered a point-collapsed polygon");
  assert(nativeLineGeometry({...nativeLineFixture,viewport:{left:0,top:-4,right:1,bottom:3}}).width===1,
    "A nonempty one-pixel strip was rejected by area rather than extent");
  for(const port of [{left:0,top:-4,right:1,bottom:3},{left:0,top:0,right:10,bottom:1}]) {
    const image=rasterNativeLine({...nativeLineFixture,viewport:port,lookup});
    assert(image.data.every((v,i)=>i%4!==3 || v===255),"A horizontal/vertical edge strip lost raster coverage");
  }
});
test("native line viewport reserves asymmetric fuzz margins and allocates only clamped rows", () => {
  const viewport={left:0,top:-2,right:10,bottom:2};
  for(const fuzz of [0,1,2,3,4,5,6,7,20,-1]) {
    const level=Math.max(0,Math.min(7,fuzz)),clip=nativeLineViewport(viewport,fuzz);
    assert(clip.left===Math.trunc(level/2) && clip.right===9-Math.ceil(level/2) &&
      clip.top===-2 && clip.bottom===1,"Fuzz viewport margin or inclusive last coordinate changed");
    for(const outline of [-1,0,1]) for(const sample of [0,32764]) for(const source of [null,lineTextureFixture]) {
      let draws=0;
      const lookup=new NativeLineFuzzLookup(()=>{draws++;return sample;});
      const image=rasterNativeLine({...nativeLineFixture,fuzz,outline,viewport,lookup,source,
        leftColor:"#ff0000",rightColor:"#0000ff"});
      assert(image.width===10 && image.height===4 && image.offsetX===0 && image.offsetY===-2 &&
        draws===(level===0?0:4),"Clamping used original bounds, original row capacity or incorrect fuzz padding");
      assert(image.data.some((v,i)=>i%4===3 && v===255),"Clamped line lost all coverage");
    }
  }
});
test("native line viewport preserves in-port rasters and checks texture limits after clamping", () => {
  const lookup=new NativeLineFuzzLookup(()=>4),viewport={left:-100,top:-100,right:100,bottom:100};
  for(const [x,y] of [[10,0],[0,10],[-10,0],[0,-10],[7,9],[-7,9],[7,-9],[-7,-9]]) {
    for(const outline of [-1,0,1]) {
      const options={...nativeLineFixture,b:{x,y},fuzz:3,outline,lookup,source:lineTextureFixture};
      const plain=rasterNativeLine(options),bounded=rasterNativeLine({...options,viewport});
      assert(plain.width===bounded.width && plain.height===bounded.height &&
        plain.offsetX===bounded.offsetX && plain.offsetY===bounded.offsetY &&
        bounded.data.every((v,i)=>v===plain.data[i]),"An in-port line changed coverage, placement or coat pixels");
    }
  }
  const long=rasterNativeLine({...nativeLineFixture,b:{x:300,y:0},lookup,source:lineTextureFixture,
    viewport:{left:0,top:-2,right:8,bottom:2}});
  assert(long.width===8 && long.placement.width===8,"Texture bounds were tested before vertex clamping");
});
test("native line viewports reject malformed bounds and ports narrower than the fuzz footprint", () => {
  for(const viewport of [false,{}, {left:0,top:0,right:0,bottom:1},{left:0,top:1,right:10,bottom:1},
    {left:0,top:0,right:3,bottom:10},{left:0,top:0,right:2.5,bottom:10},
    {left:-2147483649,top:0,right:10,bottom:10}]) {
    for(const b of [nativeLineFixture.b,nativeLineFixture.a]) {
      let rejected=false;
      try {nativeLineGeometry({...nativeLineFixture,b,fuzz:3,viewport});} catch(error) {
        if(!(error instanceof Error)) throw error;
        rejected=true;
      }
      assert(rejected,"Invalid viewport or unsupported inverted fuzz limits silently succeeded");
    }
  }
});
test("line fuzz tables grow lazily by row capacity and preserve per-level prefixes", () => {
  let draws = 0;
  const lookup = new NativeLineFuzzLookup(() => draws++ * 4);
  assert(lookup.offsets(3, 0).join() === "0,0,0" && draws === 0, "Zero fuzz consumed random draws");
  const prefix = lookup.offsets(2, 1);
  assert(prefix.join() === "0,1" && draws === 3 && Object.isFrozen(prefix), "First level did not use row capacity");
  lookup.offsets(4, 0);
  lookup.offsets(2, 1);
  assert(draws === 3, "A covered prefix grew eagerly after another level");
  assert(lookup.offsets(4, 1).join() === "0,1,0,1" && draws === 6, "Growth replaced an existing fuzz prefix");
  assert(lookup.offsets(4, 3).join() === "1,2,-1,0" && draws === 12, "Fuzz levels shared offsets or used circle amplitude clamping");
  lookup.offsets(7, 3);
  assert(draws === 18 && lookup.offsets(2, 1).join() === prefix.join(), "Capacity doubling or replay mutated earlier samples");
});
test("native edge walking keeps inclusive coverage and opposite-direction tie pixels", () => {
  const lookup = new NativeLineFuzzLookup(() => 0);
  const flat = rasterNativeLine({ ...nativeLineFixture, lookup });
  assert(flat.data.filter((value, i) => i % 4 === 3 && value === 255).length === 77, "Inclusive rectangle coverage changed");
  const thin = rasterNativeLine({ ...nativeLineFixture, b: { x: 2, y: 4 }, startRadius: 1, endRadius: 1, lookup });
  const rows = Array.from({ length: thin.height }, (_, y) =>
    Array.from({ length: thin.width }, (_, x) => thin.data[(y * thin.width + x) * 4 + 3] ? "1" : "0").join(""));
  assert(rows.join() === "100,110,010,011,001", "Native >=0 edge-walk ties became a generic Canvas/Bresenham stroke");
});
test("native line fuzz shifts whole scanlines even for one-pixel widths", () => {
  const image = rasterNativeLine({ ...nativeLineFixture, b: { x: 0, y: 4 }, startRadius: 1, endRadius: 1,
    fuzz: 7, lookup: new NativeLineFuzzLookup(() => 32764) });
  assert(image.width === 8 && image.height === 5 && image.offsetX === -4, "Line fuzz bounds changed");
  for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) {
    assert(image.data[(y * 8 + x) * 4 + 3] === (x === 7 ? 255 : 0), "Line fuzz shrank with width or added hair dots");
  }
});
test("native line mode zero uses scanline edges and left color for rows at most two pixels wide", () => {
  const lookup = new NativeLineFuzzLookup(() => 0);
  const image = rasterNativeLine({ ...nativeLineFixture, lookup, leftColor: "#ff0000", rightColor: "#0000ff" });
  const at = x => [...image.data.slice(x * 4, x * 4 + 3)].join();
  assert(at(0) === "255,0,0" && at(1) === "18,52,86" && at(10) === "0,0,255", "Mode-zero edge colors changed");
  const thin = rasterNativeLine({ ...nativeLineFixture, b: { x: 2, y: 4 }, startRadius: 1, endRadius: 1,
    lookup, leftColor: "#ff0000", rightColor: "#0000ff" });
  for (let at = 0; at < thin.data.length; at += 4) {
    if (thin.data[at + 3]) assert(thin.data[at] === 255 && thin.data[at + 2] === 0, "Tiny row used the right edge instead of left");
  }
});
test("native line mode one draws straight sides after fuzzy fill", () => {
  const image = rasterNativeLine({ ...nativeLineFixture, b: { x: 0, y: 4 }, startRadius: 1, endRadius: 1,
    fuzz: 7, outline: 1, leftColor: "#ff0000", rightColor: "#0000ff", lookup: new NativeLineFuzzLookup(() => 32764) });
  for (let y = 0; y < 5; y++) {
    const side = (y * 8 + 3) * 4, fill = (y * 8 + 7) * 4;
    assert(image.data[side + 2] === 255 && image.data[side + 3] === 255 &&
      image.data[fill] === 18 && image.data[fill + 3] === 255, "Straight sides were fuzzed or drawn before the fill");
  }
});
test("native flat line coverage is translation and endpoint-reversal invariant in every octant", () => {
  const lookup = new NativeLineFuzzLookup(() => 12344);
  for (const [x, y] of [[12,5],[5,12],[-5,12],[-12,5],[-12,-5],[-5,-12],[5,-12],[12,-5]]) {
    const options = { ...nativeLineFixture, b: { x, y }, endRadius: 2, fuzz: 3, lookup, outline: -1 };
    const image = rasterNativeLine(options);
    const reversed = rasterNativeLine({ ...options, a: options.b, b: options.a, startRadius: 2, endRadius: 4 });
    const shifted = rasterNativeLine({ ...options, a: { x: 100, y: -100 }, b: { x: x + 100, y: y - 100 } });
    for (const other of [reversed, shifted]) assert(image.width === other.width && image.height === other.height &&
      image.data.every((value, i) => value === other.data[i]), "Octant, translation or endpoint order changed line coverage");
  }
});
test("native line inputs and raw random failures are explicit and bounded", () => {
  const lookup = new NativeLineFuzzLookup(() => 0);
  for (const patch of [{ a: { x: .5, y: 0 } }, { b: { x: 32768, y: 0 } }, { startRadius: 65 },
    { startWidth: -.1 }, { startWidth: .005 }, { endWidth: Infinity }, { fuzz: .5 }, { outline: 2 },
    { color: "red" }, { leftColor: "#bad" }, { b: { x: 3000, y: 0 } }]) {
    let rejected = false;
    try { rasterNativeLine({ ...nativeLineFixture, lookup, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid native line metadata was silently rendered");
  }
  for (const sample of [-1, 32768, .5, NaN, Promise.resolve(0)]) {
    let rejected = false;
    try { new NativeLineFuzzLookup(() => sample).offsets(1, 1); } catch { rejected = true; }
    assert(rejected, "Invalid raw line sample was accepted");
  }
  const failure = Error("line provider");
  let caught;
  try { new NativeLineFuzzLookup(() => { throw failure; }).offsets(1, 1); } catch (error) { caught = error; }
  assert(caught === failure, "Line provider failure was swallowed");
});

test("native highlight material matches signed multiply-shift rectangle arithmetic and fixed palette layers", () => {
  const lookup = new NativeFuzzLookup(() => 32764);
  const palette = Array.from({ length: 255 }, (_, i) => `#${i.toString(16).padStart(2, "0").repeat(3)}`);
  const quotient = (value, multiplier, shift) => {
    const high = Number((BigInt(value) * BigInt(multiplier)) >> 32n) >> shift;
    return high + (high >>> 31);
  };
  for (const radius of [1, 4, 31, 64]) for (const fuzz of [0, 7]) {
    const result = rasterNativeBall({ radius, fuzz, color: "#ff0000", outline: -3, palette, lookup,
      source: { get width() { throw Error("Highlight material inspected texture"); } } });
    const expected = new Uint8ClampedArray(result.data.length);
    let rect = [0, 0, result.width, result.height];
    const draw = color => {
      const size = rect[2] - rect[0] - 1;
      if (size < 1) return;
      const rows = nativeCircleRows(size);
      for (let row = 0; row < size; row++) for (let x = rows[row].start; x < rows[row].end; x++) {
        const at = ((rect[3] - 2 - row) * result.width + rect[0] + x) * 4;
        expected.set([color, color, color, 255], at);
      }
    };
    draw(244);
    let delta = quotient(rect[2] - rect[0], -1717986919, 2);
    rect = rect.map(value => value + delta);
    delta = quotient(rect[2] - rect[0], -1717986919, 1);
    rect = rect.map((value, index) => value + (index < 2 ? -delta : delta));
    for (const color of [27, 20, 19, 17, 14, 12, 10]) {
      delta = quotient(rect[2] - rect[0], -715827883, 1);
      rect = rect.map(value => value + delta);
      delta = quotient(rect[2] - rect[0], -715827883, 0);
      rect = rect.map((value, index) => value + (index < 2 ? -delta : delta));
      if (rect[3] - rect[1] > 1) draw(color);
    }
    assert(result.placement === null && result.data.every((value, i) => value === expected[i]),
      "Highlight material used a generic gradient, texture, fur, wrong palette or rounding");
  }
});
test("outline material validation is strict and opaque borders never sample an unused texture", () => {
  const lookup = new NativeFuzzLookup(() => 0), base = { radius: 4, fuzz: 0, color: "#ff0000", lookup };
  for (const patch of [{ outline: -4 }, { outline: .5 }, { outline: 0x40000001 }, { outline: NaN },
    { outline: 0 }, { outline: 1, outlineColor: "#bad" }, { outline: -3 },
    { outline: -3, palette: Array(244).fill("#000000") },
    { outline: -3, palette: Array(257).fill("#000000") },
    { outline: -3, palette: Array(256).fill("invalid") }]) {
    let rejected = false;
    try { rasterNativeBall({ ...base, ...patch }); } catch { rejected = true; }
    assert(rejected, "Invalid material silently used normal fill or invented a color");
  }
  for (const length of [245, 255, 256]) {
    const palette = Array(length).fill("#123456");
    const highlight = rasterNativeBall({ ...base, outline: -3, palette });
    assert(highlight.placement === null && highlight.data.some((value, i) => i % 4 === 3 && value === 255),
      "A valid declared palette size was rejected or produced no highlight");
  }
  for (const index of [244, 27, 20, 19, 17, 14, 12, 10]) {
    const palette = Array(255).fill("#123456");
    delete palette[index];
    let rejected = false;
    try { rasterNativeBall({ ...base, outline: -3, palette }); } catch { rejected = true; }
    assert(rejected, `Missing highlight palette index ${index} was silently replaced`);
  }
  const result = rasterNativeBall({ ...base, outline: 5, outlineColor: "#0000ff",
    source: { get width() { throw Error("Opaque outline sampled"); } } });
  assert(result.placement === null && !nativeBallSize(4, 0, 5).samplesTexture &&
    nativeBallSize(4, 0, 4).samplesTexture, "Exact full-outline threshold changed");
});
test("native ball surfaces preserve shifted row coverage, bottom-up order and exact palette colors", () => {
  const lookup = new NativeFuzzLookup(() => 0);
  for (const fuzz of [0, 1, 7, 20, -1]) {
    const result = rasterNativeBall({ radius: 10, fuzz, color: "#123456", lookup });
    const { size } = nativeBallSize(10, fuzz), rows = lookup.rows(size, fuzz);
    const padding = Math.ceil(Math.max(0, Math.min(7, fuzz)) / 2);
    let pixels = 0;
    for (let y = 0; y < result.height; y++) for (let x = 0; x < result.width; x++) {
      const row = rows[size - 1 - y], index = (y * result.width + x) * 4;
      const inside = row && x - padding >= row.start && x - padding < row.end;
      assert(result.data[index + 3] === (inside ? 255 : 0), "Circle clipped fur, changed widths or inverted lookup rows");
      if (inside) {
        pixels++;
        assert(result.data.slice(index, index + 3).join() === "18,52,86", "Native fill added browser shading");
      }
    }
    assert(pixels === rows.reduce((sum, row) => sum + row.end - row.start, 0), "Fuzzy edge pixels were lost");
    const repeated = rasterNativeBall({ radius: 10, fuzz, color: "#123456", lookup });
    assert(repeated.data.every((value, i) => value === result.data[i]), "Redraw regenerated fur");
  }
});
test("native fuzzy textures sample the padded window at original scale with bottom-up tile addressing", () => {
  const lookup = new NativeFuzzLookup(() => 0), source = { width: 4, height: 4, data: new Uint8ClampedArray(64) };
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) source.data.set([x, y, x + y * 4, 255], (y * 4 + x) * 4);
  const before = source.data.join();
  const result = rasterNativeBall({ radius: 4, fuzz: 3, color: "#123456", lookup, source });
  assert(result.placement.diameter === 10 && result.placement.x === 123 && result.placement.y === 123,
    "Sampling omitted fuzz or used display-scaled diameter");
  const rows = lookup.rows(7, 3);
  for (let row = 0; row < 7; row++) for (let x = rows[row].start; x < rows[row].end; x++) {
    const index = ((6 - row) * result.width + x + 2) * 4;
    const sx = (123 + x) % 4, sy = 3 - (123 + row) % 4;
    assert(result.data.slice(index, index + 4).join() === [sx, sy, sx + sy * 4, 255].join(), "Texture stretched or lost native tile orientation");
  }
  assert(source.data.join() === before, "Surface generation changed source pixels");
  let rejected = false;
  try { rasterNativeBall({ radius: 4, fuzz: 3, color: "#123456", lookup, source: { ...source, data: new Uint8ClampedArray(3) } }); }
  catch { rejected = true; }
  assert(rejected, "Malformed RGBA source accepted");
});
test("native ball viewport admission includes exact edges and preserves every accepted material", () => {
  const lookup=new NativeFuzzLookup(()=>0),palette=Array(256).fill("#123456");
  const coat={width:2,height:2,data:new Uint8ClampedArray([1,2,3,255,4,5,6,255,7,8,9,255,10,11,12,255])};
  for(const radius of [1,4,63,64]) for(const fuzz of [-1,0,1,7,20]) {
    const {extent}=nativeBallSize(radius,fuzz),first=-Math.trunc(extent/2);
    const viewport={left:first,top:first,right:first+extent,bottom:first+extent},before=JSON.stringify(viewport);
    for(const outline of [-3,-2,-1,0,1,2,3,4]) for(const source of [null,coat]) {
      const options={radius,fuzz,outline,source,lookup,palette,color:"#abcdef",outlineColor:"#654321"};
      const plain=rasterNativeBall(options),admitted=rasterNativeBall({...options,viewport});
      assert(admitted!==null && admitted.width===plain.width && admitted.height===plain.height &&
        admitted.offsetX===plain.offsetX && admitted.offsetY===plain.offsetY &&
        JSON.stringify(admitted.placement)===JSON.stringify(plain.placement) &&
        admitted.data.every((value,i)=>value===plain.data[i]),"Viewport altered an admitted material");
    }
    assert(JSON.stringify(viewport)===before,"Admission mutated viewport bounds");
  }
});
test("native ball viewport admission rejects partial circles instead of cropping pixels", () => {
  const lookup=new NativeFuzzLookup(()=>0),options={radius:4,fuzz:0,color:"#123456",lookup};
  for(const viewport of [
    {left:-3,top:-4,right:4,bottom:4},{left:-4,top:-3,right:4,bottom:4},
    {left:-4,top:-4,right:3,bottom:4},{left:-4,top:-4,right:4,bottom:3},
    {left:20,top:20,right:30,bottom:30},{left:0,top:0,right:0,bottom:0},
  ]) assert(rasterNativeBall({...options,viewport})===null,"A crossing or disjoint circle was cropped instead of rejected");
  assert(rasterNativeBall({...options,viewport:{left:-2147483648,top:-2147483648,right:2147483647,bottom:2147483647}})!==null,
    "Valid signed bounds were narrowed or wrapped");
});
test("native ball viewport admission follows extent capping but does not trim fuzzy padding", () => {
  const lookup=new NativeFuzzLookup(()=>0);
  const capped=rasterNativeBall({radius:64,fuzz:7,color:"#123456",lookup,
    viewport:{left:-60,top:-60,right:61,bottom:61}});
  assert(capped!==null && capped.height===121,"Admission used the uncapped 128-pixel rectangle");
  const viewport={left:-10,top:-10,right:10,bottom:10};
  const result=rasterNativeBall({radius:10,fuzz:7,color:"#123456",lookup,viewport});
  let outside=0;
  for(let y=0;y<result.height;y++) for(let x=0;x<result.width;x++) {
    if(result.data[(y*result.width+x)*4+3] && x+result.offsetX<viewport.left) outside++;
  }
  assert(outside>0,"Admission was replaced by output-pixel clipping");
});
test("native ball viewport rejects malformed bounds without changing default raster behavior", () => {
  const lookup=new NativeFuzzLookup(()=>0),options={radius:4,fuzz:0,color:"#123456",lookup};
  const bounds={left:-4,top:-4,right:4,bottom:4};
  for(const viewport of [false,{},[],{...bounds,left:NaN},{...bounds,top:-4.5},{...bounds,right:"4"},
    {...bounds,left:5},{...bounds,bottom:-5},{...bounds,right:2147483648},{...bounds,left:-2147483649}]) {
    let rejected=false;
    try {rasterNativeBall({...options,viewport});} catch(error) {
      if(!error.message.startsWith("Native viewport requires")) throw error;
      rejected=true;
    }
    assert(rejected,"Malformed viewport was accepted or treated as an omitted opt-in");
  }
  const plain=rasterNativeBall(options),explicit=rasterNativeBall({...options,viewport:null});
  assert(plain.data.every((value,i)=>value===explicit.data[i]),
    "Omitting viewport changed the raster contract");
});
test("native zero-fuzz circle rows preserve area threshold, symmetry and immutable caching", () => {
  for (const [size, widths] of [[1, [1]], [2, [2, 2]], [3, [3, 3, 3]],
    [5, [3, 5, 5, 5, 3]], [7, [3, 5, 7, 7, 7, 5, 3]]]) {
    assert(JSON.stringify(nativeCircleRows(size).map(row => row.end - row.start)) === JSON.stringify(widths),
      `Circle ${size} coverage differs`);
  }
  for (const [size, width] of [[63, 11], [64, 12], [127, 15]]) {
    const first = nativeCircleRows(size)[0];
    assert(first.end - first.start === width, `Circle ${size} did not integrate each trimmed edge pixel separately`);
  }
  for (let size = 1; size <= 127; size++) {
    const rows = nativeCircleRows(size);
    assert(rows.length === size && Object.isFrozen(rows), "Circle cache has wrong size or is mutable");
    for (let y = 0; y < size; y++) {
      const { start, end } = rows[y];
      assert(Number.isInteger(start) && Number.isInteger(end) && start >= 0 && start <= end && end <= size, "Invalid circle span");
      assert(start === size - end && start === rows[size - y - 1].start, "Circle symmetry lost");
      assert(Object.isFrozen(rows[y]), "Cached circle span can be mutated");
    }
  }
});
test("native lid coverage preserves pixel-height guards and top-down orientation", () => {
  const count = rows => rows.reduce((sum, row) => sum + row.end - row.start, 0);
  assert(count(eyelidRows(4, { closure: 0, angle: null })) === 0, "Open lids draw pixels");
  assert(count(eyelidRows(4, { closure: 24, angle: 0 })) === 0, "Native sub-two-pixel guard missing");
  assert(count(eyelidRows(4, { closure: 25, angle: 0 })) === 3, "First covered row differs");
  assert(count(eyelidRows(4, { closure: 50, angle: 0 })) === 15, "Half closure row count differs");
  assert(count(eyelidRows(4, { closure: 100, angle: 0 })) === 37, "Closed eye does not cover whole circle");
  const upper = eyelidRows(4, { closure: 50, angle: 0 });
  const lower = eyelidRows(4, { closure: 50, angle: 128 });
  assert(JSON.stringify(upper) === JSON.stringify([...lower].reverse()), "DIB bottom-up row conversion failed");
  const diagonal = eyelidRows(4, { closure: 50, angle: 32 });
  assert(JSON.stringify(diagonal.map(row => row.end - row.start)) === "[3,3,3,2,1,0,0]",
    "Rotated native scanline intersections differ");
  for (const radius of [1, 2, 4, 16, 64]) {
    const circle = nativeCircleRows(radius * 2 - 1);
    for (let angle = -128; angle <= 128; angle++) {
      for (const closure of [1, 20, 50, 99, 100]) {
        const rows = eyelidRows(radius, { closure, angle });
        rows.forEach((row, y) => assert(Number.isInteger(row.start) && Number.isInteger(row.end) &&
          row.start >= circle[y].start && row.start <= row.end && row.end <= circle[y].end,
        "Rotated lid escaped its circle or produced a fractional pixel"));
        if (closure === 100) assert(JSON.stringify(rows) === JSON.stringify(circle), "Full lid depends on angle");
      }
    }
  }
});
test("iris projection uses native truncating radial clamp and rounded lid-edge displacement", () => {
  assert(JSON.stringify(irisPosition(5, [8, 6], { closure: 0, angle: null })) === "[4,3]", "Iris radial clamp differs");
  assert(JSON.stringify(irisPosition(5, [-8, -6], { closure: 0, angle: null })) === "[-4,-3]", "Negative radial clamp differs");
  assert(JSON.stringify(irisPosition(5, [0, 0], { closure: 80, angle: 0 })) === "[0,3]", "Lid does not push iris below its edge");
  assert(JSON.stringify(irisPosition(5, [0, 0], { closure: 100, angle: 0 })) === "[0,5]", "Closed iris displacement differs");
});
test("eye raster clips the iris and guarantees lid precedence with exact RGBA output", () => {
  const input = { radius: 4, irisRadius: 3, offset: [0, 0], eyeColor: "#ffffff", irisColor: "#0000ff", lidColor: "#ff0000" };
  const open = rasterEye({ ...input, pose: { closure: 0, angle: null } });
  const shut = rasterEye({ ...input, pose: { closure: 100, angle: 0 } });
  assert(open.width === 8 && open.height === 8 && open.data.length === 256, "Wrong raster shape");
  let visible = 0, blue = 0;
  for (let pixel = 0; pixel < 64; pixel++) {
    const offset = pixel * 4;
    assert(open.data[offset + 3] === shut.data[offset + 3], "Closing changes circle silhouette");
    if (shut.data[offset + 3]) {
      visible++;
      assert(shut.data[offset] === 255 && shut.data[offset + 1] === 0 && shut.data[offset + 2] === 0,
        "Iris/white pixels leak through closed lid");
      if (open.data[offset] === 0 && open.data[offset + 2] === 255) blue++;
    }
    if (pixel % 8 === 7 || Math.floor(pixel / 8) === 7) assert(open.data[offset + 3] === 0, "Native diameter-minus-one extent lost");
  }
  assert(visible === 37 && blue > 0 && blue < visible, "Missing iris or circle pixels");
  const outside = rasterEye({ ...input, irisRadius: 64, offset: [32767, 0], pose: { closure: 0, angle: null } });
  assert(outside.data.filter((_, i) => i % 4 === 3 && outside.data[i] === 255).length === 37, "Oversized iris escaped clipping");
});
test("eye raster rejects malformed radii, colors, offsets and sparse coordinate arrays", () => {
  for (const attempt of [
    () => nativeCircleRows(128),
    () => eyelidRows(0, { closure: 0, angle: null }),
    () => eyelidRows(4, { closure: 0, angle: 0 }),
    () => irisPosition(4, new Array(2), { closure: 0, angle: null }),
    () => irisPosition(4, [32768, 0], { closure: 0, angle: null }),
    () => rasterEye({ radius: 4, irisRadius: 65, offset: [0, 0], pose: { closure: 0, angle: null } }),
    () => rasterEye({ radius: 4, irisRadius: 2, offset: [0, 0], pose: { closure: 0, angle: null },
      eyeColor: "red", irisColor: "#000000", lidColor: "#ffffff" }),
  ]) {
    let rejected = false;
    try { attempt(); } catch { rejected = true; }
    assert(rejected, "Invalid raster input was accepted");
  }
});
const nativeEyeFixture = {
  eye: { radius: 6, fuzz: 0, color: "#ffffff", outline: 1, outlineColor: "#0000ff" },
  iris: { radius: 4, fuzz: 0, color: "#000000", outline: 3, outlineColor: "#00ff00" },
  offset: [0,0], pose: { closure: 0, angle: null }, lidColor: "#ff0000", lookup: paintLookup,
};
test("idle closure target command reaches eased BallState outputs and native eye pixels without snapping", () => {
  const channels = Array(59).fill(null);
  for (const index of [6,7]) channels[index] = { fudgeMode:0,mode:"idle",value:100,target:100,
    velocity:0,rate:50,acceleration:50/3,damping:.9,braking:0,aimEnabled:true };
  const command = applyNativeFudgerTarget(channels,[0x4000003a,59,30],0);
  const right = advanceAim(command.channels[6]), left = advanceAim(command.channels[7]);
  const eyes = readNativeLookState(withNativeLookState(new Uint8Array(0x134), {
    headRotation:[0,0,0],eyelids:{...neutralEyes,leftClosure:left.value,rightClosure:right.value},
    gaze:{mode:1,x:0,y:0},
  })).eyelids;
  assert(left.value === 83 && right.value === 83 && Math.abs(left.velocity + 15) < 1e-10 &&
    Math.abs(right.velocity + 15) < 1e-10 &&
    command.channels[6].target === 30 && command.channels[6].value === 100 &&
    eyes.leftSlant === 10 && eyes.rightSlant === 10, "Target write snapped outputs, reset dynamics or changed slants");
  const closurePixels = closure => {
    const pose = eyelidPose({...eyes,leftClosure:closure,rightClosure:closure},[0,0,0],[0,0,0]).left;
    const image = rasterNativeEye({...nativeEyeFixture,eye:{...nativeEyeFixture.eye,radius:20},pose});
    let count = 0;
    for(let at=0;at<image.data.length;at+=4) if(image.data[at]===255 && image.data[at+1]===0 &&
      image.data[at+2]===0 && image.data[at+3]===255) count++;
    return count;
  };
  assert(closurePixels(100) > closurePixels(eyes.leftClosure) &&
    closurePixels(eyes.leftClosure) > closurePixels(command.channels[7].target),
  "Eased native lid pixels matched a snap or failed to move toward the target");
  assert(channels[6].target === 100 && channels[7].value === 100, "Eye composition mutated input channels");
});
test("native eye preserves exact iris fill and thick border pixels over an outlined parent", () => {
  const image = rasterNativeEye(nativeEyeFixture), counts = new Map();
  for (let at=0;at<image.data.length;at+=4) if (image.data[at+3]) {
    const key = [...image.data.slice(at,at+3)].join();
    counts.set(key,(counts.get(key)??0)+1);
  }
  assert(counts.get("0,0,0")===9 && counts.get("0,255,0")===28 && counts.get("0,0,255")===22,
    `Native eye/iris borders differ: ${JSON.stringify([...counts])}`);
  const tiny = rasterNativeEye({...nativeEyeFixture, eye:{...nativeEyeFixture.eye,radius:1,outline:-1},
    iris:{...nativeEyeFixture.iris,radius:1}});
  assert([...tiny.data.slice(0,4)].join()==="0,255,0,255",
    "Tiny iris incorrectly inherited paintball's four-pixel parent guard");
});
test("native zero-material eyes match the existing raster exactly across lids and gaze offsets", () => {
  for (const radius of [1,2,6,64]) for (const pose of [{closure:0,angle:null},{closure:45,angle:31},{closure:100,angle:0}]) {
    const eye = {...nativeEyeFixture.eye,radius,outline:-1}, iris = {...nativeEyeFixture.iris,radius,outline:-1};
    const input = {...nativeEyeFixture,eye,iris,pose,offset:[4,-2]};
    const native = rasterNativeEye(input);
    const legacy = rasterEye({radius,irisRadius:radius,pose,offset:input.offset,
      eyeColor:eye.color,irisColor:iris.color,lidColor:input.lidColor});
    assert(native.width===legacy.width && native.data.every((v,i)=>v===legacy.data[i]), "Zero-material eye changed existing coverage");
  }
});
test("native fuzzy eyes clip iris rows to parent insets and draw zero-fuzz lids last at capped extents", () => {
  for (const fuzz of [0,1,2,3,4,5,6,7]) for (const radius of [6,64]) {
    const eye = {...nativeEyeFixture.eye,radius,fuzz,outline:3};
    const iris = {...nativeEyeFixture.iris,radius:64,fuzz};
    const open = rasterNativeEye({...nativeEyeFixture,eye,iris});
    const base = rasterNativeBall({...eye,lookup:paintLookup});
    const {extent,size} = nativeBallSize(radius,fuzz,eye.outline), padding=Math.ceil(fuzz/2), inset=eye.outline-1;
    const parent = paintLookup.rows(size,fuzz);
    for (let y=0;y<extent;y++) for(let x=0;x<open.width;x++) {
      const at=(y*open.width+x)*4, span=parent[size-1-y];
      const inside=span && y>=inset && y<size-inset && x>=padding+span.start+inset && x<padding+span.end-inset;
      if (!inside) assert(open.data.slice(at,at+4).every((v,i)=>v===base.data[at+i]), "Iris escaped native parent row inset");
    }
    for (const pose of [{closure:50,angle:35},{closure:100,angle:0}]) {
      const image=rasterNativeEye({...nativeEyeFixture,eye,iris,pose}), lids=eyelidExtentRows(extent,pose);
      assert(image.height===extent && image.width===extent+padding*2 &&
        image.offsetX===-Math.trunc(extent/2)-padding && image.offsetY===-Math.trunc(extent/2), "Fuzz-capped eye placement differs");
      for (let y=0;y<lids.length;y++) for(let x=lids[y].start;x<lids[y].end;x++) {
        const at=(y*image.width+x+padding)*4;
        assert([...image.data.slice(at,at+4)].join()==="255,0,0,255", "Iris or parent outline leaked through lid");
      }
    }
  }
});
test("native eye coat sampling affects the parent but iris textures never enter the clipped draw", () => {
  const iris={...nativeEyeFixture.iris,texture:9,colorIndex:65};
  const flat=rasterNativeEye({...nativeEyeFixture,iris});
  const coat=rasterNativeEye({...nativeEyeFixture,iris,source:lineTextureFixture,horizontal:200,vertical:-300});
  let different=0;
  for(let at=0;at<flat.data.length;at+=4) {
    const pixel=[...flat.data.slice(at,at+3)].join();
    if(pixel==="0,0,0" || pixel==="0,255,0") assert(flat.data.slice(at,at+4).every((v,i)=>v===coat.data[at+i]),
      "Iris sampled parent's coat");
    if(flat.data.slice(at,at+4).some((v,i)=>v!==coat.data[at+i])) different++;
  }
  assert(different>0,"Parent coat was discarded");
});
test("native eye materials reject unsupported parents, iris modes and malformed coverage", () => {
  for(const change of [
    {eye:{...nativeEyeFixture.eye,radius:0}}, {eye:{...nativeEyeFixture.eye,outline:-3}},
    {iris:{...nativeEyeFixture.iris,outline:1}}, {iris:{...nativeEyeFixture.iris,fuzz:NaN}},
    {lookup:null}, {lidColor:"red"}, {pose:{closure:101,angle:0}},
  ]) {
    let rejected=false;
    try { rasterNativeEye({...nativeEyeFixture,...change}); } catch { rejected=true; }
    assert(rejected,"Unsupported native eye input was accepted");
  }
});
test("prepared eye paint stays beneath iris and lids without mutating the parent surface", () => {
  const parentSurface = rasterNativeBall({...nativeEyeFixture.eye,color:"#ff00ff",lookup:paintLookup});
  const before = parentSurface.data.slice();
  const open = rasterNativeEye({...nativeEyeFixture,parentSurface});
  const plain = rasterNativeEye(nativeEyeFixture);
  let exposed = 0, iris = 0;
  for(let at=0;at<open.data.length;at+=4) if(open.data[at+3]) {
    const color=[...plain.data.slice(at,at+3)].join();
    if(color==="0,0,0" || color==="0,255,0") {
      assert(open.data.slice(at,at+4).every((v,i)=>v===plain.data[at+i]),"Eye paint overlaid the iris");
      iris++;
    } else {
      assert(open.data.slice(at,at+4).every((v,i)=>v===before[at+i]),"Eye base lost its prepared paint pixels");
      exposed++;
    }
  }
  const closed=rasterNativeEye({...nativeEyeFixture,parentSurface,pose:{closure:100,angle:0}});
  for(let at=0;at<closed.data.length;at+=4) if(closed.data[at+3]) {
    assert([...closed.data.slice(at,at+4)].join()==="255,0,0,255","Eye paint leaked through the lid");
  }
  assert(exposed>0 && iris===37 && parentSurface.data.every((v,i)=>v===before[i]),"Paint handoff mutated the parent or lost iris coverage");
  for(const change of [{width:1},{offsetX:0},{data:new Uint8ClampedArray(1)}]) {
    let rejected=false;
    try { rasterNativeEye({...nativeEyeFixture,parentSurface:{...parentSurface,...change}}); } catch { rejected=true; }
    assert(rejected,"Mismatched prepared eye shape was accepted");
  }
  let rejected=false;
  try { rasterNativeEye({...nativeEyeFixture,parentSurface,source:lineTextureFixture}); } catch { rejected=true; }
  assert(rejected,"Ambiguous prepared pixels and coat inputs were accepted");
});
test("native eyelid expression targets preserve independent slants for closed and wide eyes", () => {
  const input = { leftClosure: 12, rightClosure: 34, leftSlant: -17, rightSlant: 23 };
  for (const [expression, closure, slant] of [
    ["normal", 20, 10], ["closed", 100, null], ["wide", 0, null], ["sad", 30, 40],
    ["mean", 30, -40], ["pleased", 65, 20], ["tired", 70, 10],
  ]) {
    const target = eyelidExpressionTargets(input, expression);
    assert(target.leftClosure === closure && target.rightClosure === closure, `${expression} closure`);
    assert(target.leftSlant === (slant ?? -17) && target.rightSlant === (slant ?? 23), `${expression} slant`);
  }
  assert(input.leftClosure === 12 && input.leftSlant === -17, "Expression mutated input");
});
test("eyelid neutral-pose fixtures retain the native asymmetric small-slant correction", () => {
  for (const [expression, expected] of [
    ["normal", { left: { closure: 25, angle: 8 }, right: { closure: 20, angle: -8 } }],
    ["sad", { left: { closure: 30, angle: 28 }, right: { closure: 30, angle: -28 } }],
    ["mean", { left: { closure: 30, angle: -28 }, right: { closure: 30, angle: 28 } }],
    ["pleased", { left: { closure: 68, angle: 7 }, right: { closure: 65, angle: -7 } }],
    ["tired", { left: { closure: 71, angle: 3 }, right: { closure: 70, angle: -3 } }],
    ["closed", { left: { closure: 100, angle: 0 }, right: { closure: 100, angle: 0 } }],
    ["wide", { left: { closure: 0, angle: null }, right: { closure: 0, angle: null } }],
  ]) {
    const pose = eyelidPose(eyelidExpressionTargets(neutralEyes, expression), [0, 0, 0], [0, 0, 0]);
    assert(JSON.stringify(pose) === JSON.stringify(expected), `${expression}: ${JSON.stringify(pose)}`);
  }
});
test("eyelid pose uses both eyes and composes the verified head stage", () => {
  const yaw = eyelidPose(neutralEyes, [0, 32, 0], [0, 32, 0]);
  assert(JSON.stringify(yaw) === JSON.stringify({
    left: { closure: 25, angle: 9 }, right: { closure: 20, angle: -7 },
  }), "Yaw compensation mismatch");
  assert(JSON.stringify(yaw) === JSON.stringify(eyelidPose(neutralEyes, [0, 0, 0], [0, 0, 0], [32, 0, 0])),
    "Head yaw did not reach both eye bases");
  const opposed = eyelidPose(neutralEyes, [0, 32, 0], [0, -32, 0]);
  assert(JSON.stringify(opposed) === JSON.stringify(eyelidPose(neutralEyes, [0, 0, 0], [0, 0, 0])),
    "Eye bases were not averaged before calculating compensation");
  const rolled = eyelidPose(neutralEyes, [0, 0, 64], [0, 0, 64]);
  assert(rolled.left.angle === -56 && rolled.right.angle === -72, "Lids did not follow eye roll");
});
test("native lid inclination boundaries and closed-eye clipping remain bounded", () => {
  const small = eyelidPose({ ...neutralEyes, leftSlant: 12 }, [0, 0, 0], [0, 0, 0]);
  const large = eyelidPose({ ...neutralEyes, leftSlant: 13 }, [0, 0, 0], [0, 0, 0]);
  assert(small.left.angle === 9 && small.left.closure === 25, "Small-slant boundary at 9 was skipped");
  assert(large.left.angle === 10 && large.left.closure === 20, "Large-slant boundary at 10 used compensation");
  for (const [pitch, leftClosure, rightClosure] of [
    [-16, 43, 40], [-32, 62, 60], [-48, 81, 80], [32, 1, 1],
  ]) {
    const pose = eyelidPose(neutralEyes, [pitch, 0, 0], [pitch, 0, 0]);
    assert(pose.left.closure === leftClosure && pose.right.closure === rightClosure,
      `Pitch ${pitch}: ${JSON.stringify(pose)}`);
  }
  const input = { ...neutralEyes, leftClosure: -1, rightClosure: 101 };
  assert(eyelidPose(input, [0, 0, 0], [0, 0, 0]).left.angle === null, "Native open guard missing");
  assert(eyelidPose(input, [0, 0, 0], [0, 0, 0]).right.closure === 100, "Native closure clamp missing");
  const before = JSON.stringify(input);
  for (let value = -128; value < 128; value++) {
    for (const rotation of [[value, 0, 0], [0, value, 0], [0, 0, value]]) {
      for (const closure of [0, 1, 20, 99, 100]) {
        const pose = eyelidPose({ ...input, leftClosure: closure, rightClosure: closure },
          rotation, [0, 0, 0], [32, -16, 8]);
        for (const eye of Object.values(pose)) {
          assert(Number.isInteger(eye.closure) && eye.closure >= 0 && eye.closure <= 100, "Invalid output closure");
          assert(eye.angle === null ? eye.closure === 0 :
            Number.isInteger(eye.angle) && eye.angle >= -128 && eye.angle <= 128, "Invalid output angle");
        }
      }
    }
  }
  assert(JSON.stringify(input) === before, "Pose mutated source state");
});
test("eyelid pose rejects invalid state, sparse rotations and unknown expressions", () => {
  for (const attempt of [
    () => eyelidExpressionTargets(neutralEyes, "blink"),
    () => eyelidExpressionTargets(null, "normal"),
    () => eyelidPose({ ...neutralEyes, leftClosure: NaN }, [0, 0, 0], [0, 0, 0]),
    () => eyelidPose({ ...neutralEyes, rightClosure: 0x80000000 }, [0, 0, 0], [0, 0, 0]),
    () => eyelidPose({ ...neutralEyes, leftSlant: 129 }, [0, 0, 0], [0, 0, 0]),
    () => eyelidPose(neutralEyes, new Array(3), [0, 0, 0]),
    () => eyelidPose(neutralEyes, [0, 128, 0], [0, 0, 0]),
    () => eyelidPose(neutralEyes, [0, 0, 0], [0, .5, 0]),
    () => eyelidPose(neutralEyes, [0, 0, 0], [0, 0, 0], [0, 0, 129]),
  ]) {
    let rejected = false;
    try { attempt(); } catch { rejected = true; }
    assert(rejected, "Invalid eyelid input accepted");
  }
});
test("head rotation uses native XY then YZ then XZ order around an optional pivot", () => {
  const point = [10, 20, 30], pivot = [1, 2, 3];
  assert(JSON.stringify(rotateHeadPoint(point, [64, 64, 64])) === "[10,30,-20]", "Incorrect native head axis order");
  assert(JSON.stringify(rotateHeadPoint(point, [64, 64, 64], pivot)) === "[10,29,-15]", "Incorrect head pivot");
  assert(JSON.stringify(point) === "[10,20,30]" && JSON.stringify(pivot) === "[1,2,3]", "Mutated head inputs");
});
test("head fixed-point stages preserve arithmetic shifts and signed overflow", () => {
  assert(JSON.stringify(rotateHeadPoint([-1, 0, 0], [32, 0, 0])) === "[-1,0,0]", "Negative product did not shift arithmetically");
  assert(JSON.stringify(rotateHeadPoint([0x7fffffff, 0, 0], [64, 0, 0])) === "[0,0,1]", "Native 32-bit product wrap missing");
  for (let angle = -128; angle <= 128; angle++) {
    const point = [127, -93, 62];
    for (const [head, raw] of [
      [[angle, 0, 0], [0, angle === 128 ? -128 : angle, 0]],
      [[0, angle, 0], [angle === 128 ? -128 : angle, 0, 0]],
      [[0, 0, angle], [0, 0, angle === 128 ? -128 : angle]],
    ]) {
      assert(JSON.stringify(rotateHeadPoint(point, head)) === JSON.stringify(rotateRawPoint(point, raw)), "Single-axis table mismatch");
    }
  }
});
test("head orientation composes after raw basis without rewriting animation bytes", () => {
  const raw = [16, -32, 24], head = [32, 16, -8];
  assert(JSON.stringify(rotationBasis(raw, head)) ===
    JSON.stringify(rotationBasis(raw).map(point => rotateHeadPoint(point, head))), "Incorrect orientation composition");
  const rotations = [[0, 0, 0], raw, [0, 0, 0]];
  const plain = rawOrientationTrace(rotations, 32, 32, 64);
  const neutral = rawOrientationTrace(rotations, 32, 32, 64, rotations.map(() => [0, 0, 0]));
  assert(JSON.stringify(plain) === JSON.stringify(neutral.map(({ headRotation, ...frame }) => frame)), "Neutral head changed existing output");
  const trace = rawOrientationTrace([[0, 0, 0]], 32, 32, 64, [[64, 0, 0]]);
  assert(trace[0].deltaX === 64, "Head yaw not reflected in texture delta");
  assert(JSON.stringify(trace[0].rotation) === "[0,0,0]", "Raw rotation bytes were replaced");
});
test("head trace keeps zero-radius history and rejects malformed inputs", () => {
  const trace = rawOrientationTrace([[0, 0, 0], [0, 0, 0]], 32, 32, [0, 64], [[64, 0, 0], [0, 0, 0]]);
  assert(trace[0].placement === null && trace[1].deltaX === 0, "Hidden frame advanced the basis");
  for (const attempt of [
    () => rotateHeadPoint([0, 0, 0], [129, 0, 0]),
    () => rotateHeadPoint([0, 0, 0], new Array(3)),
    () => rotateHeadPoint([0, 0, 0], [0, 0, 0], [32768, 0, 0]),
    () => rotateHeadPoint([0.5, 0, 0], [0, 0, 0]),
    () => rawOrientationTrace([[0, 0, 0]], 32, 32, 64, []),
    () => rawOrientationTrace([[0, 0, 0]], 32, 32, 64, new Array(1)),
  ]) {
    let rejected = false;
    try { attempt(); } catch { rejected = true; }
    assert(rejected, "Invalid head input accepted");
  }
});
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function near(actual, expected) {
  assert(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);
}
function test(name, work) {
  try {
    work();
    results.push(`PASS ${name}`);
  } catch (error) {
    results.push(`FAIL ${name}: ${error.message}`);
  }
}
const model = {
  balls: [
    { radius: 10, color: "#ff0000", visible: true },
    { radius: 5, color: "#ff0000", visible: true },
    { radius: 200, color: "#00ff00", visible: false },
    { radius: 0, color: "#0000ff", visible: true },
  ],
  lines: [{ start: 0, end: 1, startWidth: .5, endWidth: 1, color: "#0000ff", leftColor: null, rightColor: null }],
  frames: [[[0, 0, 0], [40, 0, 0], [400, 400, 0], [0, 0, 0]],
    [[20, 0, 0], [60, 0, 0], [400, 400, 0], [0, 0, 0]]],
};

test("taper respects independent endpoint widths", () => {
  const vertices = lineVertices({ x: 0, y: 0 }, { x: 20, y: 0 }, 10, 2);
  near(vertices[0].y, 10); near(vertices[1].y, 2);
  near(vertices[2].y, -2); near(vertices[3].y, -10);
});
test("zero-width endpoint forms a point", () => {
  const vertices = lineVertices({ x: 0, y: 0 }, { x: 20, y: 0 }, 0, 2);
  near(vertices[0].x, vertices[3].x); near(vertices[0].y, vertices[3].y);
});
test("coincident endpoints produce no span", () => {
  assert(lineVertices({ x: 1, y: 2 }, { x: 1, y: 2 }, 1, 1) === null, "Expected no span");
});
test("animation interpolation and loop", () => {
  near(projectModel(model, 1 / 30, 0, 1)[0].x, 10);
  near(projectModel(model, 2 / 15, 0, 1)[0].x, 0);
});
test("camera rotation preserves depth", () => {
  const point = projectModel(model, 0, 90, 2)[1];
  near(point.x, 0); near(point.depth, -40);
});
test("hidden utility geometry excluded from bounds", () => {
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  const bounds = drawModel(ctx, model, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  near(bounds.width, 55); near(bounds.height, 20);
});
test("connecting span uses explicit fill color", () => {
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  drawModel(ctx, model, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  const pixel = ctx.getImageData(70, 60, 1, 1).data;
  assert(pixel[0] === 0 && pixel[1] === 0 && pixel[2] === 255, "Line color not applied");
});
test("hidden endpoint suppresses its connecting line", () => {
  const hidden = { ...model, balls: model.balls.map((ball, index) => ({ ...ball, visible: index === 0 })) };
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  drawModel(ctx, hidden, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(70, 60, 1, 1).data[3] === 0, "Hidden endpoint line was drawn");
});
test("connecting wedges stay behind both endpoint balls, including depth ties", () => {
  const canvas = new OffscreenCanvas(200, 200), ctx = canvas.getContext("2d");
  for (const depths of [[10, 0], [0, 10], [0, 0]]) {
    const source = {
      balls: [{ radius: 30, color: "#ff0000", visible: true }, { radius: 5, color: "#ff0000", visible: true }],
      frames: [[[0, 0, depths[0]], [10, 0, depths[1]]]],
      lines: [{ start: 0, end: 1, startWidth: 1, endWidth: 1, color: "#0000ff", leftColor: null, rightColor: null }],
    };
    for (const drawAfter of [undefined, false, true]) {
      source.lines[0].drawAfter = drawAfter;
      for(const ballOrder of [null,[0,1],[1,0]]) {
        ctx.clearRect(0, 0, 200, 200);
        drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 90, y: 100, ballOrder });
        const pixel = ctx.getImageData(92, 85, 1, 1).data;
        assert(drawAfter ? pixel[2] === 255 && pixel[0] === 0 : pixel[0] > 200 && pixel[2] < 50,
          `Connector painted over an endpoint or ignored draw-after at depths ${depths}`);
      }
    }
  }
});
test("connections visit each endpoint's rows backwards and draw each row once", () => {
  const canvas = new OffscreenCanvas(200, 200), ctx = canvas.getContext("2d");
  const source = { ...model, lines: [
    { ...model.lines[0], color: "#0000ff", drawAfter: true },
    { ...model.lines[0], color: "#00ff00", drawAfter: true },
  ] };
  drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  const pixel = ctx.getImageData(70, 60, 1, 1).data;
  assert(pixel[2] === 255 && pixel[1] === 0, "Connection list order was not reversed");
  let fills = 0;
  const fill = ctx.fill.bind(ctx);
  ctx.fill = (...args) => { if (ctx.fillStyle === "#0000ff") fills++; fill(...args); };
  drawModel(ctx, { ...model, lines: [model.lines[0]] }, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(fills === 1, "Connection was drawn again at its second endpoint");
});
test("zero-radius endpoints suppress connecting triangles and invalid layering fails explicitly", () => {
  const canvas = new OffscreenCanvas(200, 200), ctx = canvas.getContext("2d");
  const source = { ...model, balls: model.balls.map((ball, i) => i === 1 ? { ...ball, radius: 0 } : ball) };
  drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(70, 60, 1, 1).data[3] === 0, "Collapsed endpoint left a connecting triangle");
  for (const drawAfter of [null, 0, "false"]) {
    let rejected = false;
    try { drawModel(ctx, { ...model, lines: [{ ...model.lines[0], drawAfter }] },
      { time: 0, angle: 0, scale: 1, x: 50, y: 70 }); } catch (error) {
      rejected = error.message.includes("drawAfter");
    }
    assert(rejected, "Malformed line layering was silently accepted");
  }
});
test("rendering leaves its source model unchanged", () => {
  const before = JSON.stringify(model);
  const canvas = new OffscreenCanvas(200, 200);
  drawModel(canvas.getContext("2d"), model, { time: 0, angle: 35, scale: 1, x: 50, y: 70 });
  assert(JSON.stringify(model) === before, "Renderer mutated source geometry");
});
function whiskerModel() {
  return {
    balls: [{ radius: 8, color: "#204060", visible: true },
      { radius: 6, color: "#ff0000", visible: true, whiskerTip: true }],
    lines: [], whiskers: [{ start: 0, end: 1 }],
    frames: [[[0, 0, 10], [40, 0, -10]], [[0, 0, 10], [20, -20, -10]]],
  };
}
test("native whisker pixels include both endpoints with directional integer ties in every octant", () => {
  const golden=[[0,0],[1,1],[2,1],[3,2],[4,2]];
  for(const swap of [false,true]) for(const sx of [-1,1]) for(const sy of [-1,1]) {
    const points=golden.map(([x,y])=>swap?[sx*y,sy*x]:[sx*x,sy*y]);
    const [x,y]=points.at(-1),a={x:0,y:0},b={x,y},before=JSON.stringify([a,b]);
    const image=rasterNativeWhisker({a,b,color:"#123456"}),actual=[];
    for(let row=0;row<image.height;row++) for(let column=0;column<image.width;column++) {
      const at=(row*image.width+column)*4;
      if(!image.data[at+3]) continue;
      assert(image.data.slice(at,at+4).join()==="18,52,86,255","Whisker pixels were antialiased or recolored");
      actual.push([column+image.offsetX,row+image.offsetY].join());
    }
    assert(actual.sort().join(";")===points.map(point=>point.join()).sort().join(";") &&
      JSON.stringify([a,b])===before,"Native whisker tie pixels or endpoint immutability changed");
  }
  const reverse=rasterNativeWhisker({a:{x:4,y:2},b:{x:0,y:0},color:"#123456"});
  assert(reverse.data[(0*5+1)*4+3]===255 && reverse.data[(1*5+1)*4+3]===0,
    "Directional tie was replaced by an undirected coverage rule");
  for(const b of [{x:4,y:0},{x:0,y:4},{x:4,y:4}]) {
    const image=rasterNativeWhisker({a:{x:0,y:0},b,color:"#123456"});
    assert(image.data.filter((v,i)=>i%4===3 && v===255).length===5,"Axis/diagonal endpoints were not inclusive");
  }
});
test("native whisker counter reads the signed BallState serial without interpreting other bytes", () => {
  const storage=new Uint8Array(0x134+16).fill(0xa5),state=storage.subarray(8,8+0x134);
  const view=new DataView(state.buffer,state.byteOffset,state.byteLength);
  for(const serial of [-2147483648,-6,0,6,2147483647]) {
    view.setInt32(0,12345,true);view.setInt32(4,serial,true);
    const before=storage.slice();
    assert(readNativeWhiskerCounter(state)===serial && storage.every((v,i)=>v===before[i]),
      "Whisker counter used the frame ID, unsigned serial or wrong byte offset, or mutated state");
  }
  for(const invalid of [null,{},Array(0x134).fill(0),new Uint8Array(4),new Uint8Array(0x135),new DataView(new ArrayBuffer(0x134))]) {
    let rejected=false;try {readNativeWhiskerCounter(invalid);} catch(error) {
      if(!(error instanceof Error)) throw error;rejected=true;
    }
    assert(rejected,"Unknown or truncated BallState silently supplied a whisker counter");
  }
});
test("native whisker viewport rejects either outside endpoint without clipping or clamping", () => {
  const viewport={left:-4,top:-2,right:5,bottom:3},before=JSON.stringify(viewport);
  const options={a:{x:-4,y:-2},b:{x:4,y:2},color:"#123456",viewport};
  const image=rasterNativeWhisker(options),plain=rasterNativeWhisker({...options,viewport:null});
  assert(image.width===9 && image.height===5 && image.data.every((v,i)=>v===plain.data[i]),
    "Exact last admitted coordinates changed whisker coverage");
  for(const outside of [{x:-5,y:0},{x:5,y:0},{x:0,y:-3},{x:0,y:3}]) {
    for(const endpoint of ["a","b"]) assert(rasterNativeWhisker({...options,[endpoint]:outside})===null,
      "Outside endpoint produced a cropped or clamped whisker");
  }
  assert(rasterNativeWhisker({...options,a:{x:-5,y:0},b:{x:5,y:0}})===null,
    "A crossing segment with both endpoints outside was clipped into the port");
  assert(rasterNativeWhisker({...options,b:options.a})===null &&
    rasterNativeWhisker({...options,viewport:{left:0,top:0,right:0,bottom:0}})===null &&
    JSON.stringify(viewport)===before,"Coincidence/empty port rendered or mutated caller bounds");
});
test("native whisker inputs and bounded allocation fail explicitly", () => {
  const options={a:{x:0,y:0},b:{x:4,y:2},color:"#123456"};
  for(const patch of [{a:null},{b:{x:.5,y:0}},{b:{x:32768,y:0}},{color:"red"},
    {viewport:{}},{viewport:{left:0,top:0,right:-1,bottom:4}},
    {b:{x:2048,y:0}},{b:{x:1024,y:1024}},
    {b:options.a,viewport:{left:0,top:0,right:NaN,bottom:4}}]) {
    let rejected=false;try {rasterNativeWhisker({...options,...patch});} catch(error) {
      if(!(error instanceof Error)) throw error;rejected=true;
    }
    assert(rejected,"Malformed or excessive native whisker input silently rendered");
  }
  assert(rasterNativeWhisker({...options,b:{x:2048,y:0},viewport:{left:0,top:0,right:5,bottom:3}})===null,
    "Out-of-port whisker allocated its oversized buffer before admission");
});
test("native whisker surfaces retain root-owned reverse ordering and never fall back to strokes", () => {
  const model=whiskerModel(),root=new OffscreenCanvas(2,2),red=new OffscreenCanvas(41,1),blue=new OffscreenCanvas(41,1);
  model.balls.push({...model.balls[1],color:"#0000ff"});
  model.frames.forEach(frame=>frame.push([...frame[1]]));
  model.whiskers.push({start:0,end:2});
  const ctx=new OffscreenCanvas(160,120).getContext("2d"),images=[];
  let strokes=0;
  ctx.drawImage=(...args)=>images.push(args);
  ctx.stroke=()=>strokes++;
  const options={time:0,angle:0,scale:2,x:40,y:80,ballImages:new Map([[0,root]]),
    whiskerSurfaces:new Map([[0,{image:red,offsetX:0,offsetY:0}],[1,{image:blue,offsetX:0,offsetY:0}]])};
  drawModel(ctx,model,options);
  assert(images.length===3 && images[0][0]===root && images[1][0]===blue && images[2][0]===red &&
    images[2][3]===82 && images[2][4]===2 && strokes===0,"Native whisker order, native-pixel scaling or stroke bypass changed");
  images.length=0;
  drawModel(ctx,model,{...options,whiskerSurfaces:new Map([[0,null],[1,null]])});
  assert(images.length===1 && strokes===0,"Rejected whisker surface fell back to a Canvas stroke");
  for(const surfaces of [new Map(),new Map([[0,{}],[1,null]])]) {
    let rejected=false;try {drawModel(ctx,model,{...options,whiskerSurfaces:surfaces});} catch(error) {
      if(!(error instanceof Error)) throw error;rejected=true;
    }
    assert(rejected,"Missing native whisker surface silently fell back to Canvas");
  }
});
test("native whisker twitch uses six signed displacements with symmetric half-tie rounding", () => {
  const cases=[
    [{x:10,y:0},[[10,2],[10,1],[10,1],[10,0],[10,-1],[10,-1]]],
    [{x:0,y:10},[[-2,10],[-1,10],[-1,10],[0,10],[1,10],[1,10]]],
    [{x:6,y:8},[[5,9],[5,9],[6,8],[6,8],[6,8],[7,7]]],
    [{x:-10,y:0},[[-10,-2],[-10,-1],[-10,-1],[-10,0],[-10,1],[-10,1]]],
    [{x:0,y:-10},[[2,-10],[1,-10],[1,-10],[0,-10],[-1,-10],[-1,-10]]],
  ];
  for(const [b,tips] of cases) for(const sample of [...Array(24).keys(),24,47,32767]) {
    const a={x:0,y:0},before=JSON.stringify([a,b]),[tx,ty]=tips[(sample>>2)%6];
    let draws=0;
    const image=rasterNativeWhisker({a,b,color:"#123456",twitch:{counter:6,nextRandom:()=>{draws++;return sample;}}});
    const end=((ty-image.offsetY)*image.width+tx-image.offsetX)*4;
    assert(draws===1 && image.width===Math.abs(tx)+1 && image.height===Math.abs(ty)+1 && image.data[end+3]===255 &&
      JSON.stringify([a,b])===before,"Native twitch displacement, signed rounding, draw count or input immutability changed");
  }
});
test("native whisker twitch consumes randomness before endpoint admission but not on skipped counters or coincident points", () => {
  const a={x:0,y:0},b={x:10,y:0},viewport={left:0,top:0,right:11,bottom:1};
  let draws=0;
  const twitch={counter:0,nextRandom:()=>{draws++;return 0;}};
  assert(rasterNativeWhisker({a,b,color:"#123456",viewport,twitch})===null && draws===1,
    "Twitch did not move an admitted tip out before the viewport gate");
  const admitted=rasterNativeWhisker({a,b:{x:10,y:-1},color:"#123456",viewport,twitch});
  assert(admitted!==null && admitted.height===1 && draws===2,"An initially outside tip was rejected before twitch moved it into the port");
  const plain=rasterNativeWhisker({a,b,color:"#123456"});
  for(const counter of [1,5,7,-1,2147483647]) {
    const image=rasterNativeWhisker({a,b,color:"#123456",twitch:{...twitch,counter}});
    assert(draws===2 && image.data.every((v,i)=>v===plain.data[i]),"A non-multiple-of-six counter consumed randomness or changed pixels");
  }
  rasterNativeWhisker({a,b,color:"#123456",twitch:{...twitch,counter:-6}});
  assert(draws===3,"Signed divisible counter did not trigger");
  assert(rasterNativeWhisker({a,b:a,color:"#123456",twitch})===null && draws===3,"Coincident whisker consumed a random draw");
  rasterNativeWhisker({a,b,color:"#123456",twitch:{...twitch,nextRandom:()=>{draws++;return 12;}}});
  assert(draws===4,"Zero displacement skipped its required draw");
  const edge=rasterNativeWhisker({a:{x:32767,y:0},b:{x:32767,y:10},color:"#123456",
    twitch:{counter:6,nextRandom:()=>20}});
  assert(edge.width===2 && edge.offsetX===0,"Perturbed integer tip incorrectly wrapped back to signed short");
});
test("native whisker twitch rejects invalid counters/providers/samples and propagates provider failures", () => {
  const options={a:{x:0,y:0},b:{x:10,y:0},color:"#123456"};
  for(const twitch of [false,{}, {counter:.5,nextRandom:()=>0},{counter:2147483648,nextRandom:()=>0},
    {counter:6,nextRandom:null},{counter:6,nextRandom:()=>-1},{counter:6,nextRandom:()=>32768}]) {
    let rejected=false;try {rasterNativeWhisker({...options,twitch});} catch(error) {
      if(!(error instanceof Error)) throw error;rejected=true;
    }
    assert(rejected,"Malformed native twitch input silently rendered");
  }
  const failure=new Error("whisker RNG unavailable");
  let actual=null;try {rasterNativeWhisker({...options,twitch:{counter:6,nextRandom:()=>{throw failure;}}});}
  catch(error) {actual=error;}
  assert(actual===failure,"Native whisker RNG failure was swallowed or replaced");
  let overflow=false;
  try {rasterNativeWhisker({...options,a:{x:-32768,y:0},b:{x:32767,y:0},twitch:{counter:6,nextRandom:()=>0}});}
  catch(error) {overflow=error.message.includes("signed-32-bit square");}
  assert(overflow,"Unsupported twitch squared-distance overflow silently approximated");
});
test("native whisker pixels overlay their root texture but remain behind nearer balls", () => {
  const model=whiskerModel(),root=new OffscreenCanvas(2,2),image=new OffscreenCanvas(41,1);
  const paint=root.getContext("2d");paint.fillStyle="#0000ff";paint.fillRect(0,0,2,2);
  const raster=rasterNativeWhisker({a:{x:0,y:0},b:{x:40,y:0},color:"#ff0000"});
  image.getContext("2d").putImageData(new ImageData(raster.data,raster.width,raster.height),0,0);
  model.balls.push({radius:6,color:"#00ff00",visible:true});
  model.frames.forEach(frame=>frame.push([20,0,5]));
  const ctx=new OffscreenCanvas(160,120).getContext("2d");
  drawModel(ctx,model,{time:0,angle:0,scale:1,x:40,y:80,ballImages:new Map([[0,root]]),
    whiskerSurfaces:new Map([[0,{image,offsetX:0,offsetY:0}]])});
  const atRoot=ctx.getImageData(43,72,1,1).data,atFront=ctx.getImageData(60,72,1,1).data;
  assert(atRoot[0]===255 && atRoot[2]===0 && atFront[1]>150 && atFront[0]<50,
    "Native whisker image was reordered above foreground balls or below its root texture");
});
test("whiskers render thin tip-colored connections without floating tip circles", () => {
  const source = whiskerModel(), before = JSON.stringify(source);
  const ctx = new OffscreenCanvas(160, 120).getContext("2d", { willReadFrequently: true });
  drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 40, y: 80 });
  const line = ctx.getImageData(60, 71, 1, 1).data;
  assert(line[0] === 255 && line[1] === 0 && line[3] > 0, "Whisker did not use the tip color");
  assert(ctx.getImageData(60, 74, 1, 1).data[3] <= 48 && ctx.getImageData(80, 75, 1, 1).data[3] === 0,
    "Whisker inherited ball thickness or rendered its tip circle");
  assert(JSON.stringify(source) === before, "Whisker rendering mutated geometry or radii");
});
test("whiskers draw after root textures and at root depth rather than averaged endpoint depth", () => {
  const source = whiskerModel(), image = new OffscreenCanvas(2, 2);
  const paint = image.getContext("2d"); paint.fillStyle = "#0000ff"; paint.fillRect(0, 0, 2, 2);
  source.balls.push({ radius: 6, color: "#00ff00", visible: true });
  source.frames.forEach(frame => frame.push([20, 0, 5]));
  const ctx = new OffscreenCanvas(160, 120).getContext("2d", { willReadFrequently: true });
  drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 40, y: 80, ballImages: new Map([[0, image]]) });
  const root = ctx.getImageData(43, 72, 1, 1).data, front = ctx.getImageData(60, 72, 1, 1).data;
  assert(root[0] > 100 && root[2] > 50, "Root texture covered the whisker");
  assert(front[1] > 150 && front[0] < 50, "Whisker was drawn over a nearer ball");
});
test("whiskers follow interpolated and rotated endpoints, keep one-pixel width and reverse source order", () => {
  const source = whiskerModel();
  source.balls.push({ ...source.balls[1], color: "#0000ff" });
  source.frames.forEach(frame => frame.push([...frame[1]]));
  source.whiskers.push({ start: 0, end: 2 });
  const ctx = new OffscreenCanvas(160, 120).getContext("2d");
  const strokes = []; let path = [];
  ctx.moveTo = (x, y) => { path = [[x, y]]; };
  ctx.lineTo = (x, y) => { path.push([x, y]); };
  ctx.stroke = () => strokes.push({ color: ctx.strokeStyle, width: ctx.lineWidth, path });
  const options = { time: 1 / 30, angle: 90, scale: 2, x: 40, y: 80 };
  const projected = projectModel(source, options.time, options.angle, options.scale);
  drawModel(ctx, source, options);
  assert(strokes.length === 2 && strokes[0].color === "#0000ff" && strokes[1].color === "#ff0000",
    "Per-root source order changed");
  assert(strokes.every(stroke => stroke.width === 1), "Whisker thickness scaled with ball radii");
  for (const [index, point] of [projected[0], projected[1]].entries()) {
    near(strokes[1].path[index][0], point.x); near(strokes[1].path[index][1], point.y);
  }
});
test("whisker root visibility and radius gate drawing but an omitted zero-radius tip remains an endpoint", () => {
  for (const [root, tip, expected] of [
    [{}, { radius: 0, visible: false }, 1], [{ visible: false }, {}, 0],
    [{ radius: 0 }, {}, 0], [{}, { addGroup: 1, visible: false }, 0],
  ]) {
    const source = whiskerModel();
    Object.assign(source.balls[0], root); Object.assign(source.balls[1], tip);
    const ctx = new OffscreenCanvas(160, 120).getContext("2d"); let strokes = 0;
    ctx.stroke = () => { strokes++; };
    drawModel(ctx, source, { time: 0, angle: 0, scale: 1, x: 40, y: 80 });
    assert(strokes === expected, "Whisker root/tip visibility guard changed");
  }
});
test("malformed whisker metadata is rejected rather than drawing dangling or unclassified tips", () => {
  for (const rows of [null, [{ start: 0, end: 2 }], [{ start: -1, end: 1 }], [{ start: 0, end: .5 }],
    [{ start: 0, end: 0 }], Array(17).fill({ start: 0, end: 1 })]) {
    const source = { ...whiskerModel(), whiskers: rows };
    let message = "";
    try {
      drawModel(new OffscreenCanvas(160, 120).getContext("2d"), source, { time: 0, angle: 0, scale: 1, x: 40, y: 80 });
    } catch (error) { message = error.message; }
    assert(message.includes("Whiskers require"), "Invalid whisker connections accepted");
  }
  const source = whiskerModel(); delete source.balls[1].whiskerTip;
  let rejected = false;
  try { drawModel(new OffscreenCanvas(160, 120).getContext("2d"), source, { time: 0, angle: 0, scale: 1, x: 0, y: 80 }); }
  catch { rejected = true; }
  assert(rejected, "Unclassified whisker endpoint accepted");
});
test("centered previews keep translated original poses visible", () => {
  const translated = { ...model, frames: model.frames.map(frame => frame.map(([x, y, z]) => [x + 1000, y, z])) };
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  const bounds = drawModel(ctx, translated, { time: 0, angle: 0, scale: 1, x: 75, y: 70, centered: true });
  near(bounds.x, 75);
  assert(ctx.getImageData(75, 60, 1, 1).data[3] > 0, "Translated geometry remained outside the preview");
  assert(ctx.getImageData(75, 78, 1, 1).data[3] > 0, "Preview shadow did not track the centered pet");
});
test("native quarter-turn yaw rotates X toward negative Z", () => {
  const turned = { ...model, motionFrames: [{ yaw: 64, step: 64 }, { yaw: 64, step: 0 }] };
  const point = projectModel(turned, 0, 0, 1)[1];
  near(point.x, 0); near(point.depth, -40);
});
test("camera yaw is independent of script yaw and does not mutate motion", () => {
  const turned = { ...model, motionFrames: [{ yaw: 32, step: 32 }, { yaw: 32, step: 0 }] };
  const before = JSON.stringify(turned);
  const point = projectModel(turned, 0, 30, 1)[1];
  near(point.x, 40 * Math.cos(75 * Math.PI / 180));
  near(point.depth, -40 * Math.sin(75 * Math.PI / 180));
  assert(JSON.stringify(turned) === before, "Renderer mutated motion");
});
test("yaw interpolation crosses the signed half-turn boundary without snapping", () => {
  const turned = { ...model, motionFrames: [{ yaw: 126, step: 126 }, { yaw: -126, step: 4 }] };
  const point = projectModel(turned, 1 / 30, 0, 1)[1];
  near(point.x, -50); near(point.depth, 0);
});
test("large commanded yaw steps retain their direction during interpolation", () => {
  const turned = { ...model, motionFrames: [{ yaw: 0, step: 0 }, { yaw: -56, step: 200 }] };
  const point = projectModel(turned, 1 / 30, 0, 1)[1];
  near(point.x, 50 * Math.cos(100 * Math.PI / 128));
  near(point.depth, -50 * Math.sin(100 * Math.PI / 128));
});
test("zero yaw preserves existing geometry projections", () => {
  const still = { ...model, motionFrames: [{ yaw: 0, step: 0 }, { yaw: 0, step: 0 }] };
  assert(JSON.stringify(projectModel(still, 1 / 30, -30, .7)) ===
    JSON.stringify(projectModel(model, 1 / 30, -30, .7)), "Zero drift changed existing projections");
});
test("accelerated yaw output is applied and interpolated by the shared renderer", () => {
  const motion = new YawMotion();
  motion.setDefaults(0, 1000, 5, 100, 0);
  motion.setTarget(0, 20);
  motion.enableAim(0, true);
  const turned = { ...model, motionFrames: [motion.advance(), motion.advance()] };
  const point = projectModel(turned, 1 / 30, 0, 1)[1];
  near(point.x, 50 * Math.cos(4 * Math.PI / 128));
  near(point.depth, -50 * Math.sin(4 * Math.PI / 128));
});
test("timed alignment's cumulative steps rotate visible pixels", () => {
  const motion = new YawMotion();
  motion.setupAlignment(0, 128);
  motion.beginAlignment(2);
  const turned = { ...model, motionFrames: [motion.advance(), motion.advance()] };
  const canvas = new OffscreenCanvas(200, 200);
  const ctx = canvas.getContext("2d");
  drawModel(ctx, model, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(90, 60, 1, 1).data[3] > 0, "Plain endpoint not visible");
  ctx.clearRect(0, 0, 200, 200);
  drawModel(ctx, turned, { time: 0, angle: 0, scale: 1, x: 50, y: 70 });
  assert(ctx.getImageData(90, 60, 1, 1).data[3] === 0, "Quarter-turn endpoint did not move");
  assert(ctx.getImageData(50, 60, 1, 1).data[3] > 0, "Turned pet not visible");
});
const glueGeometry = {
  ...model, baseBallCount: 4, frameIds: [0, 1, 2], lines: [],
  balls: model.balls.map((ball, i) => ({ ...ball, radius: 5, color: i === 0 ? "#ff0000" : "#0000ff", visible: i < 2 })),
  frames: [
    [[10, -20, 30], [70, -50, 10], [400, 400, 0], [0, 0, 0]],
    [[40, 10, 90], [190, -20, 0], [400, 400, 0], [0, 0, 0]],
    [[60, 20, 100], [210, -10, 10], [400, 400, 0], [0, 0, 0]],
  ],
};
const glueTrace = { frameIds: [0, 1, 2], frameGlueBalls: [null, 0, null],
  motionFrames: [{ yaw: 0, step: 0 }, { yaw: 64, step: 64 }, { yaw: 64, step: 0 }] };
const glued = prepareTraceModel(glueGeometry, glueTrace);

test("glue preserves projected X and Y throughout a turning join at multiple camera angles", () => {
  for (const angle of [-80, 0, 35, 90, -80]) {
    for (const scale of [.3, 1, 2]) {
      const anchor = projectModel(glued, 0, angle, scale)[0];
      for (let step = 0; step <= 20; step++) {
        const point = projectModel(glued, step / 300, angle, scale)[0];
        near(point.x, anchor.x); near(point.y, anchor.y);
      }
    }
  }
});
test("glue correction persists but does not pin the anchor on later unglued frames", () => {
  const join = projectModel(glued, 1 / 15, 0, 1)[0];
  const later = projectModel(glued, 2 / 15, 0, 1)[0];
  near(later.x - join.x, 10); near(later.y - join.y, 10);
});
test("projected glue does not invent depth anchoring", () => {
  const plain = { ...glueGeometry, motionFrames: glueTrace.motionFrames };
  near(projectModel(glued, 1 / 15, 0, 1)[0].depth, projectModel(plain, 1 / 15, 0, 1)[0].depth);
});
test("omitted base balls can still anchor visible geometry", () => {
  const hidden = prepareTraceModel(glueGeometry, { ...glueTrace, frameGlueBalls: [null, 2, null] });
  const before = projectModel(hidden, 0, -30, 1)[2], after = projectModel(hidden, 1 / 15, -30, 1)[2];
  near(before.x, after.x); near(before.y, after.y);
});
test("traces without glue preserve the original centered rendering exactly", () => {
  const noGlue = prepareTraceModel(glueGeometry, { ...glueTrace, frameGlueBalls: [null, null, null] });
  const plain = { ...glueGeometry, motionFrames: glueTrace.motionFrames };
  const a = new OffscreenCanvas(300, 300).getContext("2d");
  const b = new OffscreenCanvas(300, 300).getContext("2d");
  const options = { time: 1 / 30, angle: -30, scale: 1, x: 150, y: 220, centered: true };
  drawModel(a, noGlue, options); drawModel(b, plain, options);
  const first = a.getImageData(0, 0, 300, 300).data, second = b.getImageData(0, 0, 300, 300).data;
  assert(first.every((value, i) => value === second[i]), "No-glue rendering changed");
});
test("fixed-reference drawing keeps anchor pixels stationary despite changing pose bounds", () => {
  const ctx = new OffscreenCanvas(400, 400).getContext("2d");
  const center = time => {
    ctx.clearRect(0, 0, 400, 400);
    drawModel(ctx, glued, { time, angle: 0, scale: 1, x: 200, y: 240, centered: true });
    const pixels = ctx.getImageData(0, 0, 400, 400).data;
    let count = 0, x = 0, y = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 180 && pixels[i + 1] < 40 && pixels[i + 2] < 40 && pixels[i + 3] > 200) {
        count++; x += i / 4 % 400; y += Math.floor(i / 4 / 400);
      }
    }
    assert(count > 20, "Anchor is not visibly rasterized");
    return { x: x / count, y: y / count };
  };
  const first = center(0);
  for (const time of [1 / 60, 1 / 30, 1 / 15]) {
    const next = center(time);
    assert(Math.hypot(first.x - next.x, first.y - next.y) < .25,
      "Rasterized anchor moved by at least a quarter pixel");
  }
});
test("trace preparation rejects mismatches and does not mutate input geometry", () => {
  const before = JSON.stringify(glueGeometry);
  for (const change of [{ frameIds: [2, 1, 0] }, { frameGlueBalls: [null] }, { frameGlueBalls: [0, null, null] },
    { frameGlueBalls: [null, 4, null] }]) {
    let rejected = false;
    try { prepareTraceModel(glueGeometry, { ...glueTrace, ...change }); } catch { rejected = true; }
    assert(rejected, "Invalid timeline accepted");
  }
  projectModel(glued, 1 / 30, 40, 1);
  assert(JSON.stringify(glueGeometry) === before, "Glue mutated geometry");
});

test("native texture window is centered in a 256px tile, not stretched to the ball", () => {
  const placement = texturePlacement(32, 64, 64);
  near(placement.x, 96); near(placement.y, 96);
  near(placement.periodX, 128); near(placement.periodY, 128);
  assert(!placement.rebased, "Unrotated texture should not rebase");
});
test("odd texture sampling diameter truncates the centered origin", () => {
  near(texturePlacement(32, 32, 63).x, 96);
  near(texturePlacement(32, 32, 1).x, 127);
});
test("texture angle scrolling truncates toward zero on both sides", () => {
  const positive = texturePlacement(32, 32, 63, 3, 0);
  const negative = texturePlacement(32, 32, 63, -3, 0);
  near(positive.x, 97); near(negative.x, 95);
  near(positive.horizontal, 3); near(negative.horizontal, -3);
});
test("positive texture wrapping reports native accumulated-angle rebasing", () => {
  const p = texturePlacement(32, 32, 64, 256, 0);
  near(p.x, 96); near(p.horizontal, 0);
  assert(p.rebased, "Expected positive wrap");
});
test("negative texture wrapping retains the native single-pass wrap order", () => {
  const p = texturePlacement(32, 32, 64, -256, 0);
  near(p.x, 96); near(p.horizontal, 0);
  assert(p.rebased, "Expected negative wrap");
});
test("wrapping either texture axis requantizes both native angle channels", () => {
  const p = texturePlacement(32, 32, 63, 256, 3);
  near(p.x, 94); near(p.y, 97);
  near(p.horizontal, -4); near(p.vertical, 2);
  const untouched = texturePlacement(32, 32, 63, 0, 3);
  near(untouched.vertical, 3);
});
test("texture wrapping happens only when the full window exceeds the tile", () => {
  const edge = texturePlacement(128, 128, 128, 64, -64);
  near(edge.x, 128); near(edge.y, 0);
  assert(!edge.rebased, "Exact boundary should not wrap");
  const wrapped = texturePlacement(128, 128, 128, 65, -65);
  near(wrapped.x, 1); near(wrapped.y, 127);
  near(wrapped.horizontal, -63); near(wrapped.vertical, 63);
});
test("non-dividing texture dimensions use the native half-tile fallback period", () => {
  const p = texturePlacement(96, 160, 64, 256, -256);
  near(p.periodX, 128); near(p.periodY, 128);
  near(p.x, 96); near(p.y, 96);
});
test("bounded texture arithmetic agrees with native loop-shaped wrapping", () => {
  function reference(size, diameter, angle) {
    const count = Math.trunc(256 / size);
    const period = count >= 2 && count * size === 256 ? size * Math.trunc(count / 2) : 128;
    let position = Math.trunc((256 - diameter) / 2) + Math.trunc(angle * diameter / 128);
    while (position < 0) position += period;
    while (position + diameter > 256) position -= period;
    return position;
  }
  for (const size of [1, 32, 64, 96, 128, 160, 256]) {
    for (const diameter of [1, 2, 31, 63, 64, 127, 128]) {
      for (const angle of [-32767, -513, -256, -3, 0, 3, 256, 513, 32767]) {
        const p = texturePlacement(size, size, diameter, angle, -angle);
        near(p.x, reference(size, diameter, angle)); near(p.y, reference(size, diameter, -angle));
      }
    }
  }
});
const textureFixture = { width: 32, height: 64, data: new Uint8ClampedArray(32 * 64 * 4) };
for (let y = 0; y < textureFixture.height; y++) {
  for (let x = 0; x < textureFixture.width; x++) {
    textureFixture.data.set([x, y, (x + y) % 256, 255], (y * textureFixture.width + x) * 4);
  }
}
test("texture sampling repeats original pixels without rescaling or mutation", () => {
  const before = textureFixture.data.slice();
  const result = sampleTexture(textureFixture, 64);
  near(result.width, 64); near(result.height, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const offset = (y * 64 + x) * 4;
      near(result.data[offset], (96 + x) % 32);
      near(result.data[offset + 1], (96 + y) % 64);
      near(result.data[offset + 3], 255);
    }
  }
  assert(before.every((value, index) => value === textureFixture.data[index]), "Source pixels changed");
});
test("texture sampling advances source texels with manual accumulated angles", () => {
  const result = sampleTexture(textureFixture, 64, 2, -2);
  near(result.data[0], 1); near(result.data[1], 31);
});
test("texture placement rejects unsupported bounds and malformed pixels", () => {
  const attempts = [
    () => texturePlacement(0, 32, 64), () => texturePlacement(257, 32, 64),
    () => texturePlacement(32, 32, 129), () => texturePlacement(32, 32, 0),
    () => texturePlacement(32, 32, 64, NaN), () => texturePlacement(32, 32, 64, 32768),
    () => texturePlacement(32, 32, 64, 1.5), () => texturePlacement(32, 32, 64, 0, Infinity),
    () => sampleTexture({ ...textureFixture, data: new Uint8ClampedArray(4) }, 64),
    () => sampleTexture({ ...textureFixture, data: [] }, 64),
  ];
  for (const attempt of attempts) {
    let rejected = false;
    try { attempt(); } catch { rejected = true; }
    assert(rejected, "Unsupported texture input accepted");
  }
});

test("packed rotations use native signed-byte axis order", () => {
  assert(JSON.stringify(rotationBasis([0, 0, 0])) === JSON.stringify([[256, 0, 0], [0, 256, 0], [0, 0, 256]]), "Identity mismatch");
  const yaw = rotationBasis([0, 64, 0]);
  near(yaw[0][2], -256); near(yaw[2][0], 256);
  const pitch = rotationBasis([64, 0, 0]);
  near(pitch[1][2], -256); near(pitch[2][1], 256);
  const roll = rotationBasis([0, 0, 64]);
  near(roll[0][1], -256); near(roll[1][0], 256);
});
test("packed rotations preserve native arithmetic right-shift rounding", () => {
  const basis = rotationBasis([1, 1, 1]);
  assert(JSON.stringify(basis) === JSON.stringify([[256, -7, -6], [6, 256, -6], [6, 5, 256]]),
    `Unexpected quantized basis ${JSON.stringify(basis)}`);
});
test("raw texture trace starts from identity and accumulates frame-relative changes", () => {
  const trace = rawOrientationTrace([[0, 32, 0], [0, 64, 0], [0, 64, 0]], 32, 32, 64);
  near(trace[0].deltaX, 32); near(trace[1].deltaX, 32); near(trace[2].deltaX, 0);
  near(trace[2].horizontal, 64);
});
test("raw texture trace handles signed-byte seam without a full turn", () => {
  const trace = rawOrientationTrace([[0, 127, 0], [0, -128, 0], [0, -127, 0]], 32, 32, 64);
  near(trace[1].deltaX, 1); near(trace[2].deltaX, 1);
});
test("integer-zero matrix truncation cannot become negative-zero atan2", () => {
  const trace = rawOrientationTrace([[23, -69, -118], [52, 123, 87]], 32, 32, 64);
  near(trace[1].deltaY, 128);
});
test("raw texture trace carries wrapped state into the following frame", () => {
  const trace = rawOrientationTrace([[0, 64, 0], [0, -128, 0], [0, -64, 0], [0, 0, 0], [0, 64, 0]], 32, 32, 128);
  near(trace[0].horizontal, 64);
  near(trace[1].horizontal, 128);
  near(trace[1].placement.horizontal, 0);
  near(trace[2].horizontal, 64);
  near(trace[4].horizontal, 64);
});
test("visible unsampled material frames advance texture bases without rebasing their angles", () => {
  const rotations = [[0, 64, 0], [0, -128, 0], [0, -64, 0], [0, 0, 0]];
  const sampling = [true, false, true, true], before = JSON.stringify([rotations, sampling]);
  const trace = rawOrientationTrace(rotations, 32, 32, 128, null, sampling);
  assert(trace[1].placement === null && trace[1].horizontal === 128 && trace[2].deltaX === 64 &&
    trace[2].horizontal === 192 && trace[2].placement !== null, "Suppressed sampling skipped the basis update or rebased angles");
  assert(JSON.stringify([rotations, sampling]) === before, "Material trace changed its input");
  for (const mask of [[], [true], new Array(4), [true, 0, true, false]]) {
    let rejected = false;
    try { rawOrientationTrace(rotations, 32, 32, 128, null, mask); } catch { rejected = true; }
    assert(rejected, "Malformed material sampling gate accepted");
  }
  let rejected = false;
  try { rawOrientationTrace(rotations, 0, 32, 128, null, [false, false, false, false]); } catch { rejected = true; }
  assert(rejected, "No-sampling gates bypassed texture configuration validation");
});
test("raw texture trace vertical channel uses relative basis and preserves pure roll", () => {
  const pitch = rawOrientationTrace([[32, 0, 0], [64, 0, 0]], 32, 32, 64);
  near(pitch[0].deltaY, 32); near(pitch[1].deltaY, 32);
  const roll = rawOrientationTrace([[0, 0, 32], [0, 0, 64]], 32, 32, 64);
  near(roll[0].deltaX, 0); near(roll[0].deltaY, 0);
  near(roll[1].deltaX, 0); near(roll[1].deltaY, 0);
});
test("raw texture traces are deterministic for scrubbing and do not mutate input", () => {
  const rotations = [[12, -45, 9], [14, -46, 10], [20, -43, 12]];
  const original = JSON.stringify(rotations);
  const first = rawOrientationTrace(rotations, 32, 64, 63);
  const second = rawOrientationTrace(rotations, 32, 64, 63);
  assert(JSON.stringify(first) === JSON.stringify(second), "Scrub trace depends on previous run");
  assert(JSON.stringify(rotations) === original, "Raw rotations mutated");
});
test("raw orientation rejects unbounded and malformed input", () => {
  for (const rotations of [[], new Array(4097).fill([0, 0, 0]), [[128, 0, 0]], [[0, -129, 0]], [[1.5, 0, 0]], [[0, 0]], [[0, 0, NaN]]]) {
    let rejected = false;
    try { rawOrientationTrace(rotations, 32, 32, 64); } catch { rejected = true; }
    assert(rejected, "Malformed raw orientation accepted");
  }
});

const baseBody = {
  baseBallCount: 1, balls: [{ radius: 16, color: "#ff0000", colorIndex: 65, texture: 0, visible: true }],
  lines: [], frames: [[[0, 0, 0]], [[10, 0, 0]]],
  frameRotations: [[[0, 0, 0]], [[0, 32, 0]]],
};
test("a turn outside the viewport advances the coat without wrapping it until the next visible frame", () => {
  const turns = [64, 128, -64, 0, 0];
  const model = {
    baseBallCount: 1, balls: [{ color: "#00ff00", colorIndex: 65, texture: 0, outline: -1, outlineColor: null,
      fuzz: 1, radius: 32, visible: true }], lines: [],
    frames: turns.map((_, i) => [[i === 3 ? 100 : 0, 0, 0]]),
    frameRadii: turns.map((_, i) => [i === 4 ? 16 : 32]),
    frameRotations: turns.map(() => [[0, 0, 0]]),
    actorRotationFrames: turns.map(yaw => ({ yaw, pitch: 0, roll: 0, tilt: 0 })),
  };
  const pixels = new Map([["0:65", { width: 8, height: 8, data: new Uint8ClampedArray(256) }]]);
  const preview = new BaseTexturePreview(model, pixels, {
    fur: new NativeFuzzLookup(() => 0), ballViewport: { left: -40, top: -40, right: 40, bottom: 40 },
  });
  try {
    const { trace } = preview.traces.get(0);
    assert(trace[3].placement === null && trace[3].horizontal === 256 && trace[4].placement.x === 176,
      "An offscreen texture was sampled or its rotation was lost");
  } finally { preview.dispose(); }
});

function viewportBodyFixture() {
  const eye={...nativeEyeFixture.eye,fuzz:0,colorIndex:65,texture:0,visible:true};
  const iris={...nativeEyeFixture.iris,colorIndex:244,texture:-1,visible:true};
  return {baseBallCount:5,balls:[eye,{...eye},iris,{...iris},
    {...eye,radius:1,color:"#ff00ff",texture:-1,whiskerTip:true}],
    frames:[-10,-11,-10].map(x=>[[x,0,0],[10,0,0],[x,0,0],[10,0,0],[-24,0,0]]),
    frameRadii:Array.from({length:3},()=>[6,6,4,4,1]),
    frameRotations:[0,64,-64].map(angle=>Array.from({length:5},(_,index)=>[0,index===0?angle:0,0])),
    lines:[{start:0,end:1,startWidth:1,endWidth:1,color:"#123456",colorIndex:65,
      leftColor:null,rightColor:null,fuzz:0,drawAfter:true}],
    whiskers:[{start:0,end:4}],paintballs:[{...paintMaterial,ball:0,texture:1,color:"#ff00ff"}],
    eyes:{left:{ball:0,iris:2,color:eye.color,irisColor:iris.color},
      right:{ball:1,iris:3,color:eye.color,irisColor:iris.color},lidColor:"#ff0000",material:0}};
}
test("prepared native whiskers retain tip colors, endpoint admission, cache and exact replay", () => {
  const model=viewportBodyFixture(),pixels=new Map([["0:65",lineTextureFixture]]);
  const viewport={left:-24,top:0,right:-9,bottom:1},before=JSON.stringify(model);
  const options={fur:paintLookup,nativeWhiskers:true,whiskerViewport:viewport};
  const native=new BaseTexturePreview(model,pixels,options),unbounded=new BaseTexturePreview(model,pixels,{...options,whiskerViewport:null});
  viewport.left=-23;
  const ctx=new OffscreenCanvas(160,100).getContext("2d"),read=()=>ctx.getImageData(0,0,160,100).data;
  native.draw(ctx,0,true);const first=read(),surface=native.whiskerSurfaces.get(0);
  assert(surface.image.width===15 && surface.image.height===1 && surface.offsetX===-14 && surface.offsetY===0 &&
    surface.image.getContext("2d").getImageData(0,0,1,1).data.join()==="255,0,255,255",
    "Prepared native whisker changed coordinates or tip material");
  native.draw(ctx,0,false);
  assert(native.whiskerSurfaces.get(0).image===surface.image,"Texture toggle invalidated an unchanged native whisker");
  unbounded.draw(ctx,0,true);
  assert(read().every((v,i)=>v===first[i]),"Admitted endpoint bounds changed native whisker pixels");
  native.draw(ctx,1,false);native.draw(ctx,0,true);
  assert(read().every((v,i)=>v===first[i]) && JSON.stringify(model)===before,"Whisker replay changed pixels or source metadata");
  const rejected=new BaseTexturePreview(model,pixels,options);
  rejected.draw(ctx,0,true);
  assert(rejected.whiskerSurfaces.get(0)===null && read().some((v,i)=>v!==first[i]) && rejected.surfaces.get(0)!==null,
    "Rejected tip did not remove the whole whisker independently of its parent circle");
  const parentRejected=new BaseTexturePreview(model,pixels,{...options,whiskerViewport:null,
    ballViewport:{left:0,top:0,right:0,bottom:0}});
  parentRejected.draw(ctx,0,true);
  assert(parentRejected.whiskerSurfaces.size===0,"Rejected parent still prepared a native whisker");
});
test("prepared native whiskers respect omitted tips, inactive groups and explicit supported geometry", () => {
  const base=viewportBodyFixture(),pixels=new Map([["0:65",lineTextureFixture]]);
  const options={fur:paintLookup,nativeWhiskers:true},ctx=new OffscreenCanvas(160,100).getContext("2d");
  for(const [root,tip,expected] of [
    [{},{visible:false,radius:0},1],[{visible:false},{},0],[{radius:0},{},0],[{},{visible:false,addGroup:1},0],
  ]) {
    const model={...base,balls:base.balls.map((ball,index)=>({...ball,...(index===0?root:index===4?tip:{})})),
      frameRadii:base.frameRadii.map(radii=>radii.map((radius,index)=>index===0?root.radius??radius:index===4?tip.radius??radius:radius))};
    const preview=new BaseTexturePreview(model,pixels,options);preview.draw(ctx,0);
    assert(preview.whiskerSurfaces.size===expected,"Native whisker root/tip visibility semantics changed");
  }
  const grouped={...base,baseBallCount:4,attachmentMode:"raw-parent-offsets",
    balls:base.balls.map((ball,index)=>index===4?{...ball,visible:false,addGroup:1}:ball),
    frameAddedActivity:[[0],[1],[0]]};
  const active=new BaseTexturePreview(grouped,pixels,options);
  for(const frame of [0,1,2,1,0]) {
    active.draw(ctx,frame);
    assert(active.whiskerSurfaces.size===(frame===1?1:0),"Prepared activity did not override the whisker tip's legacy group flag on replay");
  }
  for(const action of [
    ()=>new BaseTexturePreview(base,pixels,{...options,nativeWhiskers:1}),
    ()=>new BaseTexturePreview(base,pixels,{whiskerViewport:{left:0,top:0,right:1,bottom:1}}),
    ()=>new BaseTexturePreview(base,pixels,{...options,whiskerViewport:{}}),
    ()=>new BaseTexturePreview({...base,frameRadii:undefined},pixels,options),
    ()=>new BaseTexturePreview({...base,motionFrames:base.frames.map(()=>({yaw:0,step:0}))},pixels,options),
    ()=>new BaseTexturePreview({...base,frameGlueBalls:base.frames.map(()=>null)},pixels,options),
    ()=>new BaseTexturePreview({...base,frames:base.frames.map(frame=>frame.map(([x,y,z])=>[x+.5,y,z]))},pixels,options),
    ()=>new BaseTexturePreview(base,pixels,options).draw(ctx,0,true,{angle:1}),
  ]) {
    let rejected=false;try {action();} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected,"Unsupported native whisker configuration silently rendered");
  }
});
test("prepared native whisker twitch snapshots explicit counter/sample traces and replays without fresh randomness", () => {
  const model=viewportBodyFixture(),pixels=new Map([["0:65",lineTextureFixture]]);
  const frames=[{counter:6,samples:[0]},{counter:7,samples:[null]},{counter:12,samples:[20]}];
  const options={fur:paintLookup,nativeWhiskers:true,whiskerTwitchFrames:frames};
  const preview=new BaseTexturePreview(model,pixels,options),ctx=new OffscreenCanvas(160,100).getContext("2d");
  frames[0].counter=7;frames[0].samples[0]=12;
  const captures=[];
  for(let frame=0;frame<3;frame++) {
    preview.draw(ctx,frame,true);
    const surface=preview.whiskerSurfaces.get(0);
    assert(surface.image.height===[3,1,2][frame] && surface.offsetY===[-2,0,0][frame],
      "Whisker twitch used the animation index instead of the supplied draw counter/sample snapshot");
    captures.push(ctx.getImageData(0,0,160,100).data);
    preview.draw(ctx,frame,false);
    assert(preview.whiskerSurfaces.get(0).image===surface.image,"Texture toggle regenerated twitch pixels");
  }
  for(const frame of [2,1,0]) {
    preview.draw(ctx,frame,true);
    assert(ctx.getImageData(0,0,160,100).data.every((v,i)=>v===captures[frame][i]),"Native twitch reverse replay changed pixels");
  }
  const missing=model.frames.map(()=>({counter:6,samples:[null]}));
  const rejected=new BaseTexturePreview(model,pixels,{...options,whiskerTwitchFrames:missing,
    ballViewport:{left:0,top:0,right:0,bottom:0}});
  rejected.draw(ctx,0);
  assert(rejected.whiskerSurfaces.size===0,"Rejected root required a random sample");
  const tipRoot=new BaseTexturePreview({...model,balls:model.balls.map((ball,index)=>index===0?{...ball,whiskerTip:true}:ball)},
    pixels,{...options,whiskerTwitchFrames:missing});
  tipRoot.draw(ctx,0);
  assert(tipRoot.whiskerSurfaces.size===0,"A whisker-tip root required a random sample despite skipping circle dispatch");
  const irisRoot=new BaseTexturePreview({...model,whiskers:[{start:2,end:4}]},
    pixels,{...options,eyelids:neutralEyes,whiskerTwitchFrames:missing});
  irisRoot.draw(ctx,0);
  assert(irisRoot.whiskerSurfaces.size===0,"A separately composed iris required a skipped whisker random sample");
  const absent=new BaseTexturePreview(model,pixels,{...options,whiskerTwitchFrames:missing});
  let error="";
  try {absent.draw(ctx,0);} catch(cause) {error=cause.message;}
  assert(error==="Missing native whisker random sample at frame 0, connection 0." &&
    absent.whiskerSurfaces===null && absent.lastWhiskerFrame===-1,"Missing captured random sample published partial whisker state");
  for(const patch of [
    {nativeWhiskers:false},{whiskerTwitchFrames:[]},
    {whiskerTwitchFrames:model.frames.map(()=>({counter:0,samples:[]}))},
    {whiskerTwitchFrames:model.frames.map(()=>({counter:0,samples:[32768]}))},
    {whiskerTwitchFrames:model.frames.map(()=>({counter:0,samples:Array(1)}))},
    {whiskerTwitchFrames:model.frames.map(()=>({counter:NaN,samples:[0]}))},
  ]) {
    let invalid=false;try {new BaseTexturePreview(model,pixels,{...options,...patch});} catch(cause) {
      if(!(cause instanceof Error)) throw cause;invalid=true;
    }
    assert(invalid,"Malformed captured whisker timeline was accepted");
  }
});
test("native main backing-port margins preserve offscreen roots and their required twitch samples", () => {
  const cases=[
    [-122,240,-127,240,true],[-123,240,-128,240,false],
    [762,240,767,240,true],[763,240,768,240,false],
    [320,-122,320,-127,true],[320,-123,320,-128,false],
    [320,602,320,607,true],[320,603,320,608,false],
  ];
  const ball={radius:6,color:"#ff0000",colorIndex:65,texture:-1,visible:true,
    fuzz:0,outline:-1,outlineColor:"#000000"};
  const model={baseBallCount:2,balls:[ball,{...ball,radius:1,whiskerTip:true}],
    lines:[],whiskers:[{start:0,end:1}],
    frames:cases.map(([x,y,tx,ty])=>[[x,y,0],[tx,ty,0]]),
    frameRadii:cases.map(()=>[6,1]),frameRotations:cases.map(()=>[[0,0,0],[0,0,0]])};
  const backing={left:-128,top:-128,right:768,bottom:608};
  const visible={left:0,top:0,right:640,bottom:480};
  const options={fur:paintLookup,nativeWhiskers:true,ballViewport:backing,whiskerViewport:backing,
    whiskerTwitchFrames:cases.map(row=>({counter:6,samples:[row[4]?12:null]}))};
  const preview=new BaseTexturePreview(model,new Map(),options);
  const withoutSamples={...options,whiskerTwitchFrames:cases.map(()=>({counter:6,samples:[null]}))};
  const missing=new BaseTexturePreview(model,new Map(),withoutSamples);
  const prematurelyCulled=new BaseTexturePreview(model,new Map(),
    {...withoutSamples,ballViewport:visible,whiskerViewport:visible});
  const ctx=new OffscreenCanvas(160,100).getContext("2d"),captures=[];
  let required=0;
  for(let frame=0;frame<cases.length;frame++) {
    const admitted=cases[frame][4];
    preview.draw(ctx,frame,true);
    captures.push(ctx.getImageData(0,0,160,100).data);
    assert(Boolean(preview.surfaces.get(0))===admitted &&
      preview.whiskerSurfaces.has(0)===admitted,"Backing-port edge changed root/child dispatch");
    if(admitted) assert(preview.whiskerSurfaces.get(0).image.width*preview.whiskerSurfaces.get(0).image.height===6,
      "Offscreen native whisker lost its inclusive endpoints");
    let message="";
    try {missing.draw(ctx,frame,true);} catch(error) {message=error.message;}
    assert(message===(admitted?`Missing native whisker random sample at frame ${frame}, connection 0.`:""),
      "Captured random input was requested on the wrong side of the backing-port boundary");
    if(admitted) required++;
    prematurelyCulled.draw(ctx,frame,true);
    assert(prematurelyCulled.surfaces.get(0)===null && prematurelyCulled.whiskerSurfaces.size===0,
      "Visible-window fixture no longer demonstrates premature native culling");
  }
  assert(required===4,"Backing-port fixture did not exercise all four exact edges");
  for(let frame=cases.length-1;frame>=0;frame--) {
    preview.draw(ctx,frame,true);
    assert(ctx.getImageData(0,0,160,100).data.every((value,index)=>value===captures[frame][index]),
      "Offscreen root/twitch replay depends on visitation order");
  }
});
test("body line viewport composes clamped coats after rejected endpoints and preserves replay", () => {
  const base=viewportBodyFixture(),model={...base,lines:base.lines.map(line=>({...line,textureBall:0}))};
  const pixels=new Map([["0:65",lineTextureFixture],["1:65",lineTextureFixture]]);
  const viewport={left:-5,top:-3,right:5,bottom:3};
  const options={fur:paintLookup,lineFur:new NativeLineFuzzLookup(()=>4),paintballs:true,eyelids:neutralEyes,
    ballViewport:viewport,lineViewport:viewport};
  const preview=new BaseTexturePreview(model,pixels,options),before=JSON.stringify(model);
  viewport.right=1000;
  const ctx=new OffscreenCanvas(160,100).getContext("2d"),read=()=>ctx.getImageData(0,0,160,100).data;
  preview.draw(ctx,0,true);const first=read(),surface=preview.lineSurfaces.get(0);
  assert(surface.image.width===10 && surface.image.height===6 && surface.offsetX===5 && surface.offsetY===-3 &&
    surface.placement.width===10 && preview.surfaces.get(0)===null && preview.surfaces.get(1)===null,
    "Body line viewport did not retain a clipped coat after endpoint rejection");
  preview.draw(ctx,0,true);
  assert(preview.lineSurfaces.get(0).image===surface.image,"Unchanged clamped line missed its cache");
  preview.draw(ctx,1,false);preview.draw(ctx,0,true);
  assert(read().every((v,i)=>v===first[i]) && JSON.stringify(model)===before,"Clamped line replay mutated pixels or geometry");
  const only={...options,ballViewport:null,eyelids:null,lineViewport:{left:-5,top:-3,right:5,bottom:3}};
  const lineOnly=new BaseTexturePreview(model,pixels,only);
  for(const action of [
    ()=>new BaseTexturePreview(model,pixels,{...only,lineFur:null}),
    ()=>new BaseTexturePreview(model,pixels,{...only,lineViewport:{left:0,top:0,right:0,bottom:0}}),
    ()=>new BaseTexturePreview({...model,motionFrames:model.frames.map(()=>({yaw:0,step:0}))},pixels,only),
    ()=>new BaseTexturePreview({...model,frameGlueBalls:model.frames.map(()=>null)},pixels,only),
    ()=>new BaseTexturePreview({...model,frames:model.frames.map(frame=>frame.map(([x,y,z])=>[x+.5,y,z]))},pixels,only),
    ()=>new BaseTexturePreview({...model,lines:model.lines.map(line=>({...line,fuzz:7}))},pixels,
      {...only,lineViewport:{left:0,top:0,right:7,bottom:10}}),
    ()=>lineOnly.draw(ctx,0,true,{angle:1}),
  ]) {
    let rejected=false;try {action();} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected,"Unsupported body line viewport configuration was accepted");
  }
  lineOnly.draw(ctx,0,true);
  assert(lineOnly.surfaces.get(0)!==null,"Line-only viewport unexpectedly rejected a ball");
  const point=new BaseTexturePreview(model,pixels,{...options,
    ballViewport:{left:0,top:0,right:1,bottom:1},lineViewport:{left:0,top:0,right:1,bottom:1}});
  let images=0,strokes=0;
  const draw=ctx.drawImage.bind(ctx),stroke=ctx.stroke.bind(ctx);
  ctx.drawImage=(...args)=>{images++;draw(...args);};
  ctx.stroke=(...args)=>{strokes++;stroke(...args);};
  point.draw(ctx,0,true);
  assert(point.lineSurfaces.has(0) && point.lineSurfaces.get(0)===null && images===0 && strokes===0,
    "Collapsed native line fell back to a Canvas connector");
});
test("body ball viewport skips rejected paint eyes and whiskers without dropping endpoint-owned lines", () => {
  const model=viewportBodyFixture(),before=JSON.stringify(model);
  const pixels=new Map([["0:65",lineTextureFixture],["1:65",lineTextureFixture]]);
  const options={fur:paintLookup,lineFur:new NativeLineFuzzLookup(()=>4),paintballs:true,eyelids:neutralEyes};
  const viewport={left:-16,top:-6,right:16,bottom:6};
  const baseline=new BaseTexturePreview(model,pixels,options);
  const preview=new BaseTexturePreview(model,pixels,{...options,ballViewport:viewport});
  viewport.left=-1000;
  const ctx=new OffscreenCanvas(160,100).getContext("2d"),read=()=>ctx.getImageData(0,0,160,100).data;
  let strokes=0,arcs=0,images=[];
  const stroke=ctx.stroke.bind(ctx),arc=ctx.arc.bind(ctx),draw=ctx.drawImage.bind(ctx);
  ctx.stroke=(...args)=>{strokes++;stroke(...args);};
  ctx.arc=(...args)=>{arcs++;arc(...args);};
  ctx.drawImage=(...args)=>{images.push(args[0]);draw(...args);};
  baseline.draw(ctx,0,true);const original=read();
  strokes=0;arcs=0;images=[];
  preview.draw(ctx,0,true);
  assert(read().every((v,i)=>v===original[i]) && strokes===1 && arcs===0 && preview.paintballStats.markings===1,
    "Exact-edge admission changed native materials or failed to exercise parent paint");
  preview.draw(ctx,0,true);const cached=preview.eyeImages.get(0).image;
  preview.draw(ctx,0,true);
  assert(preview.eyeImages.get(0).image===cached,"Unchanged viewport frame lost caching");
  strokes=0;arcs=0;images=[];
  preview.draw(ctx,1,true);
  assert(preview.surfaces.has(0) && preview.surfaces.get(0)===null && preview.eyeImages.get(0).image===null &&
    preview.paintballStats.markings===0 && preview.paintballs.frames[1][0]===null,
    "Rejected parent retained a fill, paint or iris/lid");
  assert(arcs===0 && strokes===0 && images.includes(preview.lineSurfaces.get(0).image),
    "Rejected parent fell back to Canvas, drew whiskers or suppressed an after-ball line");
  // The pen turns before the viewport check. A rejected draw skips only the sample here.
  const expected=baseline.traces.get(0).trace.map((step,i)=>i===1?{...step,placement:null}:step);
  assert(JSON.stringify(preview.traces.get(0).trace)===JSON.stringify(expected),
    "The rejected coat must turn without sampling and resume at the next visible frame");
  preview.draw(ctx,2,false);preview.draw(ctx,0,true);
  assert(read().every((v,i)=>v===original[i]) && JSON.stringify(model)===before,"Re-entry/replay changed pixels or geometry");
  const empty=new BaseTexturePreview(model,pixels,{...options,ballViewport:{left:0,top:0,right:0,bottom:0}});
  strokes=0;arcs=0;images=[];
  empty.draw(ctx,0,true);
  assert(strokes===0 && arcs===0 && images.length===1 && images[0]===empty.lineSurfaces.get(0).image &&
    empty.paintballStats.pixels===0,"Rejected endpoints stopped their connecting line or leaked child draws");
  const outsideIris={...model,frames:model.frames.map(frame=>frame.map((point,index)=>index===3?[30,0,0]:point))};
  const irisBaseline=new BaseTexturePreview(outsideIris,pixels,options);
  const irisPreview=new BaseTexturePreview(outsideIris,pixels,{...options,
    ballViewport:{left:-16,top:-6,right:16,bottom:6}});
  irisBaseline.draw(ctx,0,true);const irisPixels=read();
  irisPreview.draw(ctx,0,true);
  assert(!irisPreview.ballAdmission[0][3] && irisPreview.eyeImages.get(1).image!==null &&
    read().every((v,i)=>v===irisPixels[i]),"Parent-clipped iris acquired an independent viewport gate");
});
test("body ball viewport rejects unsupported geometry and cameras without weakening resource validation", () => {
  const model=viewportBodyFixture(),pixels=new Map([["0:65",lineTextureFixture],["1:65",lineTextureFixture]]);
  const options={fur:paintLookup,ballViewport:{left:-16,top:-6,right:16,bottom:6}};
  const preview=new BaseTexturePreview(model,pixels,options),ctx=new OffscreenCanvas(160,100).getContext("2d");
  const fractional={...model,frames:model.frames.map(frame=>frame.map(point=>[point[0]+.5,point[1],point[2]]))};
  for(const action of [
    ()=>new BaseTexturePreview(model,pixels,{...options,fur:null}),
    ()=>new BaseTexturePreview(fractional,pixels,options),
    ()=>new BaseTexturePreview({...model,motionFrames:model.frames.map(()=>({yaw:0,step:0}))},pixels,options),
    ()=>new BaseTexturePreview({...model,frameGlueBalls:model.frames.map(()=>null)},pixels,options),
    ()=>new BaseTexturePreview(model,pixels,{...options,ballViewport:{left:0,top:0,right:-1,bottom:0}}),
    ()=>preview.draw(ctx,0,true,{angle:1}),
    ()=>new BaseTexturePreview(model,new Map([["0:65",lineTextureFixture]]),{...options,paintballs:true,
      ballViewport:{left:0,top:0,right:0,bottom:0}}),
  ]) {
    let rejected=false;
    try {action();} catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected,"Invalid viewport inputs or missing material silently rendered");
  }
  preview.draw(ctx,0,true);
  assert(preview.surfaces.get(0)!==null,"Rejected camera draw prevented recovery");
});
test("native eye preview requests only parent coats and preserves fuzzy placement, cache and replay", () => {
  const eye={...nativeEyeFixture.eye,fuzz:3,colorIndex:65,texture:0,visible:true};
  const iris={...nativeEyeFixture.iris,colorIndex:65,texture:1,visible:true};
  const model={baseBallCount:4,balls:[eye,{...eye},iris,{...iris}],lines:[],
    frames:[[[-10,0,0],[10,0,0],[-10,0,0],[10,0,0]],[[-10,0,0],[10,0,0],[-9,1,0],[11,1,0]]],
    frameRadii:[[6,6,4,4],[6,6,4,4]],
    frameRotations:Array.from({length:2},()=>Array.from({length:4},()=>[0,0,0])),
    eyes:{left:{ball:0,iris:2,color:eye.color,irisColor:iris.color},
      right:{ball:1,iris:3,color:eye.color,irisColor:iris.color},lidColor:"#ff0000",material:0}};
  const before=JSON.stringify(model),pixels=new Map([["0:65",lineTextureFixture]]);
  assert(bodyTextureRequests(model).has("1:65") && !bodyTextureRequests(model,{eyePass:true}).has("1:65"),
    "Eye pass requested an unused iris coat or changed opt-out requests");
  const preview=new BaseTexturePreview(model,pixels,{fur:paintLookup,eyelids:neutralEyes});
  const ctx=new OffscreenCanvas(160,100).getContext("2d"), calls=[],draw=ctx.drawImage.bind(ctx);
  ctx.drawImage=(...args)=>{calls.push(args);draw(...args);};
  preview.draw(ctx,0,true);
  const first=preview.eyeImages.get(0), read=()=> {
    const image=preview.eyeImages.get(0).image;
    return image.getContext("2d").getImageData(0,0,image.width,image.height).data;
  },coat=read();
  assert(first.offsetX===-8 && first.offsetY===-6 && first.image.width===16 && first.image.height===12,
    "Fuzzy eye surface lost native padding or placement");
  const call=calls.find(args=>args[0]===first.image);
  assert(call && call[3]===12 && call[4]===9, "Renderer stretched fuzzy eye back into nominal radius");
  preview.draw(ctx,0,true);
  assert(preview.eyeImages.get(0).image===first.image,"Unchanged eye missed cache");
  preview.draw(ctx,0,false);
  assert(read().some((v,i)=>v!==coat[i]),"Eye cache retained parent coat on flat toggle");
  preview.draw(ctx,1,true);preview.draw(ctx,0,true);
  assert(read().every((v,i)=>v===coat[i]) && JSON.stringify(model)===before,"Eye replay changed pixels or source model");
  const legacy=new BaseTexturePreview(model,pixels,{eyelids:neutralEyes});
  legacy.draw(ctx,0,true);
  assert(legacy.eyeImages.get(0).offsetX===undefined && legacy.eyeImages.get(0).image.width===12,
    "Opt-out changed legacy eye raster placement");
});
test("eye-parent paint survives composition and replay while iris-parent marks skip native eye dispatch", () => {
  const eye={...nativeEyeFixture.eye,colorIndex:245,texture:-1,visible:true};
  const iris={...nativeEyeFixture.iris,colorIndex:244,texture:-1,visible:true};
  const model={baseBallCount:4,balls:[eye,{...eye},iris,{...iris}],lines:[],
    frames:[[[-10,0,0],[10,0,0],[-10,0,0],[10,0,0]],[[-10,0,0],[10,0,0],[-9,1,0],[11,1,0]]],
    frameRadii:[[6,6,4,4],[6,6,4,4]],
    frameRotations:Array.from({length:2},()=>Array.from({length:4},()=>[0,0,0])),
    eyes:{left:{ball:0,iris:2,color:eye.color,irisColor:iris.color},
      right:{ball:1,iris:3,color:eye.color,irisColor:iris.color},lidColor:"#ff0000",material:0},
    paintballs:[{...paintMaterial,ball:0,texture:1,color:"#ff00ff"}]};
  const before=JSON.stringify(model),pixels=new Map([["1:65",lineTextureFixture]]),ctx=new OffscreenCanvas(160,100).getContext("2d");
  const open={leftClosure:0,rightClosure:0,leftSlant:0,rightSlant:0};
  const preview=new BaseTexturePreview(model,pixels,{fur:paintLookup,paintballs:true,eyelids:open});
  const data = item => item.image.getContext("2d").getImageData(0,0,item.image.width,item.image.height).data;
  preview.draw(ctx,0,true);
  const coated=data(preview.eyeImages.get(0)), parent=preview.eyeBases.get(0).data.slice();
  assert(preview.paintballStats.markings===1,"Eye-parent paint was not drawn");
  assert(data(preview.surfaces.get(0)).every((v,i)=>v===parent[i]),"Iris or lid mutated cached painted parent");
  preview.draw(ctx,0,false);
  const flat=data(preview.eyeImages.get(0));
  assert(flat.some((v,i)=>v!==coated[i]),"Paint coat toggle failed on eye parent");
  let magenta=0;
  for(let at=0;at<flat.length;at+=4) if([...flat.slice(at,at+4)].join()==="255,0,255,255") magenta++;
  assert(magenta>0,"Eye rerasterization discarded prepared markings");
  preview.draw(ctx,1,true);preview.draw(ctx,0,true);
  assert(data(preview.eyeImages.get(0)).every((v,i)=>v===coated[i]),"Eye paint replay changed pixels");
  const closed=new BaseTexturePreview(model,pixels,{fur:paintLookup,paintballs:true,
    eyelids:{...open,leftClosure:100,rightClosure:100}});
  closed.draw(ctx,0,true);
  const shut=data(closed.eyeImages.get(0));
  for(let at=0;at<shut.length;at+=4) if(shut[at+3]) {
    assert([...shut.slice(at,at+4)].join()==="255,0,0,255","Paintball showed through closed eye");
  }
  const disabled=new BaseTexturePreview(model,new Map(),{fur:paintLookup,eyelids:open});
  disabled.draw(ctx,0,false);
  assert(data(disabled.eyeImages.get(0)).some((v,i)=>v!==flat[i]),"Opt-out retained eye paint");
  const hidden={...model,balls:model.balls.map((ball,i)=>i===0?{...ball,visible:false}:ball)};
  const hiddenPreview=new BaseTexturePreview(hidden,new Map(),{fur:paintLookup,paintballs:true,eyelids:open});
  hiddenPreview.draw(ctx,0,true);
  assert(hiddenPreview.eyeImages.get(0).image===null && hiddenPreview.paintballStats.markings===0,"Hidden eye drew paint or iris");
  const irisMark={...model.paintballs[0],ball:2,texture:99};
  const irisOnly={...model,paintballs:[irisMark]};
  assert(bodyTextureRequests(irisOnly,{paintballs:true,eyePass:true}).size===0 &&
    bodyTextureRequests(irisOnly,{paintballs:true}).has("99:65"),
    "Native iris dispatch requested an unused coat or changed standalone-ball inspection");
  const standalone=new BaseTexturePreview(irisOnly,new Map([["99:65",lineTextureFixture]]),{fur:paintLookup,paintballs:true});
  standalone.draw(ctx,0,true);
  assert(standalone.paintballs.byBall.get(2).join()==="0" && standalone.paintballs.sourceFrames[0].has(0),
    "Disabling the native eye pass stopped standalone iris-ball inspection");
  const ignored=new BaseTexturePreview(irisOnly,new Map(),{fur:paintLookup,paintballs:true,eyelids:open});
  ignored.draw(ctx,0,true);
  const unmarked=data(disabled.eyeImages.get(0));
  assert(data(ignored.eyeImages.get(0)).every((value,index)=>value===unmarked[index]) &&
    ignored.paintballStats.markings===0 && ignored.paintballStats.pixels===0 &&
    ignored.paintballs.byBall.size===0 && ignored.paintballs.frames.every(frame=>frame[0]===null),
    "Skipped iris paint changed eye pixels, statistics or persistent orientation history");
  const mixed=new BaseTexturePreview({...model,paintballs:[irisMark,model.paintballs[0],{...irisMark,ball:3}]},pixels,
    {fur:paintLookup,paintballs:true,eyelids:open});
  mixed.draw(ctx,0,true);
  assert(mixed.paintballs.byBall.get(0).join()==="1" && mixed.paintballs.frames.every(frame=>
    frame.length===3 && frame[0]===null && frame[2]===null) &&
    data(mixed.eyeImages.get(0)).every((value,index)=>value===coated[index]),
    "Iris filtering changed definition indices or overlaid the real eye-parent markings");
  mixed.draw(ctx,1,false);mixed.draw(ctx,0,true);
  assert(data(mixed.eyeImages.get(0)).every((value,index)=>value===coated[index]) && JSON.stringify(model)===before,
    "Mixed eye/iris paint replay or model immutability was lost");
});
test("native shaded eye dispatch ignores iris paint coats without dropping material rows or masking malformed input", () => {
  const source=depthOrderModel();
  source.balls=source.balls.map(ball=>({...ball,visible:true}));
  source.paintballs=[{...paintMaterial,ball:source.eyes.left.iris,texture:77},
    {...paintMaterial,ball:source.eyes.right.iris,texture:78}];
  const model=prepareNativeDepthOrder(prepareNativeShading(source,10)),before=JSON.stringify(model);
  assert(bodyTextureRequests(model,{paintballs:true,eyePass:true}).size===0,
    "Shaded iris paint requested a remapped texture");
  const preview=new BaseTexturePreview(model,new Map(),{fur:paintLookup,paintballs:true,eyelids:neutralEyes});
  const context=new OffscreenCanvas(160,120).getContext("2d");
  for(const frame of [0,1,2,0]) {
    preview.draw(context,frame,true);
    assert(preview.paintballStats.markings===0 && preview.paintballs.rowFrames[frame].length===2 &&
      preview.paintballs.sourceFrames[frame].size===0 && preview.paintballs.frames[frame].every(mark=>mark===null),
      "Shaded iris dispatch changed row alignment, requested sources or emitted pixels");
  }
  let rejected=false;
  try {
    new BaseTexturePreview({...source,paintballs:[{...source.paintballs[0],direction:[NaN,0,-1]}]},new Map(),
      {fur:paintLookup,paintballs:true,eyelids:neutralEyes});
  } catch(error) { rejected=error instanceof Error; }
  assert(rejected && JSON.stringify(model)===before,"Iris dispatch masked malformed input or mutated shaded material state");
});
test("paintball preview clips to a fuzzy highlight parent without shifting its smooth layers", () => {
  const model = { baseBallCount: 1, palette: Array(256).fill("#0000ff"),
    balls: [{ radius: 5, color: "#123456", colorIndex: 65, texture: -1, visible: true, fuzz: 4, outline: -3, outlineColor: null }],
    lines: [], frames: [[[0,0,0]]], frameRotations: [[[0,0,0]]], frameRadii: [[5]],
    paintballs: [{ ...paintMaterial, sizePercent: 60, outline: 1 }] };
  const preview = new BaseTexturePreview(model, new Map(), { fur: paintLookup, paintballs: true });
  preview.draw(new OffscreenCanvas(64,64).getContext("2d"), 0, true);
  const { image, offsetX, offsetY } = preview.surfaces.get(0);
  assert(offsetX === -7 && offsetY === -5 && image.width === 14 && image.height === 10, "Paint padding shifted the parent");
  const data = image.getContext("2d").getImageData(0, 4, image.width, 1).data;
  const pixel = x => data.slice((x - offsetX) * 4, (x - offsetX + 1) * 4).join();
  assert(pixel(-6) === "0,0,0,0" && pixel(-5) === "0,0,255,255", "Highlight layers inherited the paint fuzz");
  assert(pixel(-3) === "255,0,0,255" && pixel(-2) === "0,255,0,255", "Paint edge or fill missed its position");
});
test("paintball preview loads paint-only coats, composites reverse order and preserves toggles and replay", () => {
  const model = { baseBallCount: 1,
    balls: [{ radius: 3, color: "#123456", colorIndex: 65, texture: -1, visible: true, fuzz: 0, outline: -1, outlineColor: null }],
    lines: [], frames: [[[0,0,0]],[[0,0,0]]], frameRotations: [[[0,0,0]],[[0,64,0]]], frameRadii: [[3],[3]],
    paintballs: [{ ...paintMaterial, texture: 1 }, { ...paintMaterial, color: "#ff0000" }] };
  const before = JSON.stringify(model), pixels = new Map([["1:65",lineTextureFixture]]);
  assert(bodyTextureRequests(model).size === 0 && bodyTextureRequests(model,{paintballs:true}).has("1:65"),
    "Paint-only coat request was omitted or leaked into opt-out");
  let rejected = false;
  try { new BaseTexturePreview(model,new Map(),{fur:paintLookup,paintballs:true}); }
  catch (error) { rejected = error.message.includes("Missing required"); }
  assert(rejected, "Missing paint coat used a success-shaped flat fallback");
  rejected = false;
  try { new BaseTexturePreview(model,pixels,{paintballs:true}); } catch { rejected = true; }
  assert(rejected, "Paintballs did not require native parent surfaces");
  const preview = new BaseTexturePreview(model,pixels,{fur:paintLookup,paintballs:true});
  const ctx = new OffscreenCanvas(64,64).getContext("2d");
  const data = () => {
    const image = preview.surfaces.get(0).image;
    return image.getContext("2d").getImageData(0,0,image.width,image.height).data;
  };
  preview.draw(ctx,0,true);
  const coat = data(), image = preview.surfaces.get(0).image;
  assert(preview.paintballStats.markings === 2 && preview.paintballStats.pixels === 42, "Paint composition missed a source row");
  preview.draw(ctx,0,true);
  assert(preview.surfaces.get(0).image === image, "Unchanged paint frame missed the surface cache");
  preview.draw(ctx,0,false);
  const flat = data();
  assert(flat.some((value,i)=>value!==coat[i]), "Texture toggle kept coated paint pixels");
  for (let at=0;at<flat.length;at+=4) if(flat[at+3]) {
    assert([...flat.slice(at,at+4)].join() === "0,255,0,255", "Later definition overpainted the first row instead of reverse traversal");
  }
  preview.draw(ctx,1,true);
  preview.draw(ctx,0,true);
  assert(data().every((value,i)=>value===coat[i]) && JSON.stringify(model)===before, "Paint replay was stateful or mutated its model");
  preview.draw(ctx,0,true,{angle:180});
  assert(preview.paintballStats.markings === 0, "Rear camera retained front-pole paint");
  preview.draw(ctx,0,true);
  assert(data().every((value,i)=>value===coat[i]), "Camera replay retained stale surfaces or advanced paint offsets");
  new BaseTexturePreview(model,new Map(),{fur:paintLookup}).draw(ctx,0,true);
});
test("color snapshot material requests and painted pixels use resolved groups without losing original definitions", () => {
  const palette=Array.from({length:256},(_,i)=>`#${i.toString(16).padStart(6,"0")}`);
  const ball={radius:6,color:palette[65],colorIndex:65,texture:0,visible:true,fuzz:0,outline:-1,outlineColor:null};
  const model={baseBallCount:1,balls:[ball],lines:[],palette,frames:[[[0,0,0]],[[0,0,0]]],
    frameRotations:[[[0,0,0]],[[0,32,0]]],frameRadii:[[6],[6]],
    paintballs:[{...paintMaterial,sizePercent:50,colorIndex:65,color:palette[65],colorGroup:0,texture:1}]};
  const bytes=new Uint8Array(NATIVE_COLOR_STATE_BYTES),view=new DataView(bytes.buffer);
  view.setInt32(4,-1,true);bytes[8]=1;view.setInt32(0x244,75,true);
  for(let i=0;i<15;i++) view.setInt32(0x208+i*4,i===0?105:-1,true);
  const before=JSON.stringify(model),changed=applyNativeColorState(model,bytes);
  const requests=bodyTextureRequests(changed,{paintballs:true});
  assert(requests.has("0:75") && requests.has("1:105") && !requests.has("1:65"),"Snapshot coat requests retained source-definition colors");
  const pixels=new Map([["0:75",lineTextureFixture],["1:105",lineTextureFixture],["1:65",lineTextureFixture]]);
  const preview=new BaseTexturePreview(changed,pixels,{fur:paintLookup,paintballs:true});
  const ctx=new OffscreenCanvas(80,80).getContext("2d");
  preview.draw(ctx,0,false);
  const image=preview.surfaces.get(0).image,data=image.getContext("2d").getImageData(0,0,image.width,image.height).data;
  const colors=new Set();
  for(let at=0;at<data.length;at+=4) if(data[at+3]) colors.add([...data.slice(at,at+3)].join());
  assert(colors.has("0,0,75") && colors.has("0,0,105"),"Resolved body or paint colors did not reach pixels");
  assert(changed.paintballs[0].colorIndex===65 && preview.paintballs.rows[0].colorIndex===105,
    "Resolution overwrote original paint definition");
  bytes[8]=0;view.setInt32(0x208,-1,true);
  const restored=applyNativeColorState(changed,bytes);
  const reset=new BaseTexturePreview(restored,pixels,{fur:paintLookup,paintballs:true});
  reset.draw(ctx,0,false);
  assert(reset.paintballs.rows[0].colorIndex===65 && restored.balls[0].colorIndex===75,"Group fallback or inactive ball semantics changed");
  assert(JSON.stringify(model)===before,"Snapshot rendering mutated original breed model");
});
test("both whisker passes keep the definition's tip ink when the ball is painted and shaded", () => {
  const palette=Array.from({length:256},(_,i)=>"#"+i.toString(16).padStart(6,"0"));
  const ball={radius:6,color:palette[65],colorIndex:65,texture:-1,visible:true,fuzz:0,outline:-1,outlineColor:null};
  const model={baseBallCount:2,palette,balls:[ball,{...ball,whiskerTip:true}],attachments:{balls:[],lines:[]},
    lines:[],whiskers:[{start:0,end:1}],shading:{referenceBalls:[0,1]},
    frames:[[[0,0,-20],[30,0,20]]],frameRotations:[[[0,0,0],[0,0,0]]],frameRadii:[[6,6]]};
  const bytes=new Uint8Array(NATIVE_COLOR_STATE_BYTES),view=new DataView(bytes.buffer);
  bytes[8+1]=1;view.setInt32(0x244+4,75,true);
  const shaded=prepareNativeShading(applyNativeColorState(model,bytes),0);
  assert(shaded.balls[1].colorIndex===75 && shaded.nativeShading.frames[0].balls[1].colorIndex!==75,
    "The tip's ball must still take its paint and depth shade");
  for(const nativeWhiskers of [false,true]) {
    const preview=new BaseTexturePreview(shaded,new Map(),{fur:paintLookup,nativeWhiskers});
    const ctx=new OffscreenCanvas(120,80).getContext("2d");
    let stroke;
    ctx.stroke=()=>{stroke=ctx.strokeStyle;};
    try {
      preview.draw(ctx,0,true);
      if(nativeWhiskers) {
        const ink=preview.whiskerSurfaces.get(0).image.getContext("2d").getImageData(0,0,1,1).data;
        assert(ink.join()==="0,0,65,255","The pixel whisker changed color");
      } else assert(stroke===palette[65],"The Canvas whisker changed color");
    } finally {preview.dispose();}
  }
});
test("shaded body, line and paint coats use their frame remaps with exact flat toggles and replay", () => {
  const palette=Array.from({length:256},(_,i)=>`#${i.toString(16).padStart(6,"0")}`);
  const ball={radius:6,color:palette[65],colorIndex:65,texture:0,visible:true,fuzz:0,outline:-1,outlineColor:null};
  const model={baseBallCount:2,palette,balls:[{...ball},{...ball}],attachments:{balls:[],lines:[]},
    shading:{referenceBalls:[0,1]},frames:[[[0,0,-10],[24,0,10]],[[0,0,10],[24,0,-10]]],
    frameRotations:[[[0,0,0],[0,0,0]],[[0,32,0],[0,0,0]]],frameRadii:[[6,6],[6,6]],
    lines:[{start:0,end:1,color:palette[65],colorIndex:-1,textureBall:0,fuzz:0,
      leftColor:null,rightColor:null,startWidth:1,endWidth:1,extra:[-2]}],
    paintballs:[{...paintMaterial,sizePercent:50,colorIndex:105,color:palette[105],colorGroup:-1,texture:1}]};
  const before=JSON.stringify(model), shaded=prepareNativeShading(model,0);
  assert(shaded.nativeShading.frames[0].balls.map(ball=>ball.colorIndex).join()==="61,69" &&
    shaded.nativeShading.frames[1].balls.map(ball=>ball.colorIndex).join()==="69,61","Shading did not follow prepared depth history");
  const requests=bodyTextureRequests(shaded,{lineCoats:true,paintballs:true});
  assert([...requests.keys()].sort().join()==="0:61,0:65,0:69,1:101,1:109",
    `Shaded source request union differs: ${[...requests.keys()].sort().join()}`);
  const pixels=new Map([...requests].map(([key,{color}])=>{
    const data=new Uint8ClampedArray(16*16*4);
    for(let i=0;i<data.length;i+=4)data.set([color,20,40,255],i);
    return [key,{width:16,height:16,data}];
  }));
  const options={fur:paintLookup,lineFur:new NativeLineFuzzLookup(()=>4),paintballs:true};
  const preview=new BaseTexturePreview(shaded,pixels,options),ctx=new OffscreenCanvas(100,100).getContext("2d");
  const read=image=>image.getContext("2d").getImageData(0,0,image.width,image.height).data;
  preview.draw(ctx,0,true);
  const first=read(preview.surfaces.get(1).image),line=read(preview.lineSurfaces.get(0).image);
  assert(first.some((_,i)=>i%4===3 && first[i]) && line.some((_,i)=>i%4===3 && line[i]),"Expected shaded surfaces are empty");
  for(let at=0;at<first.length;at+=4)if(first[at+3])assert(first[at]===69,"Body sampled an unshaded or wrong-frame source");
  for(let at=0;at<line.length;at+=4)if(line[at+3])assert(line[at]===65,"Line sampled the body's shaded source rather than the endpoint average");
  assert(preview.paintballs.sourceFrames[0].get(0)===pixels.get("1:101") &&
    preview.paintballs.sourceFrames[1].get(0)===pixels.get("1:109"),"Paint source did not follow parent shading");
  const painted=read(preview.surfaces.get(0).image);
  assert(painted.some((value,i)=>i%4===0 && painted[i+3] && value===101),"Shaded paint coat did not reach pixels");
  preview.draw(ctx,0,false);
  const flat=read(preview.surfaces.get(1).image);
  for(let at=0;at<flat.length;at+=4)if(flat[at+3])assert(flat[at]===0 && flat[at+2]===69,"Flat mode lost body shading");
  preview.draw(ctx,1,true);
  assert(read(preview.surfaces.get(1).image).some((value,i)=>i%4===0 && value===61),"Second frame retained the first remap");
  preview.draw(ctx,0,true);
  assert(read(preview.surfaces.get(1).image).every((value,i)=>value===first[i]) &&
    read(preview.surfaces.get(0).image).every((value,i)=>value===painted[i]) && JSON.stringify(model)===before,
    "Shaded replay advanced offsets or mutated source geometry");
  const badDimensions=new Map(pixels);badDimensions.set("1:109",{width:8,height:8,data:new Uint8ClampedArray(8*8*4)});
  const missing=new Map(pixels);missing.delete("0:69");
  for(const action of [()=>new BaseTexturePreview(shaded,missing,options),()=>new BaseTexturePreview(shaded,badDimensions,options),
    ()=>new BaseTexturePreview(shaded,pixels,{fur:paintLookup}),()=>preview.draw(ctx,0,true,{angle:1}),
    ()=>prepareNativeShading(shaded,0),()=>prepareBodyModel(shaded),
    ()=>applyNativeColorState(shaded,new Uint8Array(NATIVE_COLOR_STATE_BYTES))]) {
    let rejected=false;try { action(); } catch { rejected=true; }
    assert(rejected,"Invalid shaded source, renderer or preparation order was accepted");
  }
});
function activityRenderFixture() {
  const ball={radius:4,color:"#123456",colorIndex:65,texture:-1,visible:true,omitted:false,fuzz:0,outline:-1,outlineColor:null};
  const added=[{...ball,addGroup:1,visible:false,texture:0},
    {...ball,addGroup:1,visible:false,omitted:true,texture:2},
    {...ball,addGroup:1,visible:false,whiskerTip:true}];
  return {baseBallCount:1,balls:[ball,...added],attachments:{balls:added,lines:[]},attachmentMode:"raw-parent-offsets",
    shading:{referenceBalls:[0,0]},frames:Array.from({length:5},()=>[[0,0,0],[20,0,0],[40,0,0],[60,0,0]]),
    frameRotations:[0,64,-64,32,0].map(angle=>[[0,0,0],[0,angle,0],[0,0,0],[0,0,0]]),
    frameRadii:Array.from({length:5},()=>[4,4,4,4]),
    lines:[{start:0,end:1,color:"#123456",colorIndex:-2,textureBall:1,fuzz:0,
      leftColor:null,rightColor:null,startWidth:1,endWidth:1,extra:[-2]}],
    whiskers:[{start:0,end:3}],paintballs:[{...paintMaterial,ball:1,texture:1}]};
}
const activityRenderFrames=[[100,100,100],[0,100,0],[-1,100,-1],[50,100,50],[0,100,0]];
test("prepared activity keeps omissions independent and controls bounds shade and coat requests", () => {
  const source=activityRenderFixture(),before=JSON.stringify(source);
  const frames=activityRenderFrames.map(row=>row.slice()),model=prepareNativeAddedActivity(source,frames);
  assert(model.balls[1].visible && !model.balls[2].visible,"Activation lost omission metadata");
  assert(bodyTextureRequests(model,{lineCoats:true,paintballs:true}).size===2 &&
    !bodyTextureRequests(model,{lineCoats:true,paintballs:true}).has("2:65"),"Omitted coat was requested");
  assert(nativeFrameBounds(model,0).computed.right===69 && nativeFrameBounds(model,1).computed.right===9,
    "Inactive geometry or omitted balls leaked into bounds");
  assert(nativeShadeFrame(model,2,0).addedActivity.join()==="-1,100,-1","Shade input inferred activity from group number");
  const never=prepareNativeAddedActivity(source,frames.map(()=>[0,100,0]));
  assert(bodyTextureRequests(never,{lineCoats:true,paintballs:true}).size===0,"Never-active coats were requested");
  frames[0][0]=0;
  assert(model.frameAddedActivity[0][0]===100 && JSON.stringify(source)===before,"Activity preparation aliases input state");
});
test("activity-gated surfaces lines paint and whiskers replay without advancing inactive texture state", () => {
  const model=prepareNativeAddedActivity(activityRenderFixture(),activityRenderFrames);
  const pixels=new Map([["0:65",lineTextureFixture],["1:65",lineTextureFixture]]);
  const options={fur:paintLookup,lineFur:new NativeLineFuzzLookup(()=>4),paintballs:true};
  const preview=new BaseTexturePreview(model,pixels,options);
  const context=new OffscreenCanvas(128,96).getContext("2d");
  const read=()=>context.getImageData(0,0,128,96).data;
  preview.draw(context,0,true);const first=read();
  assert(preview.surfaces.has(1) && !preview.surfaces.has(2) && preview.lineSurfaces.has(0),
    "Activated or omitted surfaces differ");
  for(const frame of [1,2,4]) {
    preview.draw(context,frame,true);
    assert(!preview.surfaces.has(1) && preview.lineSurfaces.size===0 && preview.paintballStats.markings===0,
      "Inactive positive-radius ball, connector or paint was drawn");
    assert(preview.traces.get(1).trace[frame].placement===null &&
      preview.paintballs.frames[frame][0]===null && preview.paintballs.sourceFrames[frame].size===0,
      "Inactive texture/paint state advanced");
  }
  const compact={...model,frames:[model.frames[0],model.frames[3]],frameRotations:[model.frameRotations[0],model.frameRotations[3]],
    frameRadii:[model.frameRadii[0],model.frameRadii[3]],frameAddedActivity:[activityRenderFrames[0],activityRenderFrames[3]]};
  const reference=new BaseTexturePreview(compact,pixels,options);
  assert(JSON.stringify(preview.traces.get(1).trace[3])===JSON.stringify(reference.traces.get(1).trace[1]) &&
    JSON.stringify(preview.paintballs.frames[3][0])===JSON.stringify(reference.paintballs.frames[1][0]),
    "Inactive rotations affected resumed body or paint sampling");
  preview.draw(context,3,true);const resumed=read();
  reference.draw(context,1,true);
  assert(read().every((value,index)=>value===resumed[index]),"Activity resume pixels differ from omitted-frame reference");
  preview.draw(context,0,false);preview.draw(context,0,true);
  assert(read().every((value,index)=>value===first[index]),"Activity replay or texture toggle mutated stored traces");
  const hidden={...model,frameAddedActivity:undefined,balls:model.balls.map((ball,index)=>({...ball,visible:index===0}))};
  const inactive=new BaseTexturePreview(hidden,new Map(),options);
  inactive.draw(context,1,true);const off=read();
  preview.draw(context,1,true);
  assert(read().every((value,index)=>value===off[index]),"Inactive whisker or geometry remained in output pixels");
});
test("prepared activity accepts first-frame inactivity and refuses malformed timelines or inferred ordering", () => {
  const source=activityRenderFixture();
  const frames=activityRenderFrames.map(row=>row.slice());frames[0]=[0,100,0];
  const model=prepareNativeAddedActivity(source,frames);
  const preview=new BaseTexturePreview(model,new Map([["0:65",lineTextureFixture],["1:65",lineTextureFixture]]),
    {fur:paintLookup,paintballs:true});
  assert(preview.traces.get(1).sources[0]===null && preview.traces.get(1).trace[0].placement===null,
    "First inactive frame required a body source or sampled");
  for(const bad of [[],Array(5),frames.map(()=>Array(3)),frames.map(()=>[0,0,.5]),frames.map(()=>[0,0,2147483648])]) {
    let rejected=false;try {prepareNativeAddedActivity(source,bad);} catch {rejected=true;}
    assert(rejected,"Malformed activity timeline accepted");
  }
  for(const run of [()=>prepareNativeAddedActivity({...source,balls:source.balls.map(({omitted,...ball})=>ball)},frames),
    ()=>prepareNativeAddedActivity({...source,frameRadii:undefined},frames),
    ()=>prepareNativeAddedActivity({...source,motionFrames:[]},frames),
    ()=>prepareNativeAddedActivity(model,frames),()=>prepareBodyModel(model),()=>prepareNativeDepthOrder(model),
    ()=>new BaseTexturePreview(model,new Map(),{fur:paintLookup,paintballs:true}),
    ()=>drawModel(new OffscreenCanvas(96,96).getContext("2d"),model,{time:0,angle:0,scale:1,x:0,y:0})]) {
    let rejected=false;try {run();} catch {rejected=true;}
    assert(rejected,"Unsupported activity preparation or implicit frame selection accepted");
  }
});
test("explicit draw order still filters inactive positive-radius slots before lines and whiskers", () => {
  const model=prepareNativeAddedActivity(activityRenderFixture(),activityRenderFrames);
  const context=new OffscreenCanvas(128,96).getContext("2d");
  const options={time:0,frame:1,angle:0,scale:1,x:64,y:64,centered:true};
  drawModel(context,model,options);
  const expected=context.getImageData(0,0,128,96).data;
  context.clearRect(0,0,128,96);
  drawModel(context,model,{...options,ballOrder:[3,2,1,0]});
  assert(context.getImageData(0,0,128,96).data.every((value,index)=>value===expected[index]),
    "Explicit order bypassed activity or omission filtering");
  const invisible={...model,balls:model.balls.map(ball=>({...ball,visible:false}))};
  let rejected=false;try {drawModel(context,invisible,options);} catch {rejected=true;}
  assert(rejected,"All-hidden activity silently generated invalid bounds");
});

function lineAllocationFixture() {
  const ball={radius:1,color:"#ff0000",colorIndex:244,texture:-1,visible:true,
    fuzz:0,outline:-1,outlineColor:"#000000"};
  const line={startWidth:1,endWidth:1,color:"#123456",leftColor:null,rightColor:null,extra:[-1]};
  return {baseBallCount:3,balls:Array.from({length:3},()=>({...ball})),
    lines:[{...line,start:0,end:1,fuzz:1},{...line,start:0,end:2,fuzz:2},
      {...line,start:1,end:2,fuzz:3,drawAfter:true}],
    frames:[[[30,0,20],[0,3,10],[20,8,0]]],
    frameRotations:[[[0,0,0],[0,0,0],[0,0,0]]],frameRadii:[[1,1,1]]};
}
test("native line allocation follows endpoint dispatch rather than definition order", () => {
  for(const [angle,order,count,next] of [[0,[1,0,2],27,18716],[90,[0,1,2],22,3902]]) {
    const source=lineAllocationFixture(),random=new NativeRandom(1),calls=[];
    let draws=0;
    const lookup=new NativeLineFuzzLookup(()=>{draws++;return random.next();});
    const offsets=lookup.offsets.bind(lookup);
    lookup.offsets=(height,fuzz)=>{calls.push([height,fuzz]);return offsets(height,fuzz);};
    const preview=new BaseTexturePreview(source,new Map(),{lineFur:lookup});
    const ctx=new OffscreenCanvas(128,128).getContext("2d"),painted=[];
    const drawImage=ctx.drawImage.bind(ctx);
    ctx.drawImage=(image,...args)=>{
      painted.push([...preview.lineSurfaces].find(([,surface])=>surface?.image===image)?.[0]);
      drawImage(image,...args);
    };
    preview.draw(ctx,0,false,{angle});
    assert(painted.join()===order.join(),"Fixture did not exercise the expected endpoint dispatch");
    assert(calls.map(([,fuzz])=>fuzz-1).join()===order.join(),
      `Line allocation order ${calls.map(([,fuzz])=>fuzz-1)} differs from draw order ${order}`);
    assert(draws===count && random.next()===next,"Endpoint-ordered line allocation left the shared CRT stream at the wrong checkpoint");
    const captured=ctx.getImageData(0,0,128,128).data;
    preview.draw(ctx,0,true,{angle});
    preview.draw(ctx,0,false,{angle});
    assert(draws===count && ctx.getImageData(0,0,128,128).data.every((value,index)=>value===captured[index]),
      "Texture toggling regenerated native fuzz or changed flat-line replay");
  }
});
test("native line allocation honors explicit depth and skips connections with no dispatching endpoints", () => {
  for(const rejectBalls of [false,true]) {
    const source=lineAllocationFixture(),ball=source.balls[0],line=source.lines[0];
    source.balls.push({...ball},{...ball},{...ball,whiskerTip:true});
    source.frames[0].push([30,40,20],[0,60,10],[0,120,0]);
    source.frameRadii[0].push(1,1,1);
    source.frameRotations[0].push([0,0,0],[0,0,0],[0,0,0]);
    source.baseBallCount=6;
    source.eyes={left:{ball:0,iris:3,color:ball.color,irisColor:"#000000"},
      right:{ball:1,iris:4,color:ball.color,irisColor:"#000000"},lidColor:ball.color,material:0};
    source.nativeDepthOrder={activeCount:6,frames:[[1,0,2,3,4,5]]};
    source.lines.push({...line,start:3,end:4,fuzz:7},
      {...line,start:0,end:3,fuzz:6,drawAfter:true},
      {...line,start:0,end:5,fuzz:5,drawAfter:true});
    const random=new NativeRandom(1),calls=[];let draws=0;
    const lookup=new NativeLineFuzzLookup(()=>{draws++;return random.next();});
    const offsets=lookup.offsets.bind(lookup);
    lookup.offsets=(height,fuzz)=>{calls.push(fuzz);return offsets(height,fuzz);};
    const preview=new BaseTexturePreview(source,new Map(),{fur:paintLookup,lineFur:lookup,eyelids:neutralEyes,
      ballViewport:rejectBalls?{left:0,top:0,right:0,bottom:0}:null});
    const ctx=new OffscreenCanvas(128,128).getContext("2d");
    preview.draw(ctx,0,false);
    assert(calls.join()==="1,2,3" && draws===22 && random.next()===3902,
      "Explicit ball order or skipped iris/tip ownership changed the line random stream");
    assert([0,1,2].every(index=>preview.lineSurfaces.get(index)?.image) &&
      [3,4,5].every(index=>preview.lineSurfaces.get(index)===null),
      "Unvisited connections allocated surfaces or suppressed dispatched connections");
    if(rejectBalls) assert([0,1,2].every(index=>preview.surfaces.get(index)===null),
      "Rejected-circle fixture did not exercise endpoint visits after parent rejection");
  }
});
test("native line previews cache by frame and camera, retain replay and respect zero-sized endpoints", () => {
  const source = { baseBallCount: 2,
    balls: [{ radius: 4, color: "#ff0000", colorIndex: 244, texture: -1, visible: true },
      { radius: 3, color: "#ff0000", colorIndex: 244, texture: -1, visible: true }],
    lines: [{ start: 0, end: 1, startWidth: 1, endWidth: 1, fuzz: 3, color: "#123456",
      leftColor: null, rightColor: null, extra: [-1] }],
    frames: [[[0,0,0],[16,7,0]],[[0,0,0],[16,7,0]]],
    frameRotations: [[[0,0,0],[0,0,0]],[[0,0,0],[0,0,0]]], frameRadii: [[4,3],[3,0]] };
  let draws = 0;
  const before = JSON.stringify(source), lookup = new NativeLineFuzzLookup(() => draws++ * 4);
  const preview = new BaseTexturePreview(source, new Map(), { lineFur: lookup });
  const ctx = new OffscreenCanvas(128,128).getContext("2d");
  preview.draw(ctx, 0, false);
  const first = ctx.getImageData(0,0,128,128).data, image = preview.lineSurfaces.get(0).image, samples = draws;
  preview.draw(ctx, 0, false, {viewScale:1});
  assert(preview.lineSurfaces.get(0).image === image && draws === samples, "Display scale changed native line preparation");
  preview.draw(ctx, 1, false);
  assert(preview.lineSurfaces.get(0) === null, "Zero-radius endpoint retained its line");
  preview.draw(ctx, 0, false, {angle:90});
  assert(preview.lineSurfaces.get(0).image.width !== image.width, "Camera angle did not invalidate line pixels");
  preview.draw(ctx, 0, false);
  assert(ctx.getImageData(0,0,128,128).data.every((value,i)=>value===first[i]) && JSON.stringify(source) === before,
    "Native line replay changed pixels or source data");
  let rejected = false;
  try { new BaseTexturePreview({ ...source, frameRadii: undefined }, new Map(), { lineFur: lookup }); }
  catch { rejected = true; }
  assert(rejected, "Line surfaces accepted prototype-only radii");
});
test("body texture requests include only visible eligible base balls and deduplicate", () => {
  const requests = bodyTextureRequests(baseBody);
  assert(requests.size === 1 && requests.has("0:65"), "Missing texture request");
  for (const change of [{ visible: false }, { radius: 0 }, { texture: -1 }, { colorIndex: 244 }]) {
    assert(bodyTextureRequests({ ...baseBody, balls: [{ ...baseBody.balls[0], ...change }] }).size === 0,
      "Ineligible ball requested a texture");
  }
});
test("line-only coats load independently of ball traces and invalidate texture toggles with exact replay", () => {
  const model = { baseBallCount: 2,
    balls: [{ radius: 4, color: "#123456", colorIndex: 65, texture: 0, visible: true, whiskerTip: true },
      { radius: 4, color: "#123456", colorIndex: 65, texture: -1, visible: true }],
    lines: [{ ...nativeLineFixture, start: 0, end: 1, textureBall: 0, fuzz: 3 }],
    frames: [[[0,0,0],[10,0,0]],[[0,0,0],[10,0,0]]],
    frameRotations: [[[0,64,0],[0,0,0]],[[0,-128,0],[0,0,0]]], frameRadii: [[4,4],[4,4]] };
  const before = JSON.stringify(model), pixels = new Map([["0:65", lineTextureFixture]]);
  assert(bodyTextureRequests(model).size === 0 && bodyTextureRequests(model, { lineCoats: true }).has("0:65"),
    "Line-only coat requests relied on ball-circle eligibility or changed legacy requests");
  let missing = false;
  try { new BaseTexturePreview(model, new Map(), { lineFur: new NativeLineFuzzLookup(() => 0) }); }
  catch (error) { missing = error.message.includes("Missing required body texture"); }
  assert(missing, "Missing inherited line source silently used a flat color");
  new BaseTexturePreview(model, new Map());
  let draws = 0;
  const preview = new BaseTexturePreview(model, pixels, { lineFur: new NativeLineFuzzLookup(() => draws++ * 4) });
  assert(preview.traces.size === 0 && preview.lineTextures.get(0) === lineTextureFixture, "Line source depended on rotated ball traces");
  const ctx = new OffscreenCanvas(64,64).getContext("2d");
  const imageData = () => {
    const image = preview.lineSurfaces.get(0).image;
    return image.getContext("2d").getImageData(0,0,image.width,image.height).data;
  };
  preview.draw(ctx, 0, true);
  const coated = imageData(), first = preview.lineSurfaces.get(0).image, samples = draws;
  preview.draw(ctx, 0, true, { viewScale: 1 });
  assert(preview.lineSurfaces.get(0).image === first, "Display scale invalidated the line coat");
  preview.draw(ctx, 0, false);
  assert(preview.lineSurfaces.get(0).placement === null && imageData().some((value, i) => value !== coated[i]),
    "Texture toggle reused a cached coated connector");
  preview.draw(ctx, 1, true);
  assert(imageData().every((value, i) => value === coated[i]), "Endpoint rotations moved the centered connector coat");
  preview.draw(ctx, 0, true);
  assert(imageData().every((value, i) => value === coated[i]) && draws === samples && JSON.stringify(model) === before,
    "Line coat replay changed source state, random draws or pixels");
});
test("native line coats select only explicit endpoint metadata and reject invalid owners", () => {
  const model = { baseBallCount: 2,
    balls: [{ ...baseBody.balls[0], texture: 0 }, { ...baseBody.balls[0], texture: 1 }],
    lines: [{ ...nativeLineFixture, start: 0, end: 1, color: baseBody.balls[0].color }],
    frames: [[[0,0,0],[10,0,0]]], frameRotations: [[[0,0,0],[0,0,0]]], frameRadii: [[4,4]] };
  const end = { width: 1, height: 1, data: new Uint8ClampedArray([210, 40, 70, 255]) };
  const pixels = new Map([["0:65", lineTextureFixture], ["1:65", end]]);
  const options = { lineFur: new NativeLineFuzzLookup(() => 0) };
  for (const owner of [undefined, null, 0, 1]) {
    const input = { ...model, lines: [{ ...model.lines[0], textureBall: owner }] };
    const preview = new BaseTexturePreview(input, pixels, options);
    assert(preview.lineTextures.get(0) === (owner === 0 ? lineTextureFixture : owner === 1 ? end : undefined),
      "Inherited endpoint selection was inferred from RGB or always selected the start ball");
  }
  for (const owner of [-1, 2, .5, "0", true]) {
    let rejected = false;
    try { new BaseTexturePreview({ ...model, lines: [{ ...model.lines[0], textureBall: owner }] }, pixels, options); }
    catch (error) { rejected = error.message.includes("line endpoints"); }
    assert(rejected, "Malformed inherited endpoint was accepted");
  }
});
test("body preview fails rather than rendering a partial missing coat", () => {
  let rejected = false;
  try { new BaseTexturePreview(baseBody, new Map()); } catch { rejected = true; }
  assert(rejected, "Missing body texture was silently skipped");
});
test("native body surfaces use original outlines and suppress only material texture sampling", () => {
  const lookup = new NativeFuzzLookup(() => 0);
  const model = { ...baseBody, balls: [{ ...baseBody.balls[0], fuzz: 0, outline: 5, outlineColor: "#0000ff" }],
    frameRadii: [[1], [16]] };
  const pixels = new Map([["0:65", textureFixture]]), before = JSON.stringify(model);
  const preview = new BaseTexturePreview(model, pixels, { fur: lookup });
  const trace = preview.traces.get(0).trace;
  assert(trace[0].placement === null && trace[1].placement !== null && trace[1].deltaX === 32,
    "Material sampling mask was not connected to body orientation");
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(ctx, 0, true);
  const image = preview.surfaces.get(0).image, data = image.getContext("2d").getImageData(0, 0, image.width, image.height).data;
  assert(data.some((value, i) => i % 4 === 3 && value === 255) &&
    data.every((value, i) => i % 4 > 1 || value === 0), "Opaque native outline did not use the imported outline color");
  assert(JSON.stringify(model) === before, "Native material preparation changed model metadata");
  for (const patch of [{ outline: -4 }, { outlineColor: null }, { outline: 1.5 }]) {
    let rejected = false;
    try { new BaseTexturePreview({ ...model, balls: [{ ...model.balls[0], ...patch }] }, pixels, { fur: lookup }); }
    catch { rejected = true; }
    assert(rejected, "Invalid outline metadata was deferred until a partial draw");
  }
});
test("body preview draws recolored pixels and leaves source model unchanged", () => {
  const before = JSON.stringify(baseBody);
  const texture = { width: 32, height: 32, data: new Uint8ClampedArray(32 * 32 * 4) };
  for (let i = 0; i < texture.data.length; i += 4) texture.data.set([20, 180, 70, 255], i);
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", texture]]));
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(ctx, 0);
  const pixel = ctx.getImageData(64, 71, 1, 1).data;
  assert(pixel[0] === 20 && pixel[1] === 180 && pixel[2] === 70, "Texture pixel was tinted by prototype gradient");
  assert(JSON.stringify(baseBody) === before, "Body preview mutated geometry");
});
test("body preview flat-color switch preserves previous renderer behavior exactly", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const a = new OffscreenCanvas(128, 128).getContext("2d");
  const b = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(a, 0, false);
  drawModel(b, { ...baseBody, frames: [baseBody.frames[0]] },
    { time: 0, angle: 0, scale: .75, x: 64, y: 83, centered: true });
  const pa = a.getImageData(0, 0, 128, 128).data;
  const pb = b.getImageData(0, 0, 128, 128).data;
  assert(pa.every((value, i) => value === pb[i]), "Flat comparison changed baseline pixels");
});
test("body display placement preserves defaults and native sampling scale", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(256, 256).getContext("2d");
  preview.draw(ctx, 0);
  const before = ctx.getImageData(0, 0, 256, 256).data;
  const image = preview.images.get(0);
  preview.draw(ctx, 0, true, { clear: true, x: 128, y: 211, angle: 0, viewScale: .75 });
  const after = ctx.getImageData(0, 0, 256, 256).data;
  assert(before.every((value, index) => value === after[index]), "Explicit defaults changed preview output");
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(0, 0, 256, 256);
  const bounds = preview.draw(ctx, 0, true, { clear: false, x: 80, y: 140, angle: 30, viewScale: 2 });
  assert(ctx.getImageData(0, 0, 1, 1).data.join() === "255,0,0,255", "Body draw erased the scene");
  assert(bounds.x === 80 && bounds.y === 140 && bounds.width === 64, "Display bounds ignored placement/zoom");
  assert(preview.images.get(0) === image && image.width === 24, "Display zoom changed native texture sampling");
});
test("body display rejects invalid placement without clearing the canvas", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(0, 0, 128, 128);
  for (const placement of [{ x: NaN }, { y: Infinity }, { angle: NaN },
    { viewScale: 0 }, { viewScale: -1 }, { viewScale: 4.01 }]) {
    let caught = false;
    try { preview.draw(ctx, 0, true, placement); } catch { caught = true; }
    assert(caught, "Invalid placement accepted");
    assert(ctx.getImageData(0, 0, 1, 1).data.join() === "255,0,0,255", "Rejected draw cleared the scene");
  }
});
test("body preview scrubbing is deterministic and changes original sampled pixels", () => {
  const preview = new BaseTexturePreview(baseBody, new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(128, 128).getContext("2d");
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 128, 128).data;
  const images = preview.images;
  preview.draw(ctx, 0);
  assert(preview.images === images, "Same frame rebuilt cached sampled images");
  preview.draw(ctx, 1);
  const second = ctx.getImageData(0, 0, 128, 128).data;
  assert(first.some((value, i) => value !== second[i]), "Raw frame rotation did not change sampled coat");
  preview.draw(ctx, 0);
  const again = ctx.getImageData(0, 0, 128, 128).data;
  assert(first.every((value, i) => value === again[i]), "Backward scrub lost orientation state");
});
test("discrete frame projection selects the exact pose without time rounding or interpolation", () => {
  const source = { ...model, frames: Array.from({ length: 256 }, (_, i) => [[i, i * 2, i * 3]]) };
  for (let frame = 0; frame < 256; frame++) {
    const point = projectModel(source, 123.456, 0, 1, frame)[0];
    near(point.x, frame);
    near(point.y, frame * 2);
    near(point.depth, frame * 3);
  }
});
test("body traces retain full yaw/glue history and frame-zero anchoring with changing radii", () => {
  const source = {
    ...glued,
    balls: glued.balls.map(ball => ({ ...ball, texture: -1, colorIndex: 244 })),
    frameRotations: glued.frames.map(frame => frame.map(() => [0, 0, 0])),
    frameRadii: [[5, 5, 5, 5], [9, 4, 5, 5], [7, 4, 5, 5]],
  };
  const before = JSON.stringify(source);
  const preview = new BaseTexturePreview(source, new Map());
  const a = new OffscreenCanvas(400, 320).getContext("2d");
  const b = new OffscreenCanvas(400, 320).getContext("2d");
  const arcs = [], arc = a.arc.bind(a);
  a.arc = (x, y, radius, ...args) => {
    const point = new DOMPoint(x, y).matrixTransform(a.getTransform());
    arcs.push({ x: point.x, y: point.y, radius });
    arc(x, y, radius, ...args);
  };
  for (const frame of [0, 1, 2, 1, 0]) {
    arcs.length = 0;
    const bounds = preview.draw(a, frame, false, { x: 200, y: 240, viewScale: 1 });
    b.clearRect(0, 0, 400, 320);
    const reference = drawModel(b, {
      ...source, balls: source.balls.map((ball, i) => ({ ...ball, radius: source.frameRadii[frame][i] })),
    }, { time: frame / 15, frame, angle: 0, scale: 1, x: 200, y: 240, centered: true });
    const pixels = a.getImageData(0, 0, 400, 320).data;
    const expected = b.getImageData(0, 0, 400, 320).data;
    assert(pixels.every((value, i) => value === expected[i]),
      "Body trace lost yaw, glue or the selected frame");
    near(bounds.x, reference.x);
    near(bounds.y, reference.y);
    if (frame < 2) {
      assert(arcs.some(point => Math.abs(point.x - 170) < 1e-6 && Math.abs(point.y - 235) < 1e-6 &&
        point.radius === source.frameRadii[frame][0]), "Glue anchor moved when its radius changed");
    }
  }
  assert(JSON.stringify(source) === before, "Trace playback mutated anatomy");
});
test("body preview rejects mismatched frames, attachments and unsupported sizes", () => {
  const invalid = [
    { ...baseBody, baseBallCount: 2 },
    { ...baseBody, frameRotations: [] },
    { ...baseBody, frameRotations: [[[0, 128, 0]], [[0, 0, 0]]] },
    { ...baseBody, lines: [{ start: 0, end: 1 }] },
    { ...baseBody, balls: [{ ...baseBody.balls[0], radius: 100 }] },
  ];
  for (const model of invalid) {
    let rejected = false;
    try { new BaseTexturePreview(model, new Map([["0:65", textureFixture]])); } catch { rejected = true; }
    assert(rejected, "Invalid body preview accepted");
  }
});

const attachmentBall = {
  radius: 8, visible: true, texture: 0, colorIndex: 65, color: "#ff0000",
  parent: 0, offset: [10, 0, 0], addGroup: 0,
};
const attachmentBody = {
  ...baseBody,
  frames: [[[100, 200, 300]], [[100, 200, 300]]],
  frameRotations: [[[0, 0, 0]], [[0, 64, 0]]],
  attachments: { balls: [attachmentBall], lines: [] },
};
function secondaryModel() {
  const rawFrames = [
    [[10, 20, 30], [20, 20, 30], [30, 20, 30]],
    [[0, 0, 0], [10, 0, 0], [20, 0, 0]],
    [[2, 4, 6], [14, 0, 0], [28, 0, 0]],
  ];
  return { ...baseBody, baseBallCount: 3,
    balls: Array.from({ length: 3 }, () => ({ ...baseBody.balls[0] })),
    rawFrames, frames: rawFrames.map(frame => frame.map(point => [...point])),
    frameRotations: [[[0, 64, 0], [0, 64, 0], [0, 0, 0]],
      [[0, 0, 0], [0, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0], [0, 0, 0]]],
    sizing: { baseSizes: [10, 10, 10], sizeOffsets: [0, 0, 0], drawSmallBalls: false,
      changes: [[{ ball: 0, delta: 2 }, { ball: 1, delta: 4 }, { ball: 2, delta: 2 }],
        [{ ball: 0, delta: 1 }, { ball: 1, delta: 1 }, { ball: 2, delta: 1 }],
        [{ ball: 0, delta: 5 }, { ball: 1, delta: 5 }, { ball: 2, delta: 3 }]] },
    frameComposition: { maxSizeBalls: [1, 2], tongue: null },
    moves: [], projections: [], attachments: { balls: [], lines: [] },
    headRotation: { pivot: 0, balls: [0, 1, 2] } };
}
const secondaryPair = { reference: 1, target: 2, unrotated: true };
const secondaryOptions = { sizes: true, moves: true, secondaryFrames: [[secondaryPair], [], []] };
test("secondary frames apply raw coordinate differences and native size merging before prepared geometry", () => {
  const source = secondaryModel(), before = JSON.stringify(source);
  const result = prepareBodyModel(source, secondaryOptions);
  assert(JSON.stringify(result.rawFrames[0]) === "[[12,24,36],[24,20,30],[38,20,30]]", "Wrong secondary delta sign");
  assert(JSON.stringify(result.sizing.changes[0]) ===
    '[{"ball":0,"delta":6},{"ball":1,"delta":4},{"ball":2,"delta":2}]', "Additive/max size paths differ");
  assert(result.frameRadii[0].join() === "8,7,6", "Composed sizes did not reach native radii");
  const geometry = nativeLookGeometry(result, 0, { left: 100, top: 100, right: 160, bottom: 150 });
  assert(geometry.frameOrigin.x === -1 && geometry.frameOrigin.y === 8, "Look geometry ignored composed bounds");
  assert(JSON.stringify(source) === before, "Composition mutated its source");
  assert(JSON.stringify(result.frameRotations) === JSON.stringify(source.frameRotations), "Secondary rotations were added");
  const off = prepareBodyModel(source, { sizes: true, moves: true });
  assert(JSON.stringify(off.rawFrames) === JSON.stringify(source.rawFrames), "Default preparation composed secondary frames");
});
test("secondary offsets use primary ball rotations and keep full signed-short differences until storage", () => {
  const source = secondaryModel();
  const options = { ...secondaryOptions, secondaryFrames: [[{ ...secondaryPair, unrotated: false }], [], []] };
  assert(JSON.stringify(prepareBodyModel(source, options).rawFrames[0]) ===
    "[[16,24,28],[20,20,26],[38,20,30]]", "Offset rotation used secondary angles or wrong axis order");
  source.rawFrames[0][0] = [0, 0, 0];
  source.rawFrames[1][0] = [-32768, 0, 0];
  source.rawFrames[2][0] = [32767, 0, 0];
  assert(prepareBodyModel(source, secondaryOptions).rawFrames[0][0].join() === "-1,0,0", "Delta was clamped before addition");
  assert(prepareBodyModel(source, options).rawFrames[0][0].join() === "0,0,1", "Wide rotated delta wrapped too early");
});
test("secondary tongue positioning blends about the original jaw and copies its rotation bytes", () => {
  const source = secondaryModel();
  source.frameComposition.tongue = { jaw: 0, first: 1, second: 2 };
  const result = prepareBodyModel(source, secondaryOptions);
  assert(JSON.stringify(result.rawFrames[0]) === "[[12,24,36],[22,20,30],[34,20,30]]",
    "Tongue blend used updated jaw or additive rather than weighted offsets");
  assert(result.frameRotations[0][2].join() === "0,64,0", "Tongue did not inherit the copied jaw record");
  const rotated = prepareBodyModel(source, { ...secondaryOptions,
    secondaryFrames: [[{ ...secondaryPair, unrotated: false }], [], []] });
  assert(JSON.stringify(rotated.rawFrames[0]) === "[[16,24,28],[15,20,23],[20,20,16]]",
    "Tongue candidate was not rotated in the jaw basis");
});
test("successive secondary pairs preserve native scratch-frame aliasing during tongue correction", () => {
  const source = secondaryModel();
  source.frameComposition.tongue = { jaw: 0, first: 1, second: 2 };
  const result = prepareBodyModel(source, { ...secondaryOptions,
    secondaryFrames: [[secondaryPair, secondaryPair], [], []] });
  assert(JSON.stringify(result.rawFrames[0]) === "[[14,28,42],[27,24,36],[42,24,36]]",
    "Later pair used an immutable prior-frame copy instead of the native scratch source");
  assert(result.sizing.changes[0][0].delta === 10 && result.secondaryFrameStats.applied === 2,
    "Later pair lost the preceding size records");
});
test("secondary tongue weights quantize the percentage before signed coordinate division", () => {
  const source = secondaryModel();
  source.frameComposition.tongue = { jaw: 0, first: 1, second: 2 };
  source.sizing.changes[2][1].delta = 3;
  for (const [targetX, expectedX] of [[16, 21], [4, 19]]) {
    source.rawFrames[2][1][0] = targetX;
    assert(prepareBodyModel(source, secondaryOptions).rawFrames[0][1][0] === expectedX,
      "Tongue blending skipped integer percent quantization or rounded negative division down");
  }
});
test("secondary tongue size deltas clamp before blending and zero sizes skip the jaw-copy path", () => {
  const source = secondaryModel();
  source.frameComposition.tongue = { jaw: 0, first: 1, second: 2 };
  source.sizing.changes[2] = [];
  const held = prepareBodyModel(source, secondaryOptions);
  assert(held.rawFrames[0][1].join() === "20,20,30" && held.sizing.changes[0][1].delta === 4,
    "Negative tongue contribution reduced the primary tongue");
  source.sizing.changes[0] = [];
  const skipped = prepareBodyModel(source, secondaryOptions);
  assert(skipped.rawFrames[0][1].join() === "24,20,30" && skipped.frameRotations[0][2].join() === "0,0,0",
    "Zero tongue sizes still copied or blended the jaw");
});
test("secondary size output accumulates duplicate rows and preserves a nonzero accumulator that wraps to zero", () => {
  const source = secondaryModel();
  source.sizing.changes = [[], [], [{ ball: 0, delta: 32767 }, { ball: 0, delta: 32767 }, { ball: 0, delta: 2 }]];
  const result = prepareBodyModel(source, secondaryOptions);
  assert(JSON.stringify(result.sizing.changes[0]) === '[{"ball":0,"delta":0}]', "Native short-zero record was discarded");
  source.sizing.changes = [[{ ball: 0, delta: -4 }, { ball: 1, delta: -4 }], [], []];
  assert(JSON.stringify(prepareBodyModel(source, secondaryOptions).sizing.changes[0]) === '[{"ball":0,"delta":-4}]',
    "Area-16 size maximum incorrectly added a negative primary change");
});
test("secondary equal-frame gates use native frame identity, and at most five pairs run in order", () => {
  const source = secondaryModel();
  source.frameIds = [100, 101, 101];
  const skipped = prepareBodyModel(source, secondaryOptions);
  assert(skipped.secondaryFrameStats.applied === 0 &&
    JSON.stringify(skipped.sizing.changes) === JSON.stringify(source.sizing.changes), "Equal frame IDs still composed");
  delete source.frameIds;
  const result = prepareBodyModel(source, { ...secondaryOptions,
    secondaryFrames: [Array(5).fill(secondaryPair), [], []] });
  assert(result.secondaryFrameStats.applied === 5 && result.rawFrames[0][0].join() === "20,40,60",
    "Five-slot composition did not retain all ordered differences");
});
test("secondary composition precedes rotated Move and rejects incomplete or ambiguous snapshots", () => {
  const source = secondaryModel();
  source.moves = [{ target: 1, reference: 0, offset: [4, 0, 0] }];
  const result = prepareBodyModel(source, secondaryOptions);
  assert(result.frames[0][1].join() === "24,20,26" && result.rawFrames[0][1].join() === "24,20,30",
    "Move was applied before composition or contaminated the raw frame");
  const badOptions = [
    { ...secondaryOptions, sizes: false }, { ...secondaryOptions, moves: false },
    { ...secondaryOptions, secondaryFrames: new Array(3) },
    { ...secondaryOptions, secondaryFrames: [[{ ...secondaryPair, target: 3 }], [], []] },
    { ...secondaryOptions, secondaryFrames: [[{ ...secondaryPair, unrotated: 1 }], [], []] },
    { ...secondaryOptions, secondaryFrames: [Array(6).fill(secondaryPair), [], []] },
  ];
  const badModels = [
    { ...source, frameComposition: null },
    { ...source, frameComposition: { maxSizeBalls: [1, 1], tongue: null } },
    { ...source, frameComposition: { maxSizeBalls: [], tongue: { jaw: 0, first: 0, second: 1 } } },
    { ...source, rawFrames: [new Array(3), ...source.rawFrames.slice(1)] },
    { ...source, frameRotations: [new Array(3), ...source.frameRotations.slice(1)] },
    { ...source, frameIds: [100, null, 102] },
    { ...source, sizing: { ...source.sizing, changes: [new Array(1), [], []] } },
  ];
  for (const call of [...badOptions.map(options => () => prepareBodyModel(source, options)),
    ...badModels.map(model => () => prepareBodyModel(model, secondaryOptions))]) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Invalid composition succeeded with partial geometry");
  }
});
function lookGeometryModel() {
  return { ...baseBody, baseBallCount: 3,
    balls: Array.from({ length: 3 }, () => ({ ...baseBody.balls[0] })),
    frames: [[[0, 0, 0], [-40, 0, 0], [10, 10, 0]]], frameRadii: [[2, 3, 1]],
    frameRotations: [[[0, 0, 0], [0, 0, 0], [0, 0, 0]]],
    headRotation: { pivot: 0, balls: [0, 1] }, attachments: { balls: [], lines: [] } };
}
const lookDrawRect = { left: 100, top: 100, right: 165, bottom: 120 };
function ballState(frame = 0) {
  const state = new Uint8Array(0x134), view = new DataView(state.buffer);
  view.setInt32(0, frame, true);
  view.setInt32(0xa0, -1, true);
  return state;
}
const cacheBounds = { left: -48, top: -8, right: 16, bottom: 16 };
function frameSelectionState(primaryId, slots = []) {
  const state = ballState(primaryId), view = new DataView(state.buffer);
  for (let slot = 0; slot < 5; slot++) {
    view.setInt32(0xb4 + slot * 4, slots[slot]?.[0] ?? -1, true);
    view.setInt32(0xc8 + slot * 4, slots[slot]?.[1] ?? -1, true);
    state[0xdc + slot] = slots[slot]?.[2] ?? 0;
  }
  return state;
}
const secondaryScriptSlot = (patch = {}) => ({
  referenceId: 100, actionId: 42, repeats: 1, cursor: 0, words: [200, 300], flag: 255, ...patch,
});
const secondarySelector = (cursor = 0) => ({ cursor, values: Array.from({ length: 150 }, (_, i) => i) });
function primaryScriptFixture(words) {
  const channels = nativeFudgerFixture().map(channel=>({...channel,fudgeMode:0}));
  channels[0].fudgeMode = channels[4].fudgeMode = 1;
  channels[3].fudgeMode = 2;
  const ballState = frameSelectionState(100);
  new DataView(ballState.buffer).setInt32(0x40,64,true);
  return { words,cursor:0,ballState,channels,scriptFrameCount:0,selector:secondarySelector(),
    slots:[secondaryScriptSlot({referenceId:-1,actionId:-1,repeats:0,cursor:0,words:[],flag:7})],
    look:{defaultDistanceDivisor:24,distanceDivisor:7,headMode:9,eyesOnly:true,
      tracked:trackedLookInput.tracked,lookAtUserPending:true} };
}
function primaryBlockFixture(words) {
  return {...primaryScriptFixture(words),blockState:{stack:[],previousResults:Array(10).fill(0)}};
}
function runPrimaryProgram(state, input = null, nextRandom = null) {
  const steps = [], frames = [];
  for(let call=0;call<100;call++) {
    const step = stepNativePrimaryCommands(state,input,nextRandom);
    steps.push(step);
    if(step.frameId !== null) frames.push(step.frameId);
    if(step.complete) return {state:step.state,steps,frames};
    state = step.state;
  }
  throw new Error("Test primary program did not finish within 100 calls");
}
function storedActionFixture(actions, patch = {}) {
  return {summary:{stateCount:20,startState:19,headerWords:[0,0],
    actions:actions.map(action=>({id:action.id,startState:action.startState,endState:action.endState,
      transitionEligible:action.transitionEligible??false,scriptCount:action.scriptVariants.length}))},
    actions,selector:secondarySelector(),plannedState:1,transitionSuppressed:false,...patch};
}
function storedAction(id, startState, endState, bodies, transitionEligible = false) {
  return {id,startState,endState,transitionEligible,
    metadata:[0xffff,0,Number(transitionEligible),3,0xffff,0],
    scriptVariants:bodies.map(body=>[0x40000000,...body,0x40000063])};
}
function primaryActionFixture(words, patch = {}) {
  const state=primaryScriptFixture(words);
  state.channels[0]={...state.channels[0],aimEnabled:true};
  return {...state,scriptFrameCount:50,actionState:{currentAction:-1,liveState:1,plannedState:9,callDepth:0,
    field1d8:0,flag3014:true,field304c:77,flag3388:false,flag3389:false,field32ec:0,
    alignmentPending:false,...patch}};
}
function primaryCallFixture(words, patch = {}) {
  return {...primaryActionFixture(words,{queueCapacity:6,transitionSuppressed:false,...patch}),callStack:[],
    blockState:{stack:[],previousResults:Array(10).fill(0)}};
}
function primaryDispatchFixture(words, patch = {}) {
  const state = primaryCallFixture(words, { field304c: -1, ...patch });
  state.geometry = { drawRect: { ...lookDrawRect }, references: { records: [], resource: 0 },
    reference: { ballState: new Uint8Array(state.ballState), references: { records: [], resource: 0 } },
    referenceSaved: false, referenceChanged: false };
  return state;
}
function primaryDispatchGeometry(patch = {}) {
  return { cache: new NativeFrameBoundsCache(), baseBallCount: 1, defaultGlueBall: 0, neckBall: 0,
    frameHeading: () => 0, computeGeometry: state => ({
      bounds: { left: 0, top: 0, right: 20, bottom: 20 }, points: [[state[0], 0, 0]],
    }), ...patch };
}
function postFudgerFixture() {
  const state = primaryDispatchFixture([]);
  new DataView(state.ballState.buffer).setInt32(0, 101, true);
  state.look.lookAtUserPending = false;
  return state;
}
function fudgerActorFixture() {
  const state = { ballState: ballState(100), channels: Array.from({ length: 59 }, () => steppingFudger({ target: 0 })),
    groups: { state: createNativeDepthOrderState(1, 1), geometry: { offsets: [], diameters: [], addedActivity: [] } } };
  const view = new DataView(state.ballState.buffer);
  view.setInt32(0x3c, 130, true); view.setInt32(0x14, 100, true);
  return { state, input: { field2d5c: 0, scales: { balls: 130, points: 100 }, groupDefinitions: [], headBalls: [] } };
}
function postGeometryMotionFixture(alignment = { active: false }) {
  return { ...fudgerActorFixture().state, positionalAlignment: alignment,
    geometry: { drawRect: { left: 100, top: 200, right: 130, bottom: 240 }, bodyAlignment: 64 } };
}
function sceneConstraintFixture() {
  const state = postGeometryMotionFixture();
  state.actionState = { field32ec: 0 };
  state.geometry.drawRect = { left: 20, top: 20, right: 40, bottom: 40 };
  return { state, input: { actorDrawRect: { left: 100, top: 100, right: 120, bottom: 120 },
    scene: { bounds: { left: 0, top: 0, right: 200, bottom: 200 }, groundEligible: false } } };
}
test("native primary cues OR unsigned bits and reset at each call including command-only tails", () => {
  const state = primaryScriptFixture([0x40000009,19,0x40000009,19,101,102,0x40000009,27]);
  state.cueMask = 0xffffffff;
  const before = JSON.stringify(state), first = stepNativePrimaryCommands(state);
  const second = stepNativePrimaryCommands(first.state), tail = stepNativePrimaryCommands(second.state);
  const exhausted = stepNativePrimaryCommands(tail.state);
  assert(first.state.cueMask === 1 << 19 && first.events.filter(event => event.kind === "cue").length === 2 &&
    second.state.cueMask === 0 && tail.frameId === null && tail.state.cueMask === 1 << 27 &&
    exhausted.state.cueMask === 0 && JSON.stringify(state) === before, "Cue OR, invocation reset or completion signaling differs");
});
test("native cue operands use the x86 low-five-bit shift count and runtime random reader", () => {
  const words = [0x40000009,-1,0x40000009,32,0x40000009,0x4000002f,19,19,101];
  const prepared = prepareNativePrimaryProgram(words);
  assert(prepared.words.join() === words.join(), "Cue operand was resolved during preparation");
  let draws = 0;
  const result = stepNativePrimaryCommands(primaryScriptFixture(prepared.words), null, () => { draws++; return 0; });
  assert(draws === 1 && result.state.cueMask === (0x80000001 | (1 << 19)) >>> 0 &&
    result.events.filter(event => event.kind === "cue").map(event => event.code).join() === "-1,32,19",
    "Native cue operands were range-clamped, signed or sampled more than once");
});
test("skipped cue commands do not evaluate random operands or set bits", () => {
  const state = primaryBlockFixture([0x40000055,0,0x40000009,0x4000002f,19,22,0x40000011,101]);
  const result = stepNativePrimaryCommands(state, null, () => { throw new Error("Skipped cue drew random data"); });
  assert(result.state.cueMask === 0 && !result.events.some(event => event.kind === "cue"), "Skipped cue ran its effect");
});
test("native cue masks survive alignment frames consumed inside the same dispatcher call", () => {
  const state = primaryDispatchFixture([0x40000009,19,101,0x40000009,20,102], { alignmentPending: true });
  const result = stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry() });
  assert(result.frameId === 102 && result.state.cueMask === ((1 << 19) | (1 << 20)) &&
    result.events.filter(event => event.kind === "alignment-frame").length === 1,
    "Intermediate alignment consumption reset cues or yielded them as a separate call");
});
test("native cue masks persist through ordinary child calls and returns within one invocation", () => {
  const inventory = storedActionFixture([storedAction(42, 1, 1, [[0x40000009,20]])]);
  const state = primaryCallFixture([0x40000009,19,0x40000027,42,1,0x40000009,21,101]);
  const result = stepNativePrimaryCommands(state, { actionBoundary: { ...inventory, partner: null } });
  assert(result.frameId === 101 && result.state.cueMask === ((1 << 19) | (1 << 20) | (1 << 21)) &&
    result.state.callStack.length === 0, "Child cue mask replaced or reset its parent's same-call signals");
});
function postPublicationTailFixture(words) {
  const state = primaryActionFixture(words);
  state.actorGeometry = actorGeometryFixture().state.actorGeometry;
  state.channels = Array.from({ length: 59 }, () => steppingFudger({ value: 20, alignment: { pending: false } }));
  state.positionalAlignment = { active: false, setupPending: false, key: -12 };
  state.deferredAlignment = false;
  return state;
}
test("completed primary queues rebuild an unexecuted alignScripts tail after publication", () => {
  const state = postPublicationTailFixture([0x40000009, 19, 101]);
  const primary = stepNativePrimaryCommands(state);
  const published = setNativeActorDrawRect(primary.state, { left: 50, top: 60, right: 70, bottom: 80 }, { owner: null });
  const result = stepNativePostPublicationTail(published.state), next = stepNativePrimaryCommands(result.state);
  assert(primary.complete && result.state.words.join() === String(0x40000003) && result.state.cursor === 0 &&
    !result.state.actionState.alignmentPending && result.state.cueMask === 1 << 19 &&
    result.state.scriptFrameCount === primary.state.scriptFrameCount &&
    result.state.actorGeometry === published.state.actorGeometry, "Completion tail ran immediately or changed publication/cue/counter state");
  assert(next.complete && next.frameId === null && next.state.actionState.alignmentPending && next.state.cueMask === 0,
    "Rebuilt alignment marker did not execute on the next primary invocation");
});
test("incomplete queues are not compacted and completion preserves parent and block state", () => {
  const state = postPublicationTailFixture([101, 102]); state.cursor = 1;
  const skipped = stepNativePostPublicationTail(state);
  assert(skipped.state === state && skipped.events.length === 0, "Incomplete queue was compacted or replaced");
  state.cursor = 2; state.callStack = [{ words: [201], cursor: 0 }];
  state.blockState = { stack: [], previousResults: Array(10).fill(7) };
  const result = stepNativePostPublicationTail(state);
  assert(result.state.callStack === state.callStack && result.state.blockState === state.blockState &&
    result.state.selector === state.selector && result.state.channels === state.channels,
    "Tail rebuilding reset parent queues, block results, selector or controllers");
});
test("channel setup and go defer initialization until after the current frame's controller update and publication", () => {
  const state = postPublicationTailFixture([0x40000007, 17, 10, 0x40000005, 101, 102, 103, 0x40000006]);
  const before = JSON.stringify(state), primary = stepNativePrimaryCommands(state);
  assert(primary.frameId === 101 && primary.state.deferredAlignment &&
    !primary.state.positionalAlignment.setupPending && primary.state.channels[17].mode === "idle" &&
    primary.state.channels[17].alignment.pending, "Setup/go initialized a controller before the current frame");
  const channels = [...primary.state.channels];
  channels[17] = stepNativeFudger(channels[17], 30).state;
  const published = setNativeActorDrawRect({ ...primary.state, channels }, state.actorGeometry.drawRect, { owner: null });
  const tail = stepNativePostPublicationTail(published.state);
  const first = stepNativeFudger(tail.state.channels[17], 30), second = stepNativeFudger(first.state, first.value);
  assert(tail.events[0].steps === 2 && tail.events[1].channels.join() === "17" &&
    tail.state.channels[17].alignment.increment === 10 && !tail.state.deferredAlignment &&
    tail.state.cursor === primary.state.cursor && first.value === 40 && second.value === 50 &&
    second.state.mode === "idle" && JSON.stringify(state) === before, "Deferred scan, authoritative input or alignment stepping differs");
});
test("deferred alignment scans lexically, samples random frames only and restores its cursor", () => {
  const state = postPublicationTailFixture([0x40000055, 0, 201, 0x40000011,
    0x4000002f, 202, 203, 0x40000009, 0x4000002f, 19, 20, 204, 0x40000006, 0x4000002f, 300, 301]);
  state.deferredAlignment = true;
  state.channels[3].alignment = { pending: true, target: 5 };
  state.positionalAlignment = { ...state.positionalAlignment, active: true, accumulated: [1, 2] };
  const before = JSON.stringify(state);
  let draws = 0;
  const result = stepNativePostPublicationTail(state, () => { draws++; return 0; });
  assert(draws === 1 && result.events[0].steps === 3 && result.state.cursor === 0 && result.state.words === state.words &&
    result.state.positionalAlignment === state.positionalAlignment && JSON.stringify(state) === before,
    "Scan executed control flow, sampled operands, continued past a marker or changed positional alignment");
  const repeated = stepNativePostPublicationTail(result.state, () => { throw new Error("Replayed alignment scan"); });
  assert(repeated.state === result.state && repeated.events.length === 0, "Deferred initialization replayed without another go");
});
test("deferred alignment stops at action boundaries and leaves requests pending when no frames remain", () => {
  for (const boundary of [[0x40000006], [0x40000001], [0x40000002, 42]]) {
    const state = postPublicationTailFixture([...boundary, 0x4000002f, 301, 302]);
    state.deferredAlignment = true;
    state.channels = null; delete state.positionalAlignment;
    const result = stepNativePostPublicationTail(state, () => { throw new Error("Sampled beyond the boundary"); });
    assert(result.events[0].steps === 0 && !result.state.deferredAlignment && result.state.channels === null,
      "Zero-frame scan touched unused controller/positional state");
  }
  const state = postPublicationTailFixture([101]); state.cursor = 1; state.deferredAlignment = true;
  state.channels[0].alignment = { pending: true, target: 7 };
  const result = stepNativePostPublicationTail(state);
  assert(result.events.map(event => event.kind).join() === "completion-tail,alignment-scan" &&
    result.events[1].cursor === 0 && result.events[1].steps === 0 && result.state.channels[0].alignment.pending,
    "Completion rebuilding occurred after initialization or a zero-frame scan consumed pending targets");
});
test("alignment go is gated by setup while stop is only a scan marker and the deferred flag resets per invocation", () => {
  const state = postPublicationTailFixture([0x40000005, 0x40000006, 101, 102]);
  state.deferredAlignment = true; state.positionalAlignment.active = true;
  const first = stepNativePrimaryCommands(state), second = stepNativePrimaryCommands({ ...first.state, deferredAlignment: true });
  assert(!first.state.deferredAlignment && !second.state.deferredAlignment && first.state.positionalAlignment.active &&
    first.state.positionalAlignment === state.positionalAlignment, "Inactive go or stop changed positional motion or replayed deferral");
});
test("multiple channel setups accumulate requests and later setup does not cancel an already deferred go", () => {
  const state = postPublicationTailFixture([0x40000007, 59, 600, 0x40000005,
    0x40000007, 0x4000002f, 3, 3, 0x4000002f, 70, 70, 101, 102]);
  let draws = 0;
  const result = stepNativePrimaryCommands(state, null, () => { draws++; return 0; });
  assert(draws === 2 && result.state.deferredAlignment && result.state.positionalAlignment.setupPending &&
    [3, 6, 7].every(index => result.state.channels[index].alignment.pending) &&
    result.state.channels[6].alignment.target === 600 && result.state.channels[3].alignment.target === 70,
    "Later setup cleared deferral, lost pending channels or normalized targets");
});
test("skipped alignment commands do not require setup state or consume random operands", () => {
  const state = primaryBlockFixture([0x40000055, 0, 0x40000007, 0x4000002f, 0, 58,
    0x4000002f, 0, 100, 0x40000005, 0x40000011, 101]);
  const result = stepNativePrimaryCommands(state, null, () => { throw new Error("Skipped alignment sampled randomness"); });
  assert(!result.state.deferredAlignment && result.state.positionalAlignment === undefined, "Skipped alignment changed state");
});
test("deferred initialization rejects incomplete channels and missing positional prediction inputs without fallback", () => {
  for (const prepare of [
    state => { delete state.actorGeometry; },
    state => { delete state.deferredAlignment; },
    state => { state.channels = Array(59); },
    state => { delete state.channels[0].alignment; },
    state => { state.positionalAlignment.key = -11; },
  ]) {
    const state = postPublicationTailFixture([101]); state.deferredAlignment = true; prepare(state);
    const before = JSON.stringify(state);
    let error;
    try { stepNativePostPublicationTail(state); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify(state) === before, "Unsupported deferred work silently succeeded or mutated state");
  }
  for (const words of [[0x40000062]]) {
    let error;
    try { prepareNativePrimaryProgram(words); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Throw command was accepted without its implementation");
  }
});
function positionalPredictionFixture(words = [102, 103, 0x40000006]) {
  const state = primaryDispatchFixture(words);
  state.look = null; state.slots = []; state.swing = null;
  state.channels = Array.from({ length: 59 }, () => steppingFudger({ target: 0, alignment: { pending: false } }));
  state.groups = fudgerActorFixture().state.groups;
  state.actorGeometry = { ...actorGeometryFixture().state.actorGeometry,
    drawRect: { left: 100, top: 200, right: 130, bottom: 240 },
    auxiliaryRect: { left: 1, top: 2, right: 3, bottom: 4 },
    field3665: false, field137: false, field13c: false, field3bcc: false };
  state.geometry.drawRect = { ...state.actorGeometry.drawRect };
  const view = new DataView(state.ballState.buffer);
  view.setInt32(0, 101, true); view.setInt32(0xa0, -1, true);
  view.setInt32(0x3c, 130, true); view.setInt32(0x14, 100, true);
  state.geometry.reference.ballState = new Uint8Array(state.ballState);
  state.positionalAlignment = { active: false, setupPending: false, key: -11, target: { x: 120, y: 230 } };
  state.deferredAlignment = true;
  const geometry = primaryDispatchGeometry({ baseBallCount: 2,
    computeGeometry: state => ({ bounds: { left: 0, top: 0, right: 30, bottom: 40 },
      points: [[new DataView(state.buffer).getInt32(0, true) - 100, 4, 0], [5, 6, 0]] }) });
  return { state, input: { geometry, fudgers: fudgerActorFixture().input, glueBall: -1,
    sceneConstraints: { scene: null }, contacts: { contactPredicate64: true }, publication: { owner: null } } };
}
function swingPrimaryUpdateFixture(words = [102, 103, 0x40000006]) {
  const fixture = positionalPredictionFixture(words);
  fixture.state.deferredAlignment = false;
  fixture.state.swing = { target: { holdPoint: { x: 30, y: -11 } },
    alternateX: false, alternateY: true, growLength: true, length: 7, damping: .1 };
  fixture.input.swing = { verticalDivisor: 2 };
  return fixture;
}
test("swing samples the target hold point and grows length from actual height without changing pose until easing", () => {
  const { state, input } = swingPrimaryUpdateFixture(), before = JSON.stringify(state);
  state.geometry.drawRect = { left: 0, top: 0, right: 300, bottom: 900 };
  const result = stepNativeSwing(state, input.swing);
  assert(result.state.swing.length === 20 && result.state.channels[1].target === -30 &&
    result.state.channels[2].target === 5 && result.state.channels[1].mode === "swing" &&
    result.state.channels[2].mode === "swing-alt" && result.state.ballState === state.ballState &&
    result.state.channels[0] === state.channels[0] && result.state.channels[1].value === state.channels[1].value,
    "Swing used the working rectangle, rounded signed division, wrong channels or advanced the pose");
  state.geometry.drawRect = JSON.parse(before).geometry.drawRect;
  assert(JSON.stringify(state) === before, "Swing modified its caller's state");
});
test("swing null gates do not read unused inputs and active setup retains signed height and negation semantics", () => {
  const absent = { swing: null }, noTarget = { swing: { target: null } };
  assert(stepNativeSwing(absent).state === absent && stepNativeSwing(noTarget).state === noTarget,
    "Absent target required unused controller or geometry inputs");
  const { state, input } = swingPrimaryUpdateFixture();
  state.actorGeometry.drawRect.bottom = 241;
  state.swing.target.holdPoint = { x: -0x80000000, y: -11 };
  state.swing.length = 21;
  const first = stepNativeSwing(state, input.swing);
  assert(first.state.swing.length === 21 && first.state.channels[1].target === -0x80000000 &&
    first.state.channels[2].target === 5, "Swing length shrank or x86 negation/division semantics changed");
  const negative = stepNativeSwing({ ...state, swing: { ...state.swing, length: -9 },
    actorGeometry: { ...state.actorGeometry, drawRect: { left: 0, right: 0, top: 0, bottom: -5 } } }, input.swing);
  assert(negative.state.swing.length === -2 && negative.state.channels[1].swing.length === 5,
    "Actor length and separately floored controller length were conflated");
});
test("full updates configure swing after tracked look and before secondary frames and Fudgers", () => {
  const { state, input } = swingPrimaryUpdateFixture();
  state.look = { tracked: null, lookAtUserPending: false };
  state.slots = [secondaryScriptSlot({ words: [201, 202] })];
  new DataView(state.ballState.buffer).setInt32(0x48, 64, true);
  new DataView(state.ballState.buffer).setInt32(0x44, -64, true);
  const result = stepNativePrimaryUpdate(state, input), kinds = result.events.map(event => event.kind);
  const view = new DataView(result.state.ballState.buffer);
  assert(kinds.indexOf("tracked-look") < kinds.indexOf("swing-targets") &&
    kinds.indexOf("swing-targets") < kinds.indexOf("secondary-frame") &&
    kinds.indexOf("secondary-frame") < kinds.indexOf("fudger") &&
    view.getInt32(0x48, true) === 54 && view.getInt32(0x44, true) === -54 &&
    result.state.channels[1].swing.velocity === -.5 && result.state.channels[2].swing.velocity === .5,
    "Swing setup ran in the wrong phase or pitch/roll did not use their native controller outputs");
  const next = stepNativePrimaryUpdate(result.state, input);
  assert(next.state.channels[1].swing.velocity !== -.5 && next.state.channels[1].swing.velocity !== 0 &&
    next.state.swing.length === 20, "Repeated setup reset same-mode angular momentum or shrank the actor length");
});
test("swing length follows previously published geometry rather than the upcoming frame bounds", () => {
  const { state, input } = swingPrimaryUpdateFixture([102, 103, 104, 105]);
  input.geometry.computeGeometry = ballState => {
    const frame = new DataView(ballState.buffer).getInt32(0, true);
    return { bounds: { left: 0, top: 0, right: 30, bottom: frame === 102 ? 81 : 10 },
      points: [[0, 0, 0], [5, 6, 0]] };
  };
  const first = stepNativePrimaryUpdate(state, input);
  const second = stepNativePrimaryUpdate(first.state, input);
  const third = stepNativePrimaryUpdate(second.state, input);
  const height = result => result.state.actorGeometry.drawRect.bottom - result.state.actorGeometry.drawRect.top;
  assert(height(first) === 81 && height(second) === 10 &&
    [first, second, third].map(result => result.state.swing.length).join() === "20,40,40",
    "Swing used upcoming geometry, rounded odd heights upward or shrank after rectangle publication");
  assert([first, second, third].every(result => [1, 2].every(channel =>
    result.state.channels[channel].swing.length === result.state.swing.length)),
    "Published height feedback did not reach both swing controllers");
});
test("failed swing setup and interrupted easing leave actor snapshots reusable", () => {
  const { state, input } = swingPrimaryUpdateFixture();
  state.channels[2] = { ...state.channels[2], mode: "swing-alt" };
  let before = JSON.stringify(state), error;
  try { stepNativeSwing(state, input.swing); } catch (caught) { error = caught; }
  assert(error instanceof Error && /angular velocity/.test(error.message) && JSON.stringify(state) === before,
    "Failure setting the second swing controller published the first controller or grown length");
  state.channels[2] = { ...state.channels[2], mode: "idle" };
  new DataView(state.ballState.buffer).setInt32(0x48, 64, true);
  before = JSON.stringify(state);
  const failure = new Error("Interrupted after swing pitch"), expected = stepNativePrimaryUpdate(state, input);
  let calls = 0;
  try {
    stepNativePrimaryUpdate(state, { ...input, work: () => { if (++calls === 3) throw failure; } });
  } catch (caught) { error = caught; }
  assert(error === failure && calls === 3 && JSON.stringify(state) === before,
    "Interrupted swing easing swallowed the failure or retained partial actor/controller changes");
  const retried = stepNativePrimaryUpdate(state, input);
  assert(JSON.stringify(retried.state) === JSON.stringify(expected.state),
    "Retry after interrupted swing changed the resulting actor snapshot");
});
test("swing prediction restores grown length, target reference and both controller histories", () => {
  const { state, input } = swingPrimaryUpdateFixture();
  state.deferredAlignment = true;
  new DataView(state.ballState.buffer).setInt32(0x48, 64, true);
  state.slots = [secondaryScriptSlot({ words: [201, 202, 203] })];
  const before = JSON.stringify(state), result = stepNativePostPublicationTail(state, null, input);
  assert(result.events.filter(event => event.kind === "prediction-frame").every(frame =>
    frame.events.some(event => event.kind === "swing-targets" && event.length === 20)) &&
    result.state.swing === state.swing && result.state.swing.length === 7 &&
    result.state.channels[1].mode === "idle" && result.state.channels[1].swing === undefined &&
    result.state.ballState === state.ballState && result.state.slots[0].cursor === 2 &&
    JSON.stringify(state) === before, "Prediction retained swing actor/controller changes or rewound shared secondary cursors");
});
test("disabling swing target refresh does not silently stop already configured swing controllers", () => {
  const { state, input } = swingPrimaryUpdateFixture();
  new DataView(state.ballState.buffer).setInt32(0x48, 64, true);
  const first = stepNativePrimaryUpdate(state, input);
  const continued = stepNativePrimaryUpdate({ ...first.state, swing: { target: null } }, input);
  const expected = stepNativeFudger(first.state.channels[1], first.state.channels[1].value);
  assert(!continued.events.some(event => event.kind === "swing-targets") &&
    continued.state.channels[1].mode === "swing" && continued.state.channels[1].value === expected.value &&
    continued.state.channels[1].swing.velocity === expected.state.swing.velocity,
    "Absent target reset or stopped the existing controller instead of only skipping refresh");
});
test("fixed-length swing setup skips rectangle reads and preserves same-mode target movement", () => {
  const { state, input } = swingPrimaryUpdateFixture();
  state.swing.growLength = false;
  Object.defineProperty(state, "actorGeometry", { get: () => { throw new Error("Fixed swing queried actor rectangle"); },
    enumerable: false });
  const first = stepNativeSwing(state, { verticalDivisor: -2 });
  assert(first.state.swing.length === 7 && first.state.channels[2].target === -5,
    "Fixed swing length or signed negative divisor was ignored");
  const next = stepNativeSwing({ ...first.state, swing: { ...first.state.swing, target: { holdPoint: { x: 40, y: -15 } } } },
    input.swing);
  assert(next.state.channels[1].target === -40 && next.state.channels[1].swing.previousTarget === -30 &&
    next.state.channels[1].swing.length === 7 && next.state.channels[2].target === 7 &&
    next.state.channels[2].swing.previousTarget === -5, "Target movement did not retain the prior signed swing targets");
});
test("invalid swing inputs fail before advancing secondary slots or controllers", () => {
  for (const patch of [undefined, { verticalDivisor: 0 }, { verticalDivisor: .5 }]) {
    const { state, input } = swingPrimaryUpdateFixture();
    let error, work = 0;
    input.work = () => { work++; };
    try { stepNativePrimaryUpdate(state, { ...input, swing: patch }); } catch (caught) { error = caught; }
    assert(error instanceof Error && work === 0, "Invalid swing divisor was guessed or reached easing");
  }
  const { state, input } = swingPrimaryUpdateFixture();
  state.swing.target.holdPoint.y = -0x80000000;
  let error;
  try { stepNativeSwing(state, { verticalDivisor: -1 }); } catch (caught) { error = caught; }
  assert(error instanceof Error && /division overflow/.test(error.message), "Native idiv overflow was silently wrapped");
  let missing;
  try { stepNativePrimaryUpdate({ ...state, swing: undefined }, input); } catch (caught) { missing = caught; }
  assert(missing instanceof Error && /explicit snapshot/.test(missing.message), "Missing swing state was silently treated as inactive");
});
function trackedPrimaryUpdateFixture(words = [102, 103, 0x40000006]) {
  const fixture = positionalPredictionFixture(words), { state, input } = fixture;
  state.deferredAlignment = false;
  state.look = { defaultDistanceDivisor: 24, distanceDivisor: 24, headMode: 9, eyesOnly: false,
    tracked: { holdPoint: { x: 100, y: 200 }, drawBottom: 300 }, lookAtUserPending: false };
  state.geometry.bodyAlignment = 100;
  state.channels[3] = steppingFudger({ target: 12, min: -64, max: 64, velocity: 3, alignment: { pending: false } });
  state.channels[4] = steppingFudger({ target: -8, alignment: { pending: false } });
  input.geometry.computeGeometry = () => ({ bounds: { left: 0, top: 0, right: 30, bottom: 40 },
    points: [[24, 0, 0], [5, 6, 0]] });
  input.look = { context: { reverse: false, trackingMode: 1 } };
  return fixture;
}
test("full tracked-look refresh samples current pose before overlays and easing using actual rectangle and old alignment", () => {
  const { state, input } = trackedPrimaryUpdateFixture();
  state.geometry.drawRect = { left: 900, top: 900, right: 930, bottom: 940 };
  state.slots = [secondaryScriptSlot({ words: [201, 202] })];
  input.look.context = { ...input.look.context, bodyAlignment: -50, distanceDivisor: 999,
    yawLimits: { min: 999, max: -999 }, neck: { x: 900, y: 900 }, facing: -1 };
  Object.defineProperty(input.look, "geometry", { get: () => { throw new Error("Stale look geometry read"); } });
  const compute = input.geometry.computeGeometry, seen = [];
  input.geometry.computeGeometry = working => {
    const view = new DataView(working.buffer);
    seen.push([view.getInt32(0, true), view.getInt32(0x54, true), view.getInt32(0xc8, true)]);
    return compute(working);
  };
  const before = JSON.stringify(state), result = stepNativePrimaryUpdate(state, input);
  const event = result.events.find(item => item.kind === "tracked-look");
  const kinds = result.events.map(item => item.kind);
  assert(event.refreshed === "head" && event.neck.x === 124 && event.neck.y === 200 && event.facing === 1 &&
    event.targets.head.yaw === -94 && event.targets.head.pitch === 0 && event.targets.iris.x === -2 &&
    seen[0].join() === "102,0,-1" && kinds.indexOf("frame") < kinds.indexOf("tracked-look") &&
    kinds.indexOf("tracked-look") < kinds.indexOf("secondary-frame") && kinds.indexOf("secondary-frame") < kinds.indexOf("fudger"),
    "Tracked refresh used stale/post-easing geometry, local rectangle, caller overrides or the wrong phase order");
  const expected = stepNativeFudger({ ...state.channels[3], mode: "aim", target: -94 }, 0);
  assert(result.state.channels[3].target === -94 && result.state.channels[3].value === expected.value &&
    result.state.channels[3].velocity === expected.state.velocity && result.state.channels[3].value !== -94 &&
    new DataView(result.state.ballState.buffer).getInt32(0x88, true) === 1 &&
    result.state.geometry.bodyAlignment === 128 && result.state.look.headMode === 9 &&
    JSON.stringify(state) === before, "Look targets snapped the pose, lost controller dynamics or used the new alignment cache");
});
test("tracked refresh ignores an unpublished rectangle moved by primary alignment", () => {
  const { state, input } = trackedPrimaryUpdateFixture([0x40000003, 102, 103]);
  state.look.tracked.drawBottom = 241;
  input.geometry.computeGeometry = working => {
    const frame = new DataView(working.buffer).getInt32(0, true);
    return { bounds: { left: 0, top: 0, right: 30, bottom: 40 + (frame - 101) * 2 },
      points: [[frame - 100, 0, 0], [5, 6, 0]] };
  };
  const dispatched = stepNativePrimaryDispatch(state, input);
  assert(dispatched.state.geometry.drawRect.left === 99 && dispatched.state.geometry.drawRect.bottom === 242 &&
    state.actorGeometry.drawRect.left === 100 && state.actorGeometry.drawRect.bottom === 240,
    "Fixture did not separate the working and actual rectangles");
  const result = stepNativePrimaryUpdate(state, input), event = result.events.find(item => item.kind === "tracked-look");
  assert(result.frameId === 103 && event.neck.x === 103 && event.neck.y === 200 && event.facing === 1,
    "Tracked refresh sampled the unpublished working origin or bottom instead of the actual actor rectangle");
});
test("eyes-only full updates retain head channels and do not read head context or target depth", () => {
  const { state, input } = trackedPrimaryUpdateFixture();
  state.look.eyesOnly = true;
  state.look.tracked = { holdPoint: { x: 100, y: 200 },
    get drawBottom() { throw new Error("Eyes-only target depth read"); } };
  input.look.context = { reverse: true,
    get trackingMode() { throw new Error("Eyes-only head context read"); } };
  delete state.geometry.bodyAlignment;
  const result = stepNativePrimaryUpdate(state, input), event = result.events.find(item => item.kind === "tracked-look");
  assert(event.refreshed === "eyes" && event.facing === null && event.targets.iris.x === 2 &&
    result.state.channels[3].target === 12 && result.state.channels[3].mode === "idle" &&
    result.state.channels[4].target === -8 && result.state.channels[4].mode === "idle" &&
    result.state.channels[10].mode === "aim" && result.state.channels[10].target === 2,
    "Eye-only refresh reset head targets or required head-specific context");
});
test("absent tracked targets skip look geometry and preserve arbitrary existing targets and gaze mode", () => {
  const { state, input } = trackedPrimaryUpdateFixture();
  state.look.tracked = null;
  state.channels[3].target = 4096; state.channels[10].target = 99999;
  new DataView(state.ballState.buffer).setInt32(0x88, 2, true);
  Object.defineProperty(input.geometry, "neckBall", { get: () => { throw new Error("Absent target queried neck"); },
    enumerable: false });
  input.look = { get context() { throw new Error("Absent target read look context"); } };
  const result = stepNativePrimaryUpdate(state, input);
  assert(result.events.find(event => event.kind === "tracked-look").refreshed === "none" &&
    result.state.channels[3].target === 4096 && result.state.channels[10].target === 99999 &&
    new DataView(result.state.ballState.buffer).getInt32(0x88, true) === 2,
    "No-target refresh reset targets/mode or validated unused look conversion inputs");
});
test("primary user, forward and random look commands clear tracking before the full-update refresh", () => {
  for (const opcode of [0x4000001d, 0x4000001e, 0x40000019]) {
    const { state, input } = trackedPrimaryUpdateFixture([opcode, 102, 103]);
    state.look.tracked = { get holdPoint() { throw new Error("Cleared target was sampled"); } };
    input.look.shellRect = { left: 100, top: 200, right: 101, bottom: 201 };
    input.look.context = { ...input.look.context, yawLimits: { min: -64, max: 64 } };
    let draws = 0;
    const result = stepNativePrimaryUpdate(state, input, () => { draws++; return 0; });
    assert(result.state.look.tracked === null && result.events.find(event => event.kind === "tracked-look").refreshed === "none" &&
      new DataView(result.state.ballState.buffer).getInt32(0x88, true) === (opcode === 0x4000001d ? 2 : 1) &&
      draws === (opcode === 0x40000019 ? 2 : 0), "Full update resampled cleared tracking or changed command mode/random consumption");
  }
});
test("tracked prediction refreshes every speculative pose then restores targets, tracking and cached alignment", () => {
  const { state, input } = trackedPrimaryUpdateFixture();
  state.deferredAlignment = true;
  state.slots = [secondaryScriptSlot({ words: [201, 202, 203] })];
  const before = JSON.stringify(state), result = stepNativePostPublicationTail(state, null, input);
  const refreshes = result.events.filter(event => event.kind === "prediction-frame")
    .map(frame => frame.events.find(event => event.kind === "tracked-look"));
  assert(refreshes.map(event => event.targets.head.yaw).join() === "-94,-122" &&
    result.state.look === state.look && result.state.look.tracked === state.look.tracked &&
    result.state.channels[3].target === 12 && result.state.channels[3].mode === "idle" &&
    result.state.geometry.bodyAlignment === 100 && result.state.ballState === state.ballState &&
    result.state.slots[0].cursor === 2 && JSON.stringify(state) === before,
    "Prediction lost tracked refresh ordering or retained speculative actor targets/cache instead of shared queue progress");
});
test("look commands inside prediction restore the original tracked reference without rewinding raw samples", () => {
  for (const opcode of [0x4000001d, 0x4000001e, 0x40000019]) {
    const { state, input } = trackedPrimaryUpdateFixture([opcode, 102, 103, 0x40000006]);
    state.deferredAlignment = true;
    input.look.shellRect = { left: 100, top: 200, right: 101, bottom: 201 };
    input.look.context = { ...input.look.context, yawLimits: { min: -64, max: 64 } };
    let draws = 0;
    const result = stepNativePostPublicationTail(state, () => { draws++; return 0; }, input);
    assert(result.events.filter(event => event.kind === "prediction-frame").every(frame =>
      frame.events.find(event => event.kind === "tracked-look").refreshed === "none") &&
      result.state.look === state.look && result.state.channels[3].target === 12 &&
      result.state.ballState === state.ballState && result.state.cursor === 0 &&
      draws === (opcode === 0x40000019 ? 2 : 0),
      "Prediction skipped supported look commands, retained cleared tracking or replayed raw samples");
  }
});
test("active tracked look rejects missing state and propagates geometry failures before secondary/controller work", () => {
  for (const change of [
    (state, input) => { delete state.look.tracked; },
    (state, input) => { delete state.geometry.bodyAlignment; },
    (state, input) => { delete input.look.context.reverse; },
    (state, input) => { input.geometry.neckBall = 99; },
    (state, input) => { state.look.tracked = {}; },
  ]) {
    const { state, input } = trackedPrimaryUpdateFixture(); change(state, input);
    const before = JSON.stringify(state); let error;
    try { stepNativePrimaryUpdate(state, input); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify(state) === before, "Invalid active look used guessed context or mutated input");
  }
  const { state, input } = trackedPrimaryUpdateFixture(), failure = new Error("look geometry failed");
  state.slots = [secondaryScriptSlot({ words: [0x4000002f, 201, 202] })];
  input.geometry.computeGeometry = () => { throw failure; };
  let error, draws = 0, work = 0;
  input.work = () => { work++; };
  try { stepNativePrimaryUpdate(state, input, () => { draws++; return 0; }); } catch (caught) { error = caught; }
  assert(error === failure && draws === 0 && work === 0 && state.slots[0].cursor === 0,
    "Tracked geometry failure was hidden or secondary/easing work ran first");
});
test("full primary updates advance secondary slots before Fudgers and expose their pairs to geometry", () => {
  const { state, input } = positionalPredictionFixture([102, 103]);
  state.deferredAlignment = false;
  state.slots = [
    secondaryScriptSlot({ referenceId: 100, words: [201, 202], flag: 7 }),
    secondaryScriptSlot({ referenceId: -1, words: [], flag: 5 }),
    secondaryScriptSlot({ referenceId: 100, words: [301], flag: 1 }),
    secondaryScriptSlot({ referenceId: 100, words: [401], flag: 2 }),
    secondaryScriptSlot({ referenceId: 100, words: [], repeats: 1, flag: 9 }),
  ];
  const compute = input.geometry.computeGeometry, seen = [];
  input.geometry.computeGeometry = (working, references, groups) => {
    seen.push(new DataView(working.buffer).getInt32(0xc8, true));
    return compute(working, references, groups);
  };
  const before = JSON.stringify(state), result = stepNativePrimaryUpdate(state, input);
  const view = new DataView(result.state.ballState.buffer), events = result.events;
  assert(result.frameId === 102 && result.state.scriptFrameCount === 51 && result.state.cursor === 1 &&
    events.filter(event => event.kind.startsWith("secondary-")).map(event => event.kind).join() ===
      "secondary-frame,secondary-inactive,secondary-frame,secondary-frame,secondary-completed" &&
    events.findIndex(event => event.kind === "frame") < events.findIndex(event => event.kind === "secondary-frame") &&
    events.findIndex(event => event.kind === "secondary-completed") < events.findIndex(event => event.kind === "fudger") &&
    view.getInt32(0xb4, true) === 100 && view.getInt32(0xc8, true) === 201 &&
    view.getInt32(0xb4 + 16, true) === -1 && view.getInt32(0xc8 + 16, true) === -1 &&
    Array.from(result.state.ballState.slice(0xdc, 0xe1)).join() === "7,5,1,2,0" && seen.includes(201) &&
    result.state.selector === state.selector && JSON.stringify(state) === before,
    "Secondary scheduling skipped a slot, ran after easing/geometry, changed primary progress or mutated input");
});
test("full updates share the current selector between layered starts and ordered secondary restarts", () => {
  const { state, input } = positionalPredictionFixture([0x4000002a, 42, 2, 0, 102, 103, 104, 105]);
  state.deferredAlignment = false;
  state.selector = secondarySelector(149);
  state.selector.values[149] = 1; state.selector.values[0] = 1;
  state.slots = [secondaryScriptSlot({ referenceId: -1, words: [] }),
    secondaryScriptSlot({ actionId: 43, words: [], repeats: 2 })];
  const view = new DataView(state.ballState.buffer);
  view.setInt32(0xb8, 100, true); view.setInt32(0xcc, 200, true);
  input.secondary = { selector: secondarySelector(99),
    actions: [{ id: 42, variants: [[300], [301, 302]] }, { id: 43, variants: [[500], [501]] }] };
  const before = JSON.stringify([state, input.secondary]), first = stepNativePrimaryUpdate(state, input);
  assert(first.frameId === 102 && first.state.selector.cursor === 1 &&
    first.state.slots[0].referenceId === 301 && first.state.slots[0].cursor === 1 &&
    !first.state.slots[0].pendingBaseFrame && first.state.slots[1].words.join() === "501" &&
    first.state.slots[1].pendingBaseFrame && first.state.slots[1].cursor === 0 &&
    new DataView(first.state.ballState.buffer).getInt32(0xcc, true) === 200 &&
    first.events.find(event => event.kind === "secondary-restarted").variant === 1,
    "Layer start did not emit this update or restart used stale selector state/emitted early");
  const second = stepNativePrimaryUpdate(first.state, input);
  assert(second.state.selector === first.state.selector &&
    second.events.filter(event => event.kind === "secondary-frame").map(event => event.targetId).join() === "302,501",
    "Restart did not defer its base frame until the next update or selection replayed without a restart");
  const third = stepNativePrimaryUpdate(second.state, input);
  assert(third.state.selector.cursor === 2 && third.state.slots[0].pendingBaseFrame &&
    third.state.slots[1].referenceId === -1 && third.state.slots[1].flag === 0 &&
    JSON.stringify([state, input.secondary]) === before, "Repeat/completion did not persist or modified caller data");
});
test("secondary frames still advance when primary execution completes without yielding a frame", () => {
  const { state, input } = positionalPredictionFixture([]);
  state.deferredAlignment = false;
  state.slots = [secondaryScriptSlot({ words: [201], repeats: 1 })];
  const first = stepNativePrimaryUpdate(state, input), second = stepNativePrimaryUpdate(first.state, input);
  assert(first.complete && first.frameId === null && first.state.cursor === 0 &&
    first.state.words.join() === String(0x40000003) && first.state.slots[0].cursor === 1 &&
    first.events.findIndex(event => event.kind === "secondary-frame") <
      first.events.findIndex(event => event.kind === "completion-tail") &&
    second.complete && second.frameId === null && second.state.slots[0].referenceId === -1 &&
    second.events.filter(event => event.kind === "secondary-completed").length === 1,
    "Primary completion bypassed the secondary phase or rebuilt a secondary queue instead of the primary");
});
test("channel-only deferred alignment permits secondary stepping without speculative extra frames", () => {
  const { state, input } = positionalPredictionFixture([0x40000007, 17, 10, 0x40000005, 102, 103, 104, 0x40000006]);
  state.slots = [secondaryScriptSlot({ words: [201, 202, 203] })];
  const first = stepNativePrimaryUpdate(state, input);
  assert(first.state.slots[0].cursor === 1 && first.state.positionalAlignment.key === -12 &&
    first.state.channels[17].alignment.steps === 2 && first.state.channels[17].alignment.elapsed === 0 &&
    first.events.filter(event => event.kind === "secondary-frame").length === 1 &&
    !first.events.some(event => event.kind === "prediction-snapshot"),
    "Channel-only alignment unnecessarily predicted secondary frames or lost its deferred initialization");
});
test("full secondary updates propagate restart and raw-provider failures without publishing partial state", () => {
  const { state, input } = positionalPredictionFixture([102, 103]);
  state.deferredAlignment = false;
  const failure = new Error("secondary raw provider failed");
  for (const slot of [secondaryScriptSlot({ words: [], repeats: 2 }),
    secondaryScriptSlot({ words: [0x4000002f, 201, 202], pendingBaseFrame: true })]) {
    const saved = { ...state, slots: [slot] }, before = JSON.stringify(saved);
    let error, draws = 0, work = 0;
    try {
      stepNativePrimaryUpdate(saved, { ...input, work: () => { work++; } }, () => {
        if (++draws === 2) throw failure;
        return 0;
      });
    } catch (caught) { error = caught; }
    assert(slot.pendingBaseFrame ? error === failure && draws === 2 :
      error instanceof Error && /requires native action reselection/.test(error.message),
      "Secondary phase hid a missing restart inventory or swallowed the provider error");
    assert(work === 0 && JSON.stringify(saved) === before, "Failed secondary work reached Fudgers or mutated its input");
  }
});
test("positional prediction retains secondary cursor progress but restores actor slots and rendered pairs", () => {
  for (const referenceId of [-1, 100]) {
    const { state, input } = positionalPredictionFixture();
    state.slots = [secondaryScriptSlot({ referenceId, words: [201, 202] })];
    state.positionalAlignment.key = 0;
    const compute = input.geometry.computeGeometry;
    input.geometry.computeGeometry = (working, references, groups) => {
      const geometry = compute(working, references, groups);
      geometry.points[0][0] = new DataView(working.buffer).getInt32(0xc8, true);
      return geometry;
    };
    const before = JSON.stringify(state), result = stepNativePostPublicationTail(state, null, input);
    const frames = result.events.filter(event => event.kind === "prediction-frame");
    assert(result.state.slots[0].cursor === (referenceId < 0 ? 0 : 2) &&
      result.state.slots[0].referenceId === referenceId && result.state.slots[0].actionId === 42 &&
      result.state.slots[0].repeats === 1 && result.state.slots[0].flag === 255 &&
      result.state.ballState === state.ballState && result.state.selector === state.selector &&
      result.events.at(-1).point.x === (referenceId < 0 ? 99 : 302) &&
      frames.every(frame => frame.events.some(event => event.kind ===
        (referenceId < 0 ? "secondary-inactive" : "secondary-frame"))) &&
      JSON.stringify(state) === before, "Prediction rewound shared secondary progress or retained speculative actor fields");
  }
});
test("secondary completion during prediction rewinds metadata without undoing queue exhaustion", () => {
  const { state, input } = positionalPredictionFixture();
  state.slots = [secondaryScriptSlot({ words: [201], flag: 7 })];
  const result = stepNativePostPublicationTail(state, null, input), slot = result.state.slots[0];
  assert(result.events.filter(event => event.kind === "prediction-frame")[1].events
    .some(event => event.kind === "secondary-completed") &&
    slot.referenceId === 100 && slot.actionId === 42 && slot.repeats === 1 && slot.flag === 7 && slot.cursor === 1 &&
    result.state.ballState === state.ballState, "Completion was wholly retained or its shared exhausted cursor was rewound");
  const resumed = stepNativePrimaryUpdate(result.state, input);
  assert(resumed.events.some(event => event.kind === "secondary-completed") &&
    !resumed.events.some(event => event.kind === "secondary-frame") &&
    resumed.state.slots[0].referenceId === -1 && resumed.state.slots[0].flag === 0,
    "Restored slot replayed its exhausted stream instead of completing again");
});
test("secondary restart during prediction retains replacement words and pending prefix but rewinds the selector", () => {
  const { state, input } = positionalPredictionFixture([102, 0x40000006]);
  state.slots = [secondaryScriptSlot({ words: [201], cursor: 1, repeats: 2 })];
  state.selector = secondarySelector(149); state.selector.values[149] = 1;
  input.secondary = { actions: [{ id: 42, variants: [[301], [401, 402]] }] };
  const before = JSON.stringify(state), result = stepNativePostPublicationTail(state, null, input);
  const slot = result.state.slots[0];
  assert(slot.words.join() === "401,402" && slot.cursor === 0 && slot.pendingBaseFrame &&
    slot.referenceId === 100 && slot.actionId === 42 && slot.repeats === 2 &&
    result.state.selector.cursor === 149 && result.state.ballState === state.ballState &&
    JSON.stringify(state) === before, "Restart revived the old stream or retained predicted selector/repeat state");
  const resumed = stepNativePrimaryUpdate(result.state, input);
  assert(resumed.events.find(event => event.kind === "secondary-frame").targetId === 401 &&
    resumed.state.slots[0].referenceId === 401 && !resumed.state.slots[0].pendingBaseFrame &&
    resumed.state.selector.cursor === 149, "Restored replacement stream was reselected instead of emitting its pending prefix");
});
test("prediction does not replay a consumed secondary base prefix or rewind raw random samples", () => {
  const { state, input } = positionalPredictionFixture([102, 0x40000006]);
  state.slots = [secondaryScriptSlot({ words: [0x4000002f, 201, 202, 203, 204], pendingBaseFrame: true })];
  const samples = [0, 4], result = stepNativePostPublicationTail(state, () => samples.shift(), input);
  const event = result.events.find(event => event.kind === "prediction-frame").events
    .find(event => event.kind === "secondary-frame");
  assert(event.referenceId === 201 && event.targetId === 202 && samples.length === 0 &&
    result.state.slots[0].referenceId === 100 && result.state.slots[0].cursor === 3 &&
    !result.state.slots[0].pendingBaseFrame && result.state.ballState === state.ballState,
    "Base-prefix progress was treated as actor metadata or raw RNG was replayed");
  const resumed = stepNativePrimaryUpdate(result.state, input, () => { throw new Error("Base prefix sampled again"); });
  const next = resumed.events.find(event => event.kind === "secondary-frame");
  assert(next.referenceId === 100 && next.targetId === 203 && resumed.state.slots[0].cursor === 4,
    "Consumed prefix reran or the predicted reference replaced the restored actor reference");
});
test("layered starts in prediction replace shared secondary queues without retaining the new action metadata", () => {
  for (const referenceId of [-1, 100]) {
    const { state, input } = positionalPredictionFixture([0x4000002a, 43, 2, 0, 102, 103, 0x40000006]);
    state.slots = [secondaryScriptSlot({ referenceId, actionId: 42, repeats: 9, words: [201], flag: 7 })];
    input.secondary = { actions: [{ id: 43, variants: [[301, 302, 303]] }] };
    const before = JSON.stringify(state), result = stepNativePostPublicationTail(state, null, input);
    const slot = result.state.slots[0];
    assert(slot.words.join() === "301,302,303" && slot.cursor === 2 && !slot.pendingBaseFrame &&
      slot.referenceId === referenceId && slot.actionId === 42 && slot.repeats === 9 && slot.flag === 7 &&
      result.state.selector.cursor === 0 && result.state.ballState === state.ballState && JSON.stringify(state) === before,
      "Layered start deep-rewound replacement words or kept the new actor action/reference/repeat fields");
    const resumed = stepNativeSecondaryFrames(result.state.ballState, result.state.slots);
    assert(referenceId < 0 ? resumed.events[0].kind === "inactive" && resumed.slots[0].cursor === 2 :
      resumed.events[0].referenceId === 100 && resumed.events[0].targetId === 303 && resumed.slots[0].cursor === 3,
      "Restored slot did not use its original activity gate and current shared stream");
  }
});
test("nested snapshot consumption and recreation preserve cumulative secondary queue progress", () => {
  const { state, input } = positionalPredictionFixture([0x40000005, 102, 103, 0x40000006]);
  state.positionalAlignment.setupPending = true;
  state.slots = [secondaryScriptSlot({ words: [201, 202, 203, 204, 205] })];
  const result = stepNativePostPublicationTail(state, null, input);
  const frames = result.events.filter(event => event.kind === "prediction-frame");
  const targets = [];
  const visit = events => events.forEach(event => {
    if (event.kind === "secondary-frame") targets.push(event.targetId);
    if (event.kind === "prediction-frame") visit(event.events);
  });
  visit(result.events);
  assert(targets.join() === "201,202,203,204" && result.state.slots[0].cursor === 4 &&
    result.state.slots[0].referenceId === 100 && new DataView(result.state.ballState.buffer).getInt32(0xc8, true) === 203 &&
    frames[0].events.some(event => event.kind === "prediction-snapshot" && event.reused) &&
    frames[1].events.some(event => event.kind === "prediction-snapshot" && !event.reused) &&
    result.events.some(event => event.kind === "prediction-restore-skipped"),
    "Nested restoration replayed secondary frames or failed to restore the surviving snapshot's rendered pair");
  const resumed = stepNativePrimaryUpdate(result.state, input);
  assert(resumed.events.find(event => event.kind === "secondary-frame").targetId === 205,
    "Secondary progress was lost after returning from nested prediction");
});
test("positional setup reads signed runtime operands in order and cancels an earlier deferred go", () => {
  const words = [0x40000007, 17, 10, 0x40000005, 0x40000004,
    0x4000002f, -11, -11, 0x4000002f, -7, -7, 0x4000002f, 2147483647, 2147483647, 101];
  const state = postPublicationTailFixture(prepareNativePrimaryProgram(words).words);
  state.positionalAlignment.active = true;
  let draws = 0;
  const before = JSON.stringify(state), result = stepNativePrimaryCommands(state, null, () => { draws++; return 0; });
  assert(draws === 3 && result.frameId === 101 && !result.state.deferredAlignment &&
    result.state.positionalAlignment.active && result.state.positionalAlignment.setupPending &&
    result.state.positionalAlignment.key === -11 && result.state.positionalAlignment.target.x === -7 &&
    result.state.positionalAlignment.target.y === 2147483647 && result.state.channels[17].alignment.pending &&
    JSON.stringify(state) === before, "Positional setup changed active motion, pending channels, operand order or cancellation");
});
test("skipped positional setup does not require a snapshot or sample its three operands", () => {
  const state = primaryBlockFixture([0x40000055, 0, 0x40000004, 0x4000002f, -11, -11,
    0x4000002f, 0, 1, 0x4000002f, 0, 1, 0x40000011, 101]);
  const result = stepNativePrimaryCommands(state, null, () => { throw new Error("Skipped positional operand sampled"); });
  assert(result.state.positionalAlignment === undefined && !result.state.deferredAlignment, "Skipped setup changed alignment");
});
test("positional prediction executes full bounded updates then restores snapshot fields and only the queue cursor", () => {
  const { state, input } = positionalPredictionFixture([0x40000009, 19, 102, 103, 0x40000006]);
  state.cueMask = 123;
  const before = JSON.stringify(state), result = stepNativePostPublicationTail(state, null, input);
  const frames = result.events.filter(event => event.kind === "prediction-frame");
  assert(frames.map(event => event.frameId).join() === "102,103" &&
    frames.every(frame => frame.events.some(event => event.kind === "scene-contacts-skipped") &&
      frame.events.some(event => event.kind === "scene-constraints-skipped") &&
      frame.events.some(event => event.kind === "actor-rectangle")), "Prediction skipped update stages or delivered speculative contacts");
  assert(result.state.cursor === 0 && result.state.words === state.words &&
    result.state.scriptFrameCount === state.scriptFrameCount && result.state.ballState === state.ballState &&
    result.state.cueMask === 123 && result.state.actionState.field32ec === 0 &&
    result.state.actorGeometry.drawRect.left === 100 && !result.state.actorGeometry.field137 &&
    result.state.actorGeometry.field3bcc && result.state.actorGeometry.auxiliaryRect.left === 0 &&
    result.state.positionalAlignment.increment.join() === "2.5,5" &&
    result.state.positionalAlignment.accumulated.join() === "0,0" &&
    !result.state.deferredAlignment && JSON.stringify(state) === before, "Snapshot restoration or derived-field retention differs");
  const repeated = stepNativePostPublicationTail(result.state, () => { throw new Error("Prediction replayed"); });
  assert(repeated.state === result.state && repeated.events.length === 0, "Prediction was repeated without a new request");
});
test("positional prediction initializes pending channels before snapshotting and retains shared group mutations", () => {
  const { state, input } = positionalPredictionFixture();
  state.positionalAlignment.key = 0;
  state.channels[17] = steppingFudger({ value: 20, target: 0, alignment: { pending: true, target: 10 } });
  state.channels[43] = steppingFudger({ mode: "align", target: 2,
    alignment: { pending: false, steps: 2, elapsed: 0, accumulated: 0, increment: 1 } });
  const computeGeometry = input.geometry.computeGeometry, seen = [];
  input.geometry.computeGeometry = (working, references, groups) => {
    const geometry = computeGeometry(working, references), activity = groups.state.groupActivity[1];
    seen.push(activity);
    geometry.points[0][0] += activity;
    return geometry;
  };
  const result = stepNativePostPublicationTail(state, null, input);
  assert(result.state.channels[17].alignment.increment === 5 && result.state.channels[17].alignment.elapsed === 0 &&
    !result.state.channels[17].alignment.pending && result.state.channels[43].alignment.elapsed === 0 &&
    result.state.groups.state.groupActivity[1] === 2 && state.groups.state.groupActivity[1] === 0 &&
    seen.includes(1) && seen.includes(2) && result.events.at(-1).point.x === 105,
    "Prediction rewound channel initialization, retained stepping or used stale shared groups for geometry");
});
test("positional prediction selects actual midpoint, signed-short ball geometry and other negative key zero", () => {
  for (const [key, point, increment] of [[-11, [115, 220], [2.5, 5]], [0, [103, 204], [8.5, 13]],
    [-3, [0, 0], [60, 115]]]) {
    const { state, input } = positionalPredictionFixture();
    state.positionalAlignment.key = key;
    const result = stepNativePostPublicationTail(state, null, input), event = result.events.at(-1);
    assert([event.point.x, event.point.y].join() === point.join() &&
      event.increment.join() === increment.join(), "Predicted point did not use the native key branch");
  }
});
test("positional prediction includes old active motion and bounds publication before computing the new increment", () => {
  const { state, input } = positionalPredictionFixture();
  state.positionalAlignment = { ...state.positionalAlignment, active: true,
    steps: 9, elapsed: 0, accumulated: [0, 0], increment: [2, 3] };
  state.actorGeometry.field3665 = true;
  input.publication = { owner: { kind: "area" },
    scene: { matchesActor: false, bounds: { left: 0, top: 0, right: 132, bottom: 243 } } };
  const result = stepNativePostPublicationTail(state, null, input), event = result.events.at(-1);
  assert(event.point.x === 117 && event.point.y === 223 && event.increment.join() === "1.5,3.5" &&
    result.state.actorGeometry.drawRect.left === 100 && result.state.positionalAlignment.elapsed === 0,
    "Prediction used a working rectangle instead of the corrected actual rectangle or omitted active motion");
});
test("prediction keeps parent invalidations ordered and does not replay them while restoring", () => {
  const { state, input } = positionalPredictionFixture(), delivered = [];
  state.actorGeometry.field13c = true;
  state.actorGeometry.dirtyRegions = [{ left: 1, top: 2, right: 3, bottom: 4 }];
  input.publication = { owner: { kind: "sprite", emitInvalidation: event => { delivered.push(event); } } };
  const result = stepNativePostPublicationTail(state, null, input);
  assert(delivered.map(event => event.slot).join() === "72,68,72,68" &&
    result.state.actorGeometry.field13c && !result.state.actorGeometry.field137 &&
    result.state.actorGeometry.dirtyRegions !== state.actorGeometry.dirtyRegions,
    "Parent invalidation was suppressed/replayed or copied regions alias the snapshot");
});
test("positional prediction consumes random frame and target samples without rolling back the random stream", () => {
  const { state, input } = positionalPredictionFixture([0x4000002f, 102, 103,
    0x4000003a, 17, 0x4000002f, 0, 0, 104, 0x40000006]);
  const samples = [0, 4, 0]; let draws = 0;
  const result = stepNativePostPublicationTail(state, () => samples[draws++], input);
  assert(draws === 3 && result.events.filter(event => event.kind === "prediction-frame")
    .map(event => event.frameId).join() === "103,104" && result.state.cursor === 0,
    "Random scan, execution or target operand order differs");
});
test("positional increments wrap signed deltas and round to float32 after division", () => {
  const { state, input } = positionalPredictionFixture([102, 103, 104, 0x40000006]);
  state.positionalAlignment.target = { x: -2147483648, y: 221 };
  const result = stepNativePostPublicationTail(state, null, input);
  assert(result.state.positionalAlignment.increment[0] === Math.fround(2147483533 / 3) &&
    result.state.positionalAlignment.increment[1] === Math.fround(1 / 3),
    "Signed subtraction or stored single-precision division differs");
});
test("bounded primary orchestration wires setup through prediction and then applies restored motion on real frames", () => {
  const { state, input } = positionalPredictionFixture([0x40000004, -11, 120, 230, 0x40000005,
    101, 102, 103, 0x40000006]);
  const first = stepNativePrimaryUpdate(state, input);
  const second = stepNativePrimaryUpdate(first.state, input);
  const third = stepNativePrimaryUpdate(second.state, input);
  assert(first.frameId === 101 && first.state.positionalAlignment.increment.join() === "2.5,5" &&
    second.frameId === 102 && second.state.actorGeometry.drawRect.left === 102 &&
    third.frameId === 103 && third.state.actorGeometry.drawRect.left === 105 &&
    third.state.actorGeometry.drawRect.top === 210 && !third.state.positionalAlignment.active &&
    third.state.scriptFrameCount === state.scriptFrameCount + 3, "Prediction leaked into the real timeline or motion did not reach its target");
});
test("positional prediction rejects external snapshots and unsupported queue/lifecycle paths without mutating state", () => {
  for (const change of [
    state => { state.actionState.field32ec = 5; },
    state => { state.callStack = [{}]; },
    state => { state.blockState.stack = [{}]; },
    state => { state.look = {}; },
    state => { state.slots = [secondaryScriptSlot({ cursor: -1 })]; },
    state => { state.words = [0x40000027, 42, 1, 102, 0x40000006]; },
    state => { state.positionalAlignment.key = 999; },
    state => { delete state.positionalAlignment.target; },
  ]) {
    const { state, input } = positionalPredictionFixture(); change(state);
    const before = JSON.stringify(state); let error;
    try { stepNativePostPublicationTail(state, null, input); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify(state) === before, "Unsupported prediction silently succeeded or mutated its input");
  }
});
test("nested positional alignment consumes the shared snapshot instead of stacking an independent rewind", () => {
  const { state, input } = positionalPredictionFixture([0x40000009, 19, 0x40000005, 102,
    0x40000009, 20, 103, 0x40000006]);
  state.positionalAlignment.setupPending = true;
  const delivered = [];
  input.contacts = { contactPredicate64: true, species: "cat",
    ballPoint: (key, rect) => ({ x: rect.left + key, y: rect.top + key }),
    emitContact: event => { delivered.push(event); } };
  const before = JSON.stringify(state), result = stepNativePostPublicationTail(state, null, input);
  const frames = result.events.filter(event => event.kind === "prediction-frame");
  assert(frames.map(event => event.frameId).join() === "102,102" &&
    frames[0].events.some(event => event.kind === "prediction-snapshot" && event.reused) &&
    frames[1].events.some(event => event.kind === "prediction-snapshot" && !event.reused) &&
    result.events.some(event => event.kind === "prediction-restore-skipped"),
    "Nested alignment allocated a fresh snapshot each time or the outer initializer restored a consumed snapshot");
  assert(result.state.actorGeometry.drawRect.left === 105 && result.state.actorGeometry.drawRect.top === 210 &&
    result.state.scriptFrameCount === state.scriptFrameCount + 1 && result.state.cursor === 4 &&
    result.state.positionalAlignment.increment.join() === "0,0" &&
    result.state.actionState.field32ec === 0 && delivered.length === 1 && delivered[0].key === 6 &&
    JSON.stringify(state) === before, "Snapshot consumption did not retain later motion/cursor/counter or reenable contacts");
});
test("nested prediction selects the key before restoration but reads the target after restoration", () => {
  const { state, input } = positionalPredictionFixture([0x40000004, -3, 900, 900,
    0x40000005, 102, 103, 0x40000006]);
  const result = stepNativePostPublicationTail(state, null, input);
  const first = result.events.find(event => event.kind === "prediction-frame");
  const inner = first.events.find(event => event.kind === "positional-alignment-initialized");
  assert(inner.point.x === 0 && inner.point.y === 0 && inner.increment.join() === "120,230" &&
    result.state.positionalAlignment.key === -3 && result.state.positionalAlignment.target.x === 900 &&
    result.state.positionalAlignment.increment.join() === "450,450",
    "Prediction retained the entry key or used the pre-restore target instead of the restored actor fields");
});
test("nested channel-only initialization does not consume the positional snapshot", () => {
  const { state, input } = positionalPredictionFixture([0x40000007, 17, 10, 0x40000005, 102, 103, 0x40000006]);
  const result = stepNativePostPublicationTail(state, null, input);
  assert(result.events.some(event => event.kind === "prediction-restored") &&
    !result.events.some(event => event.kind === "prediction-restore-skipped") &&
    result.events.at(-1).point.x === 0 && result.events.at(-1).point.y === 0 &&
    result.state.positionalAlignment.key === -11 && result.state.positionalAlignment.increment.join() === "60,115" &&
    result.state.channels[17].mode === state.channels[17].mode && result.state.cursor === 0,
    "Channel-only initialization consumed the snapshot or the outer point used its stale entry key");
});
test("prediction follows child frames but restores the root queue and saved selector cursor", () => {
  const { state, input } = positionalPredictionFixture([0x40000027, 42, 1, 0x4000002f, 102, 103, 104, 0x40000006]);
  const inventory = storedActionFixture([storedAction(42, 1, 1, [[201, 202, 203], [211, 212, 213]])]);
  input.actionBoundary = { ...inventory, partner: null };
  state.selector = secondarySelector(1); state.positionalAlignment.key = 0;
  let draws = 0;
  const result = stepNativePostPublicationTail(state, () => { draws++; return 0; }, input);
  assert(result.events[0].steps === 2 && result.events.filter(event => event.kind === "prediction-frame")
    .map(event => event.frameId).join() === "211,212" && result.events.at(-1).point.x === 212 &&
    result.state.words === state.words && result.state.cursor === 0 &&
    result.state.callStack.length === 0 && result.state.actionState.callDepth === 0 &&
    result.state.selector.cursor === 1 && draws === 2, "Child queue or selector cursor replaced the root snapshot");
  const replay = stepNativePrimaryUpdate(result.state, input, () => { draws++; return 0; });
  assert(replay.frameId === 211 && replay.state.selector.cursor === 2 && draws === 3,
    "Saved selector consumption failed to rewind or raw lookahead randomness was rewound");
});
test("prediction returns through child completion and consumes the parent's alignment frame before restoring", () => {
  const { state, input } = positionalPredictionFixture([0x40000027, 42, 1, 102, 103, 104, 0x40000006]);
  input.actionBoundary = { ...storedActionFixture([storedAction(42, 1, 1, [[201]])]), partner: null };
  state.positionalAlignment.key = 0;
  const result = stepNativePostPublicationTail(state, null, input);
  const frames = result.events.filter(event => event.kind === "prediction-frame");
  assert(frames.map(event => event.frameId).join() === "201,103,104" &&
    frames[1].events.some(event => event.kind === "call-return") &&
    frames[1].events.some(event => event.kind === "alignment-frame" && event.frameId === 102) &&
    result.state.actionState.plannedState === state.actionState.plannedState &&
    result.state.scriptFrameCount === state.scriptFrameCount && result.state.selector.cursor === 0 &&
    result.state.words === state.words && result.state.callStack.length === 0,
    "Prediction failed to return from the child or restored the child's queue instead of the root");
});
test("nested alignment inside a child consumes the root snapshot and later calls retain their selector progress", () => {
  const { state, input } = positionalPredictionFixture([0x40000027, 42, 1, 102, 103, 104, 0x40000006]);
  input.actionBoundary = { ...storedActionFixture([storedAction(42, 1, 1,
    [[201, 0x40000004, -3, 900, 900, 0x40000005, 202, 203]])]), partner: null };
  const result = stepNativePostPublicationTail(state, null, input);
  const frames = result.events.filter(event => event.kind === "prediction-frame");
  assert(frames.map(event => event.frameId).join() === "201,202,201" &&
    frames[1].events.some(event => event.kind === "prediction-snapshot" && event.reused) &&
    result.events.some(event => event.kind === "prediction-restore-skipped") &&
    result.state.callStack.length === 1 && result.state.callStack[0].words.join() === state.words.join() &&
    result.state.selector.cursor === 1 && result.state.actionState.field32ec === 0,
    "Child alignment failed to restore/delete the root snapshot or rewound later preparation");
});
test("prediction snapshots created inside child queues restore their own cursor and actor state", () => {
  const { state, input } = positionalPredictionFixture([0x40000027, 42, 1, 102, 0x40000006]);
  input.actionBoundary = { ...storedActionFixture([storedAction(42, 1, 1,
    [[201, 0x40000004, -11, 120, 230, 0x40000005, 202, 203]])]), partner: null };
  const child = stepNativePrimaryUpdate({ ...state, deferredAlignment: false }, input);
  assert(child.state.callStack.length === 1, "Fixture did not enter a native child queue");
  const before = JSON.stringify(child.state), result = stepNativePrimaryUpdate(child.state, input);
  assert(result.frameId === 202 && result.state.cursor === result.state.words.indexOf(203) &&
    result.events.some(event => event.kind === "prediction-snapshot" && !event.reused && event.depth === 1) &&
    result.events.some(event => event.kind === "prediction-restored" && event.depth === 1) &&
    result.events.find(event => event.kind === "prediction-frame").frameId === 203 &&
    result.state.actionState.callDepth === 1 && result.state.actionState.currentAction === 42 &&
    result.state.actionState.field32ec === 0 && result.state.selector.cursor === 1 &&
    result.state.scriptFrameCount === 2 && result.state.positionalAlignment.increment.join() === "5,10" &&
    JSON.stringify(result.state.callStack) === JSON.stringify(child.state.callStack) &&
    JSON.stringify(child.state) === before, "Child-owned snapshot restored the root or retained predicted actor state");
});
test("child-owned prediction retains progressed parent cursors after returning at either allocated depth", () => {
  for (const depth of [1, 2]) {
    const parent = [0x40000027, 42, 1, 102, 103, 104, 105, 106, 0x40000006];
    const { state, input } = positionalPredictionFixture(depth === 1 ? parent : [0x40000027, 43, 1, 902, 903]);
    input.actionBoundary = { ...storedActionFixture([
      storedAction(42, 1, 1, [[201, 0x40000055, 0, 202, 203, 0x40000011]]),
      storedAction(43, 1, 1, [parent]),
    ]), partner: null };
    const child = stepNativePrimaryUpdate({ ...state, deferredAlignment: false }, input);
    const saved = { ...child.state, deferredAlignment: true }, before = JSON.stringify(saved);
    const result = stepNativePostPublicationTail(saved, null, input), restoredParent = result.state.callStack.at(-1);
    assert(result.events.filter(event => event.kind === "prediction-frame").map(event => event.frameId).join() === "103,104" &&
      result.state.cursor === saved.cursor && result.state.words === saved.words &&
      result.state.actionState.callDepth === depth && result.state.selector.cursor === depth &&
      result.state.scriptFrameCount === saved.scriptFrameCount &&
      restoredParent.cursor === restoredParent.words.indexOf(105) &&
      result.state.blockState.previousResults.every(value => value === 0) &&
      JSON.stringify(saved) === before, "Child restore rewound parent progress or failed to restore actor counters");
    const resumed = stepNativePrimaryUpdate(result.state, input);
    assert(resumed.frameId === 106 && resumed.state.actionState.callDepth === depth - 1,
      "Restored parent cursor was rejected or returned to the original call instead of its progressed boundary");
  }
});
test("child-owned prediction retains a reused queue and overwritten parent metadata even across frame-free calls", () => {
  const { state, input } = positionalPredictionFixture([0x40000027, 42, 1, 0x40000002, 7,
    0x40000027, 44, 1, 102, 103, 104, 105, 106, 0x40000006]);
  const inventory = storedActionFixture([
    storedAction(42, 1, 1, [[201, 0x40000055, 0, 202, 203, 0x40000011]]),
    storedAction(44, 1, 1, [[0x40000003, 0x40000009, 19]]),
    storedAction(7, 1, 1, [[]]),
  ]);
  input.actionBoundary = { ...inventory, partner: null };
  const child = stepNativePrimaryUpdate({ ...state, deferredAlignment: false }, input);
  const result = stepNativePostPublicationTail({ ...child.state, deferredAlignment: true }, null, input);
  const frames = result.events.filter(event => event.kind === "prediction-frame"), parent = result.state.callStack[0];
  assert(frames[0].events.filter(event => event.kind === "call-return").length === 2 &&
    frames[0].events.some(event => event.kind === "call-enter" && event.actionId === 44) &&
    frames.map(event => event.frameId).join() === "103,104" &&
    result.state.words.join() === prepareNativeStoredAction(44, inventory).words.join() &&
    result.state.cursor === child.state.cursor && result.state.actionState.currentAction === 42 &&
    parent.currentAction === 7 && parent.plannedState === 9 && parent.cursor === parent.words.indexOf(105) &&
    result.state.selector.cursor === 1 &&
    result.events.some(event => event.kind === "prediction-restored" && event.depth === 1 && event.queueChanged),
    "Inactive queue storage or saved parent metadata was lost between two returns in one update");
  input.contacts = { contactPredicate64: true, species: "cat",
    ballPoint: (key, rect) => ({ x: rect.left + key, y: rect.top + key }), emitContact: () => {} };
  const resumed = stepNativePrimaryUpdate(result.state, input);
  assert(resumed.frameId === 106 && resumed.state.actionState.currentAction === 7 &&
    resumed.state.actionState.plannedState === 9 && resumed.state.cueMask === 1 << 19,
    "Reused child words or overwritten parent return fields were replaced by snapshot values");
});
test("child-owned prediction preserves a completed parent's rebuilt queue and zero cursor", () => {
  const { state, input } = positionalPredictionFixture([0x40000027, 42, 1, 0x40000003]);
  input.actionBoundary = { ...storedActionFixture([
    storedAction(42, 1, 1, [[201, 0x40000055, 0, 202, 203, 0x40000011]]),
  ]), partner: null };
  const child = stepNativePrimaryUpdate({ ...state, deferredAlignment: false }, input);
  const result = stepNativePostPublicationTail({ ...child.state, deferredAlignment: true }, null, input);
  const parent = result.state.callStack[0];
  assert(parent.words.join() === String(0x40000003) && parent.cursor === 0 &&
    parent.plannedState === 9 && parent.currentAction === -1 && result.state.cursor === child.state.cursor &&
    result.state.actionState.callDepth === 1, "Child restore resurrected a completed parent program or reset its saved fields");
  const resumed = stepNativePrimaryUpdate(result.state, input);
  assert(resumed.complete && resumed.state.callStack.length === 0 && resumed.state.cursor === 0 &&
    resumed.state.words.join() === String(0x40000003), "Restored parent zero cursor could not finish normally");
});
test("a reused child queue rejects a saved cursor beyond its new words without reviving the old program", () => {
  const { state, input } = positionalPredictionFixture([0x40000027, 42, 1, 0x40000027, 44, 1, 102, 103, 104]);
  input.actionBoundary = { ...storedActionFixture([
    storedAction(42, 1, 1, [[201, 202, 203, 0x40000055, 0, 204, 205, 0x40000011]]),
    storedAction(44, 1, 1, [[]]),
  ]), partner: null };
  let child = stepNativePrimaryUpdate({ ...state, deferredAlignment: false }, input);
  child = stepNativePrimaryUpdate(child.state, input);
  child = stepNativePrimaryUpdate(child.state, input);
  const saved = { ...child.state, deferredAlignment: true }, before = JSON.stringify(saved);
  let error;
  try { stepNativePostPublicationTail(saved, null, input); } catch (caught) { error = caught; }
  assert(error instanceof Error && /cursor.*boundary/.test(error.message) && JSON.stringify(saved) === before,
    "Invalid child queue restoration was clamped, revived old words or mutated its input");
});
test("child snapshots restore inherited block counters only while shared parent cursors still match them", () => {
  for (const skipped of [false, true]) {
    const { state, input } = positionalPredictionFixture([
      0x40000055, 1, 0x40000027, 42, 1, 102, 0x40000011, 103, 104, 0x40000006,
    ]);
    input.actionBoundary = { ...storedActionFixture([
      storedAction(42, 1, 1, [skipped ? [201, 0x40000055, 0, 202, 203, 0x40000011] : [201, 202, 203]]),
    ]), partner: null };
    const child = stepNativePrimaryUpdate({ ...state, deferredAlignment: false }, input);
    const saved = { ...child.state, deferredAlignment: true }, before = JSON.stringify(saved);
    let result, error;
    try { result = stepNativePostPublicationTail(saved, null, input); } catch (caught) { error = caught; }
    if (skipped) {
      assert(error instanceof Error && /block stack does not match/.test(error.message),
        "Restore revived a parent loop already exited by its shared cursor");
    } else {
      assert(!error && result.state.blockState.stack.length === 1 &&
        JSON.stringify(result.state.blockState) === JSON.stringify(saved.blockState) &&
        result.state.callStack[0].cursor === saved.callStack[0].cursor,
        "Child restoration lost the inherited active loop or its remaining count");
    }
    assert(JSON.stringify(saved) === before, "Child block restoration mutated its caller");
  }
});
test("nested prediction can consume a root snapshot then create and consume a child-owned snapshot", () => {
  const { state, input } = positionalPredictionFixture([0x40000027, 42, 1, 102, 103, 104, 105, 0x40000006]);
  input.actionBoundary = { ...storedActionFixture([storedAction(42, 1, 1,
    [[201, 0x40000004, -3, 900, 900, 0x40000005, 202, 203]])]), partner: null };
  const result = stepNativePostPublicationTail(state, null, input);
  const frames = result.events.filter(event => event.kind === "prediction-frame");
  const snapshots = frames.flatMap(frame => frame.events.filter(event => event.kind === "prediction-snapshot"));
  assert(frames.map(event => event.frameId).join() === "201,202,201,202" &&
    snapshots.length === 2 && snapshots[0].reused && snapshots[0].depth === 0 &&
    !snapshots[1].reused && snapshots[1].depth === 1 &&
    frames[3].events.some(event => event.kind === "prediction-restored" && event.depth === 1) &&
    result.events.some(event => event.kind === "prediction-restore-skipped") &&
    result.state.cursor === result.state.words.indexOf(203) && result.state.callStack.length === 1 &&
    result.state.selector.cursor === 1 && result.state.actionState.field32ec === 0,
    "Snapshot recreation retained the old owner queue or incorrectly restored the outer root");
});
test("prediction counts loop frames lexically but executes and restores native loop counters", () => {
  const { state, input } = positionalPredictionFixture([0x40000055, 3, 102, 0x40000011, 103, 0x40000006]);
  state.positionalAlignment.key = 0;
  const result = stepNativePostPublicationTail(state, null, input);
  assert(result.events[0].steps === 2 && result.events.filter(event => event.kind === "prediction-frame")
    .map(event => event.frameId).join() === "102,102" && result.events.at(-1).point.x === 102 &&
    result.state.cursor === 0 && result.state.blockState.stack.length === 0 &&
    result.state.blockState.previousResults.every(value => value === 0),
    "Prediction multiplied the lexical count or retained speculative loop bookkeeping");
});
test("prediction can begin inside an active loop and restores its saved cursor and remaining count", () => {
  const fixture = positionalPredictionFixture([0x40000055, 3, 102, 0x40000011, 103, 0x40000006]);
  const first = stepNativePrimaryUpdate({ ...fixture.state, deferredAlignment: false }, fixture.input);
  const state = { ...first.state, deferredAlignment: true }, before = JSON.stringify(state);
  const result = stepNativePostPublicationTail(state, null, fixture.input);
  assert(result.events[0].steps === 1 &&
    result.events.find(event => event.kind === "prediction-frame").frameId === 102 &&
    result.state.cursor === 3 && result.state.blockState.stack[0].remaining === 3 &&
    JSON.stringify(state) === before, "Active-loop prediction failed to restore actor-owned block counters");
});
test("callback prediction samples skipped random frames and retains completion-rewritten queue contents", () => {
  const { state, input } = positionalPredictionFixture([0x40000056, 7, 9,
    0x4000002f, 102, 103, 0x40000011, 104, 105, 0x40000006]);
  state.positionalAlignment.key = 0;
  let draws = 0; const calls = [];
  input.resolveCallback = (type, parameter) => { calls.push([type, parameter]); return 0; };
  const result = stepNativePostPublicationTail(state, () => (++draws === 1 ? 0 : 4), input);
  assert(result.events[0].steps === 3 && draws === 2 && JSON.stringify(calls) === "[[7,9]]" &&
    result.events.filter(event => event.kind === "prediction-frame").map(event => event.frameId).join() === "104,105," &&
    result.state.words.join() === String(0x40000003) && result.state.cursor === 0 &&
    result.state.blockState.stack.length === 0 && result.events.at(-1).point.x === 105 &&
    result.events.some(event => event.kind === "prediction-restored" && event.queueChanged),
    "Prediction executed the lexical scan, rewound random/callback effects or resurrected an overwritten queue");
});
test("chance and else blocks execute during prediction without replacing the lexical scan count", () => {
  const { state, input } = positionalPredictionFixture([0x40000057, 0, 102, 0x40000011,
    0x40000059, 103, 0x40000011, 104, 0x40000006]);
  let draws = 0;
  const result = stepNativePostPublicationTail(state, () => { draws++; return 0; }, input);
  const frames = result.events.filter(event => event.kind === "prediction-frame");
  assert(result.events[0].steps === 3 && draws === 1 && frames.map(event => event.frameId).join() === "103,104," &&
    frames[0].events.filter(event => event.kind === "block").map(event => event.count).join() === "0,1" &&
    result.state.blockState.previousResults.every(value => value === 0),
    "Chance/else used a scan-time draw or leaked speculative previous results");
});
test("pending alignment frames are consumed in prediction while the number of full updates stays lexical", () => {
  const { state, input } = positionalPredictionFixture([102, 103, 0x40000006]);
  state.actionState.alignmentPending = true;
  const result = stepNativePostPublicationTail(state, null, input);
  const frames = result.events.filter(event => event.kind === "prediction-frame");
  assert(frames.map(event => event.frameId).join() === "103," &&
    frames[0].events.some(event => event.kind === "alignment-frame" && event.frameId === 102) &&
    result.state.actionState.alignmentPending && result.state.words.join() === String(0x40000003) &&
    result.state.cursor === 0, "Prediction counted yields instead of native updates or undid shared queue rewriting");
});
test("prediction completion rewrites shared words and only restores a representable saved cursor", () => {
  for (const cursor of [0, 1]) {
    const { state, input } = positionalPredictionFixture([101, 102, 103]); state.cursor = cursor;
    const result = stepNativePostPublicationTail(state, null, input);
    assert(result.state.words.join() === String(0x40000003) && result.state.cursor === cursor,
      "Completion restore put old words back or reset the saved cursor");
    const next = stepNativePrimaryUpdate(result.state, input);
    assert(next.complete && next.state.cursor === 0 && next.state.words[0] === 0x40000003,
      "Restored queue could not continue through native completion handling");
  }
  const { state, input } = positionalPredictionFixture([101, 102, 103]); state.cursor = 2;
  let error;
  try { stepNativePostPublicationTail(state, null, input); } catch (caught) { error = caught; }
  assert(error instanceof Error && /cursor.*boundary/.test(error.message) && state.words.length === 3 && state.cursor === 2,
    "An out-of-bounds native restore was clamped, silently rewound or mutated its input");
});
test("recursive positional prediction has a shared depth budget rather than exhausting the JS call stack", () => {
  const words = Array.from({ length: NATIVE_PRIMARY_LIMITS.predictionDepth + 1 },
    (_, index) => [0x40000004, -3, 0, 0, 0x40000005, 100 + index]).flat();
  words.push(0x40000006);
  const { state, input } = positionalPredictionFixture(words);
  state.positionalAlignment = { ...state.positionalAlignment, key: -3, target: { x: 0, y: 0 } };
  const before = JSON.stringify(state); let error;
  try { stepNativePostPublicationTail(state, null, input); } catch (caught) { error = caught; }
  assert(error instanceof Error && /prediction depth budget/.test(error.message) && JSON.stringify(state) === before,
    "Nested prediction overflowed the host stack or failed to enforce the explicit depth budget");
});
test("nested predictions share an update budget across snapshot destruction and recreation", () => {
  for (const secondary of [false, true]) for (const count of [1366, 1367]) {
    const { state, input } = positionalPredictionFixture([0x40000005, ...Array(count).fill(102), 0x40000006]);
    state.positionalAlignment = { ...state.positionalAlignment, setupPending: true, key: -3, target: { x: 0, y: 0 } };
    if (secondary) {
      state.slots = [secondaryScriptSlot({ words: [201], repeats: 999 })];
      input.secondary = { actions: [{ id: 42, variants: [[201]] }] };
    }
    let error, work = 0;
    input.work = () => { work++; };
    try { stepNativePostPublicationTail(state, null, input); } catch (caught) { error = caught; }
    assert(work === NATIVE_PRIMARY_LIMITS.predictionUpdates * 23 &&
      (count === 1366 ? error === undefined : error instanceof Error && /prediction update budget/.test(error.message)),
      `Expected exactly 4096 updates ${count === 1366 ? "without" : "before"} failure (secondary=${secondary}), got ${work / 23}: ${error?.message ?? "no error"}`);
  }
});
test("prediction sink failures propagate without retrying already delivered invalidations", () => {
  const { state, input } = positionalPredictionFixture(), failure = new Error("parent invalidation failed");
  state.actorGeometry.field13c = true; state.actorGeometry.dirtyRegions = [];
  let calls = 0, error;
  input.publication = { owner: { kind: "sprite", emitInvalidation: () => { if (++calls === 2) throw failure; } } };
  try { stepNativePostPublicationTail(state, null, input); } catch (caught) { error = caught; }
  assert(error === failure && calls === 2 && state.cursor === 0 && state.actionState.field32ec === 0,
    "Prediction swallowed a failure, retried effects or left the input marked as predicting");
});
function sceneContactFixture(mask = 0) {
  const delivered = [];
  return { state: { actionState: { field32ec: 0 }, cueMask: mask, previousHoldPoint: { x: -9, y: -9 } },
    input: { contactPredicate64: true, species: "cat", actorDrawRect: { left: 100, top: 200, right: 121, bottom: 240 },
      ballPoint: (key, rect) => ({ x: rect.left + key, y: rect.top + key }),
      emitContact: event => { delivered.push(event); } }, delivered };
}
test("scene contacts dispatch paired foot cues in key order with primary precedence and species bytes", () => {
  for (const species of ["cat", "dog"]) {
    const { state, input, delivered } = sceneContactFixture(
      (1 << 19) | (1 << 23) | (1 << 24) | (1 << 21) | (1 << 26) | (1 << 27));
    input.species = species;
    const before = JSON.stringify(state), result = dispatchNativeSceneContacts(state, input);
    assert(delivered.map(event => `${event.key}:${event.contactKind}`).join() === "6:0,7:1,8:0,9:1,null:2" &&
      delivered.every(event => event.species === (species === "cat" ? 0 : 1) && !event.flag),
      "Contact pairing, ordering, primary precedence or species-byte mapping differs");
    assert(delivered[0].point.x === 106 && delivered[0].point.y === 206 &&
      delivered[4].point.x === 110 && delivered[4].point.y === 240 &&
      result.state === state && JSON.stringify(state) === before, "Contact location used stale hold/working coordinates or mutated actor state");
    delivered[0].point.x = -100;
    assert(result.events[0].point.x === 106, "Effect sink and returned event share mutable point storage");
  }
});
test("each foot contact resolves its point immediately before delivery and retains the inverted predicate", () => {
  const { state, input } = sceneContactFixture((1 << 19) | (1 << 20)), calls = [];
  input.contactPredicate64 = false;
  input.ballPoint = (key, rect) => { calls.push(`point:${key}:${rect.left}`); rect.left = -1; return { x: key, y: 0 }; };
  input.emitContact = event => {
    calls.push(`emit:${event.key}:${event.flag}`);
    input.contactPredicate64 = true;
  };
  dispatchNativeSceneContacts(state, input);
  assert(calls.join() === "point:6:100,emit:6:true,point:7:100,emit:7:true" && input.actorDrawRect.left === 100,
    "Contact points were eagerly batched, predicate was resampled, or rectangle input was mutated");
});
test("cue 27 samples actual rectangle bottom-center with signed midpoint wrapping", () => {
  const { state, input, delivered } = sceneContactFixture(1 << 27);
  input.actorDrawRect = { left: 0x7fffffff, right: 0x7fffffff, top: -100, bottom: 7 };
  delete input.ballPoint;
  dispatchNativeSceneContacts(state, input);
  assert(delivered.length === 1 && delivered[0].point.x === -1 && delivered[0].point.y === 7 &&
    delivered[0].contactKind === 2, "Cue 27 used the saved hold point, geometric Y midpoint or a foot query");
});
test("contact script gate bypasses all inputs but zero cues still require the native predicate", () => {
  const state = { actionState: { field32ec: 1 } };
  assert(dispatchNativeSceneContacts(state).events[0].reason === "script-mode", "Script-mode gate read contact dependencies");
  state.actionState.field32ec = 0; state.cueMask = 0x80000001;
  assert(dispatchNativeSceneContacts(state, { contactPredicate64: false }).events.length === 0,
    "Unrelated cues invented contact effects or required unused geometry");
  let error;
  try { dispatchNativeSceneContacts(state, {}); } catch (caught) { error = caught; }
  assert(error instanceof Error, "Uncued contact invocation skipped its predicate contract");
});
test("no-area constraints do not suppress contact dispatch and contacts do not consume cue bits", () => {
  const fixture = sceneConstraintFixture(), contacts = sceneContactFixture(1 << 19);
  fixture.state.cueMask = contacts.state.cueMask;
  const constrained = stepNativeSceneConstraints(fixture.state, { ...fixture.input, scene: null });
  const first = dispatchNativeSceneContacts(constrained.state, contacts.input);
  dispatchNativeSceneContacts(first.state, contacts.input);
  assert(contacts.delivered.length === 2 && first.state.cueMask === 1 << 19 &&
    first.state.geometry.drawRect.left === 20, "Contact dispatch was gated by room eligibility or consumed its cue bit");
});
test("contact dispatch rejects missing sinks, invalid snapshots and asynchronous results", () => {
  for (const prepare of [
    state => { delete state.actionState; },
    state => { state.cueMask = -1; },
    (state, input) => { delete input.contactPredicate64; },
    (state, input) => { delete input.actorDrawRect; },
    (state, input) => { input.species = "unknown"; },
    (state, input) => { delete input.ballPoint; },
    (state, input) => { input.ballPoint = () => Promise.resolve({ x: 0, y: 0 }); },
    (state, input) => { input.ballPoint = () => ({ x: .5, y: 0 }); },
    (state, input) => { delete input.emitContact; },
    (state, input) => { input.emitContact = () => Promise.resolve(); },
    (state, input) => { input.emitContact = () => true; },
  ]) {
    const { state, input } = sceneContactFixture(1 << 19); prepare(state, input);
    const before = JSON.stringify(state);
    let error;
    try { dispatchNativeSceneContacts(state, input); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify(state) === before, "Invalid contact dispatch silently succeeded or changed actor state");
  }
});
test("contact sink failures propagate in order without retrying earlier effects", () => {
  const { state, input } = sceneContactFixture((1 << 19) | (1 << 20) | (1 << 21));
  const calls = [], failure = new Error("Contact sink failed"), before = JSON.stringify(state);
  input.emitContact = event => { calls.push(event.key); if (event.key === 7) throw failure; };
  let error;
  try { dispatchNativeSceneContacts(state, input); } catch (caught) { error = caught; }
  assert(error === failure && calls.join() === "6,7" && JSON.stringify(state) === before,
    "Contact failure was swallowed, later contacts ran, or prior external effects were retried");
});
function actorGeometryFixture() {
  return { state: { geometry: { drawRect: { left: 100, top: 100, right: 120, bottom: 120 } },
    previousHoldPoint: { x: -7, y: -8 }, ballState: new Uint8Array(0x134),
    actorGeometry: { drawRect: { left: 10, top: 20, right: 30, bottom: 40 },
      auxiliaryRect: { left: 1, top: 2, right: 3, bottom: 4 }, dirtyRegions: [{ left: 2, top: 3, right: 4, bottom: 5 }],
      field137: false, field13c: false, field3665: true, field3bcc: false } },
    input: { owner: { kind: "area" },
      scene: { matchesActor: false, bounds: { left: 0, top: 0, right: 200, bottom: 200 } } } };
}
test("actor publication clears auxiliary geometry and dirties the actor without replacing the working rectangle", () => {
  const { state, input } = actorGeometryFixture(), before = JSON.stringify(state);
  const result = setNativeActorDrawRect(state, state.geometry.drawRect, input), actor = result.state.actorGeometry;
  assert(actor.drawRect.left === 100 && actor.field3bcc && actor.field137 && actor.field13c &&
    Object.values(actor.auxiliaryRect).every(value => value === 0), "Rectangle publication omitted native invalidation");
  assert(result.state.geometry === state.geometry && result.state.ballState === state.ballState &&
    result.state.previousHoldPoint === state.previousHoldPoint && actor.dirtyRegions === state.actorGeometry.dirtyRegions &&
    JSON.stringify(state) === before, "Publication altered working geometry, saved hold point, pose or input state");
  result.events[0].drawRect.left = -100;
  assert(actor.drawRect.left === 100, "Published rectangle shares storage with its event");
});
test("actor bounds gates avoid unused scene dependencies but still invalidate geometry", () => {
  for (const [owner, enabled, reason] of [[null, true, "no-area"], [{ kind: "host" }, true, "no-area"],
    [{ kind: "area" }, false, "disabled"]]) {
    const { state } = actorGeometryFixture(); state.actorGeometry.field3665 = enabled;
    const result = setNativeActorDrawRect(state, state.geometry.drawRect, { owner });
    assert(result.events.at(-1).reason === reason && result.state.actorGeometry.field137 &&
      result.state.actorGeometry.field13c, "Bounds gate skipped invalidation or required unused scene state");
  }
});
test("parent-sprite invalidation forwards new rectangle before old regions only when field13c is set", () => {
  for (const dirty of [false, true]) {
    const { state } = actorGeometryFixture(), calls = []; state.actorGeometry.field13c = dirty;
    const result = setNativeActorDrawRect(state, state.geometry.drawRect, {
      owner: { kind: "sprite", emitInvalidation: event => { calls.push(event); } } });
    assert(calls.map(event => event.slot).join() === (dirty ? "72,68" : "68") &&
      calls.every(event => event.force) && !result.state.actorGeometry.field137 &&
      result.state.actorGeometry.field13c === dirty, "Parent invalidation order or child dirty flags differ");
    assert(calls.at(-1).regions[0].left === 2, "Dirty region collection was confused with a rectangle");
    calls.at(-1).regions[0].left = 500;
    assert(state.actorGeometry.dirtyRegions[0].left === 2 &&
      result.events.find(event => event.slot === 0x44).regions[0].left === 2,
      "Owner sink shares dirty region storage with state or events");
    if (dirty) {
      assert(calls[0].rect.left === 100, "Parent received the pre-publication rectangle");
      calls[0].rect.left = 400;
      assert(result.state.actorGeometry.drawRect.left === 100 &&
        result.events.find(event => event.slot === 0x48).rect.left === 100, "Parent rect request aliases state or events");
    }
  }
});
test("parent invalidation delivers even an empty dirty-region collection", () => {
  const { state } = actorGeometryFixture(), calls = [];
  state.actorGeometry.dirtyRegions = [];
  setNativeActorDrawRect(state, state.geometry.drawRect,
    { owner: { kind: "sprite", emitInvalidation: event => { calls.push(event); } } });
  assert(calls.length === 1 && calls[0].slot === 0x44 && calls[0].regions.length === 0,
    "Empty dirty regions incorrectly bypassed the parent's dirty flag update");
});
test("actor bounds select game bounds for an absent scene or matching reference sprite", () => {
  for (const scene of [null, { matchesActor: true }, { matchesActor: false,
    bounds: { left: 20, top: 30, right: 60, bottom: 70 } }]) {
    const { state } = actorGeometryFixture();
    const input = { owner: { kind: "area" }, scene };
    if (scene?.matchesActor === false) {
      Object.defineProperty(input, "gameBounds", { get() { throw new Error("Unused game bounds read"); } });
    } else input.gameBounds = { left: 0, top: 0, right: 50, bottom: 50 };
    const result = setNativeActorDrawRect(state, { left: 80, top: 90, right: 100, bottom: 110 }, input);
    const actor = result.state.actorGeometry, game = scene === null || scene.matchesActor;
    assert(actor.drawRect.right === (game ? 50 : 60) && actor.drawRect.bottom === (game ? 50 : 70) &&
      result.events.find(event => event.kind === "actor-bounds").source === (game ? "game" : "scene"),
      "Scene identity gate chose the wrong bounds");
  }
});
test("actor clamps right bottom left top once and retains oversized rectangles", () => {
  const { state, input } = actorGeometryFixture();
  input.scene.bounds = { left: 0, top: 0, right: 10, bottom: 10 };
  const result = setNativeActorDrawRect(state, { left: -15, top: -25, right: 15, bottom: 25 }, input);
  assert(result.events.filter(event => event.kind === "actor-edge").map(event => event.edge).join() ===
    "right,bottom,left,top", "Actor bounds correction order differs");
  assert(JSON.stringify(result.state.actorGeometry.drawRect) === JSON.stringify({ left: 0, top: 0, right: 30, bottom: 50 }) &&
    result.events.filter(event => event.kind === "actor-invalidation").length === 2,
    "Oversized actor was resized, repeatedly clamped or failed to invalidate after correction");
});
test("an actor exactly on bounds does not receive a second invalidation or an auxiliary rectangle", () => {
  const { state, input } = actorGeometryFixture(), rect = input.scene.bounds;
  const result = setNativeActorDrawRect(state, rect, input);
  assert(result.events.map(event => event.kind).join() === "actor-rectangle,actor-invalidation,actor-bounds" &&
    Object.values(result.state.actorGeometry.auxiliaryRect).every(value => value === 0),
    "Equality triggered correction or retained the cleared auxiliary cache");
});
test("actor auxiliary correction uses midpoint differences rather than the edge translation", () => {
  const { state, input } = actorGeometryFixture();
  input.scene.bounds = { left: 1, top: 0, right: 100, bottom: 100 };
  const result = setNativeActorDrawRect(state, { left: -1, top: 0, right: 0, bottom: 1 }, input);
  assert(result.state.actorGeometry.drawRect.left === 1 && result.state.actorGeometry.drawRect.right === 2 &&
    result.state.actorGeometry.auxiliaryRect.left === 0 && result.state.actorGeometry.auxiliaryRect.right === 1,
    "Auxiliary rectangle incorrectly copied corrected geometry instead of truncated midpoint movement");
});
test("an all-zero actual rectangle keeps the auxiliary sentinel after bounds correction", () => {
  const { state, input } = actorGeometryFixture();
  input.scene.bounds = { left: 10, top: 20, right: 30, bottom: 40 };
  const result = setNativeActorDrawRect(state, { left: 0, top: 0, right: 0, bottom: 0 }, input);
  assert(result.state.actorGeometry.drawRect.left === 10 && result.state.actorGeometry.drawRect.top === 20 &&
    Object.values(result.state.actorGeometry.auxiliaryRect).every(value => value === 0) &&
    !result.events.some(event => event.kind === "actor-auxiliary-rectangle"), "Zero auxiliary sentinel was translated");
});
test("actor edge and midpoint arithmetic preserves signed32 wrapping independently", () => {
  const { state, input } = actorGeometryFixture();
  input.scene.bounds = { left: 0x7ffffffe, top: 0, right: 0x7fffffff, bottom: 10 };
  const result = setNativeActorDrawRect(state, { left: -0x80000000, top: 0, right: -0x7fffffff, bottom: 2 }, input);
  assert(result.events.find(event => event.kind === "actor-edge").value === -2 &&
    result.state.actorGeometry.drawRect.left === 0x7ffffffe &&
    result.state.actorGeometry.auxiliaryRect.left === 0x7fffffff &&
    result.state.actorGeometry.auxiliaryRect.right === -0x80000000, "Signed wrapping was replaced by geometric arithmetic");
});
test("hold-point setter returns the actual post-clamp point and not the requested target", () => {
  const { state, input } = actorGeometryFixture();
  state.actorGeometry.drawRect = { left: 20, top: 20, right: 30, bottom: 30 };
  input.scene.bounds = { left: 0, top: 0, right: 10, bottom: 10 };
  const before = JSON.stringify(state), result = setNativeActorHoldPoint(state, { x: 3, y: 4 }, input);
  assert(result.point.x === 5 && result.point.y === 5 && result.state.actorGeometry.drawRect.left === 0 &&
    result.state.actorGeometry.drawRect.top === 0 && JSON.stringify(state) === before,
    "Hold-point placement skipped bounds, returned the request or mutated its input");
});
test("hold-point setter preserves native signed midpoint behavior across zero and integer wrap", () => {
  const { state } = actorGeometryFixture();
  state.actorGeometry.drawRect = { left: 0, top: 0, right: 1, bottom: 1 };
  const negative = setNativeActorHoldPoint(state, { x: -1, y: -1 }, { owner: null });
  assert(negative.state.actorGeometry.drawRect.left === -1 && negative.point.x === 0 && negative.point.y === 0,
    "Odd negative rectangles were forced to the requested midpoint");
  state.actorGeometry.drawRect = { left: 0x7fffffff, top: 0, right: 0x7fffffff, bottom: 0 };
  const wrapped = setNativeActorHoldPoint(state, { x: 0, y: 0 }, { owner: null });
  assert(wrapped.state.actorGeometry.drawRect.left === -0x80000000 && wrapped.point.x === 0,
    "Hold-point offset or final midpoint did not wrap signed32");
});
test("publication rejects incomplete snapshots and missing reached owner or bounds dependencies", () => {
  for (const prepare of [
    (state, input) => { delete state.actorGeometry; },
    (state, input) => { state.actorGeometry.field3665 = 1; },
    (state, input) => { state.actorGeometry.auxiliaryRect.left = .5; },
    (state, input) => { delete input.owner; },
    (state, input) => { input.owner = { kind: "unknown" }; },
    (state, input) => { delete input.scene; },
    (state, input) => { input.scene = { matchesActor: true }; },
    (state, input) => { input.scene.bounds.left = .5; },
    (state, input) => { input.owner = { kind: "sprite" }; },
    (state, input) => { input.owner = { kind: "sprite", emitInvalidation: () => {} }; delete state.actorGeometry.dirtyRegions; },
    (state, input) => { input.owner = { kind: "sprite", emitInvalidation: () => Promise.resolve() }; },
  ]) {
    const { state, input } = actorGeometryFixture(); prepare(state, input);
    const before = JSON.stringify(state);
    let error;
    try { setNativeActorDrawRect(state, state.geometry.drawRect, input); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify(state) === before, "Invalid publication silently succeeded or mutated state");
  }
  const { state } = actorGeometryFixture();
  let error;
  try { setNativeActorHoldPoint(state, { x: .5, y: 0 }, { owner: null }); } catch (caught) { error = caught; }
  assert(error instanceof Error, "Invalid hold target was rounded silently");
});
test("owner invalidation failures propagate without retrying or delivering later requests", () => {
  for (const slot of [0x48, 0x44]) {
    const { state } = actorGeometryFixture(), calls = [], failure = new Error("Owner failed");
    state.actorGeometry.field13c = true;
    const before = JSON.stringify(state);
    let error;
    try {
      setNativeActorDrawRect(state, state.geometry.drawRect, { owner: { kind: "sprite", emitInvalidation: event => {
        calls.push(event.slot); if (event.slot === slot) throw failure;
      } } });
    } catch (caught) { error = caught; }
    assert(error === failure && calls.join() === (slot === 0x48 ? "72" : "72,68") && JSON.stringify(state) === before,
      "Owner failure was hidden, retried, or continued through later effects");
  }
});
test("contacts sample old actor geometry before publishing the working rectangle", () => {
  const { state, input } = actorGeometryFixture(), contacts = sceneContactFixture(1 << 19), points = [];
  state.actionState = contacts.state.actionState; state.cueMask = contacts.state.cueMask;
  const dispatched = dispatchNativeSceneContacts(state, { ...contacts.input, actorDrawRect: state.actorGeometry.drawRect,
    emitContact: event => { points.push(event.point); } });
  const published = setNativeActorDrawRect(dispatched.state, dispatched.state.geometry.drawRect, input);
  assert(points[0].x === 16 && points[0].y === 26 && published.state.actorGeometry.drawRect.left === 100 &&
    state.actorGeometry.drawRect.left === 10, "Publication occurred before contact sampling or changed prior state");
});
test("native foot rasterization preserves top-down rows, opaque zero and transparent gaps", () => {
  const frame = { width: 3, height: 2, indices: [null, 0, 255, 7, null, 1] };
  const palette = Array.from({ length: 256 }, (_, index) => `#${index.toString(16).padStart(2, "0").repeat(3)}`);
  const before = JSON.stringify({ frame, palette }), result = rasterNativeFootSprite(frame, palette);
  assert(result.width === 3 && result.height === 2 && Array.from(result.data).join() ===
    "0,0,0,0,0,0,0,255,255,255,255,255,7,7,7,255,0,0,0,0,1,1,1,255",
    "Sprite raster flipped rows, lost opaque zero or colored transparent runs");
  const canvas = document.createElement("canvas"); canvas.width = 3; canvas.height = 2;
  const context = canvas.getContext("2d");
  context.putImageData(new ImageData(result.data, 3, 2), 0, 0);
  assert(context.getImageData(0, 1, 1, 1).data.join() === "7,7,7,255" &&
    JSON.stringify({ frame, palette }) === before, "Canvas sprite pixels differ or rasterization mutated its inputs");
});
test("native foot rasterization requires complete indices and an explicit valid scene palette", () => {
  for (const prepare of [
    (frame, palette) => { frame.width = 0; },
    (frame, palette) => { frame.height = 1.5; },
    (frame, palette) => { frame.width = 65536; },
    (frame, palette) => { frame.width = 2048; frame.height = 2048; },
    (frame, palette) => { frame.indices = []; },
    (frame, palette) => { frame.indices = Array(1); },
    (frame, palette) => { frame.indices = [256]; },
    (frame, palette) => { frame.indices = [-1]; },
    (frame, palette) => { palette.pop(); },
    (frame, palette) => { delete palette[3]; },
    (frame, palette) => { palette[3] = "red"; },
  ]) {
    const frame = { width: 1, height: 1, indices: [null] }, palette = Array(256).fill("#123456");
    prepare(frame, palette);
    let error;
    try { rasterNativeFootSprite(frame, palette); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Invalid sprite data or missing palette silently rasterized");
  }
});
function downloadAreaContactFixture(surface = 1) {
  const delivered = [];
  return { contact: { point: { x: 2, y: 2 }, species: 0, contactKind: 0, flag: false },
    input: { surface: { bounds: { left: 0, top: 0, right: 4, bottom: 4 },
      width: 2, cellSize: 2, values: new Uint8Array(4).fill(surface) },
      soundBases: Array.from({ length: 13 }, (_, index) => 100 + index),
      emitSound: event => { delivered.push(event); },
      emitFootSprite: event => { delivered.push(event); } }, delivered };
}
test("area surface sampling clamps all edges and uses absolute screen grid coordinates", () => {
  const input = { bounds: { left: 2, top: 2, right: 6, bottom: 6 }, width: 3, cellSize: 2,
    values: Uint8Array.from({ length: 9 }, (_, index) => index) };
  for (const [point, expected] of [
    [{ x: -50, y: -50 }, 4], [{ x: 6, y: 6 }, 8], [{ x: 500, y: 500 }, 8],
    [{ x: 2, y: 5 }, 7], [{ x: 5, y: 2 }, 5], [{ x: 3, y: 3 }, 4],
  ]) assert(sampleNativeAreaSurface(point, input) === expected, "Surface grid origin or edge clamping differs");
});
test("area surface division truncates signed coordinates and grid addressing wraps signed32", () => {
  const input = { bounds: { left: -2, top: -2, right: 4, bottom: 5 }, width: 2, cellSize: 4,
    values: new Uint8Array([7, 8, 9, 10]) };
  assert(sampleNativeAreaSurface({ x: -1, y: -1 }, input) === 7, "Negative coordinate division used floor");
  input.bounds = { left: 0, top: 0, right: 2, bottom: 5 };
  input.width = 0x40000000; input.cellSize = 1;
  assert(sampleNativeAreaSurface({ x: 1, y: 4 }, input) === 8, "Native grid address did not wrap");
});
test("area surfaces reject incomplete or invalid grid snapshots instead of inventing a material", () => {
  for (const prepare of [
    (point, input) => { point.x = .5; },
    (point, input) => { input.bounds.right = input.bounds.left; },
    (point, input) => { input.cellSize = 0; },
    (point, input) => { input.width = -1; },
    (point, input) => { input.values = [1, 1, 1, 1]; },
    (point, input) => { input.values = new Uint8Array(1); },
  ]) {
    const { contact, input } = downloadAreaContactFixture(); prepare(contact.point, input.surface);
    let error;
    try { sampleNativeAreaSurface(contact.point, input.surface); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Invalid surface snapshot silently sampled a fallback");
  }
});
test("DownloadArea sound IDs use every species/kind group and exactly one shifted random draw", () => {
  for (const species of [0, 1]) for (const contactKind of [0, 1, 2]) for (const raw of [0, 3, 4, 36, 40, 32767]) {
    const { contact, input, delivered } = downloadAreaContactFixture(3);
    Object.assign(contact, { species, contactKind });
    let draws = 0;
    const result = consumeNativeDownloadAreaContact(contact, input, () => { draws++; return raw; });
    assert(draws === 1 && result.events.length === 1 && delivered[0].id ===
      1030 + 40 * (3 * species + contactKind) + (raw >> 2) % 10 &&
      delivered[0].parameters.join() === "0,100,0,0", "Sound grouping, variation or call parameters differ");
  }
});
test("DownloadArea sound arithmetic retains signed32 wrapping", () => {
  const { contact, input, delivered } = downloadAreaContactFixture(0);
  input.soundBases[0] = 0x7fffffff;
  consumeNativeDownloadAreaContact(contact, input, () => 36);
  assert(delivered[0].id === -1, "Native sound ID arithmetic did not wrap");
});
test("DownloadArea foot sprite codes cover only the five native surfaces and retain original points", () => {
  for (let surface = 0; surface <= 12; surface++) {
    const { contact, input, delivered } = downloadAreaContactFixture(surface);
    contact.point = { x: -20, y: 90 };
    const before = JSON.stringify({ contact, surface: input.surface, soundBases: input.soundBases });
    const result = consumeNativeDownloadAreaContact(contact, input, () => 0);
    const code = ({ 1: "D1", 2: "G1", 5: "C1", 11: "S1", 12: "W1" })[surface];
    assert(delivered.length === (code ? 2 : 1) && delivered[0].kind === "scene-sound",
      "Foot effect preceded sound or an unsupported surface spawned a sprite");
    if (code) {
      const sprite = delivered[1];
      assert(sprite.code === code && sprite.point.x === -20 && sprite.point.y === 90 &&
        sprite.idStart === 4000 && sprite.insertionIndex === -1, "Sprite request used clamped coordinates or wrong native parameters");
      sprite.point.x = 999;
      assert(result.events[1].point.x === -20, "Foot sink shares point storage with returned events");
    }
    delivered[0].parameters[0] = 1;
    assert(result.events[0].parameters[0] === 0 &&
      JSON.stringify({ contact, surface: input.surface, soundBases: input.soundBases }) === before,
      "Contact consumer mutated its input or shares sound parameters with its sink");
  }
});
test("DownloadArea final flag and kind two suppress only foot sprites, never sound or random consumption", () => {
  for (const contactKind of [0, 1, 2]) for (const flag of [false, true]) {
    const { contact, input, delivered } = downloadAreaContactFixture();
    Object.assign(contact, { contactKind, flag });
    if (flag || contactKind === 2) delete input.emitFootSprite;
    let draws = 0;
    consumeNativeDownloadAreaContact(contact, input, () => { draws++; return 0; });
    assert(draws === 1 && delivered.length === (flag || contactKind === 2 ? 1 : 2),
      "Flag muted sound, skipped randomness or failed to gate the sprite");
  }
});
test("DownloadArea rejects missing sound mappings, sinks, invalid contacts and asynchronous effects", () => {
  for (const prepare of [
    (contact, input) => { contact.species = "cat"; },
    (contact, input) => { contact.contactKind = 3; },
    (contact, input) => { delete contact.flag; },
    (contact, input) => { delete input.soundBases[1]; },
    (contact, input) => { input.soundBases[1] = .5; },
    (contact, input) => { delete input.emitSound; },
    (contact, input) => { input.emitSound = () => Promise.resolve(); },
    (contact, input) => { delete input.emitFootSprite; },
    (contact, input) => { input.emitFootSprite = () => Promise.resolve(); },
  ]) {
    const { contact, input } = downloadAreaContactFixture(); prepare(contact, input);
    let error;
    try { consumeNativeDownloadAreaContact(contact, input, () => 0); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Invalid DownloadArea contact silently succeeded");
  }
});
test("DownloadArea failures stop at the failing effect without replaying sound", () => {
  for (const stage of ["random", "sound", "sprite"]) {
    const { contact, input } = downloadAreaContactFixture(), calls = [], failure = new Error(stage);
    const invoke = name => { calls.push(name); if (name === stage) throw failure; };
    input.emitSound = () => { invoke("sound"); };
    input.emitFootSprite = () => { invoke("sprite"); };
    let error;
    try { consumeNativeDownloadAreaContact(contact, input, () => { invoke("random"); return 0; }); }
    catch (caught) { error = caught; }
    assert(error === failure && calls.join() ===
      (stage === "random" ? "random" : stage === "sound" ? "random,sound" : "random,sound,sprite"),
      "Effect failure was swallowed, retried or allowed later effects to run");
  }
});
test("cue dispatch drives DownloadArea sound and foot requests before the next key query", () => {
  const { state, input } = sceneContactFixture((1 << 19) | (1 << 24) | (1 << 27));
  const area = downloadAreaContactFixture(), calls = [];
  input.ballPoint = key => { calls.push(`point:${key}`); return { x: 2, y: 2 }; };
  area.input.emitSound = event => { calls.push(`sound:${event.id}`); };
  area.input.emitFootSprite = event => { calls.push(`foot:${event.code}`); };
  input.emitContact = contact => { consumeNativeDownloadAreaContact(contact, area.input,
    () => { calls.push("random"); return 0; }); };
  dispatchNativeSceneContacts(state, input);
  assert(calls.join() === "point:6,random,sound:1010,foot:D1,point:7,random,sound:1050,foot:D1,random,sound:1090",
    "Scene consumer effects were batched, reordered or added a kind-two sprite");
});
test("scene constraints save the old actor hold point before the script-mode bypass", () => {
  const { state, input } = sceneConstraintFixture();
  state.actionState.field32ec = -1; state.previousHoldPoint = { x: 1, y: 2 };
  delete input.scene;
  const before = JSON.stringify(state), result = stepNativeSceneConstraints(state, input);
  assert(result.state.previousHoldPoint.x === 110 && result.state.previousHoldPoint.y === 110 &&
    result.events.map(event => event.kind).join() === "hold-point,scene-constraints-skipped" &&
    result.events[1].reason === "script-mode", "Hold point came from the working rectangle or was skipped by field32ec");
  assert(result.state.geometry.drawRect.left === 20 && result.state.channels === state.channels &&
    result.state.ballState === state.ballState && JSON.stringify(state) === before, "Hold capture advanced unrelated state or mutated input");
});
test("native hold points wrap signed edge sums and truncate negative halves toward zero", () => {
  const { state, input } = sceneConstraintFixture();
  input.scene = null;
  input.actorDrawRect = { left: 0x7fffffff, right: 0x7fffffff, top: -3, bottom: 0 };
  const result = stepNativeSceneConstraints(state, input);
  assert(result.state.previousHoldPoint.x === -1 && result.state.previousHoldPoint.y === -1 &&
    result.events[1].reason === "no-area", "Native midpoint arithmetic or no-area gate differs");
  input.actorDrawRect.top = -1;
  assert(Object.is(stepNativeSceneConstraints(state, input).state.previousHoldPoint.y, 0), "Midpoint preserved negative zero");
});
test("scene edge constraints preserve partial overlap and exact edge contact", () => {
  const { state, input } = sceneConstraintFixture();
  for (const rect of [
    { left: -20, top: -20, right: 10, bottom: 10 },
    { left: 190, top: 190, right: 220, bottom: 220 },
    { left: -20, top: -20, right: 0, bottom: 0 },
    { left: 200, top: 200, right: 220, bottom: 220 },
  ]) {
    state.geometry.drawRect = rect;
    const result = stepNativeSceneConstraints(state, input);
    assert(JSON.stringify(result.state.geometry.drawRect) === JSON.stringify(rect) && result.events.length === 1,
      "Native overlap constraint became a whole-rectangle clamp or moved exact contact");
  }
});
test("scene edge constraints restore fully outside rectangles in native sequential order", () => {
  const { state, input } = sceneConstraintFixture();
  state.geometry.drawRect = { left: -30, top: -40, right: -10, bottom: -20 };
  let result = stepNativeSceneConstraints(state, input);
  assert(JSON.stringify(result.state.geometry.drawRect) === '{"left":-20,"top":-20,"right":0,"bottom":0}' &&
    result.events.slice(1).map(event => event.edge).join() === "left,top", "Left/top overlap correction differs");
  state.geometry.drawRect = { left: 210, top: 220, right: 230, bottom: 240 };
  result = stepNativeSceneConstraints(state, input);
  assert(JSON.stringify(result.state.geometry.drawRect) === '{"left":200,"top":200,"right":220,"bottom":220}' &&
    result.events.slice(1).map(event => event.edge).join() === "right,bottom", "Right/bottom overlap correction differs");
  state.geometry.drawRect = { left: 20, top: 20, right: -20, bottom: -20 };
  input.scene.bounds = { left: 0, top: 0, right: 10, bottom: 10 };
  result = stepNativeSceneConstraints(state, input);
  assert(result.events.slice(1).map(event => event.edge).join() === "left,top,right,bottom" &&
    JSON.stringify(result.state.geometry.drawRect) === '{"left":10,"top":10,"right":-30,"bottom":-30}',
    "Later edge tests used the original rectangle or normalized an inverted rectangle");
});
test("ground correction samples the working midpoint then foot keys using the actual actor rectangle", () => {
  const { state, input } = sceneConstraintFixture(), calls = [];
  Object.assign(input.scene, { groundEligible: true, forceFootChecks: false, frameFlags: 0,
    groundY: point => { calls.push(["ground", point.x, point.y]); return 150; },
    ballPoint: (key, rect) => {
      calls.push(["foot", key, rect.left, rect.top]); rect.left = -999;
      return { x: key, y: 100 + key };
    } });
  const before = JSON.stringify({ state, input }), result = stepNativeSceneConstraints(state, input);
  assert(JSON.stringify(calls) === JSON.stringify([["ground",30,30],
    ["foot",6,100,100],["ground",6,106],["foot",7,100,100],["ground",7,107],
    ["foot",8,100,100],["ground",8,108],["foot",9,100,100],["ground",9,109]]),
    "Ground sampling order or foot coordinate origin differs");
  assert(result.state.geometry.drawRect.top === 64 && result.state.geometry.drawRect.bottom === 84 &&
    result.events.at(-1).kind === "ground-correction" && result.events.at(-1).value === 44 &&
    JSON.stringify({ state, input }) === before, "Ground correction did not choose maximum positive displacement or mutated inputs");
});
test("frame masks skip their foot samples unless boundary proximity or the force predicate overrides", () => {
  for (const [right, forceFootChecks, expected] of [[5, false, ""], [4, false, "6,7,8,9"], [5, true, "6,7,8,9"]]) {
    const { state, input } = sceneConstraintFixture(), keys = [];
    state.geometry.drawRect = { left: -10, top: 20, right, bottom: 40 };
    Object.assign(input.scene, { groundEligible: true, forceFootChecks, frameFlags: 0x78,
      groundY: () => 100, ballPoint: key => { keys.push(key); return { x: 0, y: 100 }; } });
    const result = stepNativeSceneConstraints(state, input);
    assert(keys.join() === expected && result.state.geometry.drawRect.top === 20, "Strict five-pixel boundary override differs");
  }
  const { state, input } = sceneConstraintFixture(), keys = [];
  Object.assign(input.scene, { groundEligible: true, forceFootChecks: false, frameFlags: 8 | 32,
    groundY: () => 100, ballPoint: key => { keys.push(key); return { x: 0, y: 100 }; } });
  stepNativeSceneConstraints(state, input);
  assert(keys.join() === "7,9", "Frame masks were paired with the wrong foot keys");
  input.scene.frameFlags = 0x78;
  delete input.scene.ballPoint;
  assert(stepNativeSceneConstraints(state, input).events.filter(event => event.kind === "ground-foot-skipped").length === 4,
    "Skipped foot queries required a synthetic provider");
});
test("right-edge proximity also forces masked feet and foot correction precedes edge correction", () => {
  const { state, input } = sceneConstraintFixture(), keys = [];
  state.geometry.drawRect = { left: 201, top: 20, right: 221, bottom: 40 };
  Object.assign(input.scene, { groundEligible: true, forceFootChecks: false, frameFlags: 0x78,
    groundY: () => 100, ballPoint: key => { keys.push(key); return { x: 0, y: 90 }; } });
  const result = stepNativeSceneConstraints(state, input);
  assert(keys.join() === "6,7,8,9" && result.state.geometry.drawRect.left === 200 &&
    result.state.geometry.drawRect.top === 30 &&
    result.events.slice(-2).map(event => event.kind).join() === "ground-correction,scene-edge",
    "Right proximity or ground-before-edges ordering differs");
});
test("scene proximity and edge translation use signed wrapping rather than unbounded distances", () => {
  const { state, input } = sceneConstraintFixture(), keys = [];
  input.scene.bounds = { left: -0x80000000, top: -100, right: 0x7fffffff, bottom: 200 };
  Object.assign(input.scene, { groundEligible: true, forceFootChecks: false, frameFlags: 0x78,
    groundY: () => 100, ballPoint: key => { keys.push(key); return { x: 0, y: 100 }; } });
  stepNativeSceneConstraints(state, input);
  assert(keys.join() === "6,7,8,9", "Overflowed left margin did not force foot sampling");
  input.scene.groundEligible = false;
  input.scene.bounds.left = 0x7fffffff;
  state.geometry.drawRect = { left: -2147483638, top: 0, right: -0x80000000, bottom: 20 };
  const result = stepNativeSceneConstraints(state, input);
  assert(result.events[1].value === -1 && result.state.geometry.drawRect.left === -2147483639 &&
    result.state.geometry.drawRect.right === 0x7fffffff, "Edge translation did not wrap its delta and both coordinates");
});
test("ground eligibility and strict midpoint-height gates bypass unavailable foot data", () => {
  const { state, input } = sceneConstraintFixture();
  input.scene.groundY = () => { throw new Error("Ground query must be skipped"); };
  assert(stepNativeSceneConstraints(state, input).events.length === 1, "Ground-ineligible pet queried scene height");
  input.scene.groundEligible = true;
  for (const height of [19, 20]) {
    input.scene.groundY = () => height;
    assert(stepNativeSceneConstraints(state, input).events.length === 2, "Top at or below sampled ground queried foot state");
  }
});
test("ground correction never moves upward and uses signed32 height differences", () => {
  const { state, input } = sceneConstraintFixture();
  Object.assign(input.scene, { groundEligible: true, forceFootChecks: false, frameFlags: 0,
    groundY: () => 100, ballPoint: () => ({ x: 0, y: 110 }) });
  assert(stepNativeSceneConstraints(state, input).state.geometry.drawRect.top === 20,
    "Nonpositive foot displacement moved the rectangle upward");
  state.geometry.drawRect = { left: 0, top: 0, right: 20, bottom: 20 };
  input.scene.bounds = { left: -0x80000000, top: -0x80000000, right: 0x7fffffff, bottom: 0x7fffffff };
  input.scene.ballPoint = () => ({ x: 0, y: 1 });
  let calls = 0;
  input.scene.groundY = () => calls++ === 0 ? 100 : -0x80000000;
  const result = stepNativeSceneConstraints(state, input);
  assert(result.events.find(event => event.kind === "ground-correction").value === 0x7fffffff &&
    result.state.geometry.drawRect.top === 0x7fffffff && result.state.geometry.drawRect.bottom === -2147483629,
    "Ground difference or rectangle translation failed to wrap signed32");
});
test("scene constraints reject missing snapshots and malformed synchronous provider results", () => {
  for (const prepare of [
    (state, input) => { delete input.actorDrawRect; },
    state => { delete state.actionState.field32ec; },
    (state, input) => { delete input.scene; },
    (state, input) => { input.scene.bounds.left = .5; },
    (state, input) => { delete input.scene.groundEligible; },
    (state, input) => { input.scene.groundY = () => Promise.resolve(100); },
    (state, input) => { input.scene.frameFlags = 0x10000; },
    (state, input) => { input.scene.forceFootChecks = undefined; },
    (state, input) => { input.scene.ballPoint = () => Promise.resolve({ x: 0, y: 0 }); },
    (state, input) => { input.scene.ballPoint = () => ({ x: 0, y: .5 }); },
  ]) {
    const { state, input } = sceneConstraintFixture();
    Object.assign(input.scene, { groundEligible: true, forceFootChecks: false, frameFlags: 0,
      groundY: () => 100, ballPoint: () => ({ x: 0, y: 0 }) });
    prepare(state, input);
    const before = JSON.stringify({ state, input });
    let error;
    try { stepNativeSceneConstraints(state, input); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify({ state, input }) === before,
      "Invalid constraint inputs silently succeeded or mutated input state");
  }
});
test("late scene-provider errors propagate without publishing the saved hold point or correction", () => {
  const { state, input } = sceneConstraintFixture(), failure = new Error("Scene provider failed");
  Object.assign(input.scene, { groundEligible: true, forceFootChecks: false, frameFlags: 0,
    groundY: () => 100, ballPoint: key => { if (key === 9) throw failure; return { x: 0, y: 0 }; } });
  const before = JSON.stringify(state);
  let error;
  try { stepNativeSceneConstraints(state, input); } catch (caught) { error = caught; }
  assert(error === failure && JSON.stringify(state) === before && state.previousHoldPoint === undefined,
    "Scene failure was swallowed or published partial state");
});
test("post-geometry translation seeds zero in Y then X without advancing other channels", () => {
  const state = postGeometryMotionFixture(), before = JSON.stringify(state);
  const result = stepNativePostGeometryMotion(state);
  assert(result.events.map(event => `${event.channel}:${event.axis}:${event.value}:${event.updated}`).join() ===
    "13:y:0:false,12:x:0:false", "Translation order, zero input or idle gate differs");
  for (const index of [12, 13]) {
    assert(result.state.channels[index].value === 0 && result.state.channels[index].previousValue === -77,
      "Idle translation reused stale output or refreshed history");
  }
  assert(result.state.channels[0] === state.channels[0] && JSON.stringify(result.state.geometry) === JSON.stringify(state.geometry) &&
    result.state.geometry.drawRect !== state.geometry.drawRect && JSON.stringify(state) === before,
    "Translation advanced unrelated state or failed input isolation");
});
test("translation uses forced targets and active clamping even though its input is zero", () => {
  const state = postGeometryMotionFixture();
  state.channels[13] = steppingFudger({ forceTarget: true, target: -7, velocity: 3 });
  state.channels[12] = steppingFudger({ mode: "suspended", min: 5 });
  const result = stepNativePostGeometryMotion(state);
  assert(JSON.stringify(result.state.geometry.drawRect) === JSON.stringify({ left: 105, top: 193, right: 135, bottom: 233 }),
    "Translation changed rectangle size or used the wrong axes");
  assert(result.state.channels[12].previousValue === 0 && result.state.channels[13].previousValue === 0 &&
    result.state.channels[13].velocity === 3 && !result.state.channels[13].forceTarget,
    "Translation bypassed controller history, velocity or force semantics");
});
test("translation drift is a per-tick offset rather than feedback from the previous output", () => {
  let state = postGeometryMotionFixture();
  state.channels[12] = steppingFudger({ mode: "drift", drift: 3 });
  state.channels[13] = steppingFudger({ mode: "drift", drift: -2 });
  for (let tick = 1; tick <= 3; tick++) {
    state = stepNativePostGeometryMotion(state).state;
    assert(state.geometry.drawRect.left === 100 + tick * 3 && state.geometry.drawRect.top === 200 - tick * 2 &&
      state.channels[12].value === 3 && state.channels[13].value === -2 &&
      state.channels[12].previousValue === 0, "Translation accumulated controller output instead of reseeding zero");
  }
});
test("positional alignment retains float32 totals but moves from the live unspilled sum", () => {
  const state = postGeometryMotionFixture({ active: true, steps: 2, elapsed: 0,
    accumulated: [16777216, -16777216], increment: [1, -1], pending: true });
  const before = JSON.stringify(state), first = stepNativePostGeometryMotion(state);
  assert(first.state.positionalAlignment.accumulated.join() === "16777216,-16777216" &&
    first.state.geometry.drawRect.left === 101 && first.state.geometry.drawRect.top === 199 &&
    first.state.positionalAlignment.active && first.state.positionalAlignment.pending,
    "Movement used the rounded accumulator or changed unrelated request metadata");
  const second = stepNativePostGeometryMotion(first.state);
  assert(second.state.geometry.drawRect.left === 102 && second.state.geometry.drawRect.top === 198 &&
    !second.state.positionalAlignment.active && second.state.positionalAlignment.elapsed === 2 &&
    JSON.stringify(state) === before, "Alignment completion or state isolation differs");
  const done = stepNativePostGeometryMotion(second.state);
  assert(done.state.geometry.drawRect.left === 102 && done.state.positionalAlignment.elapsed === 2 &&
    done.events.every(event => event.kind === "translation-fudger"), "Completed request moved or counted again");
});
test("positional alignment subtracts the previous truncated total before truncating motion", () => {
  const state = postGeometryMotionFixture({ active: true, steps: 5, elapsed: 0,
    accumulated: [1.75, -1.75], increment: [-1.25, 1.25] });
  const result = stepNativePostGeometryMotion(state);
  assert(result.events[0].x === 0 && result.events[0].y === 0 &&
    result.state.positionalAlignment.accumulated.join() === "0.5,-0.5" &&
    result.state.geometry.drawRect.left === 100 && result.state.geometry.drawRect.top === 200,
    "Positional motion used differences of truncated totals like the channel alignment mode");
});
test("fractional positional motion retains remainder and executes before translation channels", () => {
  const state = postGeometryMotionFixture({ active: true, steps: 4, elapsed: 0,
    accumulated: [0, 0], increment: [.75, -.75] });
  state.channels[12] = steppingFudger({ mode: "drift", drift: 2 });
  state.channels[13] = steppingFudger({ mode: "drift", drift: -1 });
  const before = JSON.stringify(state), positions = [];
  let next = state;
  for (let tick = 0; tick < 4; tick++) {
    const result = stepNativePostGeometryMotion(next); next = result.state;
    assert(result.events.map(event => event.kind).join() === "positional-alignment,translation-fudger,translation-fudger",
      "Positional motion ran after channel translation");
    positions.push([next.geometry.drawRect.left, next.geometry.drawRect.top]);
  }
  assert(JSON.stringify(positions) === "[[102,199],[105,197],[108,195],[111,193]]" &&
    next.positionalAlignment.accumulated.join() === "3,-3" && !next.positionalAlignment.active &&
    JSON.stringify(state) === before, "Fractional motion or input isolation differs");
});
test("positional elapsed counters wrap before comparing completion and zero-step requests still move once", () => {
  for (const [steps, elapsed, active, expected] of [[0x7fffffff, 0x7fffffff, true, -0x80000000], [0, 0, false, 1]]) {
    const result = stepNativePostGeometryMotion(postGeometryMotionFixture({ active: true, steps, elapsed,
      accumulated: [0, 0], increment: [1, 1] }));
    assert(result.state.positionalAlignment.elapsed === expected && result.state.positionalAlignment.active === active &&
      result.state.geometry.drawRect.left === 101, "Completion was checked before motion or without signed wrapping");
  }
});
test("post-geometry movement wraps all four edges without normalizing the rectangle", () => {
  const state = postGeometryMotionFixture({ active: true, steps: 1, elapsed: 0,
    accumulated: [0, 0], increment: [1, -1] });
  state.geometry.drawRect = { left: 0x7fffffff, top: -0x80000000, right: 10, bottom: -10 };
  state.channels[12] = steppingFudger({ mode: "drift", drift: 1 });
  state.channels[13] = steppingFudger({ mode: "drift", drift: -1 });
  const rect = stepNativePostGeometryMotion(state).state.geometry.drawRect;
  assert(rect.left === -2147483647 && rect.top === 2147483646 && rect.right === 12 && rect.bottom === -12,
    "Screen movement overflow did not preserve native signed arithmetic");
});
test("inactive positional requests bypass unavailable fields but translation still executes", () => {
  const state = postGeometryMotionFixture({ active: false, accumulated: null, increment: null });
  state.channels[12] = steppingFudger({ mode: "drift", drift: 4 });
  const result = stepNativePostGeometryMotion(state);
  assert(result.state.geometry.drawRect.left === 104 && result.state.positionalAlignment === state.positionalAlignment,
    "Inactive request read uninitialized fields or bypassed channel translation");
});
test("post-geometry motion rejects unknown flags, non-native floats and unsupported conversions immutably", () => {
  const valid = { active: true, steps: 2, elapsed: 0, accumulated: [0, 0], increment: [1, 1] };
  for (const patch of [{ active: undefined }, { elapsed: .5 }, { steps: undefined }, { accumulated: [0] },
    { increment: [.1, 0] }, { increment: [Infinity, 0] }, { increment: [0x80000000, 0] },
    { accumulated: [0x80000000, 0] },
    { accumulated: [1073741824, 0], increment: [Math.fround(1 - 2 ** -24), 0] }]) {
    const state = postGeometryMotionFixture({ ...valid, ...patch }), before = JSON.stringify(state);
    let error;
    try { stepNativePostGeometryMotion(state); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify(state) === before, "Invalid or precision-sensitive positional request silently succeeded");
  }
});
test("post-geometry channel failures do not publish earlier positional or Y updates", () => {
  const state = postGeometryMotionFixture({ active: true, steps: 1, elapsed: 0,
    accumulated: [0, 0], increment: [2, 3] });
  state.channels[13] = steppingFudger({ forceTarget: true, target: 7 });
  state.channels[12] = steppingFudger({ mode: "unreconstructed" });
  const before = JSON.stringify(state);
  let error;
  try { stepNativePostGeometryMotion(state); } catch (caught) { error = caught; }
  assert(error instanceof Error && JSON.stringify(state) === before, "Late channel failure published a partial motion update");
  state.channels[12] = steppingFudger();
  const failure = new Error("Translation budget exhausted"), snapshot = JSON.stringify(state);
  let calls = 0;
  try { stepNativePostGeometryMotion(state, () => { if (++calls === 2) throw failure; }); } catch (caught) { error = caught; }
  assert(error === failure && JSON.stringify(state) === snapshot, "Translation swallowed budget failure or mutated input");
});
test("primary targets, actor outputs, glued geometry and positional translation compose without committing", () => {
  const state = primaryDispatchFixture([0x4000003a, 0, 100, 0x4000003a, 12, 20, 0x4000003a, 13, -30, 101]);
  const fixture = fudgerActorFixture();
  state.channels = fixture.state.channels; state.groups = fixture.state.groups;
  state.channels[0].fudgeMode = 1;
  state.positionalAlignment = { active: true, steps: 1, elapsed: 0, accumulated: [0, 0], increment: [2, 3] };
  const geometry = primaryDispatchGeometry({ computeGeometry: working => ({
    bounds: { left: 0, top: 0, right: 20, bottom: 20 }, points: [[new DataView(working.buffer).getInt32(0x40, true), 0, 0]],
  }) }), before = JSON.stringify(state);
  const primary = stepNativePrimaryDispatch(state, { geometry });
  const controllers = stepNativeFudgers(primary.state, fixture.input);
  assert(controllers.state.channels[12].value === 999 && controllers.state.channels[13].value === 999,
    "Actor controller stage prematurely advanced screen translation");
  const post = stepNativePostFudgerGeometry(controllers.state, { geometry, glueBall: 0 });
  const result = stepNativePostGeometryMotion(post.state);
  assert(JSON.stringify(result.state.geometry.drawRect) === JSON.stringify({ left: 102, top: 93, right: 122, bottom: 113 }) &&
    result.state.channels[12].value === 10 && result.state.channels[13].value === -10 &&
    !result.state.positionalAlignment.active && result.state.geometry.bodyAlignment === -118,
    "Post-geometry motion failed to use current script targets and the glued working rectangle");
  assert(result.state.geometry.reference === post.state.geometry.reference &&
    result.state.ballState === post.state.ballState && result.state.scriptFrameCount === primary.state.scriptFrameCount &&
    JSON.stringify(state) === before, "Translation rewrote pose/reference lifecycle or committed into input actor state");
  const constrained = stepNativeSceneConstraints(result.state, { actorDrawRect: state.geometry.drawRect,
    scene: { bounds: { left: 0, top: 0, right: 100, bottom: 200 }, groundEligible: false } });
  assert(constrained.state.previousHoldPoint.x === 132 && constrained.state.previousHoldPoint.y === 110 &&
    constrained.state.geometry.drawRect.left === 100 && constrained.state.geometry.drawRect.right === 120 &&
    constrained.state.geometry.drawRect.top === 93 && constrained.state.channels === result.state.channels &&
    JSON.stringify(state) === before, "Scene constraints used the new rectangle as the old hold point or committed into the actor");
});
test("actor Fudgers write the exact native pose order and leave unvisited channels and bytes intact", () => {
  const { state, input } = fudgerActorFixture();
  const mapping = [[0,0x40],[1,0x48],[2,0x44],[17,0x3c],[18,0x14],[14,8],[15,0xc],[16,0x10],
    [3,0x54],[4,0x58],[5,0x5c],[9,0x60],[8,0x64],[7,0x74],[6,0x70],[10,0x80],[11,0x84],
    [31,0x1c],[58,null],[19,0x6c],[20,0x68]];
  const expected = new Uint8Array(state.ballState), view = new DataView(expected.buffer);
  for (const [channel, offset] of mapping) {
    state.channels[channel] = steppingFudger({ forceTarget: true, target: 100 + channel });
    if (offset !== null) view.setInt32(offset, 100 + channel + (channel === 17 ? 130 : channel === 18 ? 100 : 0), true);
  }
  const before = JSON.stringify(state), result = stepNativeFudgers(state, input);
  assert(result.events.filter(event => event.kind === "fudger").map(event => event.channel).join() ===
    mapping.map(([channel]) => channel).join(), "Actor controller order differs");
  assert(result.state.ballState.every((value, index) => value === expected[index]) &&
    result.state.channels[58].value === 158 && result.state.channels[58].previousValue === 999,
    "Pose mapping, relative scale or self-output channel differs");
  for (const channel of [12,13,21,30,32,38,39,40,41,42,43,57]) {
    assert(JSON.stringify(result.state.channels[channel]) === JSON.stringify(state.channels[channel]), "Unvisited channel advanced");
  }
  assert(JSON.stringify(state) === before, "Actor controller stepping mutated input");
});
test("actor Fudgers subtract breed defaults before stepping and restore them after clamping", () => {
  const { state, input } = fudgerActorFixture(), view = new DataView(state.ballState.buffer);
  view.setInt32(0x3c, 150, true); view.setInt32(0x14, 90, true);
  state.channels[17] = steppingFudger({ mode: "drift", drift: 3, max: 21 });
  state.channels[18] = steppingFudger({ mode: "idle", min: 0 });
  const result = stepNativeFudgers(state, input), output = new DataView(result.state.ballState.buffer);
  assert(result.state.channels[17].previousValue === 20 && result.state.channels[17].value === 21 &&
    output.getInt32(0x3c, true) === 151 && result.state.channels[18].value === -10 &&
    result.state.channels[18].previousValue === -77 && output.getInt32(0x14, true) === 90,
    "Breed defaults, idle seeding or relative clamp differ");
  input.scales.balls = 0x7fffffff; view.setInt32(0x3c, -0x80000000, true);
  state.channels[17] = steppingFudger({ mode: "drift", drift: 1 });
  const wrapped = stepNativeFudgers(state, input);
  assert(wrapped.state.channels[17].previousValue === 1 &&
    new DataView(wrapped.state.ballState.buffer).getInt32(0x3c, true) === -2147483647, "Relative scale arithmetic did not wrap");
});
test("actor field2d5c gates the special packet and bypasses head and group work", () => {
  for (const field2d5c of [-1, 1, 2, 3]) {
    const { state, input } = fudgerActorFixture();
    input.field2d5c = field2d5c;
    delete state.groups; delete input.groupDefinitions;
    for (const channel of [3, 58, 43]) state.channels[channel].mode = "unreconstructed";
    for (const channel of [39, 40, 41]) state.channels[channel] = steppingFudger({ forceTarget: true, target: channel });
    const result = stepNativeFudgers(state, input);
    assert(result.events.map(event => event.channel).join() ===
      (field2d5c === 2 ? "0,1,2,17,18,39,40,41,14,15,16" : "0,1,2,17,18"), "Actor gate visited the wrong channels");
    const view = new DataView(result.state.ballState.buffer);
    assert(view.getInt32(0xa4, true) === (field2d5c === 2 ? 39 : 0) &&
      view.getInt32(0xac, true) === (field2d5c === 2 ? 40 : 0) &&
      view.getInt32(0xa8, true) === (field2d5c === 2 ? 41 : 0), "Special packet order differs");
  }
});
test("group target equality and exact-minus-one locks skip even pending forced targets", () => {
  const { state, input } = fudgerActorFixture();
  state.channels[43] = steppingFudger({ mode: "spring", forceTarget: true, target: 0 });
  state.channels[44] = steppingFudger({ mode: "spring", forceTarget: true, target: 30 });
  state.groups.state.groupActivity[2] = -1;
  const result = stepNativeFudgers(state, input);
  assert(result.events.find(event => event.channel === 43).reason === "at-target" &&
    result.events.find(event => event.channel === 44).reason === "locked", "Group skip precedence differs");
  for (const channel of [43, 44]) {
    assert(result.state.channels[channel].value === 999 && result.state.channels[channel].previousValue === -77 &&
      result.state.channels[channel].forceTarget, "Skipped group was seeded, stepped or consumed its force flag");
  }
});
test("group Fudgers rescale cached geometry and retain pending depth-order resets", () => {
  const { state, input } = fudgerActorFixture(), fixture = addedGroupFixture();
  state.groups = { state: updateNativeDepthOrderGroups(fixture.state, depthGroups([0,1,0], [100,0])),
    geometry: fixture.geometry };
  state.groups.state.pendingReset = false;
  input.groupDefinitions = fixture.definitions;
  state.channels[43] = steppingFudger({ mode: "drift", drift: 10, target: 50 });
  const before = JSON.stringify(state), result = stepNativeFudgers(state, input);
  assert(result.state.channels[43].previousValue === 0 && result.state.channels[43].value === 10 &&
    result.state.groups.state.groupActivity[1] === 10 && result.state.groups.state.pendingReset &&
    result.state.groups.state.groupMasks[0] === 3, "Group output failed to update native ordering lifecycle");
  assert(result.state.groups.geometry.offsets[1].join() === "1,-1,0" &&
    result.state.groups.geometry.diameters[1] === 1 &&
    result.state.groups.geometry.addedActivity.join() === "100,10,100" &&
    result.state.groups.geometry.offsets[0].join() === "90,91,92" && JSON.stringify(state) === before,
    "Group cache update did not reuse original offsets or mutated unrelated geometry");
  result.state.groups.state.pendingReset = false;
  const magnitude = stepNativeFudgers(result.state, input);
  assert(magnitude.state.groups.state.groupActivity[1] === 20 && !magnitude.state.groups.state.pendingReset,
    "Positive magnitude-only change incorrectly invalidated depth ordering");
});
test("group updates visit channel57 as group15 and do not force same-value setters", () => {
  const { state, input } = fudgerActorFixture();
  state.channels[43] = steppingFudger({ target: 30 });
  state.channels[57] = steppingFudger({ target: 50, forceTarget: true });
  const result = stepNativeFudgers(state, input), first = result.events.find(event => event.channel === 43);
  const last = result.events.at(-1);
  assert(first.kind === "group-fudger" && !first.updated && result.state.channels[43].value === 0 &&
    result.state.channels[43].previousValue === -77, "Idle group seeded stale output or forced a cache update");
  assert(last.channel === 57 && last.group === 15 && last.updated && result.state.groups.state.groupActivity[15] === 50 &&
    result.state.groups.state.groupActivity[0] === 0, "Group index range differs");
});
test("actor Fudger errors and late unsupported groups do not mutate any input", () => {
  for (const prepare of [
    (state, input) => { delete input.scales; },
    (state, input) => { input.field2d5c = .5; },
    state => { state.channels.pop(); },
    state => { state.channels[0].forceTarget = undefined; },
    state => { delete state.groups; },
    (state, input) => { input.groupDefinitions = null; },
    state => { state.channels[57] = steppingFudger({ mode: "spring", target: 1 }); },
  ]) {
    const { state, input } = fudgerActorFixture(); prepare(state, input);
    const before = JSON.stringify({ state, input });
    let error;
    try { stepNativeFudgers(state, input); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify({ state, input }) === before, "Invalid actor update succeeded or mutated input");
  }
  const { state, input } = fudgerActorFixture(), before = JSON.stringify(state), failure = new Error("Actor work stopped");
  let calls = 0, caught;
  try { stepNativeFudgers(state, input, () => { if (++calls === 3) throw failure; }); } catch (error) { caught = error; }
  assert(caught === failure && JSON.stringify(state) === before, "Actor update swallowed work failure");
});
test("primary targets feed real controller outputs into post-Fudger glue geometry", () => {
  const state = primaryDispatchFixture([0x4000003a, 0, 100, 101]), fixture = fudgerActorFixture();
  state.channels = fixture.state.channels; state.groups = fixture.state.groups;
  state.channels[0].fudgeMode = 1;
  const geometry = primaryDispatchGeometry({ computeGeometry: working => ({
    bounds: { left: 0, top: 0, right: 20, bottom: 20 }, points: [[new DataView(working.buffer).getInt32(0x40, true), 0, 0]],
  }) }), before = JSON.stringify(state);
  const primary = stepNativePrimaryDispatch(state, { geometry });
  assert(primary.state.channels[0].target === 100 && primary.state.channels[0].value === 999,
    "Primary command prematurely advanced controller output");
  const controllers = stepNativeFudgers(primary.state, fixture.input);
  const result = stepNativePostFudgerGeometry(controllers.state, { geometry, glueBall: 0 });
  assert(controllers.state.channels[0].value === 74 && result.state.geometry.bodyAlignment === -118 &&
    result.state.geometry.drawRect.left === 90 && result.state.geometry.reference.ballState[0] === 100 &&
    result.state.scriptFrameCount === primary.state.scriptFrameCount && JSON.stringify(state) === before,
    "Target-to-controller-to-geometry integration used a stale pose or advanced reference lifecycle");
});
test("post-Fudger geometry caches body alignment before glue correction and retains reference lifecycle", () => {
  const state = postFudgerFixture(), headings = [];
  const view = new DataView(state.ballState.buffer);
  view.setInt32(0x40, 100, true);
  view.setInt32(4, 17, true);
  state.geometry.referenceSaved = true;
  state.geometry.referenceChanged = true;
  state.actionState.alignmentPending = true;
  const before = JSON.stringify(state);
  const result = stepNativePostFudgerGeometry(state, { glueBall: 0, geometry: primaryDispatchGeometry({
    frameHeading: frame => { headings.push(frame); return frame === 101 ? 10 : 0; },
  }) });
  assert(headings.join() === "101,101,100" && result.state.geometry.bodyAlignment === -102 &&
    new DataView(result.state.ballState.buffer).getInt32(0x40, true) === 110, "Look cache was computed after glue or heading queries were collapsed");
  assert(result.state.geometry.referenceSaved && result.state.geometry.referenceChanged &&
    result.state.geometry.reference.ballState[0] === 100 && result.state.actionState.alignmentPending &&
    result.state.scriptFrameCount === state.scriptFrameCount &&
    new DataView(result.state.ballState.buffer).getInt32(4, true) === 17, "Post-primary geometry captured a reference, consumed primary alignment or advanced a counter");
  assert(result.state.geometry.drawRect.left === 99 &&
    result.events.map(event => event.kind).join() === "alignment-cache,post-primary-glue" &&
    JSON.stringify(result.state.channels) === JSON.stringify(state.channels) && JSON.stringify(state) === before,
    "Glue movement, event order, controller preservation or input isolation differs");
});
test("geometry-aware primary exit copies field304c into the BallState selector on frames and empty tails", () => {
  const state = primaryDispatchFixture([101], { field304c: 0 });
  const input = { geometry: primaryDispatchGeometry() }, first = stepNativePrimaryDispatch(state, input);
  assert(new DataView(first.state.ballState.buffer).getInt32(0xa0, true) === 0 &&
    new DataView(first.state.geometry.reference.ballState.buffer).getInt32(0xa0, true) === -1,
    "Primary selector copy was omitted or performed before reference capture");
  const post = stepNativePostFudgerGeometry(first.state, { ...input, glueBall: -1 });
  assert(post.state.geometry.drawRect.left === 99, "Post-Fudger normal movement missed the copied state glue selector");
  const exhausted = stepNativePrimaryDispatch({ ...post.state,
    actionState: { ...post.state.actionState, field304c: -2 } }, input);
  assert(exhausted.frameId === null && new DataView(exhausted.state.ballState.buffer).getInt32(0xa0, true) === -2,
    "Command-only queue exhaustion retained a stale BallState glue selector");
});
test("post-Fudger invalid local glue selectors use normal movement without default-ball fallback", () => {
  for (const glueBall of [-2147483648, -1, 1, 2147483647]) {
    const state = postFudgerFixture(), headings = [], geometryCalls = [];
    const result = stepNativePostFudgerGeometry(state, { glueBall, geometry: primaryDispatchGeometry({
      frameHeading: frame => { headings.push(frame); return 10; },
      computeGeometry: working => {
        geometryCalls.push([working[0], working[0x50]]);
        return { bounds: { left: 0, top: 0, right: 20, bottom: 20 }, points: [[working[0], 0, 0]] };
      },
    }) });
    assert(headings.join() === "101" && JSON.stringify(geometryCalls) === "[[101,0],[100,1]]" &&
      result.state.geometry.drawRect.left === 100 && result.state.geometry.bodyAlignment === 118 &&
      result.events.at(-1).kind === "post-primary-move", "Invalid local selector fell back to default glue or resolved extra headings");
  }
});
test("normal post-Fudger movement still honors BallState glue without local heading correction", () => {
  const state = postFudgerFixture(), headings = [];
  new DataView(state.ballState.buffer).setInt32(0xa0, 0, true);
  const result = stepNativePostFudgerGeometry(state, { glueBall: -1, geometry: primaryDispatchGeometry({
    frameHeading: frame => { headings.push(frame); return frame === 101 ? 30 : 0; },
  }) });
  assert(result.state.geometry.drawRect.left === 99 && headings.join() === "101" &&
    new DataView(result.state.ballState.buffer).getInt32(0x40, true) === 64 &&
    result.events.at(-1).kind === "post-primary-move", "State glue was ignored or mistaken for the local correction request");
});
test("post-Fudger absent headings map to zero for the cache but suppress heading differences", () => {
  for (const glueBall of [-1, 0]) {
    const state = postFudgerFixture();
    const result = stepNativePostFudgerGeometry(state, { glueBall, geometry: primaryDispatchGeometry({
      frameHeading: () => 9999,
    }) });
    assert(result.state.geometry.bodyAlignment === 128 &&
      new DataView(result.state.ballState.buffer).getInt32(0x40, true) === 64 &&
      (glueBall < 0 || result.events.at(-1).headingDifference === 0), "Absent heading contaminated conversion angle or correction");
  }
});
test("post-Fudger alignment-cache arithmetic wraps signed32 before normalizing", () => {
  const state = postFudgerFixture();
  new DataView(state.ballState.buffer).setInt32(0x40, 2147483647, true);
  const result = stepNativePostFudgerGeometry(state, { glueBall: -1,
    geometry: primaryDispatchGeometry({ frameHeading: () => -2147483648 }) });
  assert(result.state.geometry.bodyAlignment === 63 &&
    new DataView(result.state.ballState.buffer).getInt32(0x40, true) === 2147483647,
    "Cache arithmetic failed to wrap or rewrote body yaw on the normal path");
});
test("post-Fudger glue uses strict thresholds and retargets sticky user look without re-easing", () => {
  for (const [difference, yaw, target] of [[-7, 57, -57], [-6, 64, 33], [6, 64, 33], [7, 71, -71]]) {
    const state = postFudgerFixture();
    state.look.lookAtUserPending = true;
    state.channels[3] = { ...state.channels[3], target: 33, value: 9, velocity: 2 };
    const result = stepNativePostFudgerGeometry(state, { glueBall: 0, geometry: primaryDispatchGeometry({
      frameHeading: frame => frame === 101 ? difference : 0,
    }) });
    assert(new DataView(result.state.ballState.buffer).getInt32(0x40, true) === yaw &&
      result.state.channels[3].target === target && result.state.channels[3].value === 9 &&
      result.state.channels[3].velocity === 2, "Post-Fudger correction threshold or target-only update differs");
  }
});
test("post-Fudger cache propagates into next-call look conversion rather than stale caller context", () => {
  const input = { geometry: primaryDispatchGeometry({ frameHeading: frame => frame === 101 ? 10 : 20 }) };
  const primary = stepNativePrimaryDispatch(primaryDispatchFixture([0x4000001d, 0x40000003, 101, 102, 0x40000019, 103]), input);
  const afterFudgers = { ...primary.state, ballState: new Uint8Array(primary.state.ballState) };
  new DataView(afterFudgers.ballState.buffer).setInt32(0x40, 80, true);
  const post = stepNativePostFudgerGeometry(afterFudgers, { ...input, glueBall: 0 });
  assert(post.state.geometry.bodyAlignment === 124 && post.state.channels[3].target === -90 &&
    post.state.geometry.reference.ballState[0] === 101, "Same-call user look or intermediate reference was lost");
  const actorRect = { left: 500, top: 600, right: 520, bottom: 620 };
  const next = stepNativePrimaryDispatch({ ...post.state, geometry: { ...post.state.geometry, drawRect: actorRect } },
    { ...input, look: { shellRect: { left: 0, top: 0, right: 1, bottom: 1 },
      context: { ...trackedLookInput.context, bodyAlignment: 0 } } }, () => 0);
  const expected = headTargetFromScreen({ x: 0, y: 0 }, {
    ...trackedLookInput.context, bodyAlignment: 124, neck: { x: 602, y: 600 }, facing: 0, distanceDivisor: 24,
  });
  const stale = headTargetFromScreen({ x: 0, y: 0 }, {
    ...trackedLookInput.context, bodyAlignment: 0, neck: { x: 602, y: 600 }, facing: 0, distanceDivisor: 24,
  });
  assert(next.frameId === 103 && next.state.channels[3].target === expected.head.yaw &&
    expected.head.yaw !== stale.head.yaw && !next.state.look.lookAtUserPending,
    "Next tick ignored the retained native cache, guessed actor position or kept a prior user-look flag");
});
test("post-Fudger geometry preserves reference resource containers and offset byte snapshots", () => {
  const state = postFudgerFixture(), storage = new Uint8Array(0x144).fill(0xaa), seen = [];
  const subview = storage.subarray(8, 0x13c);
  subview.set(state.ballState);
  state.ballState = subview;
  state.geometry.references = { records: [11], resource: 12 };
  state.geometry.reference.references = { records: [21], resource: 22 };
  const before = JSON.stringify(state);
  const result = stepNativePostFudgerGeometry(state, { glueBall: 0, geometry: primaryDispatchGeometry({
    computeGeometry: (working, references) => {
      seen.push([working[0], references.records[0], references.resource]);
      return { bounds: { left: 0, top: 0, right: 20, bottom: 20 }, points: [[0, 0, 0]] };
    },
  }) });
  assert(JSON.stringify(seen) === "[[100,21,22],[101,11,12]]" &&
    result.state.geometry.reference.references.records[0] === 21 && storage[7] === 0xaa &&
    storage[0x13c] === 0xaa && JSON.stringify(state) === before, "Post-Fudger stage copied current resources over the reference or ignored byte offsets");
});
test("post-Fudger geometry rejects unknown inputs without publishing state or swallowing provider failures", () => {
  const state = postFudgerFixture(), before = JSON.stringify(state), failure = Error("Missing native geometry resource");
  const cases = [
    () => stepNativePostFudgerGeometry(state),
    () => stepNativePostFudgerGeometry(state, { glueBall: 0.5, geometry: primaryDispatchGeometry() }),
    () => stepNativePostFudgerGeometry(state, { glueBall: 0, geometry: primaryDispatchGeometry({ baseBallCount: 0 }) }),
    ...[9998, undefined, Promise.resolve(0)].map(value => () =>
      stepNativePostFudgerGeometry(state, { glueBall: -1, geometry: primaryDispatchGeometry({ frameHeading: () => value }) })),
    () => stepNativePostFudgerGeometry(state, { glueBall: 0, geometry: primaryDispatchGeometry({
      computeGeometry: () => { throw failure; },
    }) }),
  ];
  for (const [index, run] of cases.entries()) {
    let error;
    try { run(); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify(state) === before, "Invalid post-Fudger work silently succeeded or mutated input");
    if (index === cases.length - 1) assert(error === failure, "Geometry provider failure was replaced");
  }
});
test("native snapshot copying preserves container identity and copies resource handles independently", () => {
  const source = { ballState: ballState(12), references: { records: [0, 123, 0xffffffff], resource: 456 } };
  const destination = { ballState: ballState(34), references: { records: [999], resource: 888 } };
  new DataView(source.ballState.buffer).setUint32(0xe4, 0x12345678, true);
  new DataView(destination.ballState.buffer).setUint32(0xe4, 0x87654321, true);
  source.ballState[0x133] = 77;
  const before = JSON.stringify([source, destination]), copied = copyNativeBallStateSnapshot(destination, source);
  assert(new DataView(copied.ballState.buffer).getUint32(0xe4, true) === 0x87654321 &&
    copied.ballState[0] === 12 && copied.ballState[0x133] === 77 &&
    JSON.stringify(copied.references) === '{"records":[0,123,4294967295],"resource":456}', "Snapshot data or owner identity differs");
  copied.ballState[0] = 99;
  copied.references.records[1] = 0;
  assert(JSON.stringify([source, destination]) === before, "Snapshot copy aliases its source or destination");
  const empty = copyNativeBallStateSnapshot(source, { ballState: ballState(), references: { records: [], resource: 0 } });
  assert(empty.references.records.length === 0 && empty.references.resource === 0, "Shrinking copy retained old resource references");
  for (const references of [null, {}, { records: Array(1), resource: 0 }, { records: [-1], resource: 0 },
    { records: [], resource: 0x100000000 }]) {
    let rejected = false;
    try { copyNativeBallStateSnapshot(destination, { ...source, references }); } catch { rejected = true; }
    assert(rejected, "Unknown or invalid resource references were discarded");
  }
});
test("native dispatch captures before incrementing serial and respects a pre-saved reference", () => {
  const state = primaryDispatchFixture([101, 102]);
  new DataView(state.ballState.buffer).setInt32(4, 0x7fffffff, true);
  const input = { geometry: primaryDispatchGeometry() }, first = stepNativePrimaryDispatch(state, input);
  assert(new DataView(first.state.geometry.reference.ballState.buffer).getInt32(4, true) === 0x7fffffff &&
    new DataView(first.state.ballState.buffer).getInt32(4, true) === -2147483648 &&
    first.state.geometry.referenceChanged && !first.state.geometry.referenceSaved, "Entry snapshot/increment order differs");
  first.state.geometry.referenceSaved = true;
  const second = stepNativePrimaryDispatch(first.state, input);
  assert(second.state.geometry.reference.ballState[0] === 100 &&
    new DataView(second.state.ballState.buffer).getInt32(4, true) === -2147483648 &&
    !second.state.geometry.referenceSaved, "Pre-saved reference was overwritten or serial incremented");
});
test("native whisker rendering consumes primary-dispatch BallState serials including pre-saved references and repeated frame IDs", () => {
  let state=primaryDispatchFixture([101,101,101]);
  new DataView(state.ballState.buffer).setInt32(4,5,true);
  const input={geometry:primaryDispatchGeometry()},snapshots=[];
  for(let frame=0;frame<3;frame++) {
    if(frame===1) state.geometry.referenceSaved=true;
    state=stepNativePrimaryDispatch(state,input).state;
    snapshots.push(new Uint8Array(state.ballState));
  }
  assert(snapshots.map(readNativeWhiskerCounter).join()==="6,6,7" &&
    snapshots.every(snapshot=>new DataView(snapshot.buffer).getInt32(0,true)===101),
    "Primary-dispatch fixture did not retain a pre-saved serial independently of its repeated frame ID");
  const model=viewportBodyFixture(),pixels=new Map([["0:65",lineTextureFixture]]);
  const frames=snapshots.map((ballState,index)=>({ballState,samples:[[0],[20],[null]][index]}));
  const options={fur:paintLookup,nativeWhiskers:true,whiskerTwitchFrames:frames};
  const preview=new BaseTexturePreview(model,pixels,options);
  const explicit=new BaseTexturePreview(model,pixels,{...options,
    whiskerTwitchFrames:frames.map(row=>({counter:readNativeWhiskerCounter(row.ballState),samples:row.samples}))});
  new DataView(snapshots[0].buffer).setInt32(4,7,true);frames[1].samples[0]=12;
  const ctx=new OffscreenCanvas(160,100).getContext("2d"),captures=[];
  for(let frame=0;frame<3;frame++) {
    preview.draw(ctx,frame,true);const actual=ctx.getImageData(0,0,160,100).data;
    assert(preview.whiskerSurfaces.get(0).image.height===[3,2,1][frame],
      "Whisker renderer ignored the BallState serial or reused a sample when the serial repeated");
    explicit.draw(ctx,frame,true);
    assert(ctx.getImageData(0,0,160,100).data.every((v,i)=>v===actual[i]),"State-derived whisker counter differs from explicit native serial");
    captures.push(actual);
  }
  for(const frame of [2,1,0]) {
    preview.draw(ctx,frame,false);preview.draw(ctx,frame,true);
    assert(ctx.getImageData(0,0,160,100).data.every((v,i)=>v===captures[frame][i]),"State-derived whisker replay changed pixels");
  }
  for(const row of [
    {ballState:new Uint8Array(4),samples:[0]},
    {ballState:snapshots[0],counter:6,samples:[0]},
    {ballState:snapshots[0],counter:undefined,samples:[0]},
    {samples:[0]},
  ]) {
    let rejected=false;try {new BaseTexturePreview(model,pixels,{...options,whiskerTwitchFrames:[row,frames[1],frames[2]]});}
    catch(error) {if(!(error instanceof Error)) throw error;rejected=true;}
    assert(rejected,"Conflicting, missing or invalid BallState counter source silently rendered");
  }
});
test("native alignment consumes an intermediate frame then yields only the following frame", () => {
  const state = primaryDispatchFixture([0x40000003, 101, 102]), before = JSON.stringify(state);
  const result = stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry() });
  assert(result.frameId === 102 && result.complete && result.instructions === 3 &&
    result.state.scriptFrameCount === 51 && result.state.ballState[0] === 102, "Intermediate alignment frame yielded or counted twice");
  assert(result.events.map(event => event.kind).join() === "alignment-request,alignment-frame,frame" &&
    result.state.geometry.reference.ballState[0] === 101 && result.state.geometry.referenceSaved &&
    !result.state.actionState.alignmentPending && result.state.geometry.drawRect.left === 99,
    "Alignment did not glue, save its reference or clear the request");
  assert(JSON.stringify(state) === before, "Alignment mutated the caller's runtime state");
});
test("native alignment at queue end yields no frame and still finishes one invocation", () => {
  const result = stepNativePrimaryDispatch(primaryDispatchFixture([0x40000003, 101]), { geometry: primaryDispatchGeometry() });
  assert(result.frameId === null && result.complete && result.state.ballState[0] === 101 &&
    result.state.scriptFrameCount === 51 && result.state.geometry.referenceSaved &&
    result.state.actionState.plannedState === result.state.actionState.liveState, "Final intermediate frame was emitted or completion was skipped");
});
test("native alignment resolves raw frame draws but defers random draws beyond the emitted frame", () => {
  let draws = 0;
  const state = primaryDispatchFixture([0x40000003, 0x4000002f, 101, 102, 103, 0x4000002f, 104, 105]);
  const result = stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry() }, () => { draws++; return 4; });
  assert(draws === 1 && result.frameId === 103 && !result.complete && result.state.cursor === 5 &&
    result.events.find(event => event.kind === "alignment-frame").frameId === 102, "Intermediate random frame draw was omitted or future randomness consumed");
});
test("native alignment uses raw heading differences strict six-unit thresholds and normalized body yaw", () => {
  for (const [difference, expected] of [[-7, 119], [-6, 126], [0, 126], [6, 126], [7, -123], [250, 120]]) {
    const state = primaryDispatchFixture([0x40000003, 101, 102]);
    new DataView(state.ballState.buffer).setInt32(0x40, 126, true);
    const channels = JSON.stringify(state.channels), seen = [];
    const result = stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry({
      frameHeading: frame => { seen.push(frame); return frame === 101 ? difference : 0; },
    }) });
    assert(new DataView(result.state.ballState.buffer).getInt32(0x40, true) === expected &&
      result.events.find(event => event.kind === "alignment-frame").headingDifference === difference &&
      seen.join() === "101,100", "Heading subtraction, threshold or lookup order differs");
    assert(JSON.stringify(result.state.channels) === channels, "Alignment eased or synchronized controller outputs");
  }
  for (const absent of [100, 101]) {
    const result = stepNativePrimaryDispatch(primaryDispatchFixture([0x40000003, 101]), {
      geometry: primaryDispatchGeometry({ frameHeading: frame => frame === absent ? 9999 : 42 }),
    });
    assert(result.events.at(-1).headingDifference === 0, "Native absent-heading sentinel did not suppress correction");
  }
});
test("native alignment retains sticky user-look retargeting across a later forward look", () => {
  const state = primaryDispatchFixture([0x4000001d, 0x4000001e, 0x40000003, 101, 102]);
  const result = stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry({
    frameHeading: frame => frame === 101 ? 10 : 0,
  }) });
  assert(result.state.channels[3].target === -74 && result.state.channels[3].value === state.channels[3].value &&
    result.state.channels[0].value === state.channels[0].value && result.state.look.lookAtUserPending,
    "Alignment lost sticky user look or advanced a controller");
});
test("native alignment carries reference resources into geometry and captures them without changing owner pointers", () => {
  const state = primaryDispatchFixture([0x40000003, 101, 102]), seen = [];
  state.geometry.referenceSaved = true;
  state.geometry.reference.ballState[0] = 99;
  state.geometry.references = { records: [11], resource: 12 };
  state.geometry.reference.references = { records: [21], resource: 22 };
  new DataView(state.ballState.buffer).setUint32(0xe4, 123, true);
  new DataView(state.geometry.reference.ballState.buffer).setUint32(0xe4, 456, true);
  const result = stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry({
    computeGeometry: (working, references) => {
      seen.push([working[0], references.records[0], references.resource]);
      return { bounds: { left: 0, top: 0, right: 20, bottom: 20 }, points: [[0, 0, 0]] };
    },
  }) });
  assert(seen.some(([frame, record, resource]) => frame === 99 && record === 21 && resource === 22) &&
    seen.some(([frame, record, resource]) => frame === 101 && record === 11 && resource === 12),
    "Geometry received another state's resource references");
  assert(new DataView(result.state.geometry.reference.ballState.buffer).getUint32(0xe4, true) === 456 &&
    JSON.stringify(result.state.geometry.reference.references) === '{"records":[11],"resource":12}',
    "Reference copy lost resources or replaced destination ownership");
});
test("native completion after alignment checks the updated reference rather than a stale caller frame", () => {
  const inventory = storedActionFixture([storedAction(42, 1, 1, [[101]])]), checked = [];
  const state = primaryDispatchFixture([0x40000003, 101, 0x40000001], { currentAction: 42, flag3389: true });
  const result = stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry(),
    actionBoundary: { ...inventory, partner: null, actionLimit339c: 43, referenceFrame3084: 999,
      frameLookup: frame => { checked.push(frame); return true; } } });
  assert(checked.join() === "101,101" && result.state.actionState.flag3388 &&
    result.state.actionState.currentAction === -1, "Completion used a pre-alignment reference snapshot");
});
test("native random look after alignment samples first then queries current geometry at the actor rectangle", () => {
  const calls = [];
  class ObservedCache extends NativeFrameBoundsCache {
    queryGeometry(state, compute) {
      calls.push(["geometry", state[0]]);
      return super.queryGeometry(state, compute);
    }
  }
  const state = primaryDispatchFixture([0x40000003, 101, 0x40000019, 102]);
  const result = stepNativePrimaryDispatch(state, {
    geometry: primaryDispatchGeometry({ cache: new ObservedCache() }),
    look: { shellRect: { left: 0, top: 0, right: 1, bottom: 1 }, context: trackedLookInput.context,
      get geometry() { throw Error("Read stale command-only look geometry"); } },
  }, () => { calls.push(["random"]); return 0; });
  const expected = headTargetFromScreen({ x: 0, y: 0 }, {
    ...trackedLookInput.context, neck: { x: 201, y: 100 }, facing: 0, distanceDivisor: 24,
  });
  assert(JSON.stringify(calls.slice(-3)) === '[["random"],["random"],["geometry",101]]' &&
    result.state.geometry.drawRect.left === 99 && result.state.channels[3].target === expected.head.yaw &&
    result.state.channels[4].target === expected.head.pitch, "Random look sampled stale geometry or the uncommitted local rectangle");
});
test("native child alignment consumes sibling and parent intermediate frames within one dispatch", () => {
  const inventory = storedActionFixture([storedAction(42, 1, 1, [[100], [200], [300]])]);
  const state = primaryDispatchFixture([0x40000027, 42, 3, 900, 901], { currentAction: 7 });
  state.selector.values.splice(0, 3, 2, 0, 1);
  const input = { geometry: primaryDispatchGeometry(), actionBoundary: { ...inventory, partner: null } };
  const first = stepNativePrimaryDispatch(state, input), second = stepNativePrimaryDispatch(first.state, input);
  assert(first.frameId === 300 && second.frameId === 901 && second.complete && second.state.callStack.length === 0 &&
    second.state.scriptFrameCount === 1 && second.state.actionState.currentAction === 7, "Child alignment yielded intermediate sibling/parent frames");
  assert(second.events.filter(event => event.kind === "alignment-frame").map(event => event.frameId).join() === "100,200,900" &&
    second.events.filter(event => event.kind === "call-return").length === 1, "Alignment request or return was lost across queues");
});
test("native alignment instruction budget covers loops that consume frames without emitting them", () => {
  const state = primaryDispatchFixture([0x40000055, 999, 0x40000003, 100, 0x40000011]);
  const before = JSON.stringify(state);
  let error;
  try { stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry() }); } catch (caught) { error = caught; }
  assert(error?.message.includes("instruction budget") && JSON.stringify(state) === before, "Intermediate-frame loop escaped the budget or published partial state");
});
test("native dispatch rejects missing context unresolved headings and command-only reuse without mutating inputs", () => {
  const state = primaryDispatchFixture([0x40000003, 101]), before = JSON.stringify(state);
  const cases = [
    () => stepNativePrimaryDispatch(state),
    () => stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry({ defaultGlueBall: 1 }) }),
    ...[9998, undefined, Promise.resolve(0)].map(value => () =>
      stepNativePrimaryDispatch(state, { geometry: primaryDispatchGeometry({ frameHeading: () => value }) })),
    () => stepNativePrimaryCommands(state),
  ];
  for (const run of cases) {
    let rejected = false;
    try { run(); } catch { rejected = true; }
    assert(rejected && JSON.stringify(state) === before, "Dispatch silently omitted a required effect or mutated inputs after failure");
  }
});
test("native primary calls prepare every repetition before yielding and restore only the saved parent state", () => {
  const inventory=storedActionFixture([storedAction(42,1,1,[[100],[200],[300]])]);
  const state=primaryCallFixture([0x40000027,42,3,900,901],{currentAction:7,field1d8:4});
  state.selector.values.splice(0,3,2,0,1);
  const before=JSON.stringify(state),input={actionBoundary:inventory};
  const first=stepNativePrimaryCommands(state,input),snapshot=JSON.stringify(first);
  assert(first.frameId === 300 && first.state.selector.cursor === 3 && first.state.callStack.length === 1 &&
    first.state.actionState.callDepth === 1 && first.state.actionState.plannedState === 1 &&
    first.state.callStack[0].cursor === 3 && first.state.callStack[0].plannedState === 9 &&
    first.state.callStack[0].currentAction === 7 &&
    first.events.filter(event=>event.kind==="selected").map(event=>event.variant).join() === "2,0,1",
  "Call selected repetitions lazily, saved the wrong parent or yielded before preparing its child queue");
  const second=stepNativePrimaryCommands(first.state,input),third=stepNativePrimaryCommands(second.state,input);
  const returned=stepNativePrimaryCommands(third.state,input);
  assert(second.frameId === 100 && third.frameId === 200 && returned.frameId === 900 &&
    second.state.scriptFrameCount === 1 && third.state.scriptFrameCount === 1 &&
    returned.state.scriptFrameCount === 2 && returned.state.callStack.length === 0 &&
    returned.state.actionState.callDepth === 0 && returned.state.actionState.currentAction === 7 &&
    returned.state.actionState.plannedState === 9 && returned.state.actionState.liveState === 1 &&
    returned.state.actionState.field1d8 === 4 && returned.state.actionState.alignmentPending &&
    !returned.state.channels[0].aimEnabled && !returned.complete,
  "Return invented an extra yield, restored child-global effects or lost the parent's queued state");
  const last=stepNativePrimaryCommands(returned.state,input);
  assert(last.frameId === 901 && last.complete && last.state.actionState.plannedState === 1 &&
    JSON.stringify(state) === before && JSON.stringify(first) === snapshot,
  "Final completion/state transfer or immutable call snapshots differ");
});
test("native call lookahead consumes and discards randomness even for nonpositive repeats", () => {
  for(const count of [0,-1,-2147483648]) {
    const state=primaryCallFixture([0x40000027,0x4000002f,42,43,0x4000002f,count,count,0x4000002f,100,101]);
    state.selector={get cursor(){throw Error("Skipped call read selector");}};
    const samples=[4,0,0,4], result=stepNativePrimaryCommands(state,null,()=>samples.shift());
    assert(result.frameId === 101 && result.complete && samples.length === 0 &&
      result.state.callStack.length === 0 && result.state.scriptFrameCount === 51 &&
      result.events[0].kind === "call-lookahead" && result.events[0].value === 100 &&
      result.events[0].actionId === 43 && result.events[0].repeats === count &&
      result.events[1].kind === "call-skipped",
    "Nonpositive repetition skipped an operand/lookahead draw or looked up an action resource");
  }
  const inventory=storedActionFixture([storedAction(42,1,1,[[0x4000002f,200,201]])]);
  const state=primaryCallFixture([0x40000027,42,1,0x4000002f,100,101,900]), samples=[0,4,0];
  const first=stepNativePrimaryCommands(state,{actionBoundary:inventory},()=>samples.shift());
  assert(first.frameId === 201 && samples.length === 1 && first.state.callStack[0].cursor === 3 &&
    first.events[0].value === 100,"Positive call failed to restore lookahead cursor without rewinding RNG");
  const next=stepNativePrimaryCommands(first.state,{actionBoundary:inventory},()=>samples.shift());
  assert(next.frameId === 100 && samples.length === 0,"Parent random frame reused the discarded lookahead sample");
});
test("native child preparation plans from live state instead of the saved queued state", () => {
  const inventory=storedActionFixture([storedAction(42,2,3,[[100]]),
    storedAction(6,1,2,[[600]],true),storedAction(7,9,2,[[700]],true)]);
  const state=primaryCallFixture([0x40000027,42,1,900,901],{currentAction:8});
  const input={actionBoundary:inventory},first=stepNativePrimaryCommands(state,input);
  assert(first.frameId === 600 && first.state.actionState.plannedState === 3 &&
    first.events.filter(event=>event.kind==="selected").map(event=>event.actionId).join() === "42,6",
  "Child transition planning started from the parent's queued end state");
  const body=stepNativePrimaryCommands(first.state,input),returned=stepNativePrimaryCommands(body.state,input);
  assert(body.frameId === 100 && returned.frameId === 900 && returned.state.actionState.currentAction === 8 &&
    returned.state.actionState.plannedState === 9 && returned.state.actionState.liveState === 3,
  "Child return overwrote live state or failed to restore saved parent fields");
});
test("native nested calls retain global block counters and callback results across queue-local cursors", () => {
  const inventory=storedActionFixture([
    storedAction(42,1,1,[[0x40000055,2,0x40000027,43,1,700,0x40000011]]),
    storedAction(43,1,1,[[0x40000056,2,1,800,0x40000011]]),
  ]);
  const state=primaryCallFixture([0x40000055,2,0x40000027,42,1,900,0x40000011,901]);
  let callbacks=0;
  const result=runPrimaryProgram(state,{actionBoundary:inventory,resolveCallback:()=>{callbacks++;return 2;}});
  assert(result.frames.join() === "800,800,700,800,800,700,900,800,800,700,800,800,700,900,901" &&
    callbacks === 4 && result.state.selector.cursor === 6 && result.state.callStack.length === 0 &&
    result.state.blockState.stack.length === 0 && result.state.blockState.previousResults.slice(0,3).join() === "2,2,2" &&
    Math.max(...result.steps.map(step=>step.state.callStack.length)) === 2 &&
    Math.max(...result.steps.map(step=>step.state.blockState.stack.length)) === 3,
  "Nested return lost loop ownership, reevaluated a callback or reset sprite-level previous results");
});
test("native child block results remain shared with parent else branches and later sibling calls", () => {
  const inventory=storedActionFixture([storedAction(42,1,1,[[0x40000055,1,700,0x40000011]])]);
  const result=runPrimaryProgram(primaryCallFixture([0x40000055,0,55,0x40000011,
    0x40000027,42,1,0x40000059,900,0x40000011,901]),{actionBoundary:inventory});
  assert(result.frames.join() === "700,901","Parent else used a saved local result instead of the child's sprite-level result");
  const sibling=storedActionFixture([storedAction(42,1,1,[[0x40000059,700,0x40000011]])]);
  const next=runPrimaryProgram(primaryCallFixture([0x40000055,2,0x40000027,42,1,900,0x40000011,901]),
    {actionBoundary:sibling});
  assert(next.frames.join() === "700,900,900,901" && next.state.blockState.previousResults.slice(0,2).join() === "2,0",
    "Sibling child queues reset their inherited-depth else result or inserted a frame for an empty branch");
});
test("native empty children return in the same call and retain the per-invocation user-look flag", () => {
  const inventory=storedActionFixture([storedAction(42,1,1,[[0x4000001e]])]);
  const state=primaryCallFixture([0x4000001d,0x40000027,42,2,101,102]);
  const first=stepNativePrimaryCommands(state,{actionBoundary:inventory});
  assert(first.frameId === 101 && first.state.scriptFrameCount === 1 && first.state.callStack.length === 0 &&
    first.state.selector.cursor === 2 && first.state.look.lookAtUserPending &&
    new DataView(first.state.ballState.buffer).getInt32(0x88,true) === 1 &&
    first.events.filter(event=>event.kind==="action-done").length === 2 &&
    first.events.filter(event=>event.kind==="call-return").length === 1,
  "Empty repeated children added an artificial frame/counter increment or reset the same-call user-look flag");
  assert(!stepNativePrimaryCommands(first.state).state.look.lookAtUserPending,
    "User-look flag persisted into a separate invocation after returning");
});
test("native completion can mark an exhausted child frame before the next invocation restores its parent", () => {
  const inventory=storedActionFixture([storedAction(42,1,1,[[700]])]);
  const started=stepNativePrimaryCommands(primaryCallFixture([0x40000027,42,1,900,901]),{actionBoundary:inventory});
  const frameOnly={...started.state,words:[701],cursor:0};
  const last=stepNativePrimaryCommands(frameOnly);
  assert(last.frameId === 701 && last.complete && last.state.callStack.length === 1,
    "Final child frame returned to its parent early or hid current-queue exhaustion");
  const returned=stepNativePrimaryCommands(last.state);
  assert(returned.frameId === 900 && !returned.complete && returned.state.callStack.length === 0 &&
    returned.events[0].kind === "call-return","Next invocation failed to resume the parent before emitting another frame");
});
test("native primary calls respect allocated queue slots and cumulative repeated-action words exactly", () => {
  const actions=Array.from({length:5},(_,index)=>storedAction(40+index,1,1,
    [index===4?[744]:[0x40000027,41+index,1,740+index]]));
  const inventory=storedActionFixture(actions);
  const result=runPrimaryProgram(primaryCallFixture([0x40000027,40,1,900]),{actionBoundary:inventory});
  assert(NATIVE_PRIMARY_LIMITS.queues === 6 && Math.max(...result.steps.map(step=>step.state.callStack.length)) === 5 &&
    result.frames.join() === "744,743,742,741,740,900","Six allocated queues failed to support five nested children");
  for(const queueCapacity of [1,2,5]) {
    const state=primaryCallFixture([0x40000027,40,1,900],{queueCapacity}),before=JSON.stringify(state);
    let message="";
    try {stepNativePrimaryCommands(state,{actionBoundary:inventory});} catch(error) {message=error.message;}
    assert(message.includes("allocated queue capacity") && JSON.stringify(state) === before,
      "Call exceeded native allocation or published a partially prepared stack");
  }
  const empty=storedActionFixture([storedAction(42,1,1,[[]])]);
  const exact=stepNativePrimaryCommands(primaryCallFixture([0x40000027,42,819,900]),{actionBoundary:empty});
  assert(exact.frameId === 900 && exact.complete && exact.state.selector.cursor === 69 &&
    exact.events.filter(event=>event.kind==="prepared").length === 819,
  "Largest five-word repeated queue below 4096 words was truncated or selected lazily");
  const overflow=primaryCallFixture([0x40000027,42,820,900]),before=JSON.stringify(overflow);
  let message="";
  try {stepNativePrimaryCommands(overflow,{actionBoundary:empty});} catch(error) {message=error.message;}
  assert(message.includes("repeated-action queue") && JSON.stringify(overflow) === before,
    "Combined repeated queue overflow was accepted or changed caller state");
});
test("native cross-queue blocks enforce combined depth and reject unmatched child exits into a parent loop", () => {
  const inventory=storedActionFixture([storedAction(42,1,1,[[0x40000055,1,700,0x40000011]])]);
  const root=depth=>[...Array.from({length:depth},()=>[0x40000055,1]).flat(),
    0x40000027,42,1,...Array(depth).fill(0x40000011),900];
  const safe=stepNativePrimaryCommands(primaryCallFixture(root(8)),{actionBoundary:inventory});
  assert(safe.frameId === 700 && safe.state.blockState.stack.length === 9,"Safe combined block depth was rejected");
  let message="";
  try {stepNativePrimaryCommands(primaryCallFixture(root(9)),{actionBoundary:inventory});}
  catch(error) {message=error.message;}
  assert(message.includes("across queues"),"Ten combined block levels bypassed the native safe bound");
  const unmatched=storedActionFixture([storedAction(42,1,1,[[0x40000011,700]])]);
  message="";
  try {stepNativePrimaryCommands(primaryCallFixture(root(1)),{actionBoundary:unmatched});}
  catch(error) {message=error.message;}
  assert(message.includes("cross-queue block termination"),"Unmatched child endBlock silently rewound the wrong queue");
});
test("native frame-free call loops share one instruction budget across child entries and returns", () => {
  const inventory=storedActionFixture([storedAction(42,1,1,[[]])]);
  const state=primaryCallFixture([0x40000055,999,0x40000027,42,1,0x40000011]),before=JSON.stringify(state);
  let message="";
  try {stepNativePrimaryCommands(state,{actionBoundary:inventory});} catch(error) {message=error.message;}
  assert(message.includes("instruction budget") && JSON.stringify(state) === before,
    "Queue switches reset the work budget or a non-yielding call loop published partial state");
});
test("native call snapshots and unsupported talking lookahead fail explicitly before partial execution", () => {
  const inventory=storedActionFixture([storedAction(42,1,1,[[700]])]);
  const state=primaryCallFixture([0x40000027,42,1,0x4000002f,900,901]);
  let draws=0;
  for(const invalid of [
    {...state,callStack:undefined},
    {...state,actionState:{...state.actionState,callDepth:1}},
    {...state,actionState:{...state.actionState,queueCapacity:7}},
    {...state,actionState:{...state.actionState,transitionSuppressed:undefined}},
    {...state,words:[0x40000027,42,1]},
    ...[0x4000000d,0x4000000e,0x40000028,0x40000029].map(opcode=>({...state,words:[0x40000027,42,1,opcode]})),
  ]) {
    let rejected=false;
    try {stepNativePrimaryCommands(invalid,{actionBoundary:inventory},()=>{draws++;return 0;});} catch {rejected=true;}
    assert(rejected,"Invalid call snapshot or unimplemented talking/recall/store effect was accepted");
  }
  assert(draws === 0,"Invalid call structure consumed raw randomness");
  const started=stepNativePrimaryCommands(state,{actionBoundary:inventory},()=>0);
  for(const patch of [{cursor:1},{plannedState:-1},{currentAction:1.5},{words:[100]}]) {
    let rejected=false;
    try {stepNativePrimaryCommands({...started.state,callStack:[{...started.state.callStack[0],...patch}]});}
    catch {rejected=true;}
    assert(rejected,"Corrupt parent resume state was accepted");
  }
  const dynamic=primaryCallFixture([0x40000027,42,0,0x4000002f,-2147483648,0x3fffffff]);
  const before=JSON.stringify(dynamic);let message="";
  try {stepNativePrimaryCommands(dynamic,null,()=>56);} catch(error) {message=error.message;}
  assert(message.includes("talking control word") && JSON.stringify(dynamic) === before,
    "A sampled doneTalking token was ignored or partially committed");
  const samples=[4,0],discarded=stepNativePrimaryCommands(dynamic,null,()=>samples.shift());
  assert(discarded.events[0].value === 0x40000000 && discarded.frameId === 0x3fffffff && samples.length === 0,
    "A non-talking lookahead value was dispatched instead of discarded before the later frame draw");
});
test("prepared native actions execute start/body/alignment/done without snapping or advancing yaw", () => {
  const inventory=storedActionFixture([storedAction(42,3,4,[[101,102]])],{plannedState:3});
  const prepared=prepareNativeStoredAction(42,inventory);
  const state=primaryActionFixture(prepared.words,{plannedState:prepared.plannedState});
  const before=JSON.stringify(state), input={actionBoundary:{...inventory,partner:null}};
  const first=stepNativePrimaryCommands(state,input), snapshot=JSON.stringify(first);
  assert(first.frameId === 101 && !first.complete && first.state.scriptFrameCount === 1 &&
    first.state.actionState.currentAction === 42 && first.state.actionState.liveState === 3 &&
    first.state.actionState.plannedState === 4 && !first.state.actionState.flag3014 &&
    first.state.channels[0].aimEnabled && !first.state.actionState.alignmentPending &&
    first.events.map(event=>event.kind).join() === "action-start,source-start,frame",
  "Action start failed to reset its counter/state or executed completion effects before its frames");
  const second=stepNativePrimaryCommands(first.state,input), done=stepNativePrimaryCommands(second.state,input);
  assert(second.frameId === 102 && !second.complete && second.state.scriptFrameCount === 2 &&
    done.frameId === null && done.complete && done.state.scriptFrameCount === 3 &&
    done.state.actionState.currentAction === -1 && done.state.actionState.liveState === 4 &&
    done.state.actionState.plannedState === 4 && done.state.actionState.flag3014 &&
    done.state.actionState.field304c === -2 && done.state.actionState.alignmentPending &&
    done.events.map(event=>event.kind).join() === "alignment-request,action-done" &&
    JSON.stringify(done.state.channels[0]) === JSON.stringify({...state.channels[0],aimEnabled:false}) &&
    new DataView(done.state.ballState.buffer).getInt32(0,true) === 102,
  "Action tail lost completion flags, consumed another frame or changed yaw dynamics");
  assert(JSON.stringify(state) === before && JSON.stringify(first) === snapshot,"Action execution mutated earlier snapshots");
});
test("native action starts apply the metadata sentinel, preserve-state gate and every same-call counter reset", () => {
  const inventory=storedActionFixture([storedAction(42,3,4,[[]]),storedAction(7,0,0,[[]])]);
  inventory.actions[1].metadata[0]=0xfffe;
  const state=primaryActionFixture([0x40000002,42,0x40000002,7,101]);
  const result=stepNativePrimaryCommands(state,{actionBoundary:inventory});
  assert(result.state.actionState.currentAction === 7 && result.state.actionState.liveState === 3 &&
    result.state.actionState.plannedState === 3 && result.state.actionState.flag3014 &&
    result.state.scriptFrameCount === 1 && result.complete,
  "Second start did not preserve live state, use the -2 metadata sentinel or reset the counter");
});
test("native action start dispatches the interaction field only when the existing field is zero", () => {
  for(const mode of [0,1,3,4,0xffff]) for(const old of [0,2,-1]) {
    const inventory=storedActionFixture([storedAction(42,1,1,[[]])]);
    inventory.actions[0].metadata[3]=mode;
    Object.defineProperty(inventory,"partner",{get(){throw Error("Unneeded partner read");}});
    const result=stepNativePrimaryCommands(primaryActionFixture([0x40000002,42,101],{field1d8:old}),
      {actionBoundary:inventory},()=>{throw Error("Unexpected role draw");});
    const expected=old!==0?old:mode===0?3:mode===1?4:0;
    assert(result.state.actionState.field1d8 === expected,"Native action role metadata or existing-field gate differs");
  }
});
test("native partner-dependent starts swap roles or consume one shifted parity draw after the action operand", () => {
  for(const partner of [3,4,5,0,1,2,6,-1]) for(const raw of [0,3,4,7,8,32767]) {
    const inventory=storedActionFixture([storedAction(42,1,1,[[]])]);
    inventory.actions[0].metadata[3]=2; inventory.partner={field1d8:partner};
    let draws=0;
    const result=stepNativePrimaryCommands(primaryActionFixture([0x40000002,42,101]),
      {actionBoundary:inventory},()=>{draws++;return raw;});
    const expected=partner===3?4:partner===4?3:partner===5?3+((raw>>2)%2):0;
    assert(result.state.actionState.field1d8 === expected && draws === Number(partner===5),
      "Partner role inversion, shifted random parity or draw gate differs");
  }
  const inventory=storedActionFixture([storedAction(42,1,1,[[]]),storedAction(43,1,1,[[]])]);
  inventory.actions[1].metadata[3]=2; inventory.partner={field1d8:5};
  const samples=[4,0];
  const result=stepNativePrimaryCommands(primaryActionFixture([0x40000002,0x4000002f,42,43,101]),
    {actionBoundary:inventory},()=>samples.shift());
  assert(result.state.actionState.currentAction === 43 && result.state.actionState.field1d8 === 3 &&
    samples.length === 0,"Action operand and partner role drew in the wrong order");
});
test("native action completion preserves declared state and skips root partner handling inside child queues", () => {
  const inventory=storedActionFixture([storedAction(42,3,0,[[]])]);
  Object.defineProperty(inventory,"partner",{get(){throw Error("Child completion read partner");}});
  const state=primaryActionFixture([0x40000001,101,102],{currentAction:42,field1d8:4,callDepth:1});
  const first=stepNativePrimaryCommands(state,{actionBoundary:inventory});
  assert(first.state.actionState.currentAction === -1 && first.state.actionState.liveState === 1 &&
    first.state.actionState.plannedState === 9 && first.state.actionState.field1d8 === 4 &&
    !first.state.channels[0].aimEnabled && first.state.scriptFrameCount === 51,
  "Child completion reset root interaction state or overwrote the queued/live preserve state");
  const last=stepNativePrimaryCommands(first.state);
  assert(last.complete && last.state.actionState.plannedState === 1,
    "Queue exhaustion failed to transfer live state into queued state on the final frame");
  const negative=stepNativePrimaryCommands(primaryActionFixture([0x40000001],
    {currentAction:-7,field1d8:4,flag3388:true}));
  assert(negative.state.actionState.field1d8 === 4 && negative.state.actionState.flag3388 &&
    negative.state.actionState.currentAction === -1,"Negative current action incorrectly read metadata or cleared gated fields");
});
test("native root completion clears its interaction field and rejects an unimplemented partner notification", () => {
  const inventory=storedActionFixture([storedAction(42,1,4,[[]])]);
  for(const partner of [null,{field1d8:0},{field1d8:3}]) {
    const result=stepNativePrimaryCommands(primaryActionFixture([0x40000001],
      {currentAction:42,field1d8:4}),{actionBoundary:{...inventory,partner}});
    assert(result.state.actionState.field1d8 === 0 && result.state.actionState.liveState === 4,
      "Root completion failed to apply its declared end and interaction reset");
  }
  const state=primaryActionFixture([0x40000001],{currentAction:42,field1d8:4}),before=JSON.stringify(state);
  let message="";
  try {stepNativePrimaryCommands(state,{actionBoundary:{...inventory,partner:{field1d8:2}}});}
  catch(error) {message=error.message;}
  assert(message.includes("partner") && message.includes("no partner effect was skipped") &&
    JSON.stringify(state) === before,"Partner interruption was silently omitted or failure leaked local updates");
});
test("native completion availability checks preserve gate order and examine reference then previous primary frame", () => {
  const inventory=storedActionFixture([storedAction(42,1,4,[[]])]);
  const base={...inventory,partner:null,actionLimit339c:100,referenceFrame3084:55};
  for(const [reference,current,expected,calls] of [[false,true,false,[55]],[true,false,false,[55,100]],
    [true,true,true,[55,100]]]) {
    const seen=[];
    const result=stepNativePrimaryCommands(primaryActionFixture([0x40000001,101],
      {currentAction:42,flag3389:true}),{actionBoundary:{...base,
      frameLookup:id=>{seen.push(id);return id===55?reference:current;}}});
    assert(result.state.actionState.flag3388 === expected && JSON.stringify(seen) === JSON.stringify(calls) &&
      result.frameId === 101,"Completion lookup order, short circuit or previous-frame selection differs");
  }
  const absent=stepNativePrimaryCommands(primaryActionFixture([0x40000001],{currentAction:42,flag3389:true}),
    {actionBoundary:{...base,referenceFrame3084:undefined,frameLookup:null}});
  assert(absent.state.actionState.flag3388,"Absent native lookup table did not bypass both frame checks");
  for(const patch of [{flag3389:false},{flag3389:true,field32ec:1}]) {
    const context={...base};
    Object.defineProperty(context,"frameLookup",{get(){throw Error("Gated frame lookup read");}});
    const result=stepNativePrimaryCommands(primaryActionFixture([0x40000001],
      {currentAction:42,flag3388:true,...patch}),{actionBoundary:context});
    assert(result.state.actionState.flag3388,"Disabled completion gate changed the retained pending flag");
  }
  for(const excluded of ["negative","limit","alternate"]) {
    const context={...base,actions:base.actions.map(action=>({...action,metadata:[...action.metadata]}))};
    if(excluded==="limit") context.actionLimit339c=42;
    if(excluded==="alternate") context.actions[0].metadata[5]=1;
    Object.defineProperty(context,"frameLookup",{get(){throw Error("Excluded frame lookup read");}});
    const result=stepNativePrimaryCommands(primaryActionFixture([0x40000001],
      {currentAction:excluded==="negative"?-1:42,flag3389:true,flag3388:true}),{actionBoundary:context});
    assert(!result.state.actionState.flag3388,"Excluded action failed to clear pending completion");
  }
});
test("native action boundary failures are explicit and leave partial state changes unpublished", () => {
  const inventory=storedActionFixture([storedAction(42,1,4,[[]])]);
  const state=primaryActionFixture([0x40000001],{currentAction:42,flag3389:true}),before=JSON.stringify(state);
  const context={...inventory,partner:null,actionLimit339c:100,referenceFrame3084:55};
  for(const frameLookup of [undefined,()=>1,()=>Promise.resolve(true)]) {
    let rejected=false;
    try {stepNativePrimaryCommands(state,{actionBoundary:{...context,frameLookup}});} catch {rejected=true;}
    assert(rejected && JSON.stringify(state) === before,"Invalid frame lookup was accepted or changed input");
  }
  const pending={...state,actionState:{...state.actionState,flag3388:true}};
  const snapshot=JSON.stringify(pending);
  let message="";
  try {stepNativePrimaryCommands(pending,{actionBoundary:{...context,frameLookup:()=>true}});}
  catch(error) {message=error.message;}
  assert(message.includes("recovery path") && JSON.stringify(pending) === snapshot,
    "Repeated native completion was silently recovered or partially committed");
  const starts=primaryActionFixture([0x40000002,42,101]);
  const partnerDependent={...inventory,actions:[{...inventory.actions[0],metadata:[0xffff,0,0,2,0xffff,0]}]};
  for(const input of [undefined,{actionBoundary:{...inventory,actions:[]}},
    {actionBoundary:{...partnerDependent,partner:null}},{actionBoundary:{...partnerDependent,partner:{field1d8:5}}}]) {
    let rejected=false;
    try {stepNativePrimaryCommands(starts,input);} catch {rejected=true;}
    assert(rejected,"Missing boundary metadata, partner or raw provider was silently accepted");
  }
});
test("native action snapshots validate before draws and skipped action commands do not reset counters or flags", () => {
  let draws=0;
  const state=primaryActionFixture([0x40000002,0x4000002f,42,43,101]);
  for(const actionState of [undefined,{...state.actionState,callDepth:-1},{...state.actionState,flag3014:1},
    {...state.actionState,liveState:-1},{...state.actionState,field32ec:NaN}]) {
    let rejected=false;
    try {stepNativePrimaryCommands({...state,actionState},null,()=>{draws++;return 0;});} catch {rejected=true;}
    assert(rejected,"Invalid native action snapshot was accepted");
  }
  const skipped={...primaryActionFixture([0x40000055,0,0x40000002,0x4000002f,42,43,
    0x40000003,0x40000001,0x40000011,101]),blockState:{stack:[],previousResults:Array(10).fill(0)}};
  const result=stepNativePrimaryCommands(skipped,null,()=>{draws++;return 0;});
  assert(draws === 0 && result.state.scriptFrameCount === 51 && result.state.actionState.currentAction === -1 &&
    result.state.actionState.field304c === 77 && !result.state.actionState.alignmentPending &&
    result.state.channels[0].aimEnabled,"Skipped boundaries consumed operands, reset counters or applied completion effects");
});
test("native stored actions select the requested variant before bridge variants and prepare bridge endpoints before the requested body", () => {
  const input = storedActionFixture([
    storedAction(42,3,4,[[0x40000033,0x4000002f,100,102,103],[200]]),
    storedAction(7,1,3,[[0x40000033,0x4000002f,10,12,13],[20]],true),
  ],{selector:secondarySelector(149)});
  input.selector.values[149]=0; input.selector.values[0]=0;
  input.selector.values[1]=2; input.selector.values[2]=1;
  const before=JSON.stringify(input), result=prepareNativeStoredAction(42,input);
  assert(result.words.join() === [0x40000002,7,0x40000000,12,13,0x40000003,0x40000001,
    0x40000002,42,0x40000000,101,102,103,0x40000003,0x40000001].join(),
  "Stored-action preparation lost boundary/alignment commands or changed preparation order");
  assert(result.events.filter(event=>event.kind==="selected").map(event=>event.actionId).join() === "42,7" &&
    result.events.filter(event=>event.kind==="prepared").map(event=>event.actionId).join() === "7,42" &&
    JSON.stringify(result.events.filter(event=>event.kind==="prepared").map(event=>event.sequenceSamples)) === "[[2,null],[1,null]]" &&
    result.events.at(-1).wordOffset === 7 && result.events.at(-1).end === 15 &&
    result.selector.cursor === 3 && result.plannedState === 4 && !result.transitionSuppressed &&
    result.variantResult === 0 && JSON.stringify(input) === before,
  "Selector wrap, queued-state advancement, source isolation or preparation events differ");
});
test("native stored-action repetition preparation chains queued end states and clears transition suppression", () => {
  const input=storedActionFixture([
    storedAction(42,3,4,[[100],[200],[0x4000002f,300,301]]),
    storedAction(7,4,3,[[700]],true),
  ],{transitionSuppressed:true});
  input.selector.values.splice(0,5,2,1,0,0,0);
  const first=prepareNativeStoredAction(42,input);
  const second=prepareNativeStoredAction(42,{...input,...first});
  const third=prepareNativeStoredAction(42,{...input,...second});
  assert(first.events.filter(event=>event.kind==="selected").map(event=>event.actionId).join() === "42" &&
    first.words.includes(0x4000002f) && first.plannedState === 4 && !first.transitionSuppressed,
  "First suppressed transition was inserted or runtime randomness was evaluated");
  assert(second.events.filter(event=>event.kind==="selected").map(event=>event.actionId).join() === "42,7" &&
    third.events.filter(event=>event.kind==="selected").map(event=>event.actionId).join() === "42,7" &&
    [first.variantResult,second.variantResult,third.variantResult].join() === "2,1,0" &&
    third.selector.cursor === 5 && second.words.slice(0,6).join() ===
      [0x40000002,7,0x40000000,700,0x40000003,0x40000001].join(),
  "Later repeats planned from stale state, retained suppression or chose variants lazily");
});
test("native stored-action preparation preserves default/preserve gates and only non-preserve ends clear suppression", () => {
  for(const [from,to,suppressed,expected] of [[1,3,true,1],[1,0,false,1],[1,19,false,19],
    [19,3,false,19],[3,3,false,3]]) {
    const input=storedActionFixture([storedAction(42,to,0,[[100]])],
      {plannedState:from,transitionSuppressed:suppressed});
    const result=prepareNativeStoredAction(42,input);
    assert(result.plannedState === expected && result.transitionSuppressed === suppressed &&
      result.selector.cursor === 1 && result.events.length === 2,
    "A bypassed transition changed queued state or a preserve end cleared suppression");
  }
  const result=prepareNativeStoredAction(42,storedActionFixture([storedAction(42,3,4,[[100]])],
    {transitionSuppressed:true}));
  assert(result.plannedState === 4 && !result.transitionSuppressed,"Declared non-preserve end failed to clear suppression");
});
test("native stored-action preparation retains every bridge in a five-action route", () => {
  const bridges=Array.from({length:5},(_,index)=>storedAction(100+index,1+index,2+index,[[500+index]],true));
  const input=storedActionFixture([storedAction(42,6,7,[[900]]),...bridges]);
  const result=prepareNativeStoredAction(42,input);
  assert(result.events.filter(event=>event.kind==="prepared").map(event=>event.actionId).join() === "100,101,102,103,104,42" &&
    result.events.filter(event=>event.kind==="selected").map(event=>event.actionId).join() === "42,100,101,102,103,104" &&
    result.selector.cursor === 6 && result.plannedState === 7 && result.words.length === 36,
  "Native ordered transition route was replaced, truncated or selected after its bridges");
  const preserved=prepareNativeStoredAction(42,storedActionFixture([
    storedAction(42,3,4,[[900]]),storedAction(100,1,0,[[500]],true),storedAction(101,0,3,[[501]],true),
  ]));
  assert(preserved.plannedState === 4 && preserved.selector.cursor === 3,
    "Preserve-state intermediate caused recursive bridging or lost the queued end state");
});
test("native stored-action selection retains a negative remainder while selecting the first record", () => {
  const input=storedActionFixture([storedAction(42,1,1,[[100],[200],[300]])]);
  input.selector.values[0]=-2;
  const result=prepareNativeStoredAction(42,input);
  assert(result.variantResult === -2 && result.events[0].variant === 0 && result.events[0].sample === -2 &&
    result.words[3] === 100 && result.selector.cursor === 1,"Negative native return value was confused with its script-record index");
  const single=prepareNativeStoredAction(42,storedActionFixture([storedAction(42,1,1,[[]])]));
  assert(single.words.join() === [0x40000002,42,0x40000000,0x40000003,0x40000001].join() &&
    single.selector.cursor === 1,"Empty body lost its boundaries or singleton selection skipped its sample");
});
test("native stored actions defer block operands and require explicit action execution state", () => {
  const body=[0x40000055,0x4000002f,1,2,0x4000001d,0x4000002f,100,101,0x40000011];
  const result=prepareNativeStoredAction(42,storedActionFixture([storedAction(42,1,1,[body])]));
  assert(result.words.slice(3,-2).join() === body.join() && result.selector.cursor === 1,
    "Stored-action preparation consumed runtime operands or dropped body commands");
  let draws=0, message="";
  try {stepNativePrimaryCommands(primaryBlockFixture(result.words),null,()=>{draws++;return 0;});}
  catch(error) {message=error.message;}
  assert(message.includes("explicit native action state") && draws === 0,
    "Action-boundary effects ran without explicit runtime state");
});
test("native stored actions enforce exact expanded queue bounds including injected commands and bridges", () => {
  const exact=prepareNativeStoredAction(42,storedActionFixture([storedAction(42,1,1,[[0x40000033,0,4090]])]));
  assert(exact.words.length === 4096 && exact.words[4093] === 4090 &&
    exact.words.slice(-2).join() === [0x40000003,0x40000001].join(),"Exact queue limit lost alignment/done markers");
  const bridged=prepareNativeStoredAction(42,storedActionFixture([
    storedAction(42,3,4,[[0x40000033,0,4084]]),storedAction(7,1,3,[[700]],true),
  ]));
  assert(bridged.words.length === 4096,"Exact bridged queue limit was rejected");
  for(const input of [
    storedActionFixture([storedAction(42,1,1,[[0x40000033,0,4091]])]),
    storedActionFixture([storedAction(42,3,4,[[0x40000033,0,4085]]),storedAction(7,1,3,[[700]],true)]),
  ]) {
    const before=JSON.stringify(input);
    let message="";
    try {prepareNativeStoredAction(42,input);} catch(error) {message=error.message;}
    assert(message.includes("cumulative 4096-word limit") && JSON.stringify(input) === before,
      "Oversized queue was accepted, truncated or mutated its inputs");
  }
});
test("native stored-action preparation validates all resolved variants before reading the selector", () => {
  let reads=0;
  const base=storedActionFixture([storedAction(42,1,1,[[100]])]);
  const invalid=[
    {...base,plannedState:-1},
    {...base,transitionSuppressed:0},
    {...base,actions:[]},
    {...base,actions:[base.actions[0],base.actions[0]]},
    {...base,actions:[storedAction(43,1,1,[[100]])]},
    {...base,summary:{...base.summary,actions:[{...base.summary.actions[0],scriptCount:2}]}},
    {...base,actions:[{...base.actions[0],scriptVariants:[[100]]}]},
    storedActionFixture([storedAction(42,1,1,[[100],[0x40000028,13,1]])]),
    storedActionFixture([storedAction(42,1,1,[[0x40000055,1,100]])]),
    storedActionFixture([storedAction(42,1,1,[Array(2047).fill(100),Array(2047).fill(100)])]),
  ];
  for(const input of invalid) {
    Object.defineProperty(input,"selector",{get(){reads++;throw Error("Unexpected selector read");}});
    let rejected=false;
    try {prepareNativeStoredAction(42,input);} catch {rejected=true;}
    assert(rejected,"Invalid stored-action resource or state was accepted");
  }
  assert(reads === 0,"Invalid inventory consumed selector state");
});
test("native stored-action preparation rejects missing routes and unresolved bridges without mutating input", () => {
  const noRoute=storedActionFixture([storedAction(42,3,4,[[100]])]);
  const missing=storedActionFixture([storedAction(42,3,4,[[100]]),storedAction(7,1,3,[[700]],true)]);
  missing.actions=missing.actions.slice(0,1);
  for(const [input,expected] of [[noRoute,"No eligible transition"],[missing,"stored action 7 is missing"]]) {
    const before=JSON.stringify(input);
    let message="";
    try {prepareNativeStoredAction(42,input);} catch(error) {message=error.message;}
    assert(message.includes(expected) && JSON.stringify(input) === before,"Missing transition was skipped or failure mutated source state");
  }
});
test("native primary nested loops retain counters and frame cursors without resampling their entry operands", () => {
  const state = primaryBlockFixture([0x40000055,0x4000002f,1,2,101,
    0x40000055,2,0x4000002f,200,201,0x40000011,102,0x40000011,103]);
  const before = JSON.stringify(state), samples = [4,0,4,0,4];
  const first = stepNativePrimaryCommands(state,null,()=>samples.shift()), snapshot = JSON.stringify(first);
  assert(first.frameId === 101 && first.state.cursor === 5 && first.instructions === 2 &&
    first.state.blockState.stack[0].remaining === 2 && samples.length === 4,
  "Loop did not yield before entering the nested block");
  const rest = runPrimaryProgram(first.state,null,()=>samples.shift());
  assert([first.frameId,...rest.frames].join() === "101,200,201,102,101,200,201,102,103" &&
    samples.length === 0 && rest.state.blockState.stack.length === 0 &&
    rest.state.blockState.previousResults.slice(0,2).join() === "2,2" &&
    rest.state.scriptFrameCount === 9,"Nested loop entry, rewind, exhaustion or shared results differ");
  assert(JSON.stringify(state) === before && JSON.stringify(first) === snapshot,
    "Resuming blocks mutated an earlier snapshot");
});
test("native primary callbacks evaluate both random operands in order and retain integer counts across yields", () => {
  const samples = [4,8], calls = [];
  const state = primaryBlockFixture([0x40000056,0x4000002f,1,2,0x4000002f,20,22,101,0x40000011]);
  const result = runPrimaryProgram(state,{resolveCallback:(type,parameter)=>{
    calls.push([type,parameter,samples.length]);return 3;
  }},()=>samples.shift());
  assert(JSON.stringify(calls) === "[[2,22,0]]" && result.frames.join() === "101,101,101" &&
    result.steps.map(step=>step.state.blockState.stack[0]?.remaining??0).join() === "3,2,1,0" &&
    result.steps.map(step=>step.complete).join() === "false,false,false,true" &&
    result.steps.at(-1).frameId === null && result.state.blockState.previousResults[0] === 3 &&
    new DataView(result.state.ballState.buffer).getInt32(0,true) === 101,
  "Callback was coerced to boolean, re-evaluated on repeat or completed before its closing command");
});
test("native primary chance blocks always draw and use shifted strict unclamped thresholds", () => {
  for(const threshold of [-1,0,1,50,99,100,101]) for(const raw of [0,3,4,196,199,200,396,399,400,32767]) {
    let draws = 0;
    const result = runPrimaryProgram(primaryBlockFixture([0x40000057,threshold,101,0x40000011,
      0x40000059,102,0x40000011]),null,()=>{draws++;return raw;});
    const chosen = (raw>>2)%100 < threshold;
    assert(result.frames.join() === (chosen?"101":"102") && draws === 1 &&
      result.state.blockState.previousResults[0] === Number(!chosen),
    `Chance/else threshold ${threshold} at raw sample ${raw} differs`);
  }
  const samples = [4,200];
  const result = runPrimaryProgram(primaryBlockFixture([0x40000057,0x4000002f,49,51,101,
    0x40000011,102]),null,()=>samples.shift());
  assert(result.frames.join() === "102" && samples.length === 0 &&
    result.steps[0].events[0].threshold === 50 && result.steps[0].events[0].roll === 50,
  "Chance sampled its roll before its random threshold or used a non-strict comparison");
});
test("native primary loop rewinds re-enter chance and else but preserve the enclosing block result", () => {
  const samples = [0,396,0];
  const result = runPrimaryProgram(primaryBlockFixture([0x40000055,3,
    0x40000057,50,101,0x40000011,0x40000059,102,0x40000011,0x40000011]),
  null,()=>samples.shift());
  assert(result.frames.join() === "101,102,101" && samples.length === 0 &&
    result.state.blockState.previousResults.slice(0,2).join() === "3,0" &&
    result.steps.flatMap(step=>step.events).filter(event=>event.command==="startBlockChance1").length === 3,
  "Nested branch re-entry lost the previous-result depth or reused its chance draw");
});
test("native block skipping samples standalone random frames but not random command operands or callbacks", () => {
  const state = primaryBlockFixture([0x40000055,0,
    0x40000056,0x4000002f,0,2,0x4000002f,1,2,
    0x4000003a,0x4000002f,6,7,0x4000002f,20,30,
    0x40000055,0x4000002f,1,3,0x4000002f,200,201,0x40000011,
    0x40000011,0x40000059,0x4000001d,0x40000011,0x40000011,0x4000002f,300,301]);
  state.blockState.previousResults[1] = 7;
  const before = JSON.stringify(state), samples = [4,0];
  const result = stepNativePrimaryCommands(state,{get resolveCallback(){throw Error("Skipped callback read");}},
    ()=>samples.shift());
  assert(result.frameId === 300 && result.complete && samples.length === 0 &&
    result.events.map(event=>event.kind).join() === "block,skipped-random-frame,frame" &&
    result.events[1].value === 201 && result.state.channels[6].target === state.channels[6].target &&
    result.state.blockState.previousResults.slice(0,2).join() === "0,7" &&
    !result.state.look.lookAtUserPending && JSON.stringify(state) === before,
  "Skip traversal evaluated command operands, executed a nested effect or failed to discard its frame draw");
  const negative = stepNativePrimaryCommands(primaryBlockFixture([0x40000055,0,
    0x4000002f,-1,-1,0x40000011,101]),null,()=>0);
  assert(negative.frameId === 101 && negative.events[1].value === -1,
    "A discarded negative random token was incorrectly treated as a displayed frame");
});
test("native primary preparation expands sequences even inside a subsequently skipped block", () => {
  const selector = secondarySelector();
  selector.values[0] = 1;
  const prepared = prepareNativePrimaryProgram([0x40000055,0,0x40000033,0x4000002f,100,102,103,
    0x40000011,104],selector);
  const result = stepNativePrimaryCommands({...primaryBlockFixture(prepared.words),selector:prepared.selector},
    null,()=>{throw Error("Prepared sequence consumed raw randomness");});
  assert(prepared.words.join() === [0x40000055,0,101,102,103,0x40000011,104].join() &&
    prepared.selector.cursor === 1 && selector.cursor === 0 && result.frameId === 104 &&
    result.instructions === 6,"False branch prevented native sequence preparation or dispatched skipped frames");
});
test("native primary else reads explicit retained sprite results across queues and a root endBlock is a no-op", () => {
  const state = primaryBlockFixture([0x40000011,0x40000059,101,0x40000011,102]);
  state.blockState.previousResults[0] = 3;
  const first = runPrimaryProgram(state);
  const next = runPrimaryProgram({...first.state,words:[0x40000059,103,0x40000011],cursor:0});
  assert(first.frames.join() === "102" && first.steps[0].events[0].remaining === null &&
    first.state.blockState.previousResults[0] === 0 && next.frames.join() === "103" &&
    next.state.blockState.previousResults[0] === 1,
  "Else required a lexical predecessor, used a child result or failed to store its inverse");
});
test("native primary counts preserve signed negative entry, decrement wrap and the nondecrementing 999 sentinel", () => {
  for(const count of [-1,-2147483647]) {
    const result = runPrimaryProgram(primaryBlockFixture([0x40000055,count,101,0x40000011]));
    assert(result.frames.join() === "101" && result.steps.length === 2 &&
      result.state.blockState.previousResults[0] === count,
    "A negative nonzero count skipped its first body execution");
  }
  for(const count of [-2147483648,999,1000]) {
    const state = primaryBlockFixture([0x40000056,2,0,101,0x40000011]);
    const input = {resolveCallback:()=>count};
    const first = stepNativePrimaryCommands(state,input), second = stepNativePrimaryCommands(first.state,input);
    assert(first.frameId === 101 && second.frameId === 101 && !second.complete &&
      second.state.blockState.stack[0].remaining === (count>=999?999:2147483647),
    "Callback count lost signed decrement wrapping or decremented the 999 sentinel");
    if(count >= 999) assert(stepNativePrimaryCommands(second.state,input).state.blockState.stack[0].remaining === 999,
      "A count that reached 999 did not retain the native sentinel");
  }
});
test("native primary blocks enforce the exact dispatch budget without mutating state on frame-free loops", () => {
  assert(NATIVE_PRIMARY_LIMITS.instructions === 20000 && NATIVE_PRIMARY_LIMITS.blocks === 9 &&
    NATIVE_PRIMARY_LIMITS.words === 4096,"Documented primary safety limits changed");
  const words = [0x40000055,20,0x40000055,997,0x40000011,0x40000011,...Array(19).fill(0x40000011)];
  const exact = stepNativePrimaryCommands(primaryBlockFixture(words));
  assert(exact.complete && exact.frameId === null && exact.instructions === 20000,
    "Exact dispatch budget was rejected or miscounted");
  for(const count of [20000,999]) {
    const state = primaryBlockFixture([0x40000055,count,0x4000003a,59,30,0x40000011]);
    const before = JSON.stringify(state);
    let message = "";
    try {stepNativePrimaryCommands(state);} catch(error) {message=error.message;}
    assert(message.includes("instruction budget") && JSON.stringify(state) === before,
      "Frame-free loop was not bounded or leaked partially applied target/block state");
  }
  let rejected = false;
  try {stepNativePrimaryCommands(primaryBlockFixture([...words,0x40000011]));}
  catch(error) {rejected=error.message.includes("instruction budget");}
  assert(rejected,"One instruction beyond the budget was accepted");
});
test("native primary blocks accept nine active levels and reject unsafe structure before selector access", () => {
  const words = [...Array.from({length:9},()=>[0x40000055,1]).flat(),101,...Array(9).fill(0x40000011)];
  const prepared = prepareNativePrimaryProgram(words), first = stepNativePrimaryCommands(primaryBlockFixture(prepared.words));
  assert(first.frameId === 101 && first.state.blockState.stack.length === 9 &&
    stepNativePrimaryCommands(first.state).complete,"Safe native block depth or closing-only resumption differs");
  let reads = 0;
  const selector = {get cursor(){reads++;throw Error("Unexpected selector access");}};
  for(const invalid of [
    [0x40000055,1,...words,0x40000011],
    [0x40000055,1,101],
    [0x40000059,101],
    ...[0x40000012,0x40000058,0x4000005a,0x40000027].map(opcode=>[0x40000055,0,opcode,0x40000011]),
  ]) {
    let rejected = false;
    try {prepareNativePrimaryProgram([0x40000033,0x4000002f,1,2,3,...invalid],selector);}
    catch {rejected=true;}
    assert(rejected,"Unbalanced, unsupported or unsafe block structure was accepted");
  }
  assert(reads === 0,"Invalid block structure consumed preparation randomness");
});
test("native primary block snapshots reject missing results and mismatched saved cursors before raw draws", () => {
  const state = primaryBlockFixture([0x40000055,2,0x4000002f,101,102,0x40000011]);
  const first = stepNativePrimaryCommands(state,null,()=>0), block = first.state.blockState.stack[0];
  let draws = 0;
  for(const invalid of [
    {...state,blockState:undefined},
    {...state,blockState:{stack:[],previousResults:Array(10)}},
    {...state,blockState:{stack:[],previousResults:[0]}},
    {...first.state,blockState:{...first.state.blockState,stack:[]}},
    ...[{...block,start:3},{...block,end:4},{...block,wordOffset:2},{...block,remaining:0},
      {...block,remaining:1.5}].map(record=>({...first.state,
      blockState:{...first.state.blockState,stack:[record]}})),
  ]) {
    let rejected = false;
    try {stepNativePrimaryCommands(invalid,null,()=>{draws++;return 0;});} catch {rejected=true;}
    assert(rejected,"Inconsistent primary block snapshot was accepted");
  }
  assert(draws === 0,"Invalid block snapshots reached a raw draw");
});
test("native primary block failures reject async or noninteger callbacks and invalid raw samples explicitly", () => {
  const state = primaryBlockFixture([0x4000003a,59,30,0x40000056,2,0,101,0x40000011]);
  const before = JSON.stringify(state);
  for(const value of [undefined,null,true,1.5,NaN,2147483648,-2147483649,Promise.resolve(1)]) {
    let message = "";
    try {stepNativePrimaryCommands(state,{resolveCallback:()=>value});} catch(error) {message=error.message;}
    assert(message.includes("synchronously return a signed integer") && JSON.stringify(state) === before,
      "Invalid callback count was accepted or leaked partial state");
  }
  let message = "";
  try {stepNativePrimaryCommands(state,{resolveCallback:()=>{throw Error("Native callback failed");}});}
  catch(error) {message=error.message;}
  assert(message === "Native callback failed" && JSON.stringify(state) === before,"Callback error was hidden or mutated input");
  const chance = primaryBlockFixture([0x40000057,100,101,0x40000011]);
  for(const call of [
    ()=>stepNativePrimaryCommands(state),
    ()=>stepNativePrimaryCommands(chance),
    ...[-1,32768,NaN,1.5].map(raw=>()=>stepNativePrimaryCommands(chance,null,()=>raw)),
    ()=>stepNativePrimaryCommands(primaryBlockFixture([0x40000055,0,0x4000002f,1,2,0x40000011])),
  ]) {
    let rejected = false;
    try {call();} catch {rejected=true;}
    assert(rejected,"Missing callback/raw provider or invalid sample was silently accepted");
  }
});
test("primary preparation expands sequences with table samples while leaving command and frame randomness deferred", () => {
  const selector = secondarySelector(149);
  selector.values[149] = 1; selector.values[0] = 2;
  const words = [0x4000001e,0x40000033,0x4000002f,100,101,0x4000002f,102,104,
    0x4000003a,59,0x4000002f,20,30,0x4000002f,200,202];
  const before = JSON.stringify([words,selector]);
  const program = prepareNativePrimaryProgram(words,selector);
  assert(program.words.join() === [0x4000001e,101,102,103,104,0x4000003a,59,0x4000002f,20,30,
    0x4000002f,200,202].join() && program.samples.join() === "1,2" &&
    program.selector.cursor === 1 && program.cursor === words.length,
  "Primary preparation consumed runtime draws or changed sequence preparation order");
  assert(JSON.stringify([words,selector]) === before,"Primary preparation mutated source words or selector");
  const boundary = prepareNativePrimaryProgram([0x40000034,10,0x4000001d],null,
    {resourceFrameIds:[10,11],frameFlags:[0,2]});
  assert(boundary.words.join() === [10,11,0x4000001d].join() && boundary.selector === null,
    "Primary boundary sequence failed to reuse native frame flags");
  assert(prepareNativePrimaryProgram([0x40000033,0,4095]).words.length === 4096,
    "Exact primary queue-word limit was rejected");
});
test("incremental primary dispatch executes commands only up to one frame and retains state for the next call", () => {
  const words = [0x4000001e,101,0x4000003a,59,30,0x4000002a,42,2,0,0x4000001d,102];
  const state = primaryScriptFixture(words), before = JSON.stringify(state);
  const first = stepNativePrimaryCommands(state);
  assert(first.frameId === 101 && !first.complete && first.state.cursor === 2 &&
    first.state.scriptFrameCount === 1 && first.events.map(event=>event.kind).join() === "look,frame" &&
    first.state.channels[6].target === -12 && first.state.slots[0].referenceId === -1,
  "Primary dispatch ran commands beyond its frame boundary");
  const second = stepNativePrimaryCommands(first.state,{secondary:{actions:[{id:42,variants:[[300,301]]}]}});
  const view = new DataView(second.state.ballState.buffer);
  assert(second.frameId === 102 && second.complete && second.state.cursor === words.length &&
    second.state.scriptFrameCount === 2 && second.events.map(event=>event.kind).join() === "aim-target,started,look,frame",
  "Retained primary cursor or command order differs");
  assert(second.state.channels[6].target === 30 && second.state.channels[7].target === 30 &&
    second.state.channels[3].target === -64 && second.state.channels[3].value === 17 &&
    second.state.channels[3].velocity === 3 && second.state.channels[3].aimEnabled === false &&
    second.state.look.tracked === null && second.state.look.lookAtUserPending && view.getInt32(0x88,true) === 2,
  "Commands failed to share authoritative channel/output state or advanced easing prematurely");
  assert(second.state.slots[0].referenceId === 0 && second.state.slots[0].pendingBaseFrame &&
    second.state.selector.cursor === 1 && view.getInt32(0xb4,true) === -1 &&
    view.getInt32(0xc8,true) === -1,"Layer start ran secondary frames during primary dispatch");
  const secondary = stepNativeSecondaryFrames(second.state.ballState,second.state.slots);
  assert(secondary.events[0].referenceId === 300 && secondary.events[0].targetId === 300 &&
    secondary.state[0xdc] === 7,"Queued layer failed in the following secondary phase");
  assert(JSON.stringify(state) === before && first.state.channels[6].target === -12,
    "Later calls mutated earlier primary snapshots");
});
test("primary target and look commands share channels and look-at-user reads current body yaw rather than its new target", () => {
  const state = primaryScriptFixture([0x4000003a,0,12,0x4000003a,3,77,
    0x4000001d,0x4000001e,0x4000003a,3,15,101,102]);
  const first = stepNativePrimaryCommands(state,{look:{bodyYaw:99}});
  assert(first.state.channels[0].target === 12 && first.state.channels[3].target === 15 &&
    first.state.channels[4].target === 0 && first.state.look.lookAtUserPending &&
    !Object.hasOwn(first.state.look,"channels") && new DataView(first.state.ballState.buffer).getInt32(0x88,true) === 1,
  "Separate look/target stores lost a command or a later forward cleared the per-call flag");
  const second = stepNativePrimaryCommands(first.state);
  assert(!second.state.look.lookAtUserPending && second.state.channels[3].target === 15,
    "Next call retained the local flag or reset persistent targets");
  const user = stepNativePrimaryCommands(primaryScriptFixture([0x4000003a,0,12,0x4000001d,101]),
    {look:{bodyYaw:99}});
  assert(user.state.channels[3].target === -64,"User look used a target or caller override instead of BallState body yaw");
});
test("primary completion is reported on the last frame, while trailing commands require another call", () => {
  const state = primaryScriptFixture([101,102]);
  state.scriptFrameCount = 2147483647;
  const first = stepNativePrimaryCommands(state), last = stepNativePrimaryCommands(first.state);
  assert(!first.complete && first.state.scriptFrameCount === -2147483648 &&
    last.complete && last.frameId === 102 && last.state.scriptFrameCount === -2147483647,
  "Primary last-frame completion or signed frame-counter increment differs");
  const trailing = stepNativePrimaryCommands(primaryScriptFixture([101,0x4000003a,59,30]));
  assert(!trailing.complete && trailing.state.channels[6].target === -12,"Trailing target ran early");
  const finished = stepNativePrimaryCommands(trailing.state);
  const held = stepNativePrimaryCommands(finished.state);
  assert(finished.complete && finished.frameId === null && finished.state.channels[6].target === 30 &&
    held.complete && held.frameId === null && held.state.scriptFrameCount === 3 &&
    new DataView(held.state.ballState.buffer).getInt32(0,true) === 101,
  "Command-only/exhausted call invented a frame, failed to retain the pose or skipped the native counter increment");
  const empty = stepNativePrimaryCommands(primaryScriptFixture(prepareNativePrimaryProgram([]).words));
  assert(empty.complete && empty.frameId === null && empty.state.scriptFrameCount === 1,"Empty primary queue did not retain its pose");
});
test("primary random-frame operands are resolved only on entry to that frame boundary", () => {
  const state = primaryScriptFixture([0x4000002f,100,110,0x4000002f,200,210]);
  const samples = [4,40], provider = ()=>samples.shift();
  const first = stepNativePrimaryCommands(state,null,provider);
  assert(first.frameId === 101 && first.state.cursor === 3 && samples.length === 1 &&
    first.state.selector === state.selector,"First frame eagerly sampled future tokens or used the selector table");
  const second = stepNativePrimaryCommands(first.state,null,provider);
  assert(second.frameId === 210 && second.complete && samples.length === 0,
    "Second runtime frame reused the previous draw or advanced the wrong cursor");
});
test("primary random look consumes current-call geometry and clears tracking before the later refresh", () => {
  let draws = 0;
  const input = {look:{shellRect:{left:0,top:0,right:1,bottom:1},
    geometry:{neckBall:{x:0,y:0},frameOrigin:{x:0,y:0},drawOrigin:{x:0,y:0}},context:lookContext}};
  const state = primaryScriptFixture([0x40000019,101,0x40000019,102]);
  const first = stepNativePrimaryCommands(state,input,()=>{draws++;return 0;});
  assert(draws === 2 && first.state.channels[10].target === 0 && first.state.look.tracked === null,
    "Random look used future geometry or deferred its two draws past the frame");
  const second = stepNativePrimaryCommands(first.state,{look:{...input.look,
    geometry:{...input.look.geometry,drawOrigin:{x:100,y:0}}}},()=>{draws++;return 0;});
  assert(draws === 4 && second.state.channels[10].target === -10 && second.state.channels[3].target === 24,
    "Later call reused stale neck geometry or failed to restore the divisor");
  const targets = {head:{yaw:second.state.channels[3].target,pitch:second.state.channels[4].target},
    iris:{mode:1,x:second.state.channels[10].target,y:second.state.channels[11].target}};
  const refreshed = refreshTrackedLookTargets(targets,{tracked:second.state.look.tracked});
  assert(refreshed.refreshed === "none" && JSON.stringify(refreshed.targets) === JSON.stringify(targets),
    "Tracked refresh overwrote the just-executed primary look command");
});
test("primary phase preserves every unrelated BallState byte and accepts offset views without modifying their backing store", () => {
  const state = primaryScriptFixture([0x4000001e,321]);
  const storage = new Uint8Array(0x144).fill(0xaa), view = storage.subarray(8,8+0x134);
  view.set(state.ballState); state.ballState = view;
  const before = storage.slice(), next = stepNativePrimaryCommands(state);
  for(let byte=0;byte<0x134;byte++) if(byte>=4 && !(byte>=0x88 && byte<0x8c)) {
    assert(next.state.ballState[byte] === view[byte],`Primary command changed unrelated BallState byte ${byte}`);
  }
  assert(storage.every((value,index)=>value===before[index]),"Primary phase mutated a subview's backing storage");
});
test("primary preparation and stepping reject unsupported effects and malformed cursors before consuming randomness", () => {
  const state = primaryScriptFixture([0x4000001e,101]), before = JSON.stringify(state);
  let draws = 0, selectorReads = 0;
  const selector = {get cursor(){selectorReads++;throw new Error("Unexpected selector read");}};
  const calls = [
    ()=>prepareNativePrimaryProgram([0x40000033,0x4000002f,100,101,102,0x40000055,0],selector),
    ()=>prepareNativePrimaryProgram([0x40000000,101,0x40000063]),
    ()=>prepareNativePrimaryProgram([0x40000033,0,4095,0x4000001e]),
    ()=>prepareNativePrimaryProgram([0x4000002f,0,0x4000002f]),
    ()=>stepNativePrimaryCommands({...state,words:[101,0x40000027,42,1]},null,()=>{draws++;return 0;}),
    ()=>stepNativePrimaryCommands({...state,words:[0x40000033,100,101]}),
    ()=>stepNativePrimaryCommands({...state,words:[0x4000003a,59,30,101],cursor:1}),
    ()=>stepNativePrimaryCommands({...state,words:[0x4000002f,100,101],cursor:2}),
    ()=>stepNativePrimaryCommands({...state,cursor:3}),
    ()=>stepNativePrimaryCommands({...state,scriptFrameCount:2147483648}),
    ()=>stepNativePrimaryCommands({...state,channels:[]}),
    ()=>stepNativePrimaryCommands({...state,ballState:new Uint8Array(10)}),
    ()=>stepNativePrimaryCommands({...state,look:null}),
    ()=>stepNativePrimaryCommands({...state,look:{...state.look,channels:{}}}),
    ()=>stepNativePrimaryCommands({...state,look:{...state.look,gazeMode:2}}),
    ()=>stepNativePrimaryCommands({...state,words:[0x4000002f,-1,-1]},null,()=>0),
  ];
  for(const call of calls) {
    let rejected=false;try{call();}catch{rejected=true;}
    assert(rejected,"Invalid primary stream or state was accepted");
  }
  let failed=false;
  try { stepNativePrimaryCommands({...state,words:[0x4000001e,0x4000002f,100,101]},null,
    ()=>{throw new Error("Raw RNG failed");}); } catch(error) { failed=error.message==="Raw RNG failed"; }
  assert(failed && draws===0 && selectorReads===0 && JSON.stringify(state)===before,
    "Unsupported preparation consumed inputs, an error was hidden or a failed call mutated state");
});
test("native frame sequences expand both directions inclusively without reading a selector for literals", () => {
  const selector = { get cursor() { throw Error("Literal sequence sampled"); } };
  for (const [start, end, expected] of [[10, 13, [10, 11, 12, 13]], [13, 10, [13, 12, 11, 10]],
    [0, 0, [0]], [0x3fffffff, 0x3fffffff, [0x3fffffff]]]) {
    const input = [42, 0x40000033, start, end, 777], before = input.join();
    const prepared = prepareNativeFrameSequence(input, 1, selector);
    assert(prepared.words.join() === expected.join() && prepared.cursor === 4 &&
      prepared.selector === null && prepared.samples.every(sample => sample === null),
      "Literal sequence excluded an endpoint, skipped a word or consumed selector state");
    prepared.words[0] = 999;
    assert(input.join() === before, "Expanded frame storage aliases its source");
  }
});
test("native random endpoints consume the shared table first-to-last across wrap before expansion", () => {
  const selector = secondarySelector(149);
  selector.values[149] = 2;
  selector.values[0] = 1;
  const input = [0x40000033, 0x4000002f, 100, 102, 0x4000002f, 99, 101, 777];
  const before = JSON.stringify([input, selector]);
  const prepared = prepareNativeFrameSequence(input, 0, selector);
  assert(prepared.words.join() === "102,101,100" && prepared.cursor === 7 &&
    prepared.samples.join() === "2,1" && prepared.selector.cursor === 1,
    "Endpoint order, random consumption, descending expansion or source cursor differs");
  prepared.selector.values[0] = 999;
  assert(JSON.stringify([input, selector]) === before, "Sequence preparation changed or aliased inputs");
});
test("native mixed and fixed-range endpoints consume only the required draws", () => {
  for (const [input, samples, cursor] of [
    [[0x40000033, 0x4000002f, 20, 20, 22], [3, null], 4],
    [[0x40000033, 20, 0x4000002f, 22, 22], [null, 3], 4],
    [[0x40000033, 0x4000002f, 20, 20, 0x4000002f, 22, 22], [3, 4], 5],
  ]) {
    const prepared = prepareNativeFrameSequence(input, 0, secondarySelector(3));
    assert(prepared.words.join() === "20,21,22" && prepared.cursor === input.length &&
      prepared.selector.cursor === cursor && JSON.stringify(prepared.samples) === JSON.stringify(samples),
      "Fixed range skipped a draw or a literal consumed one");
  }
});
test("native sequences preserve signed rand2 behavior before enforcing supported frame endpoints", () => {
  const selector = secondarySelector();
  selector.values[0] = -1;
  const prepared = prepareNativeFrameSequence([0x40000033, 0x4000002f, 10, 12, 10], 0, selector);
  assert(prepared.words.join() === "9,10", "Negative remainder was clamped back into the raw bounds");
  const reversed = prepareNativeFrameSequence([0x40000033, 0x4000002f, 10, 8, 12], 0, selector);
  assert(reversed.words.join() === "10,11,12" && reversed.selector.cursor === 1,
    "Reversed random bounds were reordered or skipped instead of using the native span clamp");
});
test("native sequence output limit accepts exactly 4096 frames and rejects 4097 in both directions", () => {
  for (const [start, end] of [[0, 4095], [4095, 0]]) {
    const prepared = prepareNativeFrameSequence([0x40000033, start, end], 0);
    assert(prepared.words.length === 4096 && prepared.words[0] === start && prepared.words.at(-1) === end,
      "Exact sequence budget or inclusive endpoints differ");
  }
  for (const [start, end] of [[0, 4096], [4096, 0], [0, 0x3fffffff]]) {
    let rejected = false;
    try { prepareNativeFrameSequence([0x40000033, start, end], 0); }
    catch (error) { rejected = error.message.includes("4096-frame"); }
    assert(rejected, "Over-budget sequence was expanded");
  }
  const padded = Array(4096).fill(0);
  padded.splice(4093, 3, 0x40000033, 5, 5);
  const prepared = prepareNativeFrameSequence(padded, 4093);
  assert(prepared.cursor === 4096 && prepared.words.join() === "5", "Exact source-word budget rejected");
});
test("native sequence preparation rejects malformed or unsupported inputs without committing partial draws", () => {
  const selector = secondarySelector(149), before = JSON.stringify(selector);
  const randomFirst = [0x40000033, 0x4000002f, 10, 10];
  for (const [input, cursor] of [[null, 0], [[], 0], [[0x40000033, 1, 2], -1],
    [[0x40000033, 1, 2], .5], [[0x40000033, 1, 2], 3], [[123, 1, 2], 0],
    [new Array(3), 0], [[0x40000033, NaN, 2], 0], [Array(4097).fill(0), 0],
    [[0x40000033], 0], [[0x40000033, 1], 0], [randomFirst, 0],
    [[...randomFirst, 0x4000002f, 10], 0], [[...randomFirst, -1], 0],
    [[0x40000033, -1, 2], 0], [[0x40000033, 0x40000000, 0x40000000], 0],
    [[0x40000033, 0x7fffffff, 0x7fffffff], 0], [[...randomFirst, 5000], 0]]) {
    let rejected = false;
    try { prepareNativeFrameSequence(input, cursor, selector); } catch { rejected = true; }
    assert(rejected && JSON.stringify(selector) === before, "Invalid preparation succeeded or consumed input state");
  }
  let rejected = false;
  try { prepareNativeFrameSequence([...randomFirst, 10], 0); } catch { rejected = true; }
  assert(rejected, "Random endpoint accepted a missing selector");
});
test("prepared random sequences emit fixed frames then pass their selector to secondary restart", () => {
  const selector = secondarySelector(148);
  selector.values[148] = 1;
  selector.values[149] = 2;
  selector.values[0] = 1;
  const prepared = prepareNativeFrameSequence(
    [0x40000033, 0x4000002f, 199, 201, 0x4000002f, 200, 202], 0, selector);
  const snapshot = JSON.stringify(prepared);
  let state = frameSelectionState(100);
  let slots = [secondaryScriptSlot({ referenceId: 200, words: prepared.words, repeats: 2, pendingBaseFrame: true })];
  for (const expected of [200, 201, 202]) {
    const step = stepNativeSecondaryFrames(state, slots);
    state = step.state;
    slots = step.slots;
    assert(new DataView(state.buffer).getInt32(0xc8, true) === expected && step.selector === null,
      "Prepared sequence resampled endpoints while stepping or emitted incorrect frames");
  }
  const restart = stepNativeSecondaryFrames(state, slots, {
    selector: prepared.selector, actions: [{ id: 42, variants: [[300], [400]] }],
  });
  assert(restart.events[0].sample === 1 && restart.events[0].variant === 1 &&
    restart.selector.cursor === 1 && JSON.stringify(prepared) === snapshot && selector.cursor === 148,
    "Restart did not follow both endpoint draws or mutated prepared state");
  const replay = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ referenceId: 200, words: prepared.words }),
  ]);
  assert(new DataView(replay.state.buffer).getInt32(0xc8, true) === 200 && replay.selector === null,
    "Replaying a prepared sequence consumed fresh randomness");
});
test("native frame programs preserve literal and multiple-sequence ordering with shared draws", () => {
  const selector = secondarySelector(149);
  selector.values[149] = 2;
  selector.values[0] = 1;
  selector.values[1] = 0;
  selector.values[2] = 2;
  const source = [77, 0x40000033, 0x4000002f, 100, 102, 0x4000002f, 99, 101,
    88, 0x40000033, 0x4000002f, 50, 50, 0x4000002f, 52, 52, 77];
  const before = JSON.stringify([source, selector]);
  const result = prepareNativeFrameProgram(source, selector);
  assert(result.words.join() === "77,102,101,100,88,50,51,52,77" &&
    result.cursor === source.length && result.samples.join() === "2,1,0,2" && result.selector.cursor === 3,
    "Program reordered commands, resampled literals or lost endpoint draws across sequences");
  result.words[0] = result.selector.values[0] = 999;
  assert(JSON.stringify([source, selector]) === before, "Prepared program aliases its inputs");
});
test("native literal programs and repeated literal frames do not read a selector", () => {
  const selector = { get cursor() { throw Error("Literal program sampled"); } };
  const result = prepareNativeFrameProgram([9, 9, 0x40000033, 4, 2, 0x40000033, 2, 3, 9], selector);
  assert(result.words.join() === "9,9,4,3,2,2,3,9" && result.selector === null &&
    result.samples.length === 4 && result.samples.every(sample => sample === null),
    "Literal boundaries lost duplicates or consumed randomness");
  const frames = prepareNativeFrameProgram(Array(4096).fill(7), selector);
  assert(frames.words.length === 4096 && frames.cursor === 4096 && frames.samples.length === 0,
    "Exact literal-only input/output budget rejected");
});
test("native frame programs enforce a cumulative 4096-frame budget including literals", () => {
  for (const source of [[9, 0x40000033, 0, 4093, 9],
    [0x40000033, 0, 2047, 0x40000033, 2047, 0]]) {
    assert(prepareNativeFrameProgram(source).words.length === 4096, "Exact cumulative frame budget rejected");
  }
  for (const source of [[0x40000033, 0, 4095, 9], [9, 0x40000033, 0, 4095],
    [0x40000033, 0, 2047, 0x40000033, 0, 2048]]) {
    let rejected = false;
    try { prepareNativeFrameProgram(source); }     catch (error) { rejected = error.message.includes("cumulative 4096 queue-word"); }
    assert(rejected, "Program applied a separate budget per sequence or omitted literal frames");
  }
});
test("native frame programs reject later malformed commands before sampling and preserve inputs on evaluation failure", () => {
  for (const tail of [[0x40000063], [0x4000002f, 1], [-1], [0x40000033, 1], [NaN]]) {
    let rejected = false;
    try {
      prepareNativeFrameProgram([0x40000033, 0x4000002f, 10, 10, 11, ...tail],
        { get cursor() { throw Error("Sampled before syntax validation"); } });
    } catch (error) { rejected = !error.message.includes("Sampled before"); }
    assert(rejected, "Program ignored invalid trailing instructions or sampled before whole-program validation");
  }
  const selector = secondarySelector(), before = JSON.stringify(selector);
  let rejected = false;
  try { prepareNativeFrameProgram([0x40000033, 0x4000002f, 10, 10, 11,
    0x40000033, 0x4000002f, -1, -1, 1], selector); } catch { rejected = true; }
  assert(rejected && JSON.stringify(selector) === before, "Later preparation failure committed endpoint draws");
});
test("mixed frame programs are prepared only after variant selection and emitted without further draws", () => {
  const selector = secondarySelector();
  selector.values[0] = 1;
  const actions = [{ id: 42, sequenceVariants: [
    [0x40000033, 0, 4096],
    [200, 0x40000033, 0x4000002f, 201, 201, 202, 202, 0x40000033, 204, 203],
  ] }];
  const result = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ words: [], repeats: 2 }),
  ], { selector, actions });
  assert(result.slots[0].words.join() === "200,201,202,202,204,203" &&
    result.selector.cursor === 2 && result.slots[0].pendingBaseFrame, "Selected program preparation consumed wrong draws or frames");
  let next = result;
  for (const frame of result.slots[0].words) {
    next = stepNativeSecondaryFrames(next.state, next.slots);
    assert(next.selector === null && new DataView(next.state.buffer).getInt32(0xc8, true) === frame,
      "Prepared program resampled while emitting");
  }
  assert(stepNativeSecondaryFrames(next.state, next.slots).events[0].kind === "completed", "Program completion timing differs");
});
test("sequence inventories enforce a cumulative encoded-word budget independently of output expansion", () => {
  const slots = [secondaryScriptSlot({ words: [], repeats: 2 })];
  const variants = [Array(2048).fill(100), Array(2048).fill(200)];
  const result = stepNativeSecondaryFrames(ballState(), slots, {
    selector: secondarySelector(), actions: [{ id: 42, sequenceVariants: variants }],
  });
  assert(result.slots[0].words.length === 2048, "Exact encoded inventory budget rejected");
  variants[1].push(200);
  let rejected = false;
  try {
    stepNativeSecondaryFrames(ballState(), slots, { actions: [{ id: 42, sequenceVariants: variants }],
      get selector() { throw Error("Selector read before input budget check"); } });
  } catch (error) { rejected = error.message.includes("4096-word"); }
  assert(rejected, "Oversized encoded inventory was sampled or accepted");
});
test("program preparation retains runtime rand2 triples but eagerly samples sequence endpoints", () => {
  const source = [0x4000002f, 100, 102, 0x40000033, 0x4000002f, 200, 202, 203, 0x4000002f, 300, 302];
  const selector = secondarySelector(1), before = JSON.stringify([source, selector]);
  const result = prepareNativeFrameProgram(source, selector);
  assert(result.words.join() === [0x4000002f, 100, 102, 201, 202, 203, 0x4000002f, 300, 302].join() &&
    result.selector.cursor === 2 && result.samples.length === 2 && result.samples[0] === 1 &&
    result.samples[1] === null && result.cursor === source.length, "Runtime tokens were evaluated or sequence endpoints were deferred");
  result.words[1] = 999;
  assert(JSON.stringify([source, selector]) === before, "Prepared runtime queue aliases input");
  const deferred = prepareNativeFrameProgram([0x4000002f, 5, -1],
    { get cursor() { throw Error("Deferred runtime token inspected table"); } });
  assert(deferred.words.join() === [0x4000002f, 5, -1].join() && deferred.selector === null &&
    deferred.samples.length === 0, "Runtime-only program consumed a table sample or rejected signed bounds");
});
test("prepared runtime tokens count as three queue words at the exact cumulative output boundary", () => {
  const result = prepareNativeFrameProgram([0x40000033, 0, 4092, 0x4000002f, 10, 12]);
  assert(result.words.length === 4096 && result.words.slice(-3).join() === [0x4000002f, 10, 12].join(),
    "Exact queue-word budget rejected or token was collapsed into one frame");
  for (const source of [[0x40000033, 0, 4093, 0x4000002f, 10, 12],
    [0x4000002f, 10, 12, 0x40000033, 0, 4093]]) {
    let rejected = false;
    try { prepareNativeFrameProgram(source); } catch (error) { rejected = error.message.includes("4096 queue-word"); }
    assert(rejected, "Expanded queue exceeded slot storage limit despite fewer than 4096 frame tokens");
  }
});
test("runtime token preparation rejects truncated and command-shaped bounds without evaluating earlier endpoints", () => {
  for (const tail of [[0x4000002f], [0x4000002f, 100],
    [0x4000002f, 0x4000002f, 100], [0x4000002f, 100, 0x40000033],
    [0x4000002f, 0x40000063, 100], [0x4000002f, 100, 0x7fffffff]]) {
    let rejected = false;
    try {
      prepareNativeFrameProgram([0x40000033, 0x4000002f, 200, 200, 201, ...tail],
        { get cursor() { throw Error("Premature table read"); } });
    } catch (error) { rejected = !error.message.includes("Premature"); }
    assert(rejected, "Invalid runtime bounds reached preparation or consumed selector state");
  }
});
test("selected mixed programs defer raw draws until base lookup and playback after restart", () => {
  const action = { id: 42, sequenceVariants: [
    [0x4000002f, 100, 102, 0x40000033, 0x4000002f, 200, 202, 203, 0x4000002f, 300, 302],
  ] };
  const before = JSON.stringify(action), selector = secondarySelector();
  let result = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ words: [], repeats: 2 }),
  ], { selector, actions: [action] }, () => { throw Error("Restart consumed a raw draw"); });
  assert(result.selector.cursor === 2 && result.slots[0].pendingBaseFrame &&
    result.slots[0].cursor === 0 && result.slots[0].words[0] === 0x4000002f,
    "Restart failed to preserve runtime tokens or shared selector ordering");
  const raw = [4, 8, 0];
  let calls = 0;
  for (const frame of [102, 201, 202, 203, 300]) {
    result = stepNativeSecondaryFrames(result.state, result.slots, null, () => raw[calls++]);
    assert(result.events[0].referenceId === 101 && result.events[0].targetId === frame && result.selector === null,
      "Runtime base scan/playback or prepared sequence emission consumed the wrong source");
  }
  result = stepNativeSecondaryFrames(result.state, result.slots, null, () => { throw Error("Completion sampled"); });
  assert(result.events[0].kind === "completed" && calls === 3 && JSON.stringify(action) === before &&
    selector.cursor === 0, "Mixed queue did not finish atomically or mutated source inventories");
});
test("native operand reader consumes one literal without inspecting the selector or dispatching commands", () => {
  const selector = { get cursor() { throw Error("Literal inspected selector"); } };
  const words = [42, -0x80000000, 0x7fffffff, 0x40000033, -1];
  for (let cursor = 0; cursor < words.length; cursor++) {
    const result = readNativeScriptOperand(words, cursor, selector);
    assert(result.value === words[cursor] && result.cursor === cursor + 1 &&
      result.sample === null && result.selector === null, "Literal was dispatched, sampled or advanced incorrectly");
  }
});
test("native stack rand2 shifts a fresh raw sample instead of reading the selector table", () => {
  for (const [low, high, raw, expected] of [[100, 102, 8, 102], [10, 5, 28, 8],
    [10, 9, 32767, 10], [10, 8, 32767, 8], [5, 5, 32767, 5]]) {
    let calls = 0;
    const result = readNativeStackOperand([0x4000002f, low, high, 999], 0, () => { calls++; return raw; });
    assert(result.value === expected && result.sample === raw >> 2 && result.cursor === 3 && calls === 1,
      "Stack rand2 reused selector arithmetic, skipped a fixed range or consumed the wrong raw sample");
  }
  const literal = readNativeStackOperand([-1], 0, () => { throw Error("Literal sampled"); });
  assert(literal.value === -1 && literal.cursor === 1 && literal.sample === null, "Literal stack operand drew randomness");
});
test("native stack rand2 matches signed span branching and wrapped addition at extreme bounds", () => {
  const bounds = [-0x80000000, -0x7fffffff, -17, -1, 0, 1, 17, 0x7ffffffe, 0x7fffffff];
  for (const low of bounds) for (const high of bounds) for (const raw of [0, 3, 4, 32767]) {
    const span = BigInt.asIntN(32, BigInt(high) - BigInt(low) + 1n);
    const divisor = span < 0n ? span : span < 1n ? 1n : span;
    const expected = Number(BigInt.asIntN(32, BigInt(span < 0n ? high : low) + BigInt(raw >> 2) % divisor));
    const result = readNativeStackOperand([0x4000002f, low, high], 0, () => raw);
    assert(result.value === expected, `Stack arithmetic differs for ${low}, ${high}, ${raw}`);
  }
});
test("runtime random base lookup restores the queue cursor but not its raw draw before frame emission", () => {
  const state = frameSelectionState(100);
  const slots = [secondaryScriptSlot({ words: [0x4000002f, 100, 102], pendingBaseFrame: true })];
  const before = JSON.stringify([Array.from(state), slots]);
  const raw = [4, 8];
  let calls = 0;
  const result = stepNativeSecondaryFrames(state, slots, {
    get selector() { throw Error("Runtime frame accessed table"); },
    get actions() { throw Error("Runtime frame accessed inventory"); },
  }, () => raw[calls++]);
  const view = new DataView(result.state.buffer);
  assert(calls === 2 && view.getInt32(0xb4, true) === 101 && view.getInt32(0xc8, true) === 102 &&
    result.slots[0].cursor === 3 && !result.slots[0].pendingBaseFrame && result.selector === null,
    "Base lookup reused a random result, rewound raw state or failed to restore word cursor");
  assert(JSON.stringify([Array.from(state), slots]) === before, "Random stepping mutated snapshots");
  const next = stepNativeSecondaryFrames(result.state, result.slots, null, () => { throw Error("Completion sampled"); });
  assert(next.events[0].kind === "completed", "Random last frame did not retain delayed completion");
});
test("runtime draws are shared across slots but independent of intervening selector-based restart preparation", () => {
  const slots = [
    secondaryScriptSlot({ words: [0x4000002f, 10, 12] }),
    secondaryScriptSlot({ words: [], repeats: 2 }),
    secondaryScriptSlot({ words: [0x4000002f, 20, 22], pendingBaseFrame: true }),
  ];
  const raw = [4, 8, 0];
  let calls = 0;
  const selector = secondarySelector(149);
  const result = stepNativeSecondaryFrames(frameSelectionState(100), slots, {
    selector, actions: [{ id: 42, sequenceVariants: [[0x40000033, 0x4000002f, 300, 302, 303]] }],
  }, () => raw[calls++]);
  assert(result.events.map(event => event.kind).join() === "frame,restarted,frame" &&
    result.events[0].targetId === 11 && result.events[2].referenceId === 22 && result.events[2].targetId === 20 &&
    calls === 3 && result.selector.cursor === 1 && result.slots[1].words.join() === "300,301,302,303" &&
    selector.cursor === 149, "Runtime and table consumers were merged or reordered");
});
test("runtime frame validation rejects malformed streams and operand-interior cursors before sampling", () => {
  for (const patch of [{ words: [0x4000002f] }, { words: [0x4000002f, 100] },
    { words: [0x4000002f, 100, 102], cursor: 1 }, { words: [0x4000002f, 100, 102], cursor: 2 },
    { words: [0x4000002f, 100, 102, 0x40000033, 100, 102] },
    { words: [0x4000002f, 100, 102, -1], pendingBaseFrame: true }]) {
    let calls = 0, rejected = false;
    try { stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot(patch)], null, () => { calls++; return 0; }); }
    catch { rejected = true; }
    assert(rejected && calls === 0, "Invalid stream or word cursor consumed raw randomness");
  }
  const queue = [200, 0x4000002f, 100, 102];
  const first = stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ words: queue })]);
  assert(first.slots[0].cursor === 1, "A future valid random frame demanded a provider too early");
  let rejected = false;
  try { stepNativeSecondaryFrames(first.state, first.slots); } catch (error) { rejected = error.message.includes("provider"); }
  assert(rejected, "Encountered random token silently invented a provider");
});
test("runtime frame failures preserve snapshots but cannot undo already consumed raw draws", () => {
  const state = frameSelectionState(100);
  const slots = [secondaryScriptSlot({ words: [0x4000002f, 100, 102], pendingBaseFrame: true })];
  const before = JSON.stringify([Array.from(state), slots]), failure = Error("Raw source failed");
  let calls = 0, caught;
  try {
    stepNativeSecondaryFrames(state, slots, null, () => { if (++calls === 2) throw failure; return 4; });
  } catch (error) { caught = error; }
  assert(caught === failure && calls === 2 && JSON.stringify([Array.from(state), slots]) === before,
    "Raw source error was swallowed, retried or committed state");
  for (const raw of [-1, 32768, 1.5, NaN, Promise.resolve(1)]) {
    let rejected = false;
    try { readNativeStackOperand([0x4000002f, 100, 102], 0, () => raw); } catch { rejected = true; }
    assert(rejected, "Invalid raw sample was accepted");
  }
  for (const frame of [-1, 0x40000000]) {
    let rejected = false;
    try { stepNativeSecondaryFrames(state, [secondaryScriptSlot({ words: [0x4000002f, frame, frame] })], null, () => 0); }
    catch (error) { rejected = error.message.includes("plain-frame IDs"); }
    assert(rejected, "Random frame result entered unsupported negative/control dispatch");
  }
});
test("signed random bounds are not mistaken for negative literal frames during pending base lookup", () => {
  let calls = 0;
  const result = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ words: [0x4000002f, 5, -1], pendingBaseFrame: true }),
  ], null, () => [16, 12][calls++]);
  assert(calls === 2 && result.events[0].referenceId === 3 && result.events[0].targetId === 2,
    "Raw negative bounds were rejected as literal frames or used selector span clamping");
});
test("boundary sequences include both ends, walk resource IDs and stop on header bits, not array edges", () => {
  const inventory = { resourceFrameIds: [103, 100, 104, 102, 101], frameFlags: [0x8000, 1, 3, 0x82, 0] };
  for (const [opcode, start, expected] of [[0x40000034, 100, "100,101,102"], [0x40000035, 103, "103,102,101,100"],
    [0x40000034, 102, "102"], [0x40000035, 100, "100"], [0x40000034, 104, "104"], [0x40000035, 104, "104"]]) {
    const result = prepareNativeFrameSequence([999, opcode, start, 888], 1, null, inventory);
    assert(result.words.join() === expected && result.cursor === 3 && result.samples.length === 1 &&
      result.samples[0] === null && result.selector === null, "Boundary traversal inferred an endpoint or excluded a flag frame");
  }
});
test("mixed boundary programs sample starts in order and preserve deferred runtime triples", () => {
  const inventory = { resourceFrameIds: [100, 101, 102, 103], frameFlags: [1, 0, 0, 2] };
  const selector = secondarySelector(149);
  selector.values[149] = 1;
  selector.values[0] = -1;
  const words = [9, 0x40000034, 0x4000002f, 100, 102, 0x4000002f, 10, 11,
    0x40000035, 0x4000002f, 103, 104, 0x40000033, 8, 7];
  const before = JSON.stringify([words, selector, inventory]);
  const result = prepareNativeFrameProgram(words, selector, inventory);
  assert(result.words.join() === [9, 101, 102, 103, 0x4000002f, 10, 11, 102, 101, 100, 8, 7].join() &&
    result.selector.cursor === 1 && JSON.stringify(result.samples) === "[1,-1,null,null]" &&
    result.cursor === words.length, "Boundary starts sampled runtime randomness or used normalized signed remainder");
  result.selector.values[0] = 999;
  result.words[0] = 999;
  assert(JSON.stringify([words, selector, inventory]) === before, "Boundary preparation aliased or changed inputs");
});
test("boundary inventories reject ambiguity, missing frames and nonterminal array edges", () => {
  for (const inventory of [null, {}, { resourceFrameIds: [], frameFlags: [] },
    { resourceFrameIds: [100, 100], frameFlags: [1, 2] }, { resourceFrameIds: [100], frameFlags: [] },
    { resourceFrameIds: [100], frameFlags: [65536] }, { resourceFrameIds: [100], frameFlags: [-1] },
    { resourceFrameIds: [100], frameFlags: [1.5] }, { resourceFrameIds: [100], frameFlags: new Array(1) },
    { resourceFrameIds: new Array(1), frameFlags: [2] }, { resourceFrameIds: [-1], frameFlags: [2] },
    { resourceFrameIds: [0x40000000], frameFlags: [2] }]) {
    let rejected = false;
    try { prepareNativeFrameProgram([0x40000034, 100], null, inventory); }
    catch (error) { rejected = error.message.includes("resourceFrameIds"); }
    assert(rejected, "Malformed flag inventory was accepted");
  }
  for (const ids of [[100], [100, 102], [101, 102]]) {
    let rejected = false;
    try { prepareNativeFrameProgram([0x40000034, 100], null, { resourceFrameIds: ids, frameFlags: ids.map(id => id === 102 ? 2 : 0) }); }
    catch (error) { rejected = error.message.includes("native availability is unknown"); }
    assert(rejected, "Incomplete resources were silently treated as a sequence endpoint");
  }
  for (const [opcode, id] of [[0x40000035, 0], [0x40000034, 0x3fffffff]]) {
    let rejected = false;
    try { prepareNativeFrameProgram([opcode, id], null, { resourceFrameIds: [id], frameFlags: [0] }); }
    catch (error) { rejected = error.message.includes("frame domain"); }
    assert(rejected, "Traversal crossed the supported frame domain");
  }
});
test("boundary programs enforce exact 4096-frame and cumulative queue-word limits", () => {
  const inventory = { resourceFrameIds: Array.from({ length: 4096 }, (_, i) => i), frameFlags: Array(4096).fill(0) };
  inventory.frameFlags[0] = 1;
  inventory.frameFlags[4095] = 2;
  for (const [opcode, start, last] of [[0x40000034, 0, 4095], [0x40000035, 4095, 0]]) {
    const result = prepareNativeFrameProgram([opcode, start], null, inventory);
    assert(result.words.length === 4096 && result.words[0] === start && result.words.at(-1) === last, "Exact boundary budget rejected");
    let rejected = false;
    try { prepareNativeFrameProgram([7, opcode, start], null, inventory); }
    catch (error) { rejected = error.message.includes("cumulative 4096"); }
    assert(rejected, "Earlier queue words were excluded from the budget");
  }
  const exact = prepareNativeFrameProgram([0x4000002f, 9, 9, 0x40000034, 3], null, inventory);
  assert(exact.words.length === 4096, "Deferred token word storage was miscounted");
  inventory.frameFlags[4095] = 0;
  let rejected = false;
  try { prepareNativeFrameProgram([0x40000034, 0], null, inventory); }
  catch (error) { rejected = error.message.includes("4096-frame"); }
  assert(rejected, "Unterminated sequence escaped the expansion budget");
});
test("boundary restarts prepare only selected programs with variant then start draws", () => {
  const frameInventory = { resourceFrameIds: [100, 101, 102], frameFlags: [1, 0, 2] };
  const selector = secondarySelector(149);
  selector.values[149] = 0;
  selector.values[0] = 1;
  const restart = { selector, frameInventory, actions: [{ id: 42,
    sequenceVariants: [[0x40000034, 0x4000002f, 100, 101], [0x40000035, 999]] }] };
  const state = frameSelectionState(100), slots = [secondaryScriptSlot({ words: [], repeats: 2 })];
  const before = JSON.stringify([Array.from(state), slots, restart]);
  const result = stepNativeSecondaryFrames(state, slots, restart, () => { throw Error("Boundary preparation drew raw randomness"); });
  assert(result.selector.cursor === 1 && result.slots[0].words.join() === "101,102" &&
    result.slots[0].pendingBaseFrame && result.events[0].sample === 0, "Selection evaluated an unselected boundary or emitted early");
  assert(JSON.stringify([Array.from(state), slots, restart]) === before, "Boundary restart mutated snapshots");
  const first = stepNativeSecondaryFrames(result.state, result.slots);
  assert(first.events[0].referenceId === 101 && first.events[0].targetId === 101, "Prepared boundary queue did not initialize its base");
  selector.values[149] = 1;
  const failureBefore = JSON.stringify([Array.from(state), slots, restart]);
  let rejected = false;
  try { stepNativeSecondaryFrames(state, slots, restart); }
  catch (error) { rejected = error.message.includes("native availability is unknown"); }
  assert(rejected && JSON.stringify([Array.from(state), slots, restart]) === failureBefore, "Missing selected boundary failed nonatomically");
});
test("boundary syntax is validated before selector access and no-boundary programs ignore flag metadata", () => {
  const selector = { get cursor() { throw Error("Unexpected selector access"); } };
  for (const words of [[0x40000034], [0x40000035, 0x4000002f, 100],
    [0x40000034, -1], [0x40000035, 0x40000033],
    [0x40000034, 0x4000002f, 100, 102, 0x40000035]]) {
    let rejected = false;
    try { prepareNativeFrameProgram(words, selector); }
    catch (error) { rejected = !error.message.includes("Unexpected selector access"); }
    assert(rejected, "Malformed boundary program consumed selector state");
  }
  const inventory = { get frameFlags() { throw Error("Unexpected inventory access"); } };
  assert(prepareNativeFrameProgram([0x40000033, 7, 8], selector, inventory).words.join() === "7,8",
    "Legacy sequence expansion demanded frame metadata");
});
test("native rand2 consumes three words and one shared table entry using inclusive signed remainder", () => {
  const words = [999, 0x4000002f, 10, 12, 888], before = words.join();
  for (const [sample, value] of [[0, 10], [1, 11], [2, 12], [3, 10], [8191, 11], [-1, 9], [-5, 8]]) {
    const selector = secondarySelector(149);
    selector.values[149] = sample;
    const result = readNativeScriptOperand(words, 1, selector);
    assert(result.value === value && result.sample === sample && result.cursor === 4 &&
      result.selector.cursor === 150, "rand2 used floating scaling, exclusive bounds or positive modulo");
    result.selector.values[149] = 777;
    assert(selector.cursor === 149 && selector.values[149] === sample && words.join() === before,
      "Evaluation changed or aliased its inputs");
  }
});
test("native rand2 clamps wrapped nonpositive spans to one but still consumes a sample", () => {
  for (const [low, high, value] of [[7, 7, 7], [7, 3, 7], [0, 0x7fffffff, 0],
    [-0x80000000, 0x7fffffff, -0x80000000], [0x7fffffff, -0x80000000, -0x80000000]]) {
    const selector = secondarySelector(150);
    selector.values[0] = 1;
    const result = readNativeScriptOperand([0x4000002f, low, high], 0, selector);
    assert(result.value === value && result.sample === 1 && result.selector.cursor === 1,
      "Reordered bounds, missed signed overflow or skipped a fixed-result sample");
  }
});
test("native rand2 matches independent signed-dword arithmetic across extreme bounds and samples", () => {
  const bounds = [-0x80000000, -0x7fffffff, -17, -1, 0, 1, 17, 0x7ffffffe, 0x7fffffff];
  for (const low of bounds) for (const high of bounds) for (const sample of bounds) {
    const selector = secondarySelector();
    selector.values[0] = sample;
    const wrapped = BigInt.asIntN(32, BigInt(high) - BigInt(low) + 1n);
    const span = wrapped < 1n ? 1n : wrapped;
    const expected = Number(BigInt.asIntN(32, BigInt(low) + BigInt(sample) % span));
    const result = readNativeScriptOperand([0x4000002f, low, high], 0, selector);
    assert(result.value === expected && !Object.is(result.value, -0),
      `Signed rand2 arithmetic differs for ${low}, ${high}, ${sample}`);
  }
});
test("native operand reader does not recursively interpret raw rand2 bounds", () => {
  const selector = secondarySelector();
  selector.values[0] = 1;
  const result = readNativeScriptOperand([0x4000002f, 0x4000002f, 0x40000030, 123], 0, selector);
  assert(result.value === 0x40000030 && result.cursor === 3 && result.selector.cursor === 1,
    "Command-shaped bound was recursively evaluated instead of treated as a dword");
});
test("native operand reader rejects malformed inputs and truncated random operands without mutating snapshots", () => {
  const selector = secondarySelector(149), before = JSON.stringify(selector);
  for (const [words, cursor] of [[null, 0], [[], 0], [[1], -1], [[1], .5], [[1], 1],
    [new Array(3), 0], [[0x80000000], 0], [[NaN], 0], [[0x4000002f], 0],
    [[0x4000002f, 1], 0], [Array(4097).fill(0), 0]]) {
    let rejected = false;
    try { readNativeScriptOperand(words, cursor, selector); } catch { rejected = true; }
    assert(rejected && JSON.stringify(selector) === before, "Invalid operand returned success or modified selector");
  }
  for (const invalid of [null, secondarySelector(-1), { cursor: 0, values: [1] }]) {
    let rejected = false;
    try { readNativeScriptOperand([0x4000002f, 1, 2], 0, invalid); } catch { rejected = true; }
    assert(rejected, "Random operand accepted a malformed table snapshot");
  }
});
test("random operands and secondary restarts share ordered table consumption through cursor wrap", () => {
  const selector = secondarySelector(148);
  selector.values[148] = 4;
  selector.values[149] = 2;
  const before = JSON.stringify(selector);
  const operand = readNativeScriptOperand([0x4000002f, 200, 202], 0, selector);
  const first = stepNativeSecondaryFrames(frameSelectionState(100), [
    secondaryScriptSlot({ words: [operand.value], repeats: 2 }),
  ]);
  assert(new DataView(first.state.buffer).getInt32(0xc8, true) === 201,
    "Explicit random frame did not reach the rendered pair");
  const restarted = stepNativeSecondaryFrames(first.state, first.slots, {
    selector: operand.selector, actions: [{ id: 42, variants: [[100], [200], [300]] }],
  });
  assert(restarted.events[0].variant === 2 && restarted.events[0].sample === 2 &&
    restarted.selector.cursor === 150, "Restart did not consume the entry following operand evaluation");
  const next = readNativeScriptOperand([0x4000002f, 50, 50], 0, restarted.selector);
  assert(next.value === 50 && next.sample === 0 && next.selector.cursor === 1,
    "Fixed-range operand failed to consume the wrapped entry");
  const emitted = stepNativeSecondaryFrames(restarted.state, restarted.slots);
  assert(new DataView(emitted.state.buffer).getInt32(0xb4, true) === 300 &&
    new DataView(emitted.state.buffer).getInt32(0xc8, true) === 300 &&
    JSON.stringify(selector) === before, "Shared consumption corrupted the deferred base frame or source snapshot");
});
test("native selector initialization consumes exactly 150 shifted raw samples and preserves the explicit cursor", () => {
  let calls = 0;
  const selector = initializeNativeScriptSelector(151, () => calls++ * 4 + 3);
  assert(calls === 150 && selector.cursor === 151 && selector.values.length === 150 &&
    selector.values.every((value, i) => value === i), "Table fill count, order, shift or cursor preservation differs");
  assert(selectNativeSecondaryVariant(selector, 3).sample === 0 && calls === 150,
    "Selection refilled the table or failed to wrap an existing cursor");
});
test("native table shift matches every MSVCRT raw sample without modulo or rounding", () => {
  for (let first = 0; first <= 32767; first += 150) {
    let index = 0;
    const selector = initializeNativeScriptSelector(0, () => Math.min(32767, first + index++));
    assert(selector.values.every((value, i) => value === Math.floor(Math.min(32767, first + i) / 4)),
      `Incorrect raw-to-selector mapping at ${first}`);
  }
  const highest = initializeNativeScriptSelector(0, () => 32767);
  assert(highest.values.every(value => value === 8191), "15-bit raw values did not produce a 13-bit table");
});
test("native cursor reset consumes one new raw sample without refilling or aliasing the table", () => {
  const selector = secondarySelector(149);
  for (const [sample, expected] of [[0, 0], [3, 0], [4, 1], [599, 149], [600, 0], [32767, 91]]) {
    let calls = 0;
    const reset = resetNativeScriptSelectorCursor(selector, () => { calls++; return sample; });
    assert(calls === 1 && reset.cursor === expected && reset.values.join() === selector.values.join(),
      "Cursor reset used the wrong shift/modulo order or replaced the table");
    reset.values[0] = 999;
    assert(selector.cursor === 149 && selector.values[0] === 0, "Reset mutated its input");
  }
});
test("native selector generation and reset reject invalid samples without consuming subsequent draws", () => {
  for (const invalid of [-1, 32768, 1.5, NaN, undefined, Promise.resolve(1)]) {
    let calls = 0, rejected = false;
    try { initializeNativeScriptSelector(0, () => ++calls === 7 ? invalid : 4); } catch { rejected = true; }
    assert(rejected && calls === 7, "Invalid raw sample was accepted or extra samples were consumed after failure");
    calls = 0;
    rejected = false;
    try { resetNativeScriptSelectorCursor(secondarySelector(), () => { calls++; return invalid; }); }
    catch { rejected = true; }
    assert(rejected && calls === 1, "Reset silently accepted an invalid raw sample");
  }
  const failure = Error("Random source failed");
  let caught;
  try { initializeNativeScriptSelector(0, () => { throw failure; }); } catch (error) { caught = error; }
  assert(caught === failure, "Random source exception was swallowed or replaced");
  for (const cursor of [-1, 1.5, 0x80000000, undefined]) {
    let calls = 0, rejected = false;
    try { initializeNativeScriptSelector(cursor, () => { calls++; return 0; }); } catch { rejected = true; }
    assert(rejected && calls === 0, "Invalid cursor consumed random input");
  }
  let rejected = false;
  try { resetNativeScriptSelectorCursor({ cursor: 0, values: [] }, () => { throw Error("Unexpected sample"); }); }
  catch (error) { rejected = error.message.includes("150-value"); }
  assert(rejected, "Malformed selector was sampled before validation");
});
test("generated selector tables drive shared restart choices without drawing again on wrap", () => {
  let calls = 0;
  const nextRandom = () => { const index = calls++; return index < 150 ? index * 4 : 596; };
  let selector = resetNativeScriptSelectorCursor(initializeNativeScriptSelector(0, nextRandom), nextRandom);
  const restart = { selector, actions: [{ id: 42, variants: [[100], [200], [300]] }] };
  const state = stepNativeSecondaryFrames(ballState(), [
    secondaryScriptSlot({ words: [], repeats: 2 }),
    secondaryScriptSlot({ words: [], repeats: 2 }),
  ], restart);
  assert(calls === 151 && state.events.map(event => event.variant).join() === "2,0" &&
    state.events.map(event => event.sample).join() === "149,0" && state.selector.cursor === 1,
    "Generated table did not feed ordered native variant selection through wrap");
  selector = state.selector;
  for (let i = 0; i < 300; i++) selector = selectNativeSecondaryVariant(selector, 1).selector;
  assert(calls === 151 && selector.cursor === 1, "Repeated cycles regenerated randomness or advanced incorrectly");
});
test("secondary variant selection uses signed remainder, including negative samples selecting the first record", () => {
  for (const [sample, variant] of [[0, 0], [1, 1], [5, 2], [6, 0], [-1, 0], [-5, 0],
    [-0x80000000, 0], [0x7fffffff, 1]]) {
    const selector = secondarySelector();
    selector.values[0] = sample;
    const selected = selectNativeSecondaryVariant(selector, 3);
    assert(selected.variant === variant && selected.sample === sample &&
      selected.selector.cursor === 1 && selector.cursor === 0, "Used normalized modulo/random scaling or mutated selector");
  }
});
test("secondary selector wraps before sampling at 150 and still consumes for a single variant", () => {
  for (const [cursor, sample, next] of [[149, 149, 150], [150, 0, 1], [151, 0, 1], [0x7fffffff, 0, 1]]) {
    const selector = secondarySelector(cursor), selected = selectNativeSecondaryVariant(selector, 1);
    assert(selected.variant === 0 && selected.sample === sample && selected.selector.cursor === next,
      "Selector wrapped after the read, normalized a large cursor modulo150 or skipped a one-variant draw");
    selected.selector.values[0] = 12345;
    assert(selector.values[0] === 0, "Returned table aliases input");
  }
});
test("secondary selector rejects incomplete tables, invalid cursors and zero variants", () => {
  for (const selector of [null, secondarySelector(-1), secondarySelector(1.5),
    { cursor: 0, values: new Array(150) }, { cursor: 0, values: [0] },
    { cursor: 0, values: Array(150).fill(0x80000000) }]) {
    let rejected = false;
    try { selectNativeSecondaryVariant(selector, 2); } catch { rejected = true; }
    assert(rejected, "Invalid selector accepted");
  }
  for (const count of [0, -1, 1.5, 257, NaN]) {
    let rejected = false;
    try { selectNativeSecondaryVariant(secondarySelector(), count); } catch { rejected = true; }
    assert(rejected, "Invalid variant count accepted");
  }
});
test("layered action start activates its explicit slot while deferring the reference and preserving orientation", () => {
  const slots = [secondaryScriptSlot({ referenceId: -7, cursor: 2, flag: 255 }), secondaryScriptSlot()];
  const restart = { selector: secondarySelector(1), actions: [{ id: 42, variants: [[400], [500,600]] }] };
  const before = JSON.stringify([slots, restart]);
  const started = startNativeLayeredAction(slots, [0x4000002a,42,2,0,77], 0, restart);
  assert(started.cursor === 4 && started.selector.cursor === 2 && started.events[0].variant === 1 &&
    started.slots[0].words.join() === "500,600" && started.slots[0].referenceId === 0 &&
    started.slots[0].cursor === 0 && started.slots[0].pendingBaseFrame && started.slots[0].flag === 255 &&
    started.slots[0].repeats === 2, "Start eagerly resolved base, reset orientation or chose an invented slot");
  assert(JSON.stringify(started.slots[1]) === JSON.stringify(slots[1]) &&
    started.slots[1].words !== slots[1].words, "Other slot was changed or aliases its input stream");
  const first = stepNativeSecondaryFrames(frameSelectionState(100, [[100,300,255]]), started.slots);
  assert(first.events[0].kind === "frame" && first.events[0].referenceId === 500 &&
    first.events[0].targetId === 500 && first.slots[0].cursor === 1,
  "New layer did not emit its first frame in the following secondary pass");
  assert(JSON.stringify([slots, restart]) === before, "Layer start mutated inputs");
});
test("layered operands resolve in action-count-slot order before variant and sequence selector consumption", () => {
  const selector = secondarySelector(149);
  selector.values[149] = 1; selector.values[0] = 2; selector.values[1] = 1;
  const restart = { selector, actions: [{ id: 42, sequenceVariants: [
    [100], [0x40000033,0x4000002f,300,302,0x4000002f,303,305],
  ] }] };
  const samples = [0,4,4], words = [9,0x4000002a,0x4000002f,42,42,
    0x4000002f,2,3,0x4000002f,0,1,99];
  const started = startNativeLayeredAction([secondaryScriptSlot(), secondaryScriptSlot()], words, 1, restart,
    () => samples.shift());
  assert(samples.length === 0 && started.cursor === 11 && started.events[0].slot === 1 &&
    started.slots[1].repeats === 3 && started.slots[1].words.join() === "302,303,304" &&
    started.selector.cursor === 2 && started.events[0].sample === 1,
  "Runtime operands and preparation selector samples were reordered or conflated");
});
test("zero layered repeats still evaluate every operand but do not resolve actions, slots or selectors", () => {
  const slots = [secondaryScriptSlot()], before = JSON.stringify(slots);
  const samples = [0,0,0];
  const started = startNativeLayeredAction(slots,
    [0x4000002a,0x4000002f,-99,-99,0x4000002f,0,0,0x4000002f,99,99], 0, null, () => samples.shift());
  assert(samples.length === 0 && started.cursor === 10 && started.selector === null &&
    started.events[0].kind === "zero-repeats" && JSON.stringify(started.slots) === before,
  "Zero repeat changed a slot, skipped an operand or looked up unused metadata");
});
test("replacing a layer twice before the secondary pass consumes both selections but only plays the final queue", () => {
  const slots = [secondaryScriptSlot({ referenceId: 100, flag: 7 })];
  const actions = [{ id: 42, variants: [[200]] }, { id: 43, variants: [[300]] }];
  const first = startNativeLayeredAction(slots, [0x4000002a,42,1,0], 0, { actions, selector: secondarySelector() });
  const second = startNativeLayeredAction(first.slots, [0x4000002a,43,1,0], 0, { actions, selector: first.selector });
  assert(first.slots[0].referenceId === 100 && second.slots[0].referenceId === 100 &&
    second.selector.cursor === 2 && second.slots[0].actionId === 43 && second.slots[0].flag === 7,
  "Replacement eagerly changed the reference or omitted a single-variant selection");
  const frame = stepNativeSecondaryFrames(frameSelectionState(100), second.slots);
  assert(frame.events[0].referenceId === 300 && frame.events[0].targetId === 300,
    "Replaced queue emitted a frame before the secondary pass");
});
test("layer start defers random base lookup and playback to separate raw draws", () => {
  const restart = { selector: secondarySelector(), actions: [{ id: 42, sequenceVariants: [[0x4000002f,100,110]] }] };
  let draws = 0;
  const nextRandom = () => (++draws === 1 ? 0 : 40);
  const started = startNativeLayeredAction([secondaryScriptSlot({ referenceId: -1 })],
    [0x4000002a,42,1,0], 0, restart, nextRandom);
  assert(draws === 0 && started.slots[0].referenceId === 0, "Start consumed a runtime frame draw");
  const frame = stepNativeSecondaryFrames(frameSelectionState(100), started.slots, null, nextRandom);
  assert(draws === 2 && frame.events[0].referenceId === 100 && frame.events[0].targetId === 110,
    "Base scan and playback shared a draw or cursor rewind rolled back randomness");
});
test("nonzero negative layer counts start once and 999 retains native repeat-boundary behavior", () => {
  const actions = [{ id: 42, variants: [[100]] }];
  for (const repeats of [-2,-1,1,999]) {
    const started = startNativeLayeredAction([secondaryScriptSlot({ referenceId: -1 })],
      [0x4000002a,42,repeats,0], 0, { actions, selector: secondarySelector() });
    const frame = stepNativeSecondaryFrames(frameSelectionState(100), started.slots);
    const end = stepNativeSecondaryFrames(frame.state, frame.slots, { actions, selector: started.selector });
    assert(frame.events[0].kind === "frame" && frame.slots[0].repeats === repeats,
      "Negative count was treated as zero or last frame completed too early");
    assert(end.events[0].kind === (repeats === 999 ? "restarted" : "completed") &&
      end.slots[0].repeats === (repeats === 999 ? 999 : repeats - 1),
    "Native exhaustion decrement or sentinel differs");
  }
});
test("layered starts reject unsupported streams and missing runtime facts without changing snapshots", () => {
  const slots = [secondaryScriptSlot()], words = [0x4000002a,42,1,0];
  const restart = { selector: secondarySelector(), actions: [{ id: 42, variants: [[100]] }] };
  const before = JSON.stringify([slots, restart]);
  const calls = [
    () => startNativeLayeredAction(slots, [0x4000002b,42,1,0], 0, restart),
    () => startNativeLayeredAction(slots, [0x4000002a,42,1], 0, restart),
    () => startNativeLayeredAction(slots, [0x4000002a,42,1,-1], 0, restart),
    () => startNativeLayeredAction(slots, [0x4000002a,42,1,1], 0, restart),
    () => startNativeLayeredAction(slots, [0x4000002a,43,1,0], 0, restart),
    () => startNativeLayeredAction(slots, words, 0, null),
    () => startNativeLayeredAction(slots, words, 0, { ...restart, selector: null }),
    () => startNativeLayeredAction(slots, words, 0,
      { ...restart, actions: [{ id: 42, sequenceVariants: [[100],[0x4000001d]] }] }),
    () => startNativeLayeredAction(slots, [0x4000002a,42,0x4000002f,1,2,0], 0, restart, () => 32768),
  ];
  for (const call of calls) {
    let rejected = false; try { call(); } catch { rejected = true; }
    assert(rejected, "Invalid layer request produced a partial success");
  }
  let draws = 0, rejected = false;
  try { startNativeLayeredAction(slots, [0x4000002a,0x4000002f,42,42,0x4000002f,1,2,0],
    0, restart, () => { if (++draws === 2) throw new Error("Raw source failed"); return 0; }); }
  catch (error) { rejected = error.message === "Raw source failed"; }
  assert(draws === 2 && rejected && JSON.stringify([slots, restart]) === before,
    "Failure was hidden, external draws rewound or snapshots mutated");
  let selectorRead = false;
  rejected = false;
  try { startNativeLayeredAction(slots, words, 0, {
    actions: [{ id: 42, sequenceVariants: [[100],[0x4000001d]] }],
    get selector() { selectorRead = true; throw new Error("Unexpected selector access"); },
  }); } catch (error) { rejected = error.message.includes("frame programs"); }
  assert(rejected && !selectorRead, "Unsupported inventory accessed the selector before validation");
});
test("layer start and subsequent frames reach native composition then remove the layer on exhaustion", () => {
  const source = { ...secondaryModel(), resourceFrameIds: [700,12,900] };
  let state = frameSelectionState(700);
  const started = startNativeLayeredAction([secondaryScriptSlot({ referenceId: -1, flag: 1 })],
    [0x4000002a,42,1,0], 0, { selector: secondarySelector(), actions: [{ id: 42, variants: [[12,900]] }] });
  let slots = started.slots;
  const poses = [], events = [];
  for (let tick = 0; tick < 3; tick++) {
    const step = stepNativeSecondaryFrames(state, slots);
    state = step.state; slots = step.slots; events.push(step.events[0].kind);
    const selected = nativeFrameSelection(source, state), timeline = source.frames.map(() => []);
    timeline[selected.primary] = selected.secondaryFrames;
    poses.push(prepareBodyModel(source, { sizes: true, moves: true, secondaryFrames: timeline }).rawFrames[0]);
  }
  assert(events.join() === "frame,frame,completed" &&
    JSON.stringify(poses[0]) === JSON.stringify(source.rawFrames[0]) &&
    JSON.stringify(poses[1]) === "[[12,24,36],[24,20,30],[38,20,30]]" &&
    JSON.stringify(poses[2]) === JSON.stringify(source.rawFrames[0]),
  "Queued native layer did not pass through deferred reference, pose composition and final removal");
});
test("secondary restart reselects a variant, retains last rendered pair and defers base prefix until next update", () => {
  const state = frameSelectionState(100, [[100, 300, 7]]);
  const slots = [secondaryScriptSlot({ cursor: 2, repeats: 2, flag: 7 })];
  const restart = { selector: secondarySelector(1), actions: [{ id: 42, variants: [[400], [500, 600]] }] };
  const before = JSON.stringify([Array.from(state), slots, restart]);
  const first = stepNativeSecondaryFrames(state, slots, restart);
  assert(first.events[0].kind === "restarted" && first.events[0].variant === 1 &&
    first.selector.cursor === 2 && first.slots[0].words.join() === "500,600" &&
    first.slots[0].cursor === 0 && first.slots[0].pendingBaseFrame && first.slots[0].referenceId === 100,
    "Restart rewound the old variant or resolved the new base too early");
  assert(first.state.every((v, i) => v === state[i]) && first.slots[0].repeats === 1,
    "Restart emitted a frame or changed retained pair/flag");
  const next = stepNativeSecondaryFrames(first.state, first.slots);
  const nextView = new DataView(next.state.buffer);
  assert(nextView.getInt32(0xb4, true) === 500 && nextView.getInt32(0xc8, true) === 500 &&
    next.slots[0].referenceId === 500 && !next.slots[0].pendingBaseFrame && next.slots[0].cursor === 1 &&
    next.selector === null, "Inferred base scan consumed the first frame twice or drew a new selector value");
  const third = stepNativeSecondaryFrames(next.state, next.slots);
  assert(third.slots[0].referenceId === 500 && new DataView(third.state.buffer).getInt32(0xc8, true) === 600,
    "New reference drifted after prefix processing");
  const completed = stepNativeSecondaryFrames(third.state, third.slots);
  assert(completed.events[0].kind === "completed" && completed.slots[0].repeats === 0, "Finite repeat did not finish");
  assert(JSON.stringify([Array.from(state), slots, restart]) === before, "Restart mutated supplied snapshots or variants");
});
test("sequence restart selects before endpoint draws and finishes preparation before selecting the next slot", () => {
  const selector = secondarySelector(149);
  selector.values[149] = 1;
  selector.values[0] = 2;
  selector.values[1] = 1;
  selector.values[2] = 0;
  const actions = [
    { id: 42, sequenceVariants: [
      [0x40000033, 0x4000002f, 100, 100, 0x4000002f, 101, 101],
      [0x40000033, 0x4000002f, 300, 302, 0x4000002f, 303, 305],
    ] },
    { id: 43, variants: [[600], [700]] },
  ];
  const state = frameSelectionState(100, [[100, 200, 255], [100, 300, 255]]);
  const slots = [secondaryScriptSlot({ words: [], repeats: 2 }),
    secondaryScriptSlot({ actionId: 43, words: [], repeats: 2 })];
  const before = JSON.stringify([Array.from(state), slots, actions, selector]);
  const result = stepNativeSecondaryFrames(state, slots, { selector, actions });
  assert(result.events.map(event => `${event.variant}:${event.sample}`).join() === "1:1,0:0" &&
    result.slots[0].words.join() === "302,303,304" && result.slots[1].words.join() === "600" &&
    result.selector.cursor === 3, "Prepared unselected variants or selected all slots before their endpoint draws");
  assert(result.state.every((value, index) => value === state[index]) &&
    result.slots.every(slot => slot.pendingBaseFrame && slot.cursor === 0 && slot.referenceId === 100),
    "Sequence preparation emitted a frame or changed its deferred reference");
  const next = stepNativeSecondaryFrames(result.state, result.slots);
  assert(new DataView(next.state.buffer).getInt32(0xb4, true) === 302 &&
    new DataView(next.state.buffer).getInt32(0xc8, true) === 302 && next.selector === null,
    "First prepared frame was consumed twice or sampled again");
  result.slots[0].words[0] = 999;
  result.selector.values[0] = 999;
  assert(JSON.stringify([Array.from(state), slots, actions, selector]) === before,
    "Prepared output aliases the source state, inventory or selector");
});
test("repeating a sequence variant resamples only at restart rather than replaying cached endpoints", () => {
  let selector = secondarySelector();
  selector.values.fill(0);
  selector.values[4] = selector.values[5] = 1;
  const actions = [{ id: 42, sequenceVariants: [
    [0x40000033, 0x4000002f, 200, 201, 0x4000002f, 202, 203],
  ] }];
  let result = stepNativeSecondaryFrames(frameSelectionState(100),
    [secondaryScriptSlot({ words: [], repeats: 999 })], { selector, actions });
  assert(result.slots[0].words.join() === "200,201,202" && result.selector.cursor === 3 &&
    result.slots[0].repeats === 999, "Initial preparation skipped single-variant selection or repeat sentinel");
  selector = result.selector;
  for (const frame of [200, 201, 202]) {
    result = stepNativeSecondaryFrames(result.state, result.slots, { selector, actions });
    assert(result.selector === null && new DataView(result.state.buffer).getInt32(0xc8, true) === frame,
      "Playback consumed selector entries");
  }
  result = stepNativeSecondaryFrames(result.state, result.slots, { selector, actions });
  assert(result.slots[0].words.join() === "201,202,203" && result.selector.cursor === 6 &&
    result.events[0].kind === "restarted" && result.slots[0].repeats === 999,
    "Repeated variant reused stale endpoint expansion or incorrect draw ordering");
});
test("literal sequence restarts match pre-expanded variants without consuming extra selector entries", () => {
  const state = frameSelectionState(100), slots = [secondaryScriptSlot({ words: [], repeats: 2 })];
  const selector = secondarySelector();
  for (const [start, end, words] of [[202, 200, [202, 201, 200]], [200, 202, [200, 201, 202]], [0, 0, [0]]]) {
    const literal = stepNativeSecondaryFrames(state, slots, { selector,
      actions: [{ id: 42, sequenceVariants: [[0x40000033, start, end]] }] });
    const prepared = stepNativeSecondaryFrames(state, slots, { selector,
      actions: [{ id: 42, variants: [words] }] });
    assert(JSON.stringify(literal) === JSON.stringify(prepared), "Literal sequence changed existing prepared-variant behavior");
  }
});
test("sequence inventory validation rejects unsupported unselected structures before reading the selector", () => {
  const invalid = [[], [0x40000063], [0x40000033], [0x40000033, 1],
    [0x40000033, 0x4000002f, 1, 1], [0x40000033, 1, 0x4000002f, 2],
    [0x40000033, 1, 2, 0x4000002f, 1], [0x40000033, -1, 1], [0x40000033, 1, 0x40000063],
    [0x40000033, 0x4000002f, NaN, 1, 2], new Array(3), Array(4097).fill(1)];
  for (const bad of invalid) {
    const actions = [{ id: 42, sequenceVariants: [[0x40000033, 1, 2], bad] }];
    let rejected = false;
    try {
      stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ words: [], repeats: 2 })], {
        actions, get selector() { throw Error("Selector read before validation"); },
      });
    } catch (error) { rejected = !error.message.includes("Selector read"); }
    assert(rejected, "Unsupported unselected structure was ignored or evaluated with a selector");
  }
});
test("unselected random endpoint results are not evaluated or charged against the selected expansion budget", () => {
  const variants = [[0x40000033, 0x4000002f, -1, -1, 100],
    [0x40000033, 0, 4096], [0x40000033, 100, 101]];
  const result = stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ words: [], repeats: 2 })], {
    selector: secondarySelector(2), actions: [{ id: 42, sequenceVariants: variants }],
  });
  assert(result.events[0].variant === 2 && result.selector.cursor === 3 && result.slots[0].words.join() === "100,101",
    "Evaluated an unselected random endpoint or expanded an unselected oversized sequence");
});
test("selected sequence failures discard earlier slot changes and intermediate selector draws", () => {
  for (const sequence of [[0x40000033, 0x4000002f, -1, -1, 100],
    [0x40000033, 0x4000002f, 0, 0, 4096]]) {
    const state = frameSelectionState(100);
    const slots = [secondaryScriptSlot({ words: [], repeats: 2 }),
      secondaryScriptSlot({ actionId: 43, words: [], repeats: 2 })];
    const restart = { selector: secondarySelector(), actions: [
      { id: 42, sequenceVariants: [[0x40000033, 0x4000002f, 200, 200, 201]] },
      { id: 43, sequenceVariants: [sequence] },
    ] };
    const before = JSON.stringify([Array.from(state), slots, restart]);
    let rejected = false;
    try { stepNativeSecondaryFrames(state, slots, restart); } catch { rejected = true; }
    assert(rejected && JSON.stringify([Array.from(state), slots, restart]) === before,
      "A failed selected sequence returned a partial update or mutated caller state");
  }
});
test("sequence restart inventories enforce exclusive formats and exact variant and frame limits", () => {
  const sequence = [0x40000033, 0, 4095], slots = [secondaryScriptSlot({ words: [], repeats: 2 })];
  const valid = stepNativeSecondaryFrames(ballState(), slots, { selector: secondarySelector(),
    actions: [{ id: 42, sequenceVariants: Array.from({ length: 256 }, () => sequence) }] });
  assert(valid.slots[0].words.length === 4096 && valid.slots[0].words.at(-1) === 4095,
    "Exact sequence variant/frame budget rejected");
  for (const action of [
    { id: 42, variants: [[100]], sequenceVariants: [sequence] },
    { id: 42, sequenceVariants: null }, { id: 42, sequenceVariants: [] },
    { id: 42, sequenceVariants: new Array(1) },
    { id: 42, sequenceVariants: Array(257).fill(sequence) },
  ]) {
    let rejected = false;
    try { stepNativeSecondaryFrames(ballState(), slots, { selector: secondarySelector(), actions: [action] }); }
    catch { rejected = true; }
    assert(rejected, "Ambiguous or oversized sequence inventory was accepted");
  }
});
test("multiple secondary restarts share selector order and wrap across slots", () => {
  const selector = secondarySelector(149);
  const restart = { selector, actions: [
    { id: 42, variants: [[100], [200], [300]] }, { id: 43, variants: [[400], [500]] },
  ] };
  const result = stepNativeSecondaryFrames(ballState(), [
    secondaryScriptSlot({ words: [], repeats: 999 }),
    secondaryScriptSlot({ actionId: 43, words: [], repeats: 1000 }),
  ], restart);
  assert(result.events.map(e => `${e.variant}:${e.sample}`).join() === "2:149,0:0" &&
    result.selector.cursor === 1 && result.slots.every(slot => slot.repeats === 999),
    "Each slot used its own cursor, sample ordering changed or repeat sentinel was lost");
  result.slots[0].words[0] = 9999;
  assert(restart.actions[0].variants[2][0] === 300 && selector.cursor === 149, "Restart output retained mutable inventory");
});
test("secondary restart inputs remain lazy when streams advance, are inactive or complete", () => {
  const restart = { get actions() { throw Error("Unused action inventory read"); },
    get selector() { throw Error("Unused selector read"); } };
  const output = stepNativeSecondaryFrames(ballState(), [
    secondaryScriptSlot(), secondaryScriptSlot({ referenceId: -1 }), secondaryScriptSlot({ words: [] }),
  ], restart);
  assert(output.selector === null && output.events.map(e => e.kind).join() === "frame,inactive,completed",
    "Nonrestart paths read action selection inputs");
});
test("secondary restart rejects missing actions, ambiguous inventories and unprepared variants without partial results", () => {
  const valid = { selector: secondarySelector(), actions: [{ id: 42, variants: [[200]] }] };
  const invalid = [
    {}, { ...valid, actions: [] }, { ...valid, actions: [{ id: 43, variants: [[200]] }] },
    { ...valid, actions: [valid.actions[0], valid.actions[0]] },
    { ...valid, selector: secondarySelector(-1) },
  ];
  for (const variants of [[], [[]], [[-1]], [[200, 0x40000000]], [[200], [0x4000002f]],
    new Array(1), [new Array(1)], [Array(4097).fill(200)]]) {
    invalid.push({ ...valid, actions: [{ id: 42, variants }] });
  }
  for (const restart of invalid) {
    const state = frameSelectionState(100), slots = [secondaryScriptSlot(), secondaryScriptSlot({ words: [], repeats: 2 })];
    const before = JSON.stringify([Array.from(state), slots, restart]);
    let rejected = false;
    try { stepNativeSecondaryFrames(state, slots, restart); } catch { rejected = true; }
    assert(rejected && JSON.stringify([Array.from(state), slots, restart]) === before,
      "Invalid restart silently succeeded, fell back to an action or mutated earlier slot state");
  }
});
test("pending secondary base prefixes reject invalid frame streams and cursor states", () => {
  for (const patch of [{ words: [] }, { words: [-1] }, { cursor: 1 }, { pendingBaseFrame: 1 }]) {
    let rejected = false;
    try { stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ pendingBaseFrame: true, ...patch })]); }
    catch { rejected = true; }
    assert(rejected, "Invalid deferred prefix state was accepted");
  }
});
test("reselected secondary variant flows through composition, retains restart geometry and removes it after completion", () => {
  const source = { ...secondaryModel(), resourceFrameIds: [700, 12, 900] }, cache = new NativeFrameBoundsCache();
  let state = frameSelectionState(700), slots = [secondaryScriptSlot({ referenceId: 12, words: [900], repeats: 2, flag: 1 })];
  let selector = secondarySelector(1);
  const actions = [{ id: 42, variants: [[12], [700, 900]] }];
  const poses = [], events = [], hits = [];
  for (let tick = 0; tick < 5; tick++) {
    const step = stepNativeSecondaryFrames(state, slots, { actions, selector });
    state = step.state;
    slots = step.slots;
    selector = step.selector ?? selector;
    const selection = nativeFrameSelection(source, state), timeline = source.frames.map(() => []);
    timeline[selection.primary] = selection.secondaryFrames;
    const prepared = prepareBodyModel(source, { sizes: true, moves: true, secondaryFrames: timeline });
    poses.push(prepared.rawFrames[0]);
    events.push(step.events[0].kind);
    hits.push(cache.query(state, () => nativeFrameBounds(prepared, 0).computed).cacheHit);
  }
  assert(events.join() === "frame,restarted,frame,frame,completed" && hits[1],
    "Restart changed rendered state or emitted a frame too soon");
  assert(JSON.stringify(poses[0]) === JSON.stringify(poses[1]) &&
    JSON.stringify(poses[2]) === JSON.stringify(source.rawFrames[0]) &&
    JSON.stringify(poses[3]) === JSON.stringify(source.rawFrames[2]) &&
    JSON.stringify(poses[4]) === JSON.stringify(source.rawFrames[0]), "Reselected base/target IDs did not reach composition");
});
test("secondary frame stepping emits one token per slot and completes only on the next call", () => {
  const input = frameSelectionState(100), slot = secondaryScriptSlot();
  const first = stepNativeSecondaryFrames(input, [slot]);
  const second = stepNativeSecondaryFrames(first.state, first.slots);
  const third = stepNativeSecondaryFrames(second.state, second.slots);
  const fourth = stepNativeSecondaryFrames(third.state, third.slots);
  const pair = state => [0xb4, 0xc8].map(at => new DataView(state.buffer).getInt32(at, true));
  assert(JSON.stringify([pair(first.state), pair(second.state), pair(third.state)]) === "[[100,200],[100,300],[-1,-1]]",
    "Last frame was cleared immediately or reference drifted to the previous target");
  assert(first.slots[0].cursor === 1 && second.slots[0].cursor === 2 && second.slots[0].repeats === 1 &&
    third.slots[0].cursor === 2 && third.slots[0].repeats === 0 &&
    third.slots[0].referenceId === -1 && third.slots[0].actionId === -1, "Cursor/repeat/completion fields differ");
  assert(first.state[0xdc] === 255 && second.state[0xdc] === 255 && third.state[0xdc] === 0 &&
    fourth.events[0].kind === "inactive" && fourth.slots[0].repeats === 0, "Completion did not clear flag or inactive slot kept decrementing");
  assert(slot.cursor === 0 && new DataView(input.buffer).getInt32(0xc8, true) === -1, "Input snapshots were mutated");
});
test("secondary slots advance independently in slot order and copy flags even for inactive slots", () => {
  const state = frameSelectionState(100, [[12, 13], [14, 15], [16, 17], [18, 19], [20, 21]]);
  const result = stepNativeSecondaryFrames(state, [
    secondaryScriptSlot({ words: [201] }),
    secondaryScriptSlot({ referenceId: -2, flag: 7, words: [0x4000002f], repeats: 99 }),
    secondaryScriptSlot({ words: [], flag: 9 }),
    secondaryScriptSlot({ words: [500, 600], cursor: 1, flag: 0 }),
    secondaryScriptSlot({ referenceId: -1, flag: 128 }),
  ]);
  assert(result.events.map(event => `${event.slot}:${event.kind}`).join() ===
    "0:frame,1:inactive,2:completed,3:frame,4:inactive", "Slots were reordered or processed as one queue");
  assert([0, 1, 2, 3, 4].map(i => result.state[0xdc + i]).join() === "255,7,0,0,128",
    "Post-loop flag copy omitted inactive slots");
  const view = new DataView(result.state.buffer);
  assert(view.getInt32(0xc8 + 4, true) === 15 && view.getInt32(0xb4 + 4, true) === 14 &&
    view.getInt32(0xc8 + 12, true) === 600 && result.slots[1].repeats === 99,
    "Inactive pair was cleared or an active cursor was ignored");
});
test("secondary stepping writes only counted slot pairs and flag bytes and respects offset views", () => {
  const storage = Uint8Array.from({ length: 0x144 }, (_, i) => i & 255), input = storage.subarray(8, 0x13c);
  const before = new Uint8Array(input);
  const result = stepNativeSecondaryFrames(input, [secondaryScriptSlot()]);
  for (let i = 0; i < input.length; i++) {
    assert(input[i] === before[i], "Input subview changed");
    if (!(i >= 0xb4 && i < 0xb8) && !(i >= 0xc8 && i < 0xcc) && i !== 0xdc) {
      assert(result.state[i] === before[i], `Uncounted state byte ${i} changed`);
    }
  }
  assert(new DataView(result.state.buffer).getInt32(0xb4, true) === 100, "Subview offset was ignored");
  const empty = stepNativeSecondaryFrames(input, []);
  assert(empty.state !== input && empty.state.every((v, i) => v === input[i]) && empty.events.length === 0,
    "Zero-slot loop changed state");
});
test("secondary end checks use cursor >= length and signed wrapping repeat subtraction", () => {
  for (const [repeats, expected] of [[1, 0], [0, -1], [-1, -2], [-2147483647, -2147483648]]) {
    const result = stepNativeSecondaryFrames(ballState(), [secondaryScriptSlot({ cursor: 0x7fffffff, repeats })]);
    assert(result.events[0].kind === "completed" && result.slots[0].repeats === expected,
      "End check required exact length or repeat arithmetic did not match signed subtraction");
  }
});
test("secondary repeats require native reselection, including sentinel 999 and signed underflow", () => {
  for (const [repeats, remaining] of [[2, 1], [999, 999], [1000, 999], [-0x80000000, 0x7fffffff]]) {
    const state = frameSelectionState(100), slot = secondaryScriptSlot({ words: [], repeats });
    const before = JSON.stringify([Array.from(state), slot]);
    let message = "";
    try { stepNativeSecondaryFrames(state, [slot]); } catch (error) { message = error.message; }
    assert(message.includes("action reselection for action 42") && message.includes(`repeat count ${remaining}`),
      "Repeat was rewound, treated as completion or lost native sentinel handling");
    assert(JSON.stringify([Array.from(state), slot]) === before, "Restart rejection partially mutated input");
  }
});
test("secondary prepared streams reject hidden commands and truncated random tokens atomically", () => {
  for (const word of [0x40000000, 0x4000002f, 0x4000003e, 0x7fffffff]) {
    const state = frameSelectionState(100), slots = [secondaryScriptSlot(), secondaryScriptSlot({ words: [200, word] })];
    const before = JSON.stringify([Array.from(state), slots]);
    let message = "";
    try { stepNativeSecondaryFrames(state, slots); } catch (error) { message = error.message; }
    const expected = word === 0x4000002f ? "requires two following literal signed bounds" : "unsupported control words";
    assert(message.includes(expected) && JSON.stringify([Array.from(state), slots]) === before,
      "Unreached control word was ignored or earlier slot writes leaked");
  }
});
test("negative plain tokens are stored and then skipped by geometry selection, not treated as script completion", () => {
  const source = { frames: [[]], resourceFrameIds: [100] };
  const step = stepNativeSecondaryFrames(frameSelectionState(100), [secondaryScriptSlot({ words: [-12] })]);
  assert(step.events[0].kind === "frame" && step.events[0].targetId === -12 &&
    step.slots[0].referenceId === 100 && step.slots[0].cursor === 1 &&
    nativeFrameSelection(source, step.state).secondaryFrames.length === 0,
    "Signed plain token was misclassified as a command or end marker");
});
test("secondary slot and stream validation rejects sparse, oversized and invalid values", () => {
  const invalidSlots = [null, new Array(1), Array(6).fill(secondaryScriptSlot())];
  for (const patch of [{ words: new Array(2) }, { words: [NaN] }, { words: Array(4097).fill(1) },
    { cursor: -1 }, { cursor: 1.5 }, { repeats: 0x80000000 }, { actionId: undefined },
    { referenceId: "100" }, { flag: true }, { flag: 256 }]) invalidSlots.push([secondaryScriptSlot(patch)]);
  for (const slots of invalidSlots) {
    let rejected = false;
    try { stepNativeSecondaryFrames(ballState(), slots); } catch { rejected = true; }
    assert(rejected, "Invalid slot snapshot succeeded");
  }
  let rejected = false;
  try { stepNativeSecondaryFrames(new Uint8Array(0xe4), []); } catch { rejected = true; }
  assert(rejected, "Truncated state was accepted");
  const original = secondaryScriptSlot(), output = stepNativeSecondaryFrames(ballState(), [original]);
  output.slots[0].words[0] = 999;
  output.slots[0].cursor = 999;
  assert(original.words[0] === 200 && original.cursor === 0, "Returned script state aliases caller storage");
});
test("secondary script frame, exhaustion and inactive states feed composition and cache without guessed pairs", () => {
  const source = { ...secondaryModel(), resourceFrameIds: [700, 12, 900] };
  let state = frameSelectionState(700), slots = [secondaryScriptSlot({ referenceId: 12, words: [900], flag: 1 })];
  const cache = new NativeFrameBoundsCache(), applied = [];
  for (let tick = 0; tick < 3; tick++) {
    const step = stepNativeSecondaryFrames(state, slots);
    state = step.state;
    slots = step.slots;
    const selection = nativeFrameSelection(source, state);
    const timeline = source.frames.map(() => []);
    timeline[selection.primary] = selection.secondaryFrames;
    const prepared = prepareBodyModel(source, { sizes: true, moves: true, secondaryFrames: timeline });
    applied.push(prepared.secondaryFrameStats.applied);
    const query = cache.query(state, () => nativeFrameBounds(prepared, selection.primary).computed);
    assert(query.cacheHit === (tick === 2), "Completion and later inactive state produced incorrect cache reuse");
    assert(prepared.rawFrames[0][0].join() === (tick === 0 ? "12,24,36" : "10,20,30"),
      "Completed secondary script kept deforming the primary pose");
  }
  assert(applied.join() === "1,0,0", "Script output was not wired through selection and composition");
});
test("native frame selection resolves resource IDs rather than local indices and keeps slot order", () => {
  const model = { frames: [[], [], []], resourceFrameIds: [700, 12, 900] };
  const state = frameSelectionState(900, [[12, 900, 0], [-1, 9999, 0], [9999, 9999, 1], [700, 12, 255]]);
  const before = Array.from(state), result = nativeFrameSelection(model, state);
  assert(result.primary === 2 && result.primaryId === 900, "Primary resource ID was treated as a local index");
  assert(JSON.stringify(result.secondaryFrames) ===
    '[{"slot":0,"reference":1,"target":2,"unrotated":false},{"slot":3,"reference":0,"target":1,"unrotated":true}]',
    "Active pairs were reordered or a nonzero flag was treated as false");
  assert(JSON.stringify(result.skipped) ===
    '[{"slot":1,"reason":"negative"},{"slot":2,"reason":"equal"},{"slot":4,"reason":"negative"}]',
    "Skipped slot evidence was lost");
  const storage = new Uint8Array(0x144), subview = storage.subarray(8, 0x13c);
  subview.set(state);
  assert(JSON.stringify(nativeFrameSelection(model, subview)) === JSON.stringify(result) &&
    state.every((v, i) => v === before[i]), "Selection ignored byte offsets or mutated input");
});
test("native negative and equal secondary IDs skip before imported-resource lookup", () => {
  const model = { frames: [[]], resourceFrameIds: [100] };
  const result = nativeFrameSelection(model, frameSelectionState(100,
    [[-1, 9999], [9999, -2], [9999, 9999], [-0x80000000, -0x80000000], [100, 100]]));
  assert(result.secondaryFrames.length === 0 &&
    result.skipped.map(row => row.reason).join() === "negative,negative,equal,negative,equal",
    "Inactive slots attempted resolution or used the wrong skip precedence");
});
test("missing imports are explicit unknown availability errors, never native missing-resource skips", () => {
  const model = { frames: [[], []], resourceFrameIds: [100, 200] };
  for (const [primary, slots, missing] of [[0, [], 0], [-1, [], -1], [999, [], 999],
    [100, [[999, 200]], 999], [100, [[200, 999]], 999]]) {
    let message = "";
    try { nativeFrameSelection(model, frameSelectionState(primary, slots)); } catch (error) { message = error.message; }
    assert(message.includes(`Native frame ${missing}`) && message.includes("availability is unknown"),
      "Unimported frame was guessed, silently skipped or substituted by index");
  }
});
test("native frame selection rejects ambiguous or incomplete resource inventories", () => {
  for (const ids of [undefined, [], [100], [100, 100], [100, -1], [100, 0x80000000], [100, 1.5], new Array(2)]) {
    let rejected = false;
    try { nativeFrameSelection({ frames: [[], []], resourceFrameIds: ids, frameIds: [100, 200] }, frameSelectionState(100)); }
    catch { rejected = true; }
    assert(rejected, "Invalid inventory was accepted or legacy labels supplied a guessed fallback");
  }
  let rejected = false;
  try { nativeFrameSelection({ frames: [[]], resourceFrameIds: [100] }, new Uint8Array(0xe4)); } catch { rejected = true; }
  assert(rejected, "Truncated BallState was accepted");
});
test("state-selected resource pairs feed native composition and size records without source mutation", () => {
  const source = { ...secondaryModel(), resourceFrameIds: [700, 12, 900] }, before = JSON.stringify(source);
  const selected = nativeFrameSelection(source, frameSelectionState(700, [[12, 900, 9]]));
  const timeline = source.frames.map(() => []);
  timeline[selected.primary] = selected.secondaryFrames;
  const result = prepareBodyModel(source, { sizes: true, moves: true, secondaryFrames: timeline });
  assert(JSON.stringify(result.rawFrames[0]) === "[[12,24,36],[24,20,30],[38,20,30]]" &&
    result.frameRadii[0].join() === "8,7,6" && result.secondaryFrameStats.applied === 1,
    "Resolved native IDs did not reach raw composition and native radii");
  assert(JSON.stringify(source) === before, "Selection/composition mutated the imported inventory");
});
test("composition uses imported resource identity while retaining legacy explicit-pair behavior", () => {
  const source = { ...secondaryModel(), resourceFrameIds: [700, 12, 12] };
  const skipped = prepareBodyModel(source, secondaryOptions);
  assert(skipped.secondaryFrameStats.applied === 0 &&
    JSON.stringify(skipped.rawFrames) === JSON.stringify(source.rawFrames), "Same resource was composed as distinct frame indices");
  source.resourceFrameIds = [700, 12, 900];
  source.frameIds = [0, 1, 1];
  assert(prepareBodyModel(source, secondaryOptions).secondaryFrameStats.applied === 1,
    "Legacy trace labels overrode explicit imported resource identity");
  const malformed = { ...source, resourceFrameIds: [700] };
  let rejected = false;
  try { prepareBodyModel(malformed, secondaryOptions); } catch { rejected = true; }
  assert(rejected, "Composition accepted incomplete resource identities");
});
const nativeLookOutput = { headRotation: [-128, 64, 128],
  eyelids: { leftClosure: 123, rightClosure: -17, leftSlant: 11, rightSlant: -22 },
  gaze: { mode: 1, x: -32767, y: 32767 } };
test("look outputs use exact native head, asymmetric eye and iris field offsets", () => {
  const state = Uint8Array.from({ length: 0x134 }, (_, i) => i & 255);
  const before = new Uint8Array(state), patched = withNativeLookState(state, nativeLookOutput);
  const fields = [[0x54, -128], [0x58, 64], [0x5c, 128], [0x60, 11], [0x64, -22],
    [0x70, -17], [0x74, 123], [0x80, -32767], [0x84, 32767], [0x88, 1]];
  const view = new DataView(patched.buffer), touched = new Set();
  for (const [offset, expected] of fields) {
    assert(view.getInt32(offset, true) === expected, `Incorrect look output at ${offset}`);
    for (let byte = offset; byte < offset + 4; byte++) touched.add(byte);
  }
  for (let byte = 0; byte < state.length; byte++) {
    assert(state[byte] === before[byte], "Look patch mutated the input snapshot");
    if (!touched.has(byte)) assert(patched[byte] === before[byte], `Unrelated byte ${byte} changed`);
  }
  const look = readNativeLookState(patched);
  assert(look.headRotation.join() === "-128,64,128" &&
    Object.keys(nativeLookOutput.eyelids).every(key => look.eyelids[key] === nativeLookOutput.eyelids[key]) &&
    Object.keys(nativeLookOutput.gaze).every(key => look.gaze[key] === nativeLookOutput.gaze[key]), "Decoded field roles differ");
});
test("look snapshot reads respect byte offsets and expose no mutable aliases", () => {
  const storage = new Uint8Array(0x144).fill(0xaa), subview = storage.subarray(8, 0x13c);
  subview.set(withNativeLookState(ballState(), nativeLookOutput));
  const decoded = readNativeLookState(subview), output = withNativeLookState(subview, decoded);
  decoded.headRotation[0] = 0;
  decoded.eyelids.leftClosure = 0;
  decoded.gaze.x = 0;
  assert(readNativeLookState(output).headRotation[0] === -128 &&
    readNativeLookState(subview).eyelids.leftClosure === 123 && storage[7] === 0xaa &&
    storage[0x13c] === 0xaa, "Snapshot or decoded output retained mutable storage");
});
test("look field serialization is lossless signed32 storage rather than renderer clamping", () => {
  for (const value of [-0x80000000, 0x7fffffff]) {
    const look = { headRotation: [value, value, value],
      eyelids: { leftClosure: value, rightClosure: value, leftSlant: value, rightSlant: value },
      gaze: { mode: value, x: value, y: value } };
    const encoded = withNativeLookState(ballState(), look), decoded = readNativeLookState(encoded);
    assert(decoded.headRotation.every(v => v === value) && Object.values(decoded.eyelids).every(v => v === value) &&
      Object.values(decoded.gaze).every(v => v === value), "Native outputs were normalized or clamped");
    assert(withNativeLookState(encoded, decoded).every((v, i) => v === encoded[i]), "Signed storage did not round trip");
    let rejected = false;
    try { irisGazeOffset([0, 0], decoded.gaze); } catch { rejected = true; }
    assert(rejected, "Lossless decoding bypassed the renderer's narrower gaze domain");
  }
});
test("look fields require complete dense outputs, including inactive iris offsets", () => {
  const invalid = [null, {}, { ...nativeLookOutput, headRotation: new Array(3) },
    { ...nativeLookOutput, headRotation: [0, 0] },
    { ...nativeLookOutput, gaze: { mode: 2, x: 0 } },
    { ...nativeLookOutput, eyelids: { ...nativeLookOutput.eyelids, rightSlant: undefined } }];
  for (const value of [0x80000000, -0x80000001, 1.5, NaN, Infinity, "1"]) {
    invalid.push({ ...nativeLookOutput, gaze: { ...nativeLookOutput.gaze, x: value } });
  }
  for (const look of invalid) {
    let rejected = false;
    try { withNativeLookState(ballState(), look); } catch { rejected = true; }
    assert(rejected, "Partial or noninteger look output was accepted");
  }
  for (const state of [null, [], new Uint8Array(0xe4), new Uint8Array(0x135)]) {
    for (const operation of [() => readNativeLookState(state), () => withNativeLookState(state, nativeLookOutput)]) {
      let rejected = false;
      try { operation(); } catch { rejected = true; }
      assert(rejected, "Invalid state packet was accepted by the look bridge");
    }
  }
});
test("eyelid-only output changes drive cache misses and rectangle resizing without cache invalidation", () => {
  const cache = new NativeFrameBoundsCache();
  const previous = withNativeLookState(ballState(), nativeLookOutput);
  cache.query(previous, () => cacheBounds);
  const current = withNativeLookState(previous, { ...nativeLookOutput,
    eyelids: { ...nativeLookOutput.eyelids, leftClosure: 99 } });
  const result = moveNativeDrawRectFromStates(lookDrawRect, { currentState: current, previousState: previous, cache,
    computeBounds: () => cacheBounds });
  assert(result.changed && !result.currentQuery.cacheHit &&
    JSON.stringify(result.drawRect) === '{"left":100,"top":100,"right":164,"bottom":124}',
    "Equal Cartesian geometry bypassed changed eye state or retained stale extents");
  assert(cache.query(previous).cacheHit, "Look update cleared still-valid old cache entries");
});
test("inactive gaze offsets still participate in the native state cache key", () => {
  const a = withNativeLookState(ballState(), { ...nativeLookOutput, gaze: { mode: 2, x: 0, y: 0 } });
  const b = withNativeLookState(a, { ...readNativeLookState(a), gaze: { mode: 2, x: 9, y: -4 } });
  assert(irisGazeOffset([7, 8], readNativeLookState(a).gaze).join() === "0,0" &&
    irisGazeOffset([7, 8], readNativeLookState(b).gaze).join() === "0,0" &&
    !nativeBallStatesEqual(a, b), "Rendered gaze equivalence was substituted for key equality");
  const cache = new NativeFrameBoundsCache();
  cache.query(a, () => cacheBounds);
  assert(!cache.query(b, () => cacheBounds).cacheHit && cache.query(a).cacheHit, "Inactive output bytes were dropped from lookup");
});
test("normal-update eyelid outputs bridge into state keys without applying targets on skipped calls", () => {
  const trace = petEyelidUpdateTrace(neutralEyes, { ...neutralEyes, leftClosure: 100, rightClosure: 100 },
    [{ shellFrame: 7, scriptResults: [0] }, { shellFrame: 7, scriptResults: [0] }, { shellFrame: 8, scriptResults: [0] }],
    { ...petEyeOptions, initialCountdown: 20 });
  const packets = trace.map(update => withNativeLookState(ballState(), { ...nativeLookOutput, eyelids: update.eyes }));
  assert(trace[1].scriptCalls[0].skipped && nativeBallStatesEqual(packets[0], packets[1]) &&
    !nativeBallStatesEqual(packets[1], packets[2]), "Skipped script call advanced stored eye outputs");
  for (let index = 0; index < trace.length; index++) {
    const decoded = readNativeLookState(packets[index]);
    assert(Object.keys(neutralEyes).every(key => decoded.eyelids[key] === trace[index].eyes[key]),
      "Target values replaced the actual post-update eye outputs");
  }
});
test("native state equality compares every key byte and ignores the entire trailing record", () => {
  const state = ballState();
  for (let byte = 0; byte < 0x134; byte++) {
    const other = new Uint8Array(state);
    other[byte] ^= 1;
    assert(nativeBallStatesEqual(state, other) === (byte >= 0xe4), `Incorrect comparison boundary at ${byte}`);
  }
  const storage = new Uint8Array(0x144), subview = storage.subarray(8, 0x13c);
  subview.set(state);
  assert(nativeBallStatesEqual(state, subview), "Byte offset was ignored");
});
test("native bounds cache fills slots 1,2,3,0 and hits do not promote replacement order", () => {
  const cache = new NativeFrameBoundsCache(), states = [0, 1, 2, 3, 4].map(ballState);
  const misses = states.slice(0, 4).map(state => cache.query(state, () => cacheBounds));
  assert(misses.map(result => result.slot).join() === "1,2,3,0" && misses.every(result => !result.cacheHit),
    "Cache did not start empty at native cursor zero");
  for (const [frame, slot] of [[0, 1], [1, 2]]) {
    const hit = cache.query(states[frame]);
    assert(hit.cacheHit && hit.slot === slot, "Resident state missed or moved");
  }
  assert(cache.query(states[4], () => cacheBounds).slot === 1, "Hit advanced the miss cursor");
  assert(cache.query(states[2]).cacheHit, "Unrelated resident was evicted");
  const evicted = cache.query(states[0], () => cacheBounds);
  assert(!evicted.cacheHit && evicted.slot === 2, "Recently hit slot was protected as if this were LRU");
});
test("cache hits restore signed-short bounds into the caller's offset byte view", () => {
  const storage = new Uint8Array(0x144).fill(0xaa), state = storage.subarray(8, 0x13c);
  state.set(ballState());
  const cache = new NativeFrameBoundsCache();
  const wide = { left: 9994, top: -32837, right: 32836, bottom: -9994 };
  const fresh = cache.query(state, () => wide);
  const view = new DataView(state.buffer, state.byteOffset, state.byteLength);
  assert(!fresh.cacheHit && view.getInt32(0x108, true) === -32837, "Miss narrowed the fresh field");
  state[0xe4] = 99;
  state[0x120] = 0;
  const hit = cache.query(state);
  assert(hit.cacheHit && JSON.stringify(hit.bounds) === '{"left":9994,"top":32699,"right":-32700,"bottom":-9994}',
    "Tail bytes affected lookup or cached shorts were not sign-extended");
  for (const [index, field] of ["left", "top", "right", "bottom"].entries()) {
    assert(view.getInt32(0x104 + 4 * index, true) === hit.bounds[field], "Bound field offset/endian differs");
  }
  assert(storage[7] === 0xaa && storage[0x13c] === 0xaa && state[0x103] === 0 &&
    state[0x114] === 0 && state[0xe4] === 99, "Query changed unrelated bytes");
});
test("cache captures the pre-generation key rather than rewritten transform fields", () => {
  const cache = new NativeFrameBoundsCache(), state = ballState(), original = new Uint8Array(state);
  const compute = working => {
    new DataView(working.buffer, working.byteOffset).setInt32(0x4c, 123, true);
    return cacheBounds;
  };
  assert(cache.query(state, compute).slot === 1, "First miss slot differs");
  const second = cache.query(state, compute);
  assert(!second.cacheHit && second.slot === 2, "Mutated state matched a post-generation key");
  assert(cache.query(state).cacheHit && cache.query(original).slot === 1, "Original or rewritten key was lost");
});
test("cache key and rectangle storage do not alias callers or returned samples", () => {
  const cache = new NativeFrameBoundsCache(), state = ballState(), bounds = { ...cacheBounds };
  const fresh = cache.query(state, () => bounds);
  bounds.left = 1000;
  fresh.bounds.top = 1000;
  state[0] = 99;
  const hit = cache.query(ballState());
  assert(hit.cacheHit && JSON.stringify(hit.bounds) === JSON.stringify(cacheBounds), "Cache retained mutable input");
  hit.bounds.right = 999;
  assert(cache.query(ballState()).bounds.right === 16, "Hit exposed cache storage");
});
test("explicit cache invalidation clears all residents without resetting the replacement cursor", () => {
  const cache = new NativeFrameBoundsCache();
  for (const frame of [0, 1, 2]) cache.query(ballState(frame), () => cacheBounds);
  cache.invalidate();
  for (const [frame, slot] of [[0, 0], [1, 1], [2, 2]]) {
    const result = cache.query(ballState(frame), () => cacheBounds);
    assert(!result.cacheHit && result.slot === slot, "Invalidation retained a key or reset the cursor");
  }
});
test("invalid snapshots and failed computations do not create cache entries or consume slots", () => {
  const cache = new NativeFrameBoundsCache();
  for (const state of [null, [], new Uint8Array(0xe4), new Uint8Array(0x135), new Int8Array(0x134)]) {
    let rejected = false;
    try { cache.query(state, () => cacheBounds); } catch { rejected = true; }
    assert(rejected, "Invalid snapshot accepted");
  }
  const failure = Error("Geometry failed");
  const computes = [undefined, () => null, () => ({ ...cacheBounds, right: 0x80000000 }),
    () => Promise.resolve(cacheBounds), () => cache.query(ballState(), () => cacheBounds),
    () => cache.invalidate(), () => { throw failure; }];
  for (const compute of computes) {
    let error;
    try { cache.query(ballState(), compute); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Failed computation silently succeeded");
    if (compute === computes.at(-1)) assert(error === failure, "Computation error was swallowed or replaced");
  }
  const result = cache.query(ballState(), () => cacheBounds);
  assert(!result.cacheHit && result.slot === 1, "Failed computation partially committed the cache");
});
test("state-driven rectangle equality skips glue, cache and transforms even when tail fields differ", () => {
  const current = ballState(), previous = new Uint8Array(current);
  new DataView(current.buffer).setInt32(0xa0, 0, true);
  new DataView(previous.buffer).setInt32(0xa0, 0, true);
  previous[0x104] = 99;
  current[0x50] = previous[0x50] = 7;
  const result = moveNativeDrawRectFromStates(lookDrawRect, { currentState: current, previousState: previous,
    get cache() { throw Error("Skipped cache read"); } });
  assert(!result.changed && result.currentQuery === null && result.previousQuery === null &&
    JSON.stringify(result.drawRect) === JSON.stringify(lookDrawRect), "Equal key performed rectangle work");
  assert(result.currentState !== current && result.previousState !== previous &&
    result.previousState[0x50] === 7 && result.previousState[0x104] === 99, "Equality gate changed state");
});
test("state-driven rectangle queries current then rebased previous and restores transform fields", () => {
  const current = ballState(1), previous = ballState(0), calls = [];
  for (const [state, fields] of [[current, [10, 20, 30, 40]], [previous, [1, 2, 3, 4]]]) {
    const view = new DataView(state.buffer);
    fields.forEach((value, index) => view.setInt32(0x40 + 4 * index, value, true));
  }
  previous[0x50] = 7;
  const before = JSON.stringify([Array.from(current), Array.from(previous)]);
  const result = moveNativeDrawRectFromStates({ left: 100, top: 200, right: 999, bottom: 999 }, {
    currentState: current, previousState: previous, cache: new NativeFrameBoundsCache(),
    computeBounds: state => {
      const view = new DataView(state.buffer);
      calls.push([view.getInt32(0, true), ...[0x40, 0x44, 0x48, 0x4c].map(at => view.getInt32(at, true)), state[0x50]]);
      if (!state[0x50]) view.setInt32(0x4c, 99, true);
      return view.getInt32(0, true) === 1 ? { left: -20, top: 5, right: 70, bottom: 60 } :
        { left: -10, top: -20, right: 50, bottom: 40 };
    },
  });
  assert(JSON.stringify(calls) === "[[1,10,20,30,40,0],[0,10,20,30,99,1]]", "Query order or current transform rebasing differs");
  assert(JSON.stringify(result.drawRect) === '{"left":90,"top":225,"right":180,"bottom":280}', "Cached query bounds were not applied");
  const restored = new DataView(result.previousState.buffer);
  assert([0x40, 0x44, 0x48, 0x4c].map(at => restored.getInt32(at, true)).join() === "1,2,3,4" &&
    result.previousState[0x50] === 0 && restored.getInt32(0x108, true) === -20, "Restoration lost fields or bound side effects");
  assert(new DataView(result.currentState.buffer).getInt32(0x4c, true) === 99 &&
    JSON.stringify([Array.from(current), Array.from(previous)]) === before, "Output mutation leaked into input snapshots");
});
test("state-driven rectangle uses a real miss followed by a prewarmed rebased cache hit", () => {
  const cache = new NativeFrameBoundsCache(), previous = ballState(), current = ballState(1);
  const rebased = new Uint8Array(previous);
  rebased[0x50] = 1;
  cache.query(rebased, () => ({ left: 9994, top: -32837, right: 32836, bottom: -9994 }));
  let calls = 0;
  const result = moveNativeDrawRectFromStates(lookDrawRect, { currentState: current, previousState: previous, cache,
    computeBounds: () => { calls++; return cacheBounds; } });
  assert(calls === 1 && !result.currentQuery.cacheHit && result.previousQuery.cacheHit, "Rebased query missed its resident state");
  assert(JSON.stringify(result.drawRect) === '{"left":-9942,"top":-32607,"right":-9878,"bottom":-32583}',
    "Movement used fresh rather than cache-restored previous minima");
});
test("state-driven head feedback keeps neck gaze stable through a cache-backed round trip", () => {
  const source = lookGeometryModel(), turned = prepareBodyModel(source, { headRotations: [[64, 0, 0]] });
  const models = [source, turned], cache = new NativeFrameBoundsCache();
  const computeBounds = state => nativeFrameBounds(models[new DataView(state.buffer).getInt32(0, true)], 0).computed;
  let previous = ballState(), rect = { left: 100, top: 100, right: 164, bottom: 124 };
  cache.query(previous, computeBounds);
  for (const frame of [1, 0]) {
    const result = moveNativeDrawRectFromStates(rect, { currentState: ballState(frame), previousState: previous, cache, computeBounds });
    rect = result.drawRect;
    previous = result.currentState;
    assert(cache.query(previous).cacheHit, "Post-movement look query lost the current cache entry");
    const look = refreshTrackedLookTargets(previousLook, { eyesOnly: true,
      geometry: nativeLookGeometry(models[frame], 0, rect), context: { reverse: false },
      tracked: { holdPoint: { x: 500, y: 100 } } });
    assert(look.neck.x === 148 && look.targets.iris.x === 35, "Cached state movement introduced head-bound drift");
  }
  assert(JSON.stringify(rect) === '{"left":100,"top":100,"right":164,"bottom":124}', "Round trip accumulated drift");
});
test("state-driven movement rejects malformed active inputs before computing geometry", () => {
  for (const input of [null, {}, { currentState: ballState(1), previousState: ballState(), cache: {} }]) {
    let rejected = false;
    try { moveNativeDrawRectFromStates(lookDrawRect, input); } catch { rejected = true; }
    assert(rejected, "Missing active state/cache input succeeded");
  }
});
test("geometry cache retains Cartesian points without exposing mutable storage", () => {
  const cache = new NativeFrameBoundsCache(), points = [[-32768, 32767, 3], [4, 5, 6]];
  const fresh = cache.queryGeometry(ballState(), () => ({ bounds: cacheBounds, points }));
  points[0][0] = 7;
  fresh.points[1][2] = 8;
  const hit = cache.queryGeometry(ballState());
  assert(hit.cacheHit && hit.slot === 1 && JSON.stringify(hit.points) === "[[-32768,32767,3],[4,5,6]]",
    "Geometry cache retained a mutable point array");
  hit.points[0][1] = 9;
  assert(cache.queryGeometry(ballState()).points[0][1] === 32767 && cache.query(ballState()).cacheHit,
    "Geometry hit exposed storage or could not serve a bounds query");
  cache.query(ballState(1), () => cacheBounds);
  let rejected = false;
  try { cache.queryGeometry(ballState(1), () => { throw Error("Recomputed resident"); }); }
  catch (error) { rejected = error.message.includes("bounds-only"); }
  assert(rejected, "Bounds-only resident invented missing Cartesian points");
});
test("invalid Cartesian computations fail without committing geometry cache slots", () => {
  const cache = new NativeFrameBoundsCache();
  for (const points of [null, [], Array(1), [[1, 2]], [[1, 2, 32768]], [[1.5, 2, 3]], [Array(3)]]) {
    let rejected = false;
    try { cache.queryGeometry(ballState(), () => ({ bounds: cacheBounds, points })); } catch { rejected = true; }
    assert(rejected, "Invalid Cartesian points accepted");
  }
  for (const compute of [() => Promise.resolve({ bounds: cacheBounds, points: [[0, 0, 0]] }),
    () => cache.queryGeometry(ballState(), () => ({ bounds: cacheBounds, points: [[0, 0, 0]] }))]) {
    let rejected = false;
    try { cache.queryGeometry(ballState(), compute); } catch { rejected = true; }
    assert(rejected, "Asynchronous or nested geometry computation accepted");
  }
  assert(cache.queryGeometry(ballState(), () => ({ bounds: cacheBounds, points: [[0, 0, 0]] })).slot === 1,
    "Failed geometry computation consumed a replacement slot");
});
test("glued movement preserves the screen anchor and queries previous then current twice", () => {
  const current = ballState(1), previous = ballState(), calls = [];
  current[0x40] = 8;
  previous[0x40] = 9;
  previous[0x50] = 7;
  const before = JSON.stringify([Array.from(current), Array.from(previous)]);
  const result = moveNativeGluedDrawRectFromStates({ left: 100, top: 200, right: 999, bottom: 999 }, {
    currentState: current, previousState: previous, glueBall: 0, cache: new NativeFrameBoundsCache(),
    computeGeometry: state => {
      calls.push([state[0], state[0x40], state[0x50]]);
      return state[0] === 0 ? { bounds: { left: -10, top: -20, right: 40, bottom: 50 }, points: [[10, 20, 30]] } :
        { bounds: { left: -30, top: -10, right: 70, bottom: 80 }, points: [[25, -5, 10]] };
    },
  });
  assert(JSON.stringify(calls) === "[[0,9,7],[1,8,0]]" && !result.previousQuery.cacheHit &&
    !result.currentBoundsQuery.cacheHit && result.currentQuery.cacheHit, "Native query order or transforms differ");
  assert(JSON.stringify(result.drawRect) === '{"left":65,"top":235,"right":165,"bottom":325}',
    "Glue anchor or current dimensions differ");
  assert(result.previousState[0x50] === 7 && result.previousState[0x40] === 9 &&
    JSON.stringify([Array.from(current), Array.from(previous)]) === before, "Glued movement rebased or mutated input states");
});
test("glued movement retains full-width first-current dimensions despite the repeated short-bound hit", () => {
  const result = moveNativeGluedDrawRectFromStates({ left: 100, top: 200, right: 0, bottom: 0 }, {
    currentState: ballState(1), previousState: ballState(), glueBall: 0, cache: new NativeFrameBoundsCache(),
    computeGeometry: state => state[0] === 0 ?
      { bounds: { left: 0, top: 0, right: 10, bottom: 10 }, points: [[1, 2, 3]] } :
      { bounds: { left: -32837, top: -20, right: 32836, bottom: 40 }, points: [[2, 3, 4]] },
  });
  assert(JSON.stringify(result.drawRect) === '{"left":32798,"top":179,"right":98471,"bottom":239}',
    "Glue used wide origins or narrowed the saved dimensions");
  assert(result.currentBoundsQuery.bounds.left === -32837 && result.currentQuery.bounds.left === 32699 &&
    new DataView(result.currentState.buffer).getInt32(0x104, true) === 32699, "Repeated query did not restore cached shorts");
});
test("glued movement re-queries rewritten current keys but sizes from the earlier bounds", () => {
  const calls = [];
  const result = moveNativeGluedDrawRectFromStates({ left: 100, top: 200, right: 0, bottom: 0 }, {
    currentState: ballState(1), previousState: ballState(), glueBall: 0, cache: new NativeFrameBoundsCache(),
    computeGeometry: state => {
      calls.push([state[0], state[0x4c]]);
      if (state[0] === 0) return { bounds: { left: 0, top: 0, right: 10, bottom: 10 }, points: [[0, 0, 0]] };
      if (state[0x4c] === 0) {
        state[0x4c] = 1;
        return { bounds: { left: 0, top: 0, right: 10, bottom: 10 }, points: [[90, 90, 90]] };
      }
      return { bounds: { left: 5, top: 7, right: 25, bottom: 37 }, points: [[20, 40, 60]] };
    },
  });
  assert(JSON.stringify(calls) === "[[0,0],[1,0],[1,1]]" && !result.currentQuery.cacheHit,
    "Repeated native query was collapsed into the earlier result");
  assert(JSON.stringify(result.drawRect) === '{"left":85,"top":167,"right":95,"bottom":177}',
    "Glue used earlier Cartesian points or later dimensions");
});
test("glued depth offset uses either nonzero tail flag and wraps signed32 without changing callers", () => {
  for (const [oldFlag, newFlag] of [[0, 0], [1, 0], [0, 2], [255, 255]]) {
    const current = ballState(1), previous = ballState();
    current[0xe8] = newFlag;
    previous[0xe8] = oldFlag;
    new DataView(current.buffer).setInt32(0x100, 0x7fffffff, true);
    const result = moveNativeGluedDrawRectFromStates(lookDrawRect, {
      currentState: current, previousState: previous, glueBall: 0, cache: new NativeFrameBoundsCache(),
      computeGeometry: state => ({ bounds: cacheBounds, points: [[0, 0, state[0] === 0 ? 32767 : -32768]] }),
    });
    assert(new DataView(result.currentState.buffer).getInt32(0x100, true) ===
      (oldFlag || newFlag ? -2147418114 : 2147483647), "Depth gate, subtraction direction or signed wrapping differs");
    assert(new DataView(current.buffer).getInt32(0x100, true) === 2147483647 &&
      new DataView(result.previousState.buffer).getInt32(0x100, true) === 0, "Depth update mutated the wrong snapshot");
  }
});
test("glued equality ignores tail flags and skips selector and geometry inputs", () => {
  const current = ballState(), previous = ballState();
  current[0xe8] = 1;
  previous[0x100] = 99;
  const result = moveNativeGluedDrawRectFromStates(lookDrawRect, { currentState: current, previousState: previous,
    get glueBall() { throw Error("Read skipped selector"); }, get cache() { throw Error("Read skipped cache"); } });
  assert(!result.changed && result.currentQuery === null && result.currentBoundsQuery === null &&
    result.previousQuery === null && result.currentState[0x100] === 0 &&
    JSON.stringify(result.drawRect) === JSON.stringify(lookDrawRect), "Equality gate performed glue or depth work");
});
test("glued depth reads the previous cache slot after replacement while XY retains its original anchor", () => {
  for (const rewrite of [false, true]) {
    const cache = new NativeFrameBoundsCache(), current = ballState(1), previous = ballState();
    current[0xe8] = 1;
    new DataView(current.buffer).setInt32(0x100, 100, true);
    const computeGeometry = state => {
      if (state[0] !== 1) return { bounds: cacheBounds, points: [[7, 8, 99]] };
      const first = state[0x4c] === 0;
      if (rewrite) state[0x4c] = 1;
      return { bounds: cacheBounds, points: [first ? [20, 30, 40] : [50, 60, 10]] };
    };
    for (const frame of [0, 10, 11, 12]) cache.queryGeometry(ballState(frame), computeGeometry);
    const result = moveNativeGluedDrawRectFromStates(lookDrawRect, {
      currentState: current, previousState: previous, glueBall: 0, cache, computeGeometry,
    });
    assert(result.previousQuery.cacheHit && result.previousQuery.slot === result.currentBoundsQuery.slot &&
      result.currentQuery.cacheHit === !rewrite, "Fixture did not replace the previous geometry resident");
    assert(new DataView(result.currentState.buffer).getInt32(0x100, true) === (rewrite ? 130 : 100),
      "Depth used a frozen previous point rather than the replaced cache slot");
    assert(result.drawRect.left === lookDrawRect.left + 7 - (rewrite ? 50 : 20) &&
      result.drawRect.top === lookDrawRect.top + 8 - (rewrite ? 60 : 30), "XY anchor was read after replacement");
    const point = cache.pointAt(result.previousQuery.slot, 0);
    point[2] = 999;
    assert(cache.pointAt(result.previousQuery.slot, 0)[2] === 40, "Live slot reader exposed mutable storage");
  }
});
test("native live cache point reads reject absent invalid and invalidated residents", () => {
  const cache = new NativeFrameBoundsCache();
  cache.query(ballState(), () => cacheBounds);
  for (const [slot, ball] of [[0, 0], [1, 0], [-1, 0], [4, 0], [0.5, 0]]) {
    let rejected = false;
    try { cache.pointAt(slot, ball); } catch { rejected = true; }
    assert(rejected, "Missing Cartesian resident was accepted");
  }
  const query = cache.queryGeometry(ballState(1), () => ({ bounds: cacheBounds, points: [[1, 2, 3]] }));
  for (const ball of [-1, 0.5, 1]) {
    let rejected = false;
    try { cache.pointAt(query.slot, ball); } catch { rejected = true; }
    assert(rejected, "Invalid live point index was accepted");
  }
  cache.invalidate();
  let rejected = false;
  try { cache.pointAt(query.slot, 0); } catch { rejected = true; }
  assert(rejected, "Invalidation left live Cartesian data readable");
});
test("glued rectangle coordinates wrap at signed32 edges", () => {
  const result = moveNativeGluedDrawRectFromStates({ left: 2147483647, top: -2147483648, right: 0, bottom: 0 }, {
    currentState: ballState(1), previousState: ballState(), glueBall: 0, cache: new NativeFrameBoundsCache(),
    computeGeometry: state => ({ bounds: { left: 0, top: 0, right: 20, bottom: 20 },
      points: [state[0] === 0 ? [32767, -32768, 0] : [-32768, 32767, 0]] }),
  });
  assert(JSON.stringify(result.drawRect) === '{"left":-2147418114,"top":2147418113,"right":-2147418094,"bottom":2147418133}',
    "Native signed rectangle arithmetic differs");
});
test("state movement dispatches its nonnegative glue selector using the same geometry cache", () => {
  const cache = new NativeFrameBoundsCache(), current = ballState(1), previous = ballState();
  new DataView(current.buffer).setInt32(0xa0, 1, true);
  const computeGeometry = state => ({ bounds: cacheBounds, points: [[999, 999, 999], [state[0] * 10, 0, 0]] });
  cache.queryGeometry(previous, computeGeometry);
  const result = moveNativeDrawRectFromStates(lookDrawRect, { currentState: current, previousState: previous, cache, computeGeometry });
  assert(result.previousQuery.cacheHit && result.currentQuery.cacheHit &&
    result.drawRect.left === lookDrawRect.left - 10, "State glue selector or shared cache was bypassed");
});
test("normal movement can populate full geometry residents for subsequent glued movement", () => {
  const cache = new NativeFrameBoundsCache();
  const computeGeometry = state => ({ bounds: cacheBounds, points: [[state[0] * 10, 0, 0]] });
  const normal = moveNativeDrawRectFromStates(lookDrawRect, {
    currentState: ballState(1), previousState: ballState(), cache, computeGeometry,
  });
  const glued = moveNativeGluedDrawRectFromStates(normal.drawRect, {
    currentState: ballState(2), previousState: normal.currentState, glueBall: 0, cache, computeGeometry,
  });
  assert(glued.previousQuery.cacheHit && glued.drawRect.left === normal.drawRect.left - 10,
    "Normal movement left a bounds-only resident or glue used a separate cache");
});
test("native head geometry conserves the glued neck anchor across a cache-backed round trip", () => {
  const source = lookGeometryModel(), models = [source, prepareBodyModel(source, { headRotations: [[64, 0, 0]] })];
  const cache = new NativeFrameBoundsCache(), glueBall = source.headRotation.pivot;
  const computeGeometry = state => {
    const model = models[state[0]];
    return { bounds: nativeFrameBounds(model, 0).computed, points: model.frames[0] };
  };
  let previous = ballState(), rect = { left: 100, top: 100, right: 164, bottom: 124 };
  const origin = nativeFrameBounds(source, 0).cached, point = source.frames[0][glueBall];
  const anchor = [rect.left + point[0] - origin.left, rect.top + point[1] - origin.top];
  for (const frame of [1, 0]) {
    const moved = moveNativeGluedDrawRectFromStates(rect, {
      currentState: ballState(frame), previousState: previous, glueBall, cache, computeGeometry,
    });
    rect = moved.drawRect;
    previous = moved.currentState;
    const bounds = moved.currentQuery.bounds, nextPoint = moved.currentQuery.points[glueBall];
    assert(rect.left + nextPoint[0] - bounds.left === anchor[0] &&
      rect.top + nextPoint[1] - bounds.top === anchor[1], "Prepared head geometry displaced the glued anchor");
  }
  assert(JSON.stringify(rect) === '{"left":100,"top":100,"right":164,"bottom":124}', "Glued round trip drifted");
});
test("glued movement rejects missing selectors geometry and out-of-range points explicitly", () => {
  const valid = { currentState: ballState(1), previousState: ballState(), glueBall: 0,
    computeGeometry: () => ({ bounds: cacheBounds, points: [[0, 0, 0]] }) };
  for (const patch of [{ glueBall: -1 }, { glueBall: 0.5 }, { glueBall: 2147483648 }, { glueBall: 1 },
    { computeGeometry: undefined }, { computeBounds: () => cacheBounds }, { computeGeometry: state => ({
      bounds: cacheBounds, points: state[0] === 0 ? [[0, 0, 0], [1, 1, 1]] : [[0, 0, 0]],
    }), glueBall: 1 }]) {
    let rejected = false;
    try { moveNativeGluedDrawRectFromStates(lookDrawRect, { ...valid, cache: new NativeFrameBoundsCache(), ...patch }); }
    catch { rejected = true; }
    assert(rejected, "Invalid glue inputs silently succeeded");
  }
});
test("native frame bounds include padded maxima and keep computed/cache snapshots independent", () => {
  const source = lookGeometryModel(), before = JSON.stringify(source);
  const bounds = nativeFrameBounds(source, 0);
  assert(JSON.stringify(bounds.computed) === '{"left":-48,"top":-8,"right":16,"bottom":16}' &&
    JSON.stringify(bounds.cached) === JSON.stringify(bounds.computed), "Native padded bounds differ");
  bounds.computed.left = 99;
  assert(bounds.cached.left === -48 && JSON.stringify(source) === before, "Bounds share input or cache storage");
  source.balls[2].visible = false;
  assert(nativeFrameBounds(source, 0).computed.right === 7, "Omitted ball enlarged the maximum");
  source.frameRadii[0][2] = 0;
  source.balls[2].visible = true;
  assert(nativeFrameBounds(source, 0).computed.right === 15, "Visible zero-radius ball was skipped by maxima");
});
test("native shade inputs use unpadded Cartesian Z extents and explicit reference metadata", () => {
  const source=lookGeometryModel();
  source.shading={referenceBalls:[0,1]};
  source.frames[0]=[[0,0,-10],[-40,0,10],[10,10,40]];
  const before=JSON.stringify(source), bounds=nativeFrameBounds(source,0), frame=nativeShadeFrame(source,0,0);
  assert(JSON.stringify(bounds.depth)==='{"near":-12,"far":41,"span":53}',"Depth bounds included XY padding or omitted radii");
  assert(frame.depths.join()==="-10,10,40" && frame.depthScale===53 && frame.contrast===0 &&
    frame.referenceBalls.join()==="0,1" && frame.addedActivity.length===0,"Native shading frame fields differ");
  const state=stepNativeShadeState(createNativeShadeState(),frame);
  assert(state.shades.slice(0,3).join()==="-2,2,6","Prepared Cartesian inputs did not reach native shading");
  frame.depths[0]=100;frame.referenceBalls[0]=-1;bounds.depth.near=100;
  assert(JSON.stringify(source)===before,"Shade inputs alias the prepared model");
  source.balls[2].visible=false;
  const omitted=nativeShadeFrame(source,0,0);
  assert(omitted.depthScale===25 && omitted.depths.length===3,"Omission changed indices or contributed to depth bounds");
  assert(stepNativeShadeState(createNativeShadeState(),omitted).shades[2]===6,"An omitted base ball was incorrectly excluded from shade updates");
});
test("native depth span retains wide extrema and seeds while zero spans preserve prior shading", () => {
  const source=lookGeometryModel();source.shading={referenceBalls:[0,1]};
  source.frames[0]=[[0,0,-32768],[0,0,32767],[0,0,0]];source.frameRadii[0]=[64,64,0];
  assert(nativeShadeFrame(source,0,0).depthScale===65663,"Depth span wrapped through the short frame header");
  source.frames[0]=[[0,0,32767],[0,0,32767],[0,0,32767]];source.frameRadii[0]=[64,64,64];
  assert(JSON.stringify(nativeFrameBounds(source,0).depth)==='{"near":9999,"far":32831,"span":22832}',
    "Depth extrema lost the native 9999 seed");
  const state=stepNativeShadeState(createNativeShadeState(),shadeFrame([0,0,11]));
  source.frames[0]=[[0,0,0],[0,0,0],[0,0,0]];source.frameRadii[0]=[0,0,0];
  const frame=nativeShadeFrame(source,0,0);
  assert(frame.depthScale===0 && JSON.stringify(stepNativeShadeState(state,frame))===JSON.stringify(state),
    "Zero depth span inherited the XY margin or reset existing shade state");
});
test("native shade inputs use group activity rather than added-ball size or omission", () => {
  const source=lookGeometryModel();source.shading={referenceBalls:[0,1]};
  const additions=[{...source.balls[0],parent:0,addGroup:0,sizeValue:0},
    {...source.balls[0],parent:0,addGroup:1,sizeValue:100,visible:false}];
  source.balls.push(...additions);source.attachments.balls=additions;source.attachmentMode="raw-parent-offsets";
  source.frames[0].push([0,0,30],[0x5000,0x5000,0x5000]);
  source.frameRadii[0].push(0,64);source.frameRotations[0].push([0,0,0],[0,0,0]);
  const frame=nativeShadeFrame(source,0,0);
  assert(frame.addedActivity.join()==="1,0" && frame.depthScale===33,"Zero-size active or positive-size inactive group was misclassified");
  const state=stepNativeShadeState(createNativeShadeState(),frame);
  assert(state.shades[3]===6 && state.shades[4]===0 && state.depthOffsets[4]===9999,
    "Added activity was replaced with radius, own size or sentinel depth");
  source.balls[3].visible=false;
  const hidden=nativeShadeFrame(source,0,0);
  assert(hidden.depthScale===6 && hidden.addedActivity[0]===1,"Omission changed activity rather than only bounds inclusion");
});
test("native shade inputs reject missing runtime contrast, invalid references and unapplied geometry", () => {
  const source=lookGeometryModel();source.shading={referenceBalls:[0,1]};
  for(const contrast of [undefined,null,.5,NaN,2147483648]) {
    let rejected=false;try { nativeShadeFrame(source,0,contrast); } catch { rejected=true; }
    assert(rejected,"Invalid or missing explicit contrast was defaulted");
  }
  for(const patch of [{shading:undefined},{shading:{referenceBalls:[0,3]}},{shading:{referenceBalls:[0,]}},
    {shading:{referenceBalls:new Array(2)}},{motionFrames:[]},{frameGlueBalls:[]},{attachments:{balls:[{}],lines:[]}}]) {
    let rejected=false;try { nativeShadeFrame({...source,...patch},0,0); } catch { rejected=true; }
    assert(rejected,"Unresolved shade inputs or geometry were accepted");
  }
});
test("native bounds distinguish fresh 32-bit fields from signed-short cache restoration", () => {
  const source = lookGeometryModel();
  source.frames[0] = Array.from({ length: 3 }, () => [32767, -32768, 0]);
  source.frameRadii[0] = [64, 64, 64];
  const bounds = nativeFrameBounds(source, 0);
  assert(JSON.stringify(bounds.computed) === '{"left":9994,"top":-32837,"right":32836,"bottom":-9994}',
    "Native extrema seeds or full-width field storage differ");
  assert(JSON.stringify(bounds.cached) === '{"left":9994,"top":32699,"right":-32700,"bottom":-9994}',
    "Cached bounds did not sign-extend all four header shorts");
  const zero = { left: 0, top: 0, right: 0, bottom: 0 };
  for (const currentBounds of [bounds.computed, bounds.cached]) {
    const result = moveNativeDrawRect(zero, { changed: true, glueBall: -1,
      currentBounds, previousBoundsAtCurrentTransform: zero });
    assert(JSON.stringify(result) === JSON.stringify(currentBounds), "Movement silently chose a different cache representation");
  }
  const geometry = nativeLookGeometry(source, 0, zero);
  assert(geometry.frameOrigin.x === bounds.cached.left && geometry.frameOrigin.y === bounds.cached.top,
    "Look geometry used the wider BallState fields instead of header shorts");
});
test("native rectangle movement uses rebased minima then replaces the width and height", () => {
  const rect = Object.freeze({ left: 100, top: 200, right: 999, bottom: 999 });
  const previous = Object.freeze({ left: -10, top: -20, right: 50, bottom: 40 });
  const current = Object.freeze({ left: -20, top: 5, right: 70, bottom: 60 });
  const result = moveNativeDrawRect(rect, { changed: true, glueBall: -1,
    currentBounds: current, previousBoundsAtCurrentTransform: previous,
    previousBounds: { left: -100, top: -100, right: 1, bottom: 1 } });
  assert(JSON.stringify(result) === '{"left":90,"top":225,"right":180,"bottom":280}',
    "Used stale prior bounds, reversed origin delta, or retained the old rectangle size");
  assert(rect.right === 999 && previous.left === -10 && current.left === -20, "Movement mutated its snapshots");
});
test("unchanged native state skips glue and geometry while equal bounds alone do not skip resizing", () => {
  const input = { changed: false,
    get glueBall() { throw Error("Skipped glue was read"); },
    get currentBounds() { throw Error("Skipped geometry was read"); } };
  const retained = moveNativeDrawRect(lookDrawRect, input);
  assert(retained !== lookDrawRect && JSON.stringify(retained) === JSON.stringify(lookDrawRect), "No-op did not return an independent rectangle");
  assert(moveNativeDrawRect(lookDrawRect, { changed: false, glueBall: 0 }).right === 165, "Glue gate ran before equality gate");
  const bounds = nativeFrameBounds(lookGeometryModel(), 0).computed;
  const resized = moveNativeDrawRect(lookDrawRect, { changed: true, glueBall: -1,
    currentBounds: bounds, previousBoundsAtCurrentTransform: bounds });
  assert(resized.left === 100 && resized.top === 100 && resized.right === 164 && resized.bottom === 124,
    "Geometry equality was substituted for native BallState equality");
});
test("native draw-rectangle feedback cancels head-bound drift in the next neck/iris lookup", () => {
  const source = lookGeometryModel(), turned = prepareBodyModel(source, { headRotations: [[64, 0, 0]] });
  const firstBounds = nativeFrameBounds(source, 0).computed, nextBounds = nativeFrameBounds(turned, 0).computed;
  const firstRect = { left: 100, top: 100, right: 164, bottom: 124 };
  const nextRect = moveNativeDrawRect(firstRect, { changed: true, glueBall: -1,
    currentBounds: nextBounds, previousBoundsAtCurrentTransform: firstBounds });
  assert(JSON.stringify(nextRect) === '{"left":140,"top":100,"right":164,"bottom":124}', "Head bounds did not move/resize the rectangle");
  const snapshots = [[source, firstRect], [turned, firstRect], [turned, nextRect]];
  const looks = snapshots.map(([model, rect]) => refreshTrackedLookTargets(previousLook, {
    tracked: { holdPoint: { x: 500, y: 100 } }, eyesOnly: true,
    geometry: nativeLookGeometry(model, 0, rect), context: { reverse: false },
  }));
  assert(looks.map(look => look.targets.iris.x).join() === "35,39,35" &&
    looks.map(look => look.neck.x).join() === "148,108,148", "Next look used a stale draw origin");
  const returned = moveNativeDrawRect(nextRect, { changed: true, glueBall: -1,
    currentBounds: firstBounds, previousBoundsAtCurrentTransform: nextBounds });
  assert(JSON.stringify(returned) === JSON.stringify(firstRect), "Head-only round trip accumulated origin drift");
});
test("native rectangle size feedback can change facing while preserving the neck screen point", () => {
  const source = lookGeometryModel(), enlarged = { ...source, frameRadii: [[20, 3, 1]] };
  const rect = { left: 100, top: 100, right: 164, bottom: 124 };
  const updated = moveNativeDrawRect(rect, { changed: true, glueBall: -1,
    currentBounds: nativeFrameBounds(enlarged, 0).computed,
    previousBoundsAtCurrentTransform: nativeFrameBounds(source, 0).computed });
  const samples = [[source, rect], [enlarged, updated]].map(([model, drawRect]) =>
    refreshTrackedLookTargets(previousLook, { eyesOnly: false,
      tracked: { holdPoint: { x: 76, y: 100 }, drawBottom: 130 },
      geometry: nativeLookGeometry(model, 0, drawRect), context: trackedLookInput.context }));
  assert(updated.bottom === 133 && samples[0].facing === 1 && samples[1].facing === -1,
    "Updated draw bottom did not feed the next strict depth comparison");
  assert(JSON.stringify(samples[0].neck) === JSON.stringify(samples[1].neck) &&
    samples[0].targets.head.yaw === -83 && samples[1].targets.head.yaw === 11, "Facing feedback used a shifted neck");
});
test("native rectangle differences, translation and extents wrap as signed 32-bit arithmetic", () => {
  const current = { left: -0x80000000, top: 0x7fffffff, right: -2147483640, bottom: -2147483640 };
  const previous = { left: 0x7fffffff, top: -0x80000000, right: 0, bottom: 0 };
  const rect = { left: 0x7fffffff, top: -0x80000000, right: 0, bottom: 0 };
  const moved = moveNativeDrawRect(rect, { changed: true, glueBall: -2,
    currentBounds: current, previousBoundsAtCurrentTransform: previous });
  assert(JSON.stringify(moved) === JSON.stringify(current), "Native integer wrap was replaced with unbounded or normalized rectangles");
});
test("native rectangle movement rejects unsupported glue and missing rebased/cache samples", () => {
  const bounds = nativeFrameBounds(lookGeometryModel(), 0).computed;
  const input = { changed: true, glueBall: -1, currentBounds: bounds, previousBoundsAtCurrentTransform: bounds };
  const calls = [
    ...[null, {}, { ...lookDrawRect, right: 0x80000000 }].map(rect => () => moveNativeDrawRect(rect, input)),
    ...[null, {}, { ...input, changed: 1 }, { ...input, glueBall: null }, { ...input, glueBall: 0 },
      { ...input, glueBall: 67 }, { ...input, glueBall: -0x80000001 }, { ...input, currentBounds: null },
      { ...input, currentBounds: nativeFrameBounds(lookGeometryModel(), 0) },
      { ...input, previousBoundsAtCurrentTransform: undefined, previousBounds: bounds },
      { ...input, previousBoundsAtCurrentTransform: { ...bounds, left: NaN } }]
      .map(sample => () => moveNativeDrawRect(lookDrawRect, sample)),
  ];
  for (const call of calls) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Unsupported native movement returned guessed geometry");
  }
});
test("prepared look geometry derives padded native frame origin before screen translation", () => {
  const source = lookGeometryModel(), before = JSON.stringify(source);
  const geometry = nativeLookGeometry(source, 0, lookDrawRect);
  assert(JSON.stringify(geometry) === '{"neckBall":{"x":0,"y":0},"frameOrigin":{"x":-48,"y":-8},' +
    '"drawOrigin":{"x":100,"y":100},"drawBottom":120}', "Native minimum/radius/margin or draw snapshot differs");
  const result = refreshTrackedLookTargets(previousLook, { tracked: { holdPoint: { x: 500, y: 100 } },
    eyesOnly: true, geometry, context: { reverse: false } });
  assert(result.neck.x === 148 && result.neck.y === 108 && result.targets.iris.x === 35,
    "Prepared geometry did not reach the tracked target converter");
  geometry.neckBall.x = 99; geometry.frameOrigin.x = 99; geometry.drawOrigin.x = 99;
  assert(JSON.stringify(source) === before && lookDrawRect.left === 100, "Geometry snapshot aliases its inputs");
});
test("pre-easing look geometry cannot be replaced by the final head pose with the same draw rectangle", () => {
  const source = lookGeometryModel();
  const turned = prepareBodyModel(source, { headRotations: [[64, 0, 0]] });
  assert(turned.frames[0][0].join() === source.frames[0][0].join(), "Neck pivot moved during head rotation");
  const before = nativeLookGeometry(source, 0, lookDrawRect), after = nativeLookGeometry(turned, 0, lookDrawRect);
  assert(before.frameOrigin.x === -48 && after.frameOrigin.x === -8, "Head turn did not change the whole-frame origin");
  const xs = [before, after].map(geometry => refreshTrackedLookTargets(previousLook, {
    tracked: { holdPoint: { x: 500, y: 100 } }, eyesOnly: true, geometry, context: { reverse: false },
  }).targets.iris.x);
  assert(xs.join() === "35,39", "Final-pose substitution did not expose the changed look target");
});
test("native look bounds include visible zero-radius balls but exclude omissions", () => {
  const source = lookGeometryModel();
  source.frameRadii[0][1] = 0;
  assert(nativeLookGeometry(source, 0, lookDrawRect).frameOrigin.x === -45, "Zero radius was treated as an omission");
  source.balls[1].visible = false;
  assert(nativeLookGeometry(source, 0, lookDrawRect).frameOrigin.x === -7, "Omitted ball enlarged native bounds");
  source.balls[0].visible = false;
  assert(nativeLookGeometry(source, 0, lookDrawRect).neckBall.x === 0, "Hidden neck lost its coordinate");
});
test("native look bounds retain whisker tips and active added balls, not inactive sentinel geometry", () => {
  const source = lookGeometryModel();
  source.attachments.balls = [
    { ...attachmentBall, offset: [-80, 0, 0], whiskerTip: true },
    { ...attachmentBall, visible: false, addGroup: 1 },
  ];
  source.attachments.whiskers = [{ start: 0, end: 3 }];
  delete source.frameRadii;
  const prepared = prepareBodyModel(source, { attachments: true });
  prepared.frameRadii = [[2, 3, 1, 0, 64]];
  assert(nativeLookGeometry(prepared, 0, lookDrawRect).frameOrigin.x === -85, "Added whisker tip was excluded from bounds");
  prepared.frames[0][4] = [-32768, -32768, 0];
  assert(nativeLookGeometry(prepared, 0, lookDrawRect).frameOrigin.x === -85, "Inactive group leaked into frame origin");
  prepared.balls[4].visible = true;
  let rejected = false;
  try { nativeLookGeometry(prepared, 0, lookDrawRect); } catch { rejected = true; }
  assert(rejected, "Unreconstructed active nonzero group was silently omitted");
});
test("native look origin retains the 9999 seed and signed-short header wrap", () => {
  const source = lookGeometryModel();
  source.frames[0] = [[30000, -32768, 0], [30000, -32768, 0], [30000, -32768, 0]];
  source.frameRadii[0] = [64, 64, 64];
  const geometry = nativeLookGeometry(source, 0, lookDrawRect);
  assert(geometry.frameOrigin.x === 9994 && geometry.frameOrigin.y === 32699,
    "Native bounds seed or signed-short storage was replaced by unbounded preview bounds");
});
test("native look geometry samples frame-specific radii without advancing or retaining mutable state", () => {
  const source = lookGeometryModel();
  source.frames.push(source.frames[0].map(point => [...point]));
  source.frameRotations.push(source.frameRotations[0].map(rotation => [...rotation]));
  source.frameRadii.push([2, 13, 1]);
  const first = nativeLookGeometry(source, 0, lookDrawRect);
  assert(nativeLookGeometry(source, 1, lookDrawRect).frameOrigin.x === -58, "Second frame used static ball radius");
  assert(JSON.stringify(nativeLookGeometry(source, 0, lookDrawRect)) === JSON.stringify(first),
    "Scrubbing changed the geometry sample");
});
test("native look geometry rejects incomplete or unapplied geometry rather than using preview bounds", () => {
  const source = lookGeometryModel();
  const invalid = [
    { ...source, frameRadii: undefined }, { ...source, headRotation: { pivot: 3 } },
    { ...source, frames: [[[.5, 0, 0], [-40, 0, 0], [10, 10, 0]]] },
    { ...source, frames: [new Array(3)] }, { ...source, frameRadii: [new Array(3)] },
    { ...source, frameRadii: [[2, 65, 1]] },
    { ...source, balls: source.balls.map(ball => ({ ...ball, visible: false })) },
    { ...source, balls: source.balls.map(ball => ({ ...ball, visible: 1 })) },
    { ...source, attachments: { balls: [attachmentBall], lines: [] } },
    { ...source, motionFrames: [{ yaw: 64, step: 0 }] },
    { ...source, frameGlueBalls: [null] },
  ];
  const calls = invalid.map(model => () => nativeLookGeometry(model, 0, lookDrawRect));
  calls.push(...[-1, .5, 1].map(frame => () => nativeLookGeometry(source, frame, lookDrawRect)),
    ...[null, {}, { ...lookDrawRect, left: 0x80000000 }].map(rect => () => nativeLookGeometry(source, 0, rect)));
  for (const call of calls) {
    let rejected = false;
    try { call(); } catch { rejected = true; }
    assert(rejected, "Unsupported geometry produced a guessed tracking snapshot");
  }
});
test("body head geometry rotates head members about neck while coat basis uses the origin", () => {
  const source = { ...baseBody, baseBallCount: 3,
    balls: Array.from({ length: 3 }, () => ({ ...baseBody.balls[0] })),
    frames: [[[10, 20, 30], [20, 20, 30], [30, 40, 50]]],
    frameRotations: [[[0, 0, 0], [0, 0, 0], [0, 0, 0]]],
    headRotation: { pivot: 0, balls: [0, 1] }, attachments: { balls: [], lines: [] } };
  const before = JSON.stringify(source);
  const prepared = prepareBodyModel(source, { headRotations: [[64, 0, 0]] });
  assert(prepared.frames[0][0].join() === "10,20,30", "Neck pivot moved");
  assert(prepared.frames[0][1].join() === "10,20,20", "Head did not turn around neck");
  assert(prepared.frames[0][2].join() === "30,40,50", "Body moved with the head");
  const preview = new BaseTexturePreview(prepared, new Map([["0:65", textureFixture]]));
  assert(preview.traces.get(1).trace[0].deltaX === 64, "Head coat basis did not turn");
  assert(preview.traces.get(2).trace[0].deltaX === 0, "Body coat basis turned");
  assert(prepared.frameRotations[0][1].join() === "0,0,0", "Raw rotation bytes overwritten");
  assert(JSON.stringify(source) === before, "Head rotation mutated source model");
  const neutral = prepareBodyModel(source, { headRotations: [[0, 0, 0]] });
  assert(JSON.stringify(neutral.frames) === JSON.stringify(source.frames), "Neutral head moved points");
});
test("script look targets reach native head geometry through easing and BallState outputs without snapping", () => {
  const state = scriptLookState();
  for (const channel of Object.values(state.channels)) { channel.velocity = 0; channel.aimEnabled = true; }
  state.channels.headYaw.value = state.channels.headPitch.value = 0;
  const next = applyScriptLookCommand(state, "lookAtUser0", { bodyYaw: -64 });
  const yaw = advanceAim(next.channels.headYaw), pitch = advanceAim(next.channels.headPitch);
  const irisX = advanceAim(next.channels.irisX), irisY = advanceAim(next.channels.irisY);
  const output = readNativeLookState(withNativeLookState(new Uint8Array(0x134), {
    headRotation: [yaw.value, pitch.value, 0], eyelids: neutralEyes,
    gaze: { mode: next.gazeMode, x: irisX.value, y: irisY.value },
  }));
  const source = { ...baseBody, baseBallCount: 3,
    balls: Array.from({ length: 3 }, () => ({ ...baseBody.balls[0] })),
    frames: [[[10,20,30],[20,20,30],[30,40,50]]],
    frameRotations: [[[0,0,0],[0,0,0],[0,0,0]]],
    headRotation: { pivot: 0, balls: [0,1] }, attachments: { balls: [], lines: [] } };
  const prepared = prepareBodyModel(source, { headRotations: [output.headRotation] });
  assert(output.headRotation.join() === "10,0,0" && yaw.velocity === 9 &&
    output.gaze.mode === 2 && output.gaze.x === 7 && output.gaze.y === 7,
  "Targets snapped to final outputs or were eased with guessed defaults");
  assert(prepared.frames[0][1].join() === "19,20,27" &&
    prepared.frames[0][0].join() === "10,20,30" && prepared.frames[0][2].join() === "30,40,50",
  "Eased script head output did not rotate only native head members around the neck");
  assert(state.channels.headYaw.value === 0 && state.channels.headYaw.target === 33 &&
    next.channels.headYaw.target === 64, "Composition mutated command state or source");
});
test("head rotation follows attachments and projections, preserving inactive placeholders and whisker lines", () => {
  const source = { ...attachmentBody,
    attachments: { balls: [{ ...attachmentBall, whiskerTip: true },
      { ...attachmentBall, visible: false, addGroup: 1 }], lines: [], whiskers: [{ start: 0, end: 1 }] },
    projections: [{ anchor: 0, target: 1, percent: 200 }],
    headRotation: { pivot: 0, balls: [0, 1, 2] } };
  const prepared = prepareBodyModel(source, {
    attachments: true, projections: true, headRotations: [[64, 0, 0], [0, 0, 0]],
  });
  assert(prepared.frames[0][1].join() === "100,200,280", "Head rotation must follow added projection");
  assert(prepared.frames[0][2].join() === "20480,20480,20480", "Inactive attachment moved");
  assert(prepared.headRotationBalls.join() === "0,1", "Inactive attachment entered coat tracking");
  assert(prepared.whiskers[0].end === 1 && prepared.balls[1].whiskerTip, "Whisker lost");
  assert(prepareBodyModel(source, { headRotations: [[64, 0, 0], [0, 0, 0]] }).balls.length === 1,
    "Head rotation enabled excluded attachments");
});
test("body head rotation wraps final short coordinates and validates all timeline entries", () => {
  const source = { ...baseBody, baseBallCount: 2, balls: [baseBody.balls[0], baseBody.balls[0]],
    frames: [[[32767, 0, 0], [-32768, 0, 0]]], frameRotations: [[[0, 0, 0], [0, 0, 0]]],
    headRotation: { pivot: 0, balls: [0, 1] }, attachments: { balls: [], lines: [] } };
  assert(prepareBodyModel(source, { headRotations: [[128, 0, 0]] }).frames[0][1][0] === 32766,
    "Head output was not stored as a signed short");
  for (const [model, rotations] of [
    [source, []], [source, new Array(1)], [source, [[0, 0, 129]]],
    [{ ...source, headRotation: { pivot: null, balls: [0] } }, [[0, 0, 0]]],
    [{ ...source, headRotation: { pivot: 0, balls: [0, 0] } }, [[0, 0, 0]]],
    [{ ...source, headRotation: { pivot: 0, balls: [2] } }, [[0, 0, 0]]],
    [{ ...source, frames: [[[0.5, 0, 0], [0, 0, 0]]] }, [[0, 0, 0]]],
  ]) {
    let rejected = false;
    try { prepareBodyModel(model, { headRotations: rotations }); } catch { rejected = true; }
    assert(rejected, "Malformed head geometry/timeline accepted");
  }
});
test("added whiskers follow attachment inventory and their tips never request or advance textures", () => {
  const source = { ...attachmentBody, balls: [{ ...baseBody.balls[0], texture: -1 }], whiskers: [],
    attachments: { balls: [{ ...attachmentBall, whiskerTip: true }], lines: [], whiskers: [{ start: 0, end: 1 }] } };
  const before = JSON.stringify(source);
  const off = prepareBodyModel(source);
  assert(off.whiskers.length === 0 && off.balls.length === 1, "Disabled added whiskers leaked into the base model");
  const added = prepareBodyModel(source, { attachments: true });
  assert(added.whiskers.length === 1 && added.balls[1].whiskerTip, "Added whisker or tip classification lost");
  assert(bodyTextureRequests(added).size === 0, "Whisker tip requested a coat texture");
  const preview = new BaseTexturePreview(added, new Map());
  const ctx = new OffscreenCanvas(200, 300).getContext("2d");
  preview.draw(ctx, 0, true); preview.draw(ctx, 1, true); preview.draw(ctx, 0, false);
  assert(preview.traces.size === 0 && preview.images.size === 0, "Whisker tip advanced texture orientation");
  assert(JSON.stringify(source) === before, "Whisker preparation mutated attachment data");
  for (const whiskers of [null, [{ start: 0, end: 2 }]]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, attachments: { ...source.attachments, whiskers } }, { attachments: true }); }
    catch { rejected = true; }
    assert(rejected, "Invalid added-whisker inventory accepted");
  }
});
test("raw attachment rotation uses the native axis order and per-stage signed shifts", () => {
  for (const [rotation, expected] of [
    [[0, 64, 0], [41, -23, -17]],
    [[0, 0, 64], [-23, -17, 41]],
    [[64, 0, 0], [17, 41, 23]],
    [[1, 1, 1], [16, -24, 40]],
  ]) {
    assert(JSON.stringify(rotateRawPoint([17, -23, 41], rotation)) === JSON.stringify(expected),
      `Incorrect attachment rotation for ${rotation}`);
  }
  const basis = rotationBasis([1, 1, 1]);
  const matrixResult = [0, 1, 2].map(axis =>
    Math.floor([17, -23, 41].reduce((sum, value, i) => sum + value * basis[i][axis], 0) / 256));
  assert(JSON.stringify(matrixResult) !== JSON.stringify([16, -24, 40]), "Fixture must distinguish rounded matrix shortcut");
});
test("raw point rotation preserves inputs and rejects fractional or out-of-range offsets", () => {
  const point = [17, -23, 41], rotation = [1, 1, 1];
  rotateRawPoint(point, rotation);
  assert(point.join() === "17,-23,41" && rotation.join() === "1,1,1", "Input changed");
  for (const point of [[0, .5, 0], [32768, 0, 0], [0, 0], [NaN, 0, 0]]) {
    let rejected = false;
    try { rotateRawPoint(point, rotation); } catch { rejected = true; }
    assert(rejected, "Unsupported offset was silently rounded");
  }
});
test("paintball attachment merging preserves parent IDs, per-parent source order and base-only opt-out", () => {
  const first = { ball: 0, sizePercent: 50, direction: [0,0,-1], project: true };
  const added = { ...first, ball: 1, project: false };
  const source = { ...attachmentBody, paintballs: [first],
    attachments: { ...attachmentBody.attachments, paintballs: [added, { ...added, sizePercent: 40 }] } };
  const before = JSON.stringify(source), model = rawAttachmentModel(source);
  assert(model.paintballs.map(mark => mark.ball).join() === "0,1,1" &&
    model.paintballs.map(mark => mark.sizePercent).join() === "50,50,40", "Attachment merge renumbered or reordered markings");
  assert(prepareBodyModel(source).paintballs.length === 1 && JSON.stringify(source) === before,
    "Base-only preview included added markings or changed its source");
  for (const paintballs of [null, {}, new Array(513)]) {
    let rejected = false;
    try { rawAttachmentModel({ ...source, attachments: { ...source.attachments, paintballs } }); }
    catch (error) { rejected = error.message.includes("Paintball attachments"); }
    assert(rejected, "Malformed attachment markings were silently discarded");
  }
});
test("raw added balls inherit parent bytes and rotate offsets before translating", () => {
  const before = JSON.stringify(attachmentBody);
  const model = rawAttachmentModel(attachmentBody);
  assert(model.frames[0][1].join() === "110,200,300", "Identity attachment translation");
  assert(model.frames[1][1].join() === "100,200,290", "Rotated attachment translation");
  assert(model.frameRotations[1][1].join() === "0,64,0", "Rotation bytes not inherited");
  assert(model.frameRotations[1][1] !== model.frameRotations[1][0], "Child rotation aliases parent");
  assert(JSON.stringify(attachmentBody) === before, "Base-only model was mutated");
});
test("raw chained attachments use the immediate parent without rotating its position twice", () => {
  const model = rawAttachmentModel({
    ...attachmentBody,
    attachments: { balls: [attachmentBall, { ...attachmentBall, parent: 1, offset: [0, 0, 20] }], lines: [] },
  });
  assert(model.frames[1][2].join() === "120,200,290", "Chained attachment misplaced");
  assert(model.frameRotations[1][2].join() === "0,64,0", "Chained rotation compounded instead of copied");
});
test("raw attachments preserve omitted parents but keep inactive groups hidden", () => {
  const model = rawAttachmentModel({
    ...attachmentBody, balls: [{ ...baseBody.balls[0], visible: false }],
    attachments: { balls: [attachmentBall, { ...attachmentBall, addGroup: 1, visible: false }], lines: [] },
  });
  assert(model.balls[1].visible && model.frames[1][1].join() === "100,200,290", "Omitted parent lost attachment");
  assert(!model.balls[2].visible && model.frames[1][2].join() === "20480,20480,20480", "Inactive group lacks sentinel");
});
test("raw attachment coordinates reproduce native signed 16-bit addition wrap", () => {
  const model = rawAttachmentModel({
    ...attachmentBody, frames: [[[32760, -32760, 0]]], frameRotations: [[[0, 0, 0]]],
    attachments: { balls: [{ ...attachmentBall, offset: [20, -20, 0] }], lines: [] },
  });
  assert(model.frames[0][1].join() === "-32756,32756,0", "Native signed word wrap missing");
});
test("raw attachments reject forward references, cycles and inactive ancestors", () => {
  const invalid = [
    [{ ...attachmentBall, parent: 1 }],
    [{ ...attachmentBall, parent: -1 }],
    [{ ...attachmentBall, addGroup: 1 }],
    [{ ...attachmentBall, visible: false, addGroup: 1 }, { ...attachmentBall, parent: 1 }],
    [{ ...attachmentBall, offset: [0, 1.25, 0] }],
  ];
  for (const balls of invalid) {
    let rejected = false;
    try { rawAttachmentModel({ ...attachmentBody, attachments: { balls, lines: [] } }); }
    catch { rejected = true; }
    assert(rejected, "Invalid attachment graph accepted");
  }
});
test("raw attachment lines retain base IDs and reject absent endpoints", () => {
  const line = { start: 0, end: 1, startWidth: 1, endWidth: 1, color: "#112233", leftColor: null, rightColor: null };
  const model = rawAttachmentModel({ ...attachmentBody, attachments: { balls: [attachmentBall], lines: [line] } });
  assert(model.lines[0] === line && model.balls.length === 2 && model.baseBallCount === 1, "Ball/line IDs shifted");
  let rejected = false;
  try { rawAttachmentModel({ ...attachmentBody, attachments: { balls: [attachmentBall], lines: [{ ...line, end: 2 }] } }); }
  catch { rejected = true; }
  assert(rejected, "Missing line endpoint accepted");
});
test("added-ball coats get independent traces and preserve backward scrubbing", () => {
  const model = rawAttachmentModel(attachmentBody);
  const preview = new BaseTexturePreview(model, new Map([["0:65", textureFixture]]));
  assert(preview.traces.size === 2, "Added-ball coat trace missing");
  assert(preview.traces.get(0).diameter === 24 && preview.traces.get(1).diameter === 12,
    "Child did not use its own sampling diameter");
  const ctx = new OffscreenCanvas(128, 128).getContext("2d", { willReadFrequently: true });
  preview.draw(ctx, 0);
  const a = ctx.getImageData(0, 0, 128, 128).data;
  preview.draw(ctx, 1);
  const b = ctx.getImageData(0, 0, 128, 128).data;
  preview.draw(ctx, 0);
  const again = ctx.getImageData(0, 0, 128, 128).data;
  assert(a.some((v, i) => v !== b[i]) && a.every((v, i) => v === again[i]), "Attachment scrub is not deterministic");
});

const projectionBody = {
  ...baseBody, baseBallCount: 2, balls: [baseBody.balls[0], baseBody.balls[0]],
  frames: [[[0, 0, 0], [100, 0, 0]]], frameRotations: [[[0, 0, 0], [0, 0, 0]]],
  attachments: { balls: [{ ...attachmentBall, parent: 1 }], lines: [] },
  projections: [{ anchor: 0, target: 1, percent: 50 }],
};
test("Project Ball preserves prior modes exactly when disabled", () => {
  assert(prepareBodyModel(projectionBody) === projectionBody, "Default preview changed");
  assert(JSON.stringify(prepareBodyModel(projectionBody, { attachments: true })) ===
    JSON.stringify(rawAttachmentModel(projectionBody)), "Raw attachment mode changed");
});
test("Project Ball uses anchor-relative signed truncation on all coordinates", () => {
  const model = prepareBodyModel({
    ...projectionBody, frames: [[[10, 20, 30], [7, 27, -1]]],
  }, { projections: true });
  assert(model.frames[0][0].join() === "10,20,30", "Anchor was moved");
  assert(model.frames[0][1].join() === "9,23,15", "Projection used floor or rounded absolute coordinates");
});
test("Project Ball preserves duplicate rows and sequential dependencies", () => {
  const model = prepareBodyModel({
    ...projectionBody, projections: [
      { anchor: 0, target: 1, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
      { anchor: 1, target: 0, percent: 0 },
    ],
  }, { projections: true });
  assert(model.frames[0][0][0] === 25 && model.frames[0][1][0] === 25, "Rows were deduplicated or applied simultaneously");
});
test("Project Ball accepts zero, identity, expansion, negative and self projections", () => {
  for (const [percent, expected] of [[0, 0], [100, 100], [150, 150], [-50, -50]]) {
    const model = prepareBodyModel({
      ...projectionBody, projections: [{ anchor: 0, target: 1, percent }],
    }, { projections: true });
    assert(model.frames[0][1][0] === expected, `Incorrect projection percentage ${percent}`);
  }
  const model = prepareBodyModel({
    ...projectionBody, projections: [{ anchor: 1, target: 1, percent: -2147483648 }],
  }, { projections: true });
  assert(model.frames[0][1][0] === 100, "Self projection changed position");
});
test("Project Ball reproduces native signed product overflow and coordinate wrapping", () => {
  const overflow = prepareBodyModel({
    ...projectionBody, frames: [[[32767, 0, 0], [-32768, 0, 0]]],
    projections: [{ anchor: 0, target: 1, percent: 2147483647 }],
  }, { projections: true });
  assert(overflow.frames[0][1][0] === -11142, "32-bit product overflow differs from native");
  const wrap = prepareBodyModel({
    ...projectionBody, frames: [[[30000, 0, 0], [32760, 0, 0]]],
    projections: [{ anchor: 0, target: 1, percent: 200 }],
  }, { projections: true });
  assert(wrap.frames[0][1][0] === -30016, "Signed short result did not wrap");
});
test("Project Ball separates base and added passes even when their rows are interleaved", () => {
  const source = { ...projectionBody, projections: [
    { anchor: 0, target: 2, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
  ] };
  const model = prepareBodyModel(source, { projections: true, attachments: true });
  assert(model.frames[0][1][0] === 50 && model.frames[0][2][0] === 30, "Attachment was not built between passes");
  assert(model.projectionStats.base === 1 && model.projectionStats.added === 1 && model.projectionStats.excluded === 0,
    "Projection pass counts are wrong");
  const base = prepareBodyModel(source, { projections: true });
  assert(base.frames[0].length === 2 && base.frames[0][1][0] === 50 &&
    base.projectionStats.excluded === 1 && base.projectionStats.added === 0, "Base-only mode silently applied added rows");
});
test("Project Ball does not rebuild children after moving an attachment", () => {
  const model = prepareBodyModel({
    ...projectionBody,
    attachments: { balls: [{ ...attachmentBall, parent: 1 }, { ...attachmentBall, parent: 2 }], lines: [] },
    projections: [{ anchor: 0, target: 2, percent: 50 }],
  }, { projections: true, attachments: true });
  assert(model.frames[0][2][0] === 55 && model.frames[0][3][0] === 120, "Children were incorrectly reattached after projection");
});
test("Project Ball supports added-to-base rules only in the second pass", () => {
  const model = prepareBodyModel({
    ...projectionBody, projections: [{ anchor: 2, target: 1, percent: 50 }],
  }, { projections: true, attachments: true });
  assert(model.frames[0][1][0] === 105 && model.frames[0][2][0] === 110, "Added-to-base projection order is wrong");
});
test("Project Ball retains hidden base anchors, sizes, rotation bytes and source models", () => {
  const source = { ...projectionBody, balls: [{ ...baseBody.balls[0], visible: false }, baseBody.balls[0]] };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { projections: true, attachments: true });
  assert(model.frames[0][1][0] === 50 && model.frames[0][2][0] === 60, "Hidden anchor was ignored");
  assert(model.balls[0].radius === source.balls[0].radius && !model.balls[0].visible, "Ball properties changed");
  assert(JSON.stringify(model.frameRotations[0].slice(0, 2)) === JSON.stringify(source.frameRotations[0]), "Rotation bytes changed");
  assert(JSON.stringify(source) === before, "Input model changed");
});
test("Project Ball rejects malformed metadata, unsupported points and inactive group references", () => {
  const invalid = [
    { ...projectionBody, projections: undefined },
    { ...projectionBody, projections: Array(513).fill(projectionBody.projections[0]) },
    { ...projectionBody, projections: [{ anchor: 0, target: 3, percent: 50 }] },
    { ...projectionBody, projections: [{ anchor: -1, target: 1, percent: 50 }] },
    { ...projectionBody, projections: [{ anchor: 0, target: 1, percent: 50.5 }] },
    { ...projectionBody, projections: [{ anchor: 0, target: 1, percent: 2147483648 }] },
    { ...projectionBody, frames: [[[.5, 0, 0], [100, 0, 0]]] },
    { ...projectionBody, frames: [[[32768, 0, 0], [100, 0, 0]]] },
    { ...projectionBody, attachments: { balls: [{ ...attachmentBall, addGroup: 1, visible: false }], lines: [] },
      projections: [{ anchor: 2, target: 1, percent: 50 }] },
  ];
  for (const source of invalid) {
    let rejected = false;
    try { prepareBodyModel(source, { projections: true, attachments: true }); } catch { rejected = true; }
    assert(rejected, "Invalid Project Ball input accepted");
  }
});
test("Project Ball moves rendered textured geometry without changing per-ball texture traces", () => {
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(prepareBodyModel(projectionBody, { attachments: true }), pixels);
  const projected = new BaseTexturePreview(prepareBodyModel(projectionBody, { attachments: true, projections: true }), pixels);
  const ctx = new OffscreenCanvas(256, 128).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const before = ctx.getImageData(0, 0, 256, 128).data;
  projected.draw(ctx, 0);
  const after = ctx.getImageData(0, 0, 256, 128).data;
  assert(before.some((value, i) => value !== after[i]), "Projection did not affect drawn pixels");
  assert(JSON.stringify(raw.traces.get(2).trace) === JSON.stringify(projected.traces.get(2).trace), "Projection altered coat rotation");
});

const movementBody = {
  ...projectionBody,
  frames: [[[0, 0, 0], [110, 0, 0]], [[0, 0, 0], [110, 0, 0]]],
  rawFrames: [[[0, 0, 0], [100, 0, 0]], [[0, 0, 0], [100, 0, 0]]],
  frameRotations: [[[0, 64, 0], [0, 0, 0]], [[0, 0, 64], [0, 64, 0]]],
  moves: [{ target: 1, reference: 0, offset: [10, 0, 0] }],
};
test("native Move uses the declared reference rotation, not the target rotation", () => {
  const model = prepareBodyModel(movementBody, { moves: true });
  assert(model.frames[0][1].join() === "100,0,-10", "Reference yaw ignored");
  assert(model.frames[1][1].join() === "100,-10,0", "Reference roll ignored or target yaw used");
  assert(model.moveStats.rules === 1, "Move count absent");
});
test("native Move replaces fixed shifts from fresh raw coordinates rather than applying both", () => {
  const model = prepareBodyModel({ ...movementBody, frames: [[[999, 0, 0], [999, 0, 0]], [[999, 0, 0], [999, 0, 0]]] },
    { moves: true });
  assert(model.frames[0][0][0] === 0 && model.frames[0][1].join() === "100,0,-10", "Prototype shifts leaked into raw Move");
  assert(prepareBodyModel(movementBody) === movementBody, "Opt-out changed baseline");
});
test("native Move self references use target bytes and hidden references stay usable", () => {
  const model = prepareBodyModel({
    ...movementBody, balls: [{ ...movementBody.balls[0], visible: false }, movementBody.balls[1]],
    moves: [{ target: 1, reference: 1, offset: [10, 0, 0] }, { target: 1, reference: 0, offset: [10, 0, 0] }],
  }, { moves: true });
  assert(model.frames[0][1].join() === "110,0,-10", "Self/hidden reference Move failed");
});
test("native Move does not translate by the reference position or change reference angles", () => {
  const model = prepareBodyModel({
    ...movementBody,
    moves: [{ target: 0, reference: 1, offset: [5, 0, 0] }, movementBody.moves[0]],
  }, { moves: true });
  assert(model.frames[0][0][0] === 5 && model.frames[0][1].join() === "100,0,-10", "Reference position affected offset rotation");
  assert(JSON.stringify(model.frameRotations) === JSON.stringify(movementBody.frameRotations), "Move changed rotation bytes");
});
test("native Move preserves repeated rows and wraps signed 16-bit position writes", () => {
  const move = { target: 1, reference: 0, offset: [20, -20, 0] };
  const model = prepareBodyModel({
    ...movementBody, frames: [[[0, 0, 0], [0, 0, 0]]],
    rawFrames: [[[0, 0, 0], [32760, -32760, 0]]], frameRotations: [[[0, 0, 0], [0, 0, 0]]],
    moves: [move, move],
  }, { moves: true });
  assert(model.frames[0][1].join() === "-32736,32736,0", "Repeated Move or word wrapping changed");
});
test("native Move runs before both projection passes and attachment construction", () => {
  const model = prepareBodyModel({
    ...movementBody, projections: [
      { anchor: 0, target: 2, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
    ],
  }, { moves: true, projections: true, attachments: true });
  assert(model.frames[0][1].join() === "50,0,-5", "Base projection did not use moved coordinates");
  assert(model.frames[0][2].join() === "30,0,-2", "Attachment/projection order is wrong");
  assert(model.moveStats.rules === 1 && model.projectionStats.added === 1, "Pipeline stats were lost");
});
test("native Move preserves input frames, rules, colors, sizes and texture traces", () => {
  const before = JSON.stringify(movementBody);
  const model = prepareBodyModel(movementBody, { moves: true, attachments: true });
  assert(JSON.stringify(movementBody) === before, "Move mutated source metadata or frames");
  assert(model.balls[1] === movementBody.balls[1], "Move replaced ball appearance");
  const pixels = new Map([["0:65", textureFixture]]);
  const a = new BaseTexturePreview(prepareBodyModel(movementBody, { attachments: true }), pixels);
  const b = new BaseTexturePreview(model, pixels);
  assert(JSON.stringify(a.traces.get(1).trace) === JSON.stringify(b.traces.get(1).trace), "Move changed texture orientation");
});
test("native Move accepts an empty rule list and reports zero rather than inventing shifts", () => {
  const model = prepareBodyModel({ ...movementBody, moves: [] }, { moves: true });
  assert(model.moveStats.rules === 0 && JSON.stringify(model.frames) === JSON.stringify(movementBody.rawFrames),
    "Empty Move did not preserve raw input");
});
test("native Move rejects malformed metadata and mismatched or fractional raw frames", () => {
  const invalid = [
    { ...movementBody, rawFrames: undefined },
    { ...movementBody, rawFrames: [movementBody.rawFrames[0]] },
    { ...movementBody, rawFrames: [[[0, 0, 0]], [[0, 0, 0]]] },
    { ...movementBody, rawFrames: [[[.5, 0, 0], [0, 0, 0]], movementBody.rawFrames[1]] },
    { ...movementBody, moves: Array(513).fill(movementBody.moves[0]) },
    { ...movementBody, moves: [{ target: 1, reference: 2, offset: [0, 0, 0] }] },
    { ...movementBody, moves: [{ target: 2, reference: 0, offset: [0, 0, 0] }] },
    { ...movementBody, moves: [{ target: 1, reference: -1, offset: [0, 0, 0] }] },
    { ...movementBody, moves: [{ target: 1, reference: 0, offset: [.5, 0, 0] }] },
  ];
  for (const source of invalid) {
    let rejected = false;
    try { prepareBodyModel(source, { moves: true }); } catch { rejected = true; }
    assert(rejected, "Invalid native Move input accepted");
  }
});
test("native Move changes visible geometry and remains deterministic while scrubbing", () => {
  const preview = new BaseTexturePreview(prepareBodyModel(movementBody, { moves: true, attachments: true }),
    new Map([["0:65", textureFixture]]));
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  const next = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== next[i]) && first.every((v, i) => v === back[i]), "Move scrub lost deterministic geometry");
});

const headBody = {
  ...movementBody,
  balls: [{ ...baseBody.balls[0], radius: 16 }, { ...baseBody.balls[0], radius: 18 }],
  head: { percent: 120, balance: 10, pivot: 0, balls: [1], baseSizes: [32, 31], sizeOffsets: [0, 5] },
  attachments: {
    ...movementBody.attachments,
    balls: [{ ...movementBody.attachments.balls[0], sizeValue: 4, sizeReference: 1, radius: 20 }],
  },
};
test("head enlargement separates point percentage from BHD size percentage", () => {
  const model = prepareBodyModel(headBody, { head: true, moves: true });
  assert(model.frames[0][1].join() === "110,0,-10", "Head spacing/balance or Move order is wrong");
  assert(model.balls[1].radius === 22.5, "Must truncate 31 * 130/100 before adding breed delta 5");
  assert(model.balls[0].radius === 16 && model.frames[0][0].join() === "0,0,0", "Nonhead changed");
  assert(model.headStats.pointPercent === 110 && model.headStats.sizePercent === 130, "Head stats lost");
});
test("head caller skips point enlargement at 100 even with nonzero balance", () => {
  for (const [balance, radius] of [[10, 19.5], [-3, 17.5]]) {
    const source = { ...headBody, head: { ...headBody.head, percent: 100, balance } };
    const model = prepareBodyModel(source, { head: true, moves: true });
    assert(model.frames[0][1].join() === "100,0,-10" && !model.headStats.positions, "Native caller guard ignored");
    assert(model.balls[1].radius === radius, "Caller guard incorrectly skipped size scaling");
  }
});
test("head enlargement uses raw frames then fixed shifts when native Move is off", () => {
  const model = prepareBodyModel(headBody, { head: true });
  assert(model.frames[0][1].join() === "120,0,0", "Fixed Move applied before head or applied twice");
  assert(!model.moveStats, "Fixed Move incorrectly reported as native");
  assert(prepareBodyModel(headBody) === headBody, "Head opt-out changed baseline");
});
test("head enlargement precedes both projection passes and attachment construction", () => {
  const source = {
    ...headBody, projections: [
      { anchor: 0, target: 2, percent: 50 }, { anchor: 0, target: 1, percent: 50 },
    ],
  };
  const model = prepareBodyModel(source, { head: true, moves: true, projections: true, attachments: true });
  assert(model.frames[0][1].join() === "55,0,-5", "Base projection lost head/Move changes");
  assert(model.frames[0][2].join() === "32,0,-2", "Second projection/attachment order is wrong");
  assert(model.balls[2].radius === 24.5, "Added reference did not follow adjusted preview radius");
  assert(model.headStats && model.moveStats && model.projectionStats, "Combined statistics lost");
});
test("head projection preserves negative truncation, signed overflow and hidden pivots", () => {
  const source = {
    ...headBody, balls: [{ ...headBody.balls[0], visible: false }, headBody.balls[1]],
    frames: [[[0, 0, 0], [0, 0, 0]]], rawFrames: [[[10, 20, 30], [7, 27, -1]]],
    frameRotations: [[[0, 0, 0], [0, 0, 0]]], moves: [],
    head: { ...headBody.head, percent: 50, balance: 0 },
  };
  const model = prepareBodyModel(source, { head: true, moves: true });
  assert(model.frames[0][1].join() === "9,23,15", "Head used floor rather than signed truncation");
  assert(model.balls[1].radius === 10, "BHD size truncation is wrong");
  const overflow = prepareBodyModel({
    ...source, rawFrames: [[[32767, 0, 0], [-32768, 0, 0]]],
    head: { ...source.head, percent: 2147483647 },
  }, { head: true, moves: true });
  assert(overflow.frames[0][1][0] === -11142, "Native signed product overflow lost");
});
test("head scale sum and difference use signed 32-bit arithmetic", () => {
  const model = prepareBodyModel({
    ...headBody, moves: [],
    head: { ...headBody.head, percent: 2147483647, balance: -1, baseSizes: [32, 2], sizeOffsets: [0, 0] },
  }, { head: true, moves: true });
  assert(model.headStats.pointPercent === -2147483648 && model.balls[1].radius === 0, "Head arithmetic did not wrap");
});
test("head enlargement is pure and changes sampling diameter without changing raw rotations", () => {
  const before = JSON.stringify(headBody);
  const model = prepareBodyModel(headBody, { head: true, moves: true, attachments: true });
  assert(JSON.stringify(headBody) === before, "Head mutated input data");
  assert(JSON.stringify(model.frameRotations.slice(0).map(frame => frame.slice(0, 2))) ===
    JSON.stringify(headBody.frameRotations), "Head altered base rotation bytes");
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(headBody, pixels);
  const preview = new BaseTexturePreview(model, pixels);
  assert(raw.traces.get(1).diameter === 27 && preview.traces.get(1).diameter === 34,
    "Texture sampler did not use head-adjusted diameter");
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
    "Head preview did not change pixels or scrub deterministically");
});
test("head enlargement rejects malformed membership, sizes, raw frames and attachment references", () => {
  for (const change of [
    { head: undefined }, { head: { ...headBody.head, balls: [1, 1] } },
    { head: { ...headBody.head, balls: [-1] } }, { head: { ...headBody.head, pivot: 2 } },
    { head: { ...headBody.head, percent: 1.5 } }, { head: { ...headBody.head, balance: 2147483648 } },
    { head: { ...headBody.head, baseSizes: [32] } }, { head: { ...headBody.head, sizeOffsets: [0, NaN] } },
    { rawFrames: undefined }, { rawFrames: [[[.5, 0, 0], [0, 0, 0]], headBody.rawFrames[1]] },
    { attachments: { balls: [{ ...headBody.attachments.balls[0], sizeReference: 2 }], lines: [] } },
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...headBody, ...change }, { head: true }); } catch { rejected = true; }
    assert(rejected, "Invalid head metadata was accepted");
  }
});
test("head enlargement refuses oversized texture samples instead of silently clamping", () => {
  let rejected = false;
  try {
    const model = prepareBodyModel({ ...headBody, head: { ...headBody.head, percent: 1000 } }, { head: true });
    new BaseTexturePreview(model, new Map([["0:65", textureFixture]]));
  } catch { rejected = true; }
  assert(rejected, "Oversized head texture was silently clamped");
});

function extensionBody(species = "cat", body = 10, face = 5) {
  const frames = [[3, 4, 0], [4, 0, 3]].map(direction => {
    const points = Array.from({ length: 67 }, () => [0, 0, 0]);
    points[species === "cat" ? 6 : 50] = [...direction];
    points[species === "cat" ? 29 : 53] = [...direction];
    return points;
  });
  return {
    species, baseBallCount: 67, balls: Array.from({ length: 67 }, () => ({ ...baseBody.balls[0] })),
    frames, rawFrames: frames, frameRotations: frames.map(() => Array.from({ length: 67 }, () => [0, 0, 0])),
    lines: [], attachments: { balls: [], lines: [] }, moves: [], projections: [], extensions: { body, face },
  };
}
test("body extension moves the exact species rear/tail/limb set and half-shifts the belly", () => {
  for (const [species, ids, belly] of [
    ["cat", [0, 1, 3, 25, 26, 32, 33, 34, 35, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54], 2],
    ["dog", [0, 12, 16, 19, 20, 21, 22, 24, 36, 40, 43, 44, 45, 46, 49, 57, 58, 59, 60, 61, 62], 48],
  ]) {
    const source = extensionBody(species, 10, 0);
    const model = prepareBodyModel(source, { extensions: true });
    source.rawFrames[0].forEach((point, id) => {
      const delta = ids.includes(id) ? [-6, -8, 0] : id === belly ? [-3, -4, 0] : [0, 0, 0];
      assert(model.frames[0][id].join() === point.map((v, axis) => v + delta[axis]).join(),
        `${species} body changed wrong ball ${id}`);
    });
    assert(model.frames[1][species === "cat" ? 3 : 49].join() === "-8,0,-6", "Extension ignored changing pose direction");
  }
});
test("face extension preserves exact species targets including the native duplicate ball 65", () => {
  for (const [species, ids] of [
    ["cat", [4, 5, 7, 30, 31, 37, 40, 55, 56, 57, 58, 59, 60, 61, 62]],
    ["dog", [15, 17, 39, 41, 51, 55, 56, 63, 64]],
  ]) {
    const source = extensionBody(species, 0, 5);
    source.balls[65].visible = false;
    const model = prepareBodyModel(source, { extensions: true });
    source.rawFrames[0].forEach((point, id) => {
      const delta = ids.includes(id) ? [-3, -4, 0] : id === 65 ? [-6, -8, 0] : [0, 0, 0];
      assert(model.frames[0][id].join() === point.map((v, axis) => v + delta[axis]).join(),
        `${species} face changed wrong ball ${id}`);
    });
    assert(model.frames[0][66].join() === "0,0,0", "Duplicate ball 65 was incorrectly changed to ball 66");
  }
});
test("extensions truncate vector length before division and half-offsets toward zero", () => {
  const source = extensionBody("cat", 2, 0);
  source.rawFrames[0][6] = [1, 1, 1];
  const model = prepareBodyModel(source, { extensions: true });
  assert(model.frames[0][3].join() === "-2,-2,-2", "Used untruncated Euclidean length");
  const odd = prepareBodyModel(extensionBody("cat", 4, 0), { extensions: true });
  assert(odd.frames[0][3].join() === "-2,-3,0" && odd.frames[0][2].join() === "-1,-1,0",
    "Used floor or halved extension amount before normalizing");
});
test("negative extension shortens and coincident anchors remain a native no-op", () => {
  const source = extensionBody("dog", -5, -5);
  const model = prepareBodyModel(source, { extensions: true });
  assert(model.frames[0][49].join() === "3,4,0" && model.frames[0][55].join() === "3,4,0", "Negative sign lost");
  source.rawFrames[0][50] = [0, 0, 0];
  source.rawFrames[0][53] = [0, 0, 0];
  const zero = prepareBodyModel(source, { extensions: true });
  assert(JSON.stringify(zero.frames[0]) === JSON.stringify(source.rawFrames[0]), "Coincident anchors invented a direction");
});
test("extensions wrap vector differences before normalizing and offset shorts before halving", () => {
  const source = extensionBody("cat", 1, 0);
  source.rawFrames[0][6] = [32767, 0, 0];
  source.rawFrames[0][3] = [-32768, 0, 0];
  const difference = prepareBodyModel(source, { extensions: true });
  assert(difference.frames[0][3].join() === "-32767,0,0", "Vector difference was not a signed short");
  source.rawFrames[0][6] = [32761, 0, 0];
  source.rawFrames[0][3] = [32760, 0, 0];
  source.extensions.body = 40000;
  const offset = prepareBodyModel(source, { extensions: true });
  assert(offset.frames[0][3].join() === "-7240,0,0" && offset.frames[0][2].join() === "12768,0,0",
    "Offset or position did not wrap before belly half-offset");
});
test("extension products and negation use native signed 32-bit arithmetic", () => {
  for (const amount of [2147483647, -2147483648]) {
    const model = prepareBodyModel(extensionBody("cat", amount, 0), { extensions: true });
    assert(model.frames[0][3].join() === "26215,0,0", "Native product overflow or negation changed");
  }
});
test("extensions start from untouched frames and preserve zero/default opt-out behavior", () => {
  const source = extensionBody("cat", 0, 0);
  source.frames = source.frames.map(frame => frame.map(() => [999, 999, 999]));
  const model = prepareBodyModel(source, { extensions: true });
  assert(JSON.stringify(model.frames) === JSON.stringify(source.rawFrames), "Prototype shifts leaked into extensions");
  assert(model.extensionStats.body === 0 && model.extensionStats.face === 0, "Neutral extension stats missing");
  assert(prepareBodyModel(source) === source, "Opt-out changed prior preview");
  const missing = { ...source, extensions: undefined };
  assert(prepareBodyModel(missing) === missing, "Disabled option inspected unsupported metadata");
});
test("extensions run before head, Move, both projection passes and raw attachments", () => {
  const source = extensionBody();
  source.head = { percent: 200, balance: 0, pivot: 24, balls: [3, 37], baseSizes: Array(67).fill(32), sizeOffsets: Array(67).fill(0) };
  source.moves = [{ target: 3, reference: 6, offset: [10, 0, 0] }];
  source.frameRotations[0][6] = [0, 64, 0];
  source.attachments = { balls: [{ ...attachmentBall, parent: 3, sizeReference: null }], lines: [] };
  source.projections = [{ anchor: 24, target: 67, percent: 50 }, { anchor: 24, target: 3, percent: 50 }];
  const model = prepareBodyModel(source, { extensions: true, head: true, moves: true, projections: true, attachments: true });
  assert(model.frames[0][3].join() === "-6,-8,-5", "Body/head/Move/base projection order wrong");
  assert(model.frames[0][37].join() === "-6,-8,0", "Face was not extended before head enlargement");
  assert(model.frames[0][67].join() === "2,-4,-2", "Attachment/second projection order wrong");
  assert(model.extensionStats && model.headStats && model.moveStats && model.projectionStats, "Combined stats lost");
  const fixed = prepareBodyModel(source, { extensions: true });
  assert(fixed.frames[0][3].join() === "4,-8,0" && !fixed.moveStats, "Fixed Move double-applied or rotated");
});
test("extension metadata and raw frame validation reject malformed inputs", () => {
  const source = extensionBody();
  for (const change of [
    { species: "rabbit" }, { species: "__proto__" }, { baseBallCount: 66 }, { extensions: undefined },
    { extensions: { body: 0 } }, { extensions: { body: 1.5, face: 0 } },
    { extensions: { body: 0, face: 2147483648 } }, { extensions: { body: NaN, face: 0 } },
    { rawFrames: undefined }, { rawFrames: [source.rawFrames[0]] },
    { rawFrames: [source.rawFrames[0].slice(1), source.rawFrames[1]] },
    { rawFrames: [source.rawFrames[0].map(() => [.5, 0, 0]), source.rawFrames[1]] },
    { rawFrames: [source.rawFrames[0].map(() => [32768, 0, 0]), source.rawFrames[1]] },
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, ...change }, { extensions: true }); } catch { rejected = true; }
    assert(rejected, "Invalid extension metadata was accepted");
  }
});
test("extensions preserve source data, sizes, colors and texture traces while moving pixels", () => {
  const source = extensionBody();
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { extensions: true });
  assert(JSON.stringify(source) === before && model.balls === source.balls &&
    model.frameRotations === source.frameRotations, "Extensions mutated source or appearance");
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(source, pixels);
  const preview = new BaseTexturePreview(model, pixels);
  for (const [id, state] of preview.traces) {
    assert(JSON.stringify(state.trace) === JSON.stringify(raw.traces.get(id).trace), "Extension changed texture rotation");
  }
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
    "Extensions did not change pixels or remain deterministic");
});

const legChains = {
  cat: { hind: [[42, 1, 33, 26], [41, 0, 32, 25]], front: [[42, 64, 13, 39], [41, 63, 12, 38]] },
  dog: { hind: [[36, 24, 40, 43], [12, 0, 16, 19]], front: [[37, 47, 31, 42], [13, 23, 7, 18]] },
};
function legBody(species = "cat", front = 10, hind = 5) {
  const model = extensionBody(species, 0, 0);
  model.legs = { front, hind };
  model.rawFrames = model.frames = [Array.from({ length: 67 }, () => [0, 0, 0])];
  model.frameRotations = [Array.from({ length: 67 }, () => [0, 0, 0])];
  for (const pair of Object.values(legChains[species])) {
    pair.forEach((chain, side) => chain.forEach((id, joint) => {
      model.rawFrames[0][id] = [side ? 10 : -10, [0, 5, 15, 25][joint], 0];
    }));
  }
  return model;
}
test("static legs rebuild all species chains and translate exactly the native torso sets", () => {
  for (const [species, rear, fore, belly] of [
    ["cat", [3, 43, 44, 45, 46, 47, 48],
      [4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 24, 27, 28, 29, 30, 31, 36, 37, 40, 55, 56, 57, 58, 59, 60, 61, 62, 65, 65], 2],
    ["dog", [49, 57, 58, 59, 60, 61, 62],
      [1, 2, 3, 4, 5, 6, 8, 14, 15, 17, 25, 26, 27, 28, 29, 30, 32, 38, 39, 41, 50, 51, 52, 53, 54, 55, 56, 63, 64, 65, 65], 48],
  ]) {
    const source = legBody(species);
    const expected = structuredClone(source.rawFrames[0]);
    for (const chain of legChains[species].hind) chain.slice(1).forEach((id, joint) => { expected[id][1] = [6, 21, 36][joint]; });
    for (const chain of legChains[species].front) chain.slice(1).forEach((id, joint) => { expected[id][1] = [7, 27, 47][joint]; });
    for (const id of rear) expected[id][1] += 11;
    for (const id of fore) expected[id][1] += 22;
    expected[belly][1] += 16;
    const model = prepareBodyModel(source, { legs: true });
    assert(JSON.stringify(model.frames[0]) === JSON.stringify(expected), `${species} native chain/torso membership differs`);
    assert(model.legStats.front === 10 && model.legStats.hind === 5 && !model.extensionStats, "Independent leg stats lost");
  }
});
test("front and hind parameters remain independent and negative fifths truncate toward zero", () => {
  for (const species of ["cat", "dog"]) {
    const frontOnly = prepareBodyModel(legBody(species, 10, 0), { legs: true });
    const hindOnly = prepareBodyModel(legBody(species, 0, 5), { legs: true });
    const chain = legChains[species];
    assert(frontOnly.frames[0][chain.hind[0][3]][1] === 25 && frontOnly.frames[0][chain.front[0][3]][1] === 47,
      "Front extension changed hind chain");
    assert(hindOnly.frames[0][chain.front[0][3]][1] === 25 && hindOnly.frames[0][chain.hind[0][3]][1] === 36,
      "Hind extension changed front chain");
    const negative = prepareBodyModel(legBody(species, -3, -3), { legs: true });
    for (const pair of Object.values(chain)) {
      assert(negative.frames[0][pair[0][1]][1] === 5 && negative.frames[0][pair[0][3]][1] === 19,
        "Negative one-fifth extension was floored instead of truncated");
    }
  }
});
test("static legs capture original segment directions before reconstructing a bent chain", () => {
  const source = legBody("dog", 0, 10);
  const chain = legChains.dog.hind[0];
  chain.forEach((id, i) => { source.rawFrames[0][id] = [[0, 0, 0], [3, 4, 0], [3, 10, 8], [3, 10, 18]][i]; });
  const model = prepareBodyModel(source, { legs: true });
  assert(model.frames[0][chain[1]].join() === "4,5,0" &&
    model.frames[0][chain[2]].join() === "4,17,16" &&
    model.frames[0][chain[3]].join() === "4,17,36", "Bent chain directions were recaptured after earlier joints moved");
});
test("leg shortening rescales whole vectors and does not clamp negative target lengths", () => {
  const source = legBody("dog", 0, -20);
  const chain = legChains.dog.hind[0];
  chain.forEach((id, i) => { source.rawFrames[0][id] = [[0, 0, 0], [3, 4, 0], [3, 10, 8], [3, 10, 18]][i]; });
  const model = prepareBodyModel(source, { legs: true });
  assert(model.frames[0][chain[1]].join() === "0,0,0", "Used old vector plus a separately rounded extension");
  assert(model.frames[0][chain[3]].join() === "0,-6,-18", "Negative segment lengths were silently clamped");
});
test("leg torso shifts use differences of truncated joint midpoints, not averaged displacements", () => {
  const source = legBody("dog", 0, 1);
  legChains.dog.hind.forEach((chain, side) => chain.forEach((id, joint) => {
    source.rawFrames[0][id] = [-5 + side + joint, 0, 0];
  }));
  const model = prepareBodyModel(source, { legs: true });
  assert(model.frames[0][43][0] === 0 && model.frames[0][19][0] === 1, "Fixture should move both hips by two");
  assert(model.frames[0][49].join() === "1,0,0" && model.frames[0][48].join() === "0,0,0",
    "Midpoint rounding order changed the torso shift");
});
test("leg chains preserve signed-short differences, reconstructed positions and zero-length segments", () => {
  const source = legBody("dog", 0, 5);
  const chain = legChains.dog.hind[0];
  chain.forEach((id, joint) => { source.rawFrames[0][id] = [[32767, 0, 0], [-32768, 0, 0], [-32767, 0, 0], [-32766, 0, 0]][joint]; });
  const wrapped = prepareBodyModel(source, { legs: true });
  assert(wrapped.frames[0][chain[1]][0] === -32767 && wrapped.frames[0][chain[3]][0] === -32755,
    "Leg vector difference or addition did not wrap");
  chain.forEach((id, joint) => { source.rawFrames[0][id] = [0, [0, 0, 10, 20][joint], 0]; });
  const zero = prepareBodyModel(source, { legs: true });
  assert(zero.frames[0][chain[1]][1] === 0 && zero.frames[0][chain[3]][1] === 30,
    "Zero-length segment invented a direction or prevented later reconstruction");
});
test("leg length numerators preserve signed 32-bit overflow", () => {
  for (const [amount, first, end] of [[2147483647, -26214, -26214], [-2147483648, 26216, 26218]]) {
    const source = legBody("dog", amount, 0);
    for (const chain of legChains.dog.front) {
      chain.forEach((id, joint) => { source.rawFrames[0][id] = [0, joint, 0]; });
    }
    const model = prepareBodyModel(source, { legs: true });
    assert(model.frames[0][47][1] === first && model.frames[0][42][1] === end,
      "Leg length addition, product or signed-word output lost native overflow");
  }
});
test("static leg opt-out and neutral parameters preserve existing modes without source mutation", () => {
  const source = legBody("cat", 0, 0);
  source.frames = source.frames.map(frame => frame.map(() => [999, 999, 999]));
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { legs: true });
  assert(JSON.stringify(model.frames) === JSON.stringify(source.rawFrames), "Zero leg parameters changed raw coordinates");
  assert(JSON.stringify(source) === before && prepareBodyModel(source) === source, "Opt-out or source preservation failed");
  const missing = { ...source, legs: undefined };
  assert(prepareBodyModel(missing) === missing, "Disabled leg option validated unused metadata");
  assert(model.balls === source.balls && model.frameRotations === source.frameRotations, "Static legs changed size or rotation");
});
test("leg reconstruction uses the output of body extension rather than resetting to raw frames", () => {
  const source = legBody("cat", 7, 8);
  source.extensions.body = 10;
  source.rawFrames[0][6] = [40, 0, 0];
  const body = prepareBodyModel(source, { extensions: true });
  const expected = prepareBodyModel({ ...source, rawFrames: body.frames }, { legs: true });
  const combined = prepareBodyModel(source, { extensions: true, legs: true });
  assert(JSON.stringify(combined.frames) === JSON.stringify(expected.frames), "Body-before-legs stage output was lost");
  const legsFirst = prepareBodyModel(source, { legs: true });
  const reversed = prepareBodyModel({ ...source, rawFrames: legsFirst.frames }, { extensions: true });
  assert(JSON.stringify(combined.frames) !== JSON.stringify(reversed.frames), "Fixture does not distinguish wrong stage order");
});
test("legs precede face, head, Move, both projection passes and attachments", () => {
  const source = legBody();
  source.extensions.face = 5;
  source.rawFrames[0][37] = [0, -5, 0];
  source.head = { percent: 200, balance: 0, pivot: 24, balls: [37], baseSizes: Array(67).fill(32), sizeOffsets: Array(67).fill(0) };
  source.moves = [{ target: 37, reference: 0, offset: [0, 3, 0] }];
  source.attachments = { balls: [{ ...attachmentBall, parent: 37, sizeReference: null }], lines: [] };
  source.projections = [{ anchor: 24, target: 67, percent: 50 }, { anchor: 24, target: 37, percent: 50 }];
  const model = prepareBodyModel(source, { legs: true, extensions: true, head: true, moves: true, projections: true, attachments: true });
  assert(model.frames[0][37].join() === "0,14,0" && model.frames[0][67].join() === "5,18,0",
    "Leg/face/head/Move/projection/attachment order is wrong");
  assert(model.legStats && model.extensionStats && model.headStats && model.moveStats && model.projectionStats,
    "Combined leg pipeline statistics lost");
});
test("leg metadata and raw-frame bounds fail explicitly", () => {
  const source = legBody();
  for (const change of [
    { legs: undefined }, { legs: { front: 0 } }, { legs: { front: "5", hind: 0 } },
    { legs: { front: 0, hind: .5 } }, { legs: { front: NaN, hind: 0 } },
    { legs: { front: 0, hind: 2147483648 } }, { legs: { front: -2147483649, hind: 0 } },
    { species: "rabbit" }, { baseBallCount: 66 }, { rawFrames: [] },
    { rawFrames: [source.rawFrames[0].map(() => [32768, 0, 0])] },
    { rawFrames: [source.rawFrames[0].map(() => [.5, 0, 0])] },
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, ...change }, { legs: true }); } catch { rejected = true; }
    assert(rejected, "Invalid leg preview metadata accepted");
  }
});
test("static legs change rendered pixels but preserve texture traces and deterministic scrubbing", () => {
  const source = legBody();
  source.rawFrames.push(source.rawFrames[0].map(point => [point[0], point[2], point[1]]));
  source.frameRotations.push(source.frameRotations[0].map(rotation => [...rotation]));
  const model = prepareBodyModel(source, { legs: true });
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(source, pixels);
  const preview = new BaseTexturePreview(model, pixels);
  for (const [id, state] of preview.traces) {
    assert(JSON.stringify(state.trace) === JSON.stringify(raw.traces.get(id).trace), "Leg stage changed texture orientation");
  }
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 0);
  const first = ctx.getImageData(0, 0, 256, 256).data;
  preview.draw(ctx, 1);
  preview.draw(ctx, 0);
  const back = ctx.getImageData(0, 0, 256, 256).data;
  assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
    "Leg preview did not change pixels or scrub deterministically");
});

const footMembers = {
  cat: [16, 17, 18, 19, 20, 21, 22, 23, 34, 35, 41, 42, 49, 50, 51, 52, 53, 54],
  dog: [9, 10, 11, 12, 13, 20, 21, 22, 33, 34, 35, 36, 37, 44, 45, 46],
};
function extremityBody(species = "cat", percent = 120, balance = 10) {
  const source = extensionBody(species, 0, 0);
  source.balls = source.balls.map(ball => ({ ...ball, radius: 18 }));
  source.ears = { percent: species === "cat" ? 55 : 120 };
  source.feet = { percent, balance, balls: [...footMembers[species]],
    baseSizes: Array(67).fill(31), sizeOffsets: Array(67).fill(5) };
  return source;
}
test("cat ears project only balls 9 and 11 around head 24 with signed XYZ truncation", () => {
  const source = extremityBody();
  source.rawFrames[0][24] = [10, 20, 30];
  source.rawFrames[0][9] = [21, -3, 32];
  source.rawFrames[0][11] = [-1, 43, 28];
  source.balls[24].visible = false;
  const model = prepareBodyModel(source, { ears: true });
  assert(model.frames[0][9].join() === "16,8,31" && model.frames[0][11].join() === "4,32,29",
    "Cat ear spacing, pivot visibility or signed truncation is wrong");
  source.rawFrames[0].forEach((point, id) => {
    if (![9, 11].includes(id)) assert(model.frames[0][id].join() === point.join(), `Unexpected ear ball ${id}`);
  });
  assert(model.balls === source.balls && model.earStats.balls === 2, "Ears changed sizes or wrong point count");
});
test("dog ear tips use their already-projected intermediate points", () => {
  const source = extremityBody("dog");
  for (const [id, x] of [[52, 10], [5, 30], [29, -10], [6, 50], [30, -30]]) source.rawFrames[0][id] = [x, 0, 0];
  const model = prepareBodyModel(source, { ears: true });
  assert([5, 29, 6, 30].map(id => model.frames[0][id][0]).join() === "34,-14,53,-33", "Dog ear writes were not sequential");
  source.rawFrames[0].forEach((point, id) => {
    if (![5, 29, 6, 30].includes(id)) assert(model.frames[0][id].join() === point.join(), `Unexpected dog ear ball ${id}`);
  });
  assert(model.earStats.balls === 4, "Dog ear statistics lost");
});
test("ear percentage supports native neutral, zero, negative and overflow arithmetic", () => {
  const source = extremityBody();
  source.rawFrames[0][9] = [1, -1, 0];
  for (const [percent, expected] of [[100, 1], [0, 0], [-100, -1], [-2147483648, 20972]]) {
    source.ears.percent = percent;
    const model = prepareBodyModel(source, { ears: true });
    assert(model.frames[0][9][0] === expected, `Ear arithmetic failed at ${percent}`);
    assert(model.earStats.positions === (percent !== 100), "Neutral ear guard ignored");
  }
  source.ears.percent = 2147483647;
  source.rawFrames[0][24] = [32767, 0, 0];
  source.rawFrames[0][9] = [-32768, 0, 0];
  assert(prepareBodyModel(source, { ears: true }).frames[0][9][0] === -11142, "Ear signed product/wrapping lost");
});
test("feet project exactly twelve toe points but size all native hand and foot members", () => {
  for (const [species, targets] of [
    ["cat", [19, 20, 21, 16, 17, 18, 52, 53, 54, 49, 50, 51]],
    ["dog", [33, 34, 35, 9, 10, 11, 44, 45, 46, 20, 21, 22]],
  ]) {
    const source = extremityBody(species);
    source.rawFrames[0] = Array.from({ length: 67 }, (_, id) => [id * 10, -id * 10, id]);
    const model = prepareBodyModel(source, { feet: true });
    const first = targets[0];
    assert(model.frames[0][first].join() === [first * 10 - 4, -first * 10 + 4, first].join(), "Wrong front paw pivot/spacing");
    for (let id = 0; id < 67; id++) {
      const changed = model.frames[0][id].join() !== source.rawFrames[0][id].join();
      assert(changed === targets.includes(id), `${species} wrong foot position target ${id}`);
      assert(model.balls[id].radius === (footMembers[species].includes(id) ? 22.5 : 18), `${species} wrong foot size member ${id}`);
    }
    assert(model.feetStats.pointPercent === 110 && model.feetStats.sizePercent === 130, "Foot balance lost");
  }
});
test("foot spacing pivots are exact for all four paws in both species", () => {
  for (const [species, groups] of [
    ["cat", [[23, [19, 20, 21]], [22, [16, 17, 18]], [42, [52, 53, 54]], [41, [49, 50, 51]]]],
    ["dog", [[37, [33, 34, 35]], [13, [9, 10, 11]], [36, [44, 45, 46]], [12, [20, 21, 22]]]],
  ]) {
    const source = extremityBody(species, 50, 0);
    for (const [anchor, targets] of groups) {
      source.rawFrames[0][anchor] = [anchor, -anchor, 20];
      source.balls[anchor].visible = false;
      for (const target of targets) source.rawFrames[0][target] = [anchor + 11, -anchor - 23, 23];
    }
    const model = prepareBodyModel(source, { feet: true });
    for (const [anchor, targets] of groups) {
      for (const target of targets) {
        assert(model.frames[0][target].join() === [anchor + 5, -anchor - 11, 21].join(), `${species} wrong paw pair ${anchor}/${target}`);
      }
    }
  }
});
test("foot position targets ignore custom size membership", () => {
  const source = extremityBody();
  source.feet.balls = [0];
  source.rawFrames[0][19] = [100, 0, 0];
  const model = prepareBodyModel(source, { feet: true });
  assert(model.frames[0][19][0] === 110 && model.frames[0][0].join() === "0,0,0", "Foot areas incorrectly replaced fixed toe rules");
  assert(model.balls[0].radius === 22.5 && model.balls[19].radius === 18, "Foot sizing ignored custom membership");
});
test("foot caller guard uses first percentage while BHD size uses percentage plus balance", () => {
  const source = extremityBody("cat", 100, 10);
  source.rawFrames[0][19] = [100, 0, 0];
  let model = prepareBodyModel(source, { feet: true });
  assert(model.frames[0][19][0] === 100 && !model.feetStats.positions && model.balls[19].radius === 19.5,
    "Foot guard incorrectly skipped sizing or changed spacing");
  source.feet.percent = 90;
  source.feet.balance = -10;
  model = prepareBodyModel(source, { feet: true });
  assert(model.frames[0][19][0] === 100 && model.feetStats.positions && model.balls[19].radius === 14.5,
    "Foot scale signs or effective-100 spacing are wrong");
});
test("foot arithmetic preserves wide differences, scale overflow and zero-radius results", () => {
  const source = extremityBody("cat", 50, 0);
  source.rawFrames[0][23] = [32767, 0, 0];
  source.rawFrames[0][19] = [-32768, 0, 0];
  assert(prepareBodyModel(source, { feet: true }).frames[0][19][0] === 0, "Foot difference was shortened before multiplication");
  source.rawFrames[0][23] = [0, 0, 0];
  source.rawFrames[0][19] = [1, 0, 0];
  source.feet.percent = 2147483647;
  source.feet.balance = -1;
  source.feet.baseSizes.fill(2);
  source.feet.sizeOffsets.fill(0);
  const model = prepareBodyModel(source, { feet: true });
  assert(model.feetStats.pointPercent === -2147483648 && model.feetStats.sizePercent === 2147483646,
    "Foot scales did not wrap as signed 32-bit values");
  assert(model.frames[0][19][0] === 20972 && model.balls[19].radius === 0, "Foot integer overflow lost");
});
test("ears and feet stay opt-in and apply fixed Move only after raw geometry", () => {
  const source = extremityBody();
  source.rawFrames[0][9] = [100, 0, 0];
  source.rawFrames[0][19] = [100, 0, 0];
  source.moves = [{ target: 9, reference: 0, offset: [10, 0, 0] }, { target: 19, reference: 0, offset: [10, 0, 0] }];
  const model = prepareBodyModel(source, { ears: true, feet: true });
  assert(model.frames[0][9][0] === 65 && model.frames[0][19][0] === 120, "Ear/feet stages reset prior frames or doubled Move");
  assert(!model.moveStats, "Fixed shifts reported as native Move");
  source.ears = source.feet = undefined;
  assert(prepareBodyModel(source) === source, "Disabled ear/feet options altered baseline or validated unused metadata");
});
test("complete anatomy keeps leg/head changes and sizes through ears, feet, Move and both projection passes", () => {
  const source = legBody();
  const metadata = extremityBody();
  source.feet = metadata.feet;
  source.ears = { percent: 50 };
  source.head = { ...metadata.feet, percent: 120, balance: 10, pivot: 24, balls: [9] };
  source.rawFrames[0][9] = [100, 0, 0];
  source.rawFrames[0][19] = [100, 0, 0];
  source.moves = [{ target: 9, reference: 0, offset: [10, 0, 0] }, { target: 19, reference: 0, offset: [10, 0, 0] }];
  source.attachments = { balls: [
    { ...attachmentBall, parent: 19, sizeReference: 19, sizeValue: 4, radius: 20 },
    { ...attachmentBall, parent: 9, sizeReference: 9, sizeValue: 4, radius: 20 },
  ], lines: [] };
  source.projections = [19, 9, 67].map(target => ({ anchor: 24, target, percent: 50 }));
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, {
    extensions: true, legs: true, head: true, ears: true, feet: true, moves: true, projections: true, attachments: true,
  });
  assert(model.frames[0][26][1] === 36, "Ear/feet stage reset leg extension");
  assert(model.frames[0][9].join() === "32,22,0" && model.frames[0][19].join() === "60,11,0", "Head/ears/feet/Move/base projection order wrong");
  assert(model.frames[0][67].join() === "35,17,0" && model.frames[0][68].join() === "42,22,0", "Attachment/second projection order wrong");
  assert(model.balls[9].radius === 22.5 && model.balls[19].radius === 22.5 &&
    model.balls[67].radius === 24.5 && model.balls[68].radius === 24.5, "Feet reset head sizing or attachment references");
  assert(JSON.stringify(source) === before, "Combined anatomy mutated source data");
  assert(model.extensionStats && model.legStats && model.headStats && model.earStats && model.feetStats &&
    model.moveStats && model.projectionStats, "Combined statistics lost");
});
test("ear and foot metadata and raw-frame bounds fail explicitly", () => {
  const source = extremityBody();
  for (const option of ["ears", "feet"]) {
    const invalid = [
      { [option]: undefined }, { [option]: { ...source[option], percent: "100" } },
      { [option]: { ...source[option], percent: .5 } }, { [option]: { ...source[option], percent: NaN } },
      { [option]: { ...source[option], percent: 2147483648 } }, { [option]: { ...source[option], percent: -2147483649 } },
      { species: "rabbit" }, { baseBallCount: 66 }, { rawFrames: [] },
      { rawFrames: source.rawFrames.map(frame => frame.map(() => [32768, 0, 0])) },
      { rawFrames: source.rawFrames.map(frame => frame.map(() => [.5, 0, 0])) },
    ];
    if (option === "feet") invalid.push(
      ...[{ balance: Infinity }, { balls: [19, 19] }, { balls: [-1] }, { balls: [67] }, { baseSizes: [31] },
        { baseSizes: Array(67).fill(32768) }, { sizeOffsets: Array(67).fill(.5) }].map(change => ({ feet: { ...source.feet, ...change } })),
      { attachments: { balls: [{ ...attachmentBall, sizeReference: 67, sizeValue: 4 }], lines: [] } },
    );
    for (const change of invalid) {
      let rejected = false;
      try { prepareBodyModel({ ...source, ...change }, { [option]: true }); } catch { rejected = true; }
      assert(rejected, `Invalid ${option} metadata accepted`);
    }
  }
});
test("combined head and feet reject contradictory size memberships", () => {
  const source = extremityBody();
  source.head = { ...source.feet, pivot: 24, balls: [19] };
  let rejected = false;
  try { prepareBodyModel(source, { head: true, feet: true }); } catch { rejected = true; }
  assert(rejected, "Contradictory head/foot areas accepted");
});
test("feet refuse oversized texture samples rather than silently clamping", () => {
  let rejected = false;
  try {
    new BaseTexturePreview(prepareBodyModel(extremityBody("cat", 1000, 0), { feet: true }),
      new Map([["0:65", textureFixture]]));
  } catch { rejected = true; }
  assert(rejected, "Oversized foot texture sample accepted");
});
test("ear and foot previews preserve rotations, change pixels and scrub deterministically", () => {
  const source = extremityBody();
  source.rawFrames[0][9] = [70, 70, 0];
  source.rawFrames[0][11] = [-70, 70, 0];
  source.rawFrames[0][19] = [-90, -50, 0];
  source.rawFrames[0][23] = [-30, -50, 0];
  source.rawFrames[1] = source.rawFrames[0].map(([x, y, z]) => [z, y, x]);
  const before = JSON.stringify(source);
  const pixels = new Map([["0:65", textureFixture]]);
  const raw = new BaseTexturePreview(source, pixels);
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  raw.draw(ctx, 0);
  const baseline = ctx.getImageData(0, 0, 256, 256).data;
  for (const options of [{ ears: true }, { feet: true }, { ears: true, feet: true }]) {
    const model = prepareBodyModel(source, options);
    const preview = new BaseTexturePreview(model, pixels);
    assert(JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Ear/feet changed rotation bytes");
    for (const [id, state] of preview.traces) {
      const resized = options.feet && footMembers.cat.includes(id);
      assert(state.diameter === (resized ? 34 : 27), "Foot sampling did not follow adjusted BHD size");
      const expected = resized
        ? rawOrientationTrace(source.frameRotations.map(frame => frame[id]), textureFixture.width, textureFixture.height, 34)
        : raw.traces.get(id).trace;
      assert(JSON.stringify(state.trace) === JSON.stringify(expected), "Ear/feet texture orientation used wrong bytes or diameter");
    }
    preview.draw(ctx, 0);
    const first = ctx.getImageData(0, 0, 256, 256).data;
    preview.draw(ctx, 1);
    preview.draw(ctx, 0);
    const back = ctx.getImageData(0, 0, 256, 256).data;
    assert(first.some((v, i) => v !== baseline[i]) && first.every((v, i) => v === back[i]),
      "Ear/foot option did not change pixels or scrub deterministically");
  }
  assert(JSON.stringify(source) === before, "Ear/feet preview mutated source data");
});

function sizingBody() {
  return { ...headBody, moves: [],
    sizing: { baseSizes: [32, 31], sizeOffsets: [0, 5], drawSmallBalls: true, changes: [[], []] } };
}
function ageBody() {
  return { ...sizingBody(), scales: { points: 110, balls: 110 },
    ageScales: { adult: { points: 110, balls: 110 }, juvenile: { points: 87, balls: 96 } } };
}
function ageAnatomyBody() {
  const source = extremityBody("cat", 80, 10);
  source.extensions = { body: -5, face: -5 };
  source.legs = { front: 0, hind: 0 };
  source.ears = { percent: 95 };
  source.head = { percent: 115, balance: 0, pivot: 24, balls: [9, 24],
    baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets] };
  source.sizing = { baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets],
    drawSmallBalls: true, thinFat: [], changes: [[], []] };
  source.scales = { points: 110, balls: 110 };
  const adult = { extensions: { ...source.extensions }, legs: { ...source.legs }, ears: { ...source.ears },
    head: { percent: 115, balance: 0 }, feet: { percent: 80, balance: 10 }, sizeOffsets: [...source.sizing.sizeOffsets],
    moves: [], thinFat: [], projections: [], added: [] };
  const juvenile = { extensions: { body: -14, face: -2 }, legs: { front: -3, hind: 0 }, ears: { percent: 100 },
    head: { percent: 123, balance: 0 }, feet: { percent: 110, balance: 0 }, sizeOffsets: [...adult.sizeOffsets],
    moves: [], thinFat: [], projections: [], added: [] };
  juvenile.sizeOffsets[24] = -4;
  juvenile.sizeOffsets[19] = 0;
  source.ageScales = { scope: "partial-anatomy", adult: { ...source.scales }, juvenile: { points: 87, balls: 96 },
    anatomy: { adult, juvenile } };
  return source;
}
function setAgeAdded(source, juvenile = null) {
  const adult = [];
  for (const ball of source.attachments.balls) {
    ball.fuzz ??= 0;
    let parent = ball.parent, offset = [...ball.offset];
    if (parent >= source.baseBallCount) {
      const previous = adult[parent - source.baseBallCount];
      parent = previous.parent;
      offset = offset.map((value, axis) => (value + previous.offset[axis]) | 0);
    }
    adult.push({ parent, offset, fuzz: ball.fuzz, sizeValue: ball.sizeValue });
  }
  source.ageScales.anatomy.adult.added = adult;
  source.ageScales.anatomy.juvenile.added = juvenile ?? structuredClone(adult);
}
function ageAddedBody() {
  const source = ageAnatomyBody();
  source.attachments.balls = [{ ...headBody.attachments.balls[0], parent: 0, offset: [5, -7, 9],
    sizeReference: null, sizeValue: 20, fuzz: 7 }];
  setAgeAdded(source, [{ parent: 3, offset: [0, 0, -4], sizeValue: 9, fuzz: 0 }]);
  return source;
}
test("age added numeric fields blend by position and retain adult structural and whisker metadata", () => {
  const source = ageAddedBody();
  source.attachments.balls[0].whiskerTip = true;
  source.attachments.whiskers = [{ start: 0, end: 67 }];
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { attachments: true, sizes: true, scales: true, age: 56, ageAnatomy: true });
  const ball = model.balls[67], original = source.attachments.balls[0];
  assert(ball.offset.join() === "3,-4,3" && ball.sizeValue === 15 && ball.fuzz === 4, "Incorrect positional blend");
  for (const field of ["parent", "texture", "colorIndex", "color", "addGroup", "sizeReference", "visible", "whiskerTip"]) {
    assert(ball[field] === original[field], `Age replaced adult ${field}`);
  }
  assert(model.whiskers.some(row => row.start === 0 && row.end === 67), "Added whisker connection lost");
  assert(model.frameRadii[0][67] === (15 * model.sizeStats.scale >> 9), "Own size blended after radius quantization");
  assert(model.ageAnatomyStats.added.changedOffsets === 1 && model.ageAnatomyStats.added.changedSizes === 1 &&
    model.ageAnatomyStats.added.changedFuzz === 1 && model.ageAnatomyStats.added.compatible, "Missing added stats");
  assert(JSON.stringify(source) === before, "Age added preparation mutated its source");
});
test("age added count mismatch retains adult numeric fields instead of fading or appending rows", () => {
  for (const juvenileCount of [0, 2]) {
    const source = ageAddedBody();
    source.ageScales.anatomy.juvenile.added = Array.from({ length: juvenileCount },
      () => ({ parent: 1, offset: [30, 40, 50], sizeValue: 100, fuzz: 10 }));
    const model = prepareBodyModel(source, { attachments: true, sizes: true, scales: true, age: 12, ageAnatomy: true });
    const ball = model.balls[67], stats = model.ageAnatomyStats.added;
    assert(model.balls.length === 68 && ball.offset.join() === "5,-7,9" && ball.sizeValue === 20 && ball.fuzz === 7,
      "Mismatched added lists did not retain all adult parameters");
    assert(!stats.compatible && stats.adultCount === 1 && stats.juvenileCount === juvenileCount &&
      stats.changedOffsets === 0 && stats.changedSizes === 0 && stats.changedFuzz === 0 &&
      model.limitations.some(text => text.includes("count mismatch")), "Mismatch warning or stats missing");
  }
});
test("partial age flattens added chains before rotating while old profiles preserve chained rounding", () => {
  const source = ageAddedBody();
  source.attachments.balls[0].offset = [1, 1, 1];
  source.attachments.balls.push({ ...source.attachments.balls[0], parent: 67, offset: [1, 1, 1] });
  setAgeAdded(source);
  for (const frame of source.frameRotations) frame[0] = [13, 27, -19];
  source.scales = { points: 256, balls: 256 };
  source.ageScales.adult = { ...source.scales };
  source.ageScales.juvenile = { ...source.scales };
  const flags = { attachments: true, sizes: true, scales: true };
  const actual = prepareBodyModel(source, { ...flags, age: 100, ageAnatomy: true });
  const manual = structuredClone(source);
  manual.attachments.balls[1].parent = 0;
  manual.attachments.balls[1].offset = [2, 2, 2];
  const flat = prepareBodyModel(manual, flags), old = prepareBodyModel(source, flags);
  assert(actual.balls[68].parent === 0 && actual.balls[68].offset.join() === "2,2,2" &&
    actual.ageAnatomyStats.added.flattened === 1, "Chain was not flattened");
  assert(JSON.stringify(actual.frames) === JSON.stringify(flat.frames), "Offsets rotated separately before flattening");
  assert(JSON.stringify(actual.frames) !== JSON.stringify(old.frames), "Fixture did not exercise chain rounding");
  assert(JSON.stringify(prepareBodyModel(source, { ...flags, age: 100 }).frames) === JSON.stringify(old.frames),
    "Scale-only profile changed chained behavior");
  source.ageScales.anatomy.juvenile.added[1].offset = [4, 6, 8];
  const halfway = prepareBodyModel(source, { ...flags, age: 56, ageAnatomy: true });
  assert(halfway.balls[68].offset.join() === "3,4,5", "Flattened endpoints did not blend by list position");
});
test("age added sizes feed reference replacement and preserve inactive groups", () => {
  const source = ageAddedBody();
  source.attachments.balls[0].sizeReference = 0;
  source.attachments.balls.push({ ...source.attachments.balls[0], sizeReference: null, addGroup: 1, visible: false });
  setAgeAdded(source);
  source.ageScales.anatomy.juvenile.added.forEach(ball => { ball.sizeValue = 40; });
  const model = prepareBodyModel(source, { attachments: true, sizes: true, scales: true, age: 56, ageAnatomy: true });
  for (const frame of model.frameRadii) {
    assert(frame[67] === frame[0] + (30 * model.sizeStats.scale >> 8), "Reference ignored blended own size");
    assert(frame[68] === 0, "Inactive added group became sized");
  }
  assert(!model.balls[68].visible && model.balls[68].addGroup === 1, "Inactive adult group changed");
});
test("age added endpoints have no early anatomical offset and attachments remain optional", () => {
  const source = ageAddedBody(), flags = { sizes: true, scales: true, ageAnatomy: true };
  for (const age of [0, 6, 12]) {
    const model = prepareBodyModel(source, { ...flags, age });
    const ball = model.attachments.balls[0];
    assert(ball.offset.join() === "0,0,-4" && ball.sizeValue === 9 && ball.fuzz === 0, "Early offset changed added anatomy");
    assert(model.balls.length === source.baseBallCount, "Disabled attachments were constructed");
  }
  const grown = prepareBodyModel(source, { ...flags, age: 100 });
  assert(grown.attachments.balls[0].offset.join() === "5,-7,9" && grown.attachments.balls[0].sizeValue === 20,
    "Age 100 did not restore adult added numeric values");
});
test("age added own sizes and fuzz preserve signed product overflow even at juvenile endpoints", () => {
  const source = ageAddedBody();
  source.attachments.balls[0].sizeValue = -2000000000;
  source.attachments.balls[0].fuzz = 2000000000;
  setAgeAdded(source, [{ parent: 0, offset: [0, 0, 0], sizeValue: 2000000000, fuzz: -2000000000 }]);
  const blend = (a, j, w) => Number(BigInt.asIntN(32, BigInt(a) +
    BigInt.asIntN(32, BigInt.asIntN(32, BigInt(j) - BigInt(a)) * BigInt(w)) / 100n));
  for (const [age, weight] of [[12, 100], [56, 50], [100, 0]]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    const ball = model.attachments.balls[0];
    assert(ball.sizeValue === blend(-2000000000, 2000000000, weight) &&
      ball.fuzz === blend(2000000000, -2000000000, weight), "Added signed interpolation overflow changed");
  }
});
test("malformed age added metadata and adult disagreement fail without affecting older profiles", () => {
  for (const change of [
    source => { source.ageScales.anatomy.juvenile.added = null; },
    source => { source.ageScales.anatomy.adult.added = []; },
    source => { source.ageScales.anatomy.adult.added[0].sizeValue++; },
    source => { source.ageScales.anatomy.juvenile.added[0].offset[0] = 32768; },
    source => { source.ageScales.anatomy.juvenile.added[0].parent = 67; },
    source => { source.ageScales.anatomy.juvenile.added[0].fuzz = 1.5; },
    source => { delete source.attachments.balls[0].fuzz; },
  ]) {
    const source = ageAddedBody();
    change(source);
    let failed = false;
    try { prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true }); }
    catch { failed = true; }
    assert(failed, "Malformed added metadata was silently accepted");
    assert(prepareBodyModel(source, { sizes: true, scales: true, age: 56 }).balls.length === 67,
      "Malformed partial metadata broke scale-only preview");
  }
});
test("partial age anatomy uses adult-based signed interpolation independently for every channel", () => {
  const model = prepareBodyModel(ageAnatomyBody(), { sizes: true, scales: true, age: 56, ageAnatomy: true });
  assert(model.extensions.body === -9 && model.extensions.face === -4 &&
    model.legs.front === -1 && model.legs.hind === 0 && model.ears.percent === 97 &&
    model.head.percent === 119 && model.head.balance === 0 && model.feet.percent === 95 && model.feet.balance === 5,
    "Incorrect anatomical blend or reversed rounding");
  assert(model.sizing.sizeOffsets[24] === 1 && model.sizing.sizeOffsets[19] === 3 &&
    model.ageAnatomyStats.changedBaseOffsets === 2, "Base offset interpolation is incorrect");
});
test("partial anatomy is blended before existing geometry and radius stages and honors their toggles", () => {
  const source = ageAnatomyBody(), before = JSON.stringify(source);
  const flags = { extensions: true, legs: true, head: true, ears: true, feet: true, moves: true,
    attachments: true, projections: true, sizes: true, scales: true };
  const offsets = [...source.sizing.sizeOffsets];
  offsets[24] = 1; offsets[19] = 3;
  const expected = { ...source, extensions: { body: -9, face: -4 }, legs: { front: -1, hind: 0 },
    ears: { percent: 97 }, head: { ...source.head, percent: 119, balance: 0, sizeOffsets: offsets },
    feet: { ...source.feet, percent: 95, balance: 5, sizeOffsets: offsets },
    sizing: { ...source.sizing, sizeOffsets: offsets }, scales: { points: 99, balls: 103 } };
  for (const options of [flags, { sizes: true, scales: true }, { ...flags, head: false, feet: false }]) {
    const actual = prepareBodyModel(source, { ...options, age: 56, ageAnatomy: true });
    const manual = prepareBodyModel(expected, options);
    assert(JSON.stringify(actual.frames) === JSON.stringify(manual.frames) &&
      JSON.stringify(actual.frameRadii) === JSON.stringify(manual.frameRadii), "Blend ran after geometry or ignored toggles");
  }
  assert(JSON.stringify(source) === before, "Partial anatomy mutated source data");
});
test("partial anatomy uses the same juvenile parameters before age 12 without early anatomical offsets", () => {
  const source = ageAnatomyBody();
  for (const age of [0, 6, 11, 12]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    const juvenile = source.ageScales.anatomy.juvenile;
    for (const area of ["extensions", "legs", "ears", "head", "feet"]) {
      for (const key of Object.keys(juvenile[area])) assert(model[area][key] === juvenile[area][key], "Early offset altered anatomy");
    }
    assert(model.sizing.sizeOffsets.join() === juvenile.sizeOffsets.join(), "Early offset altered base sizes");
  }
});
test("partial anatomy without juvenile-only Move preserves adult output at 100 and leaves scale-only unchanged", () => {
  const source = ageAnatomyBody();
  const flags = { sizes: true, scales: true, head: true, feet: true, ears: true, extensions: true, legs: true };
  const adult = prepareBodyModel(source, flags);
  const grown = prepareBodyModel(source, { ...flags, age: 100, ageAnatomy: true });
  assert(JSON.stringify(adult.frames) === JSON.stringify(grown.frames) &&
    JSON.stringify(adult.frameRadii) === JSON.stringify(grown.frameRadii), "Adult endpoint regressed");
  const scalesOnly = prepareBodyModel(source, { ...flags, age: 0 });
  assert(scalesOnly.head.percent === source.head.percent && !scalesOnly.ageAnatomyStats &&
    scalesOnly.sizing.sizeOffsets.join() === source.sizing.sizeOffsets.join(), "Scale-only profile changed anatomy");
  assert(prepareBodyModel(source) === source, "All-off identity changed");
});
test("interpolated enlargement still obeys the native first-percentage caller guard", () => {
  const model = prepareBodyModel(ageAnatomyBody(), { sizes: true, scales: true, feet: true,
    age: 41, ageAnatomy: true });
  assert(model.feet.percent === 100 && model.feet.balance === 4 &&
    !model.feetStats.positions && model.feetStats.pointPercent === 96 && model.feetStats.sizePercent === 104,
    "Age interpolation bypassed the native guard or combined percentage/balance before blending");
});
test("partial age anatomy keeps added definitions and inherited Thin/Fat while references use blended base radii", () => {
  const source = ageAnatomyBody();
  source.sizing.thinFat = [{ ball: 24, thin: -7, fat: 13 }, { ball: 67, thin: -100, fat: 100 }];
  source.ageScales.anatomy.adult.thinFat = source.ageScales.anatomy.juvenile.thinFat = source.sizing.thinFat;
  source.sizing.changes[0] = [{ ball: 24, delta: 11 }];
  source.attachments.balls = [{ ...headBody.attachments.balls[0], parent: 24, sizeReference: 24 }];
  setAgeAdded(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, feet: true,
    attachments: true, age: 56, ageAnatomy: true, fatness: 100 });
  assert(model.frameRadii[0][24] === 12 && model.frameRadii[0][67] === 13 &&
    model.frameRadii[1][24] === 10 && model.frameRadii[1][67] === 11, "Incorrect order of blended offsets, fatness or references");
  assert(model.balls[67].sizeValue === 4 && JSON.stringify(model.sizing.thinFat) === JSON.stringify(source.sizing.thinFat),
    "Partial profile changed inherited sizing channels");
});
test("partial anatomy preserves signed product overflow at the juvenile endpoint", () => {
  const source = ageAnatomyBody();
  source.extensions.body = source.ageScales.anatomy.adult.extensions.body = 0;
  source.ageScales.anatomy.juvenile.extensions.body = 2147483647;
  source.ageScales.anatomy.juvenile.sizeOffsets[0] = 2147483647;
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true });
  assert(model.extensions.body === -1 && model.sizing.sizeOffsets[0] === -1,
    "Juvenile endpoint bypassed signed subtraction/product overflow");
});
test("partial anatomy validates scope, alignment, adult agreement and explicit age dependency", () => {
  const flags = { sizes: true, scales: true, age: 12, ageAnatomy: true };
  for (const mutate of [
    source => { source.ageScales.scope = "scales-only"; },
    source => { delete source.ageScales.anatomy; },
    source => { source.ageScales.anatomy.adult.head.percent++; },
    source => { source.ageScales.anatomy.juvenile.feet.balance = .5; },
    source => { source.ageScales.anatomy.juvenile.legs.front = 2147483648; },
    source => { source.ageScales.anatomy.juvenile.sizeOffsets.pop(); },
    source => { source.feet.sizeOffsets[0]++; },
  ]) {
    const source = ageAnatomyBody(); mutate(source);
    let message = "";
    try { prepareBodyModel(source, flags); } catch (error) { message = error.message; }
    assert(message.includes("Partial age anatomy requires"), "Malformed anatomy accepted");
  }
  for (const options of [{ ageAnatomy: true }, { ...flags, sizes: false }, { ...flags, scales: false },
    { ...flags, ageAnatomy: "yes" }]) {
    let rejected = false;
    try { prepareBodyModel(ageAnatomyBody(), options); } catch { rejected = true; }
    assert(rejected, "Invalid partial age dependency accepted");
  }
});
function ageMoveBody(adult, juvenile) {
  const source = ageAnatomyBody();
  source.moves = source.ageScales.anatomy.adult.moves = adult;
  source.ageScales.anatomy.juvenile.moves = juvenile;
  return source;
}
function ageProjectionBody(adult, juvenile) {
  const source = ageAnatomyBody();
  source.projections = source.ageScales.anatomy.adult.projections = adult;
  source.ageScales.anatomy.juvenile.projections = juvenile;
  source.scales = source.ageScales.adult = source.ageScales.juvenile = { points: 256, balls: 256 };
  source.rawFrames[0][0] = [0, 0, 0];
  source.rawFrames[0][1] = [10, 0, 0];
  source.frameRotations[0][1] = [0, 0, 0];
  source.frames = source.rawFrames.map(frame => frame.map(point => [...point]));
  return source;
}
test("age Project Ball blends positional duplicates independently before sequential projection", () => {
  const source = ageProjectionBody([
    { anchor: 0, target: 1, percent: 100 }, { anchor: 0, target: 1, percent: 80 },
  ], [
    { anchor: 0, target: 1, percent: 50 }, { anchor: 0, target: 1, percent: 30 },
  ]);
  const before = JSON.stringify(source);
  const flags = { sizes: true, scales: true, age: 56, ageAnatomy: true };
  const model = prepareBodyModel(source, { ...flags, projections: true });
  assert(model.projections.map(row => row.percent).join() === "75,55" && model.frames[0][1][0] === 3,
    "Projection rows were deduplicated, matched by key, reordered or applied before blending");
  const off = prepareBodyModel(source, flags);
  assert(off.frames[0][1][0] === 10 && !off.projectionStats, "Projection checkbox was ignored");
  assert(JSON.stringify(model.frameRadii) === JSON.stringify(off.frameRadii) &&
    JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Projection changed sizes or rotations");
  assert(JSON.stringify(model.ageAnatomyStats.projections) ===
    JSON.stringify({ matched: 2, mismatched: [], adultOnly: 0, juvenileOnly: 0 }), "Incorrect projection statistics");
  assert(JSON.stringify(source) === before, "Age projection mutated source metadata or frames");
});
test("age Project Ball mismatched slots fade adult rules and report ignored juvenile endpoints without searching", () => {
  const source = ageProjectionBody([
    { anchor: 0, target: 1, percent: 80 }, { anchor: 1, target: 2, percent: 70 },
  ], [
    { anchor: 1, target: 2, percent: 20 }, { anchor: 0, target: 1, percent: 40 },
  ]);
  for (const [age, expected] of [[0, "100,100"], [12, "100,100"], [56, "90,85"], [100, "80,70"]]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    assert(model.projections.map(row => row.percent).join() === expected &&
      model.projections.map(row => row.target).join() === "1,2", "Mismatch was searched, appended or faded incorrectly");
    assert(model.ageAnatomyStats.projections.matched === 0 &&
      model.ageAnatomyStats.projections.mismatched.join() === "0,1" &&
      model.limitations.some(text => text.includes("mismatch in source rows 1, 2")), "Mismatch warning was lost");
  }
});
test("age Project Ball fades adult-only and juvenile-only rows to and from neutral 100 percent", () => {
  const row = { anchor: 0, target: 1, percent: 40 };
  for (const [age, adultPercent, childPercent] of [[0, 100, 40], [12, 100, 40], [56, 70, 70], [100, 40, 100]]) {
    for (const [adult, child, expected, side] of [[[row], [], adultPercent, "adultOnly"], [[], [row], childPercent, "juvenileOnly"]]) {
      const model = prepareBodyModel(ageProjectionBody(adult, child), { sizes: true, scales: true, age, ageAnatomy: true });
      assert(model.projections.length === 1 && model.projections[0].percent === expected &&
        model.ageAnatomyStats.projections[side] === 1, "Unmatched Project Ball did not fade toward neutrality");
    }
  }
  const source = ageProjectionBody([], [row]);
  const flags = { sizes: true, scales: true, projections: true };
  const adult = prepareBodyModel(source, flags);
  const grown = prepareBodyModel(source, { ...flags, age: 100, ageAnatomy: true });
  assert(JSON.stringify(adult.frames) === JSON.stringify(grown.frames), "Neutral juvenile-only row changed the adult endpoint");
});
test("age Project Ball preserves signed interpolation overflow and blends percentages rather than final coordinates", () => {
  for (const [adult, child, age, expected] of [[0, 2147483647, 12, -1], [100, 99, 56, 100],
    [-2147483648, 2147483647, 56, -2147483648]]) {
    const source = ageProjectionBody([{ anchor: 0, target: 1, percent: adult }], [{ anchor: 0, target: 1, percent: child }]);
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    assert(model.projections[0].percent === expected, "Native signed subtraction, product or truncation changed");
  }
  const source = ageProjectionBody([{ anchor: 0, target: 1, percent: 100 }], [{ anchor: 0, target: 1, percent: 0 }]);
  source.rawFrames[0][1] = [3, -3, 0];
  const model = prepareBodyModel(source, { sizes: true, scales: true, projections: true, age: 56, ageAnatomy: true });
  assert(model.frames[0][1].join() === "1,-1,0", "Final adult/juvenile coordinates were interpolated instead of the percentage");
});
test("age Project Ball keeps two-pass order and does not rebuild children after added or added-to-base projection", () => {
  const adult = [{ anchor: 0, target: 67, percent: 100 }, { anchor: 67, target: 1, percent: 100 },
    { anchor: 0, target: 1, percent: 100 }];
  const source = ageProjectionBody(adult, adult.map(row => ({ ...row, percent: 0 })));
  source.rawFrames[0][1] = [100, 0, 0];
  source.attachments.balls = [
    { ...headBody.attachments.balls[0], parent: 1, offset: [10, 0, 0], sizeReference: null },
    { ...headBody.attachments.balls[0], parent: 67, offset: [10, 0, 0], sizeReference: null },
  ];
  setAgeAdded(source);
  const flags = { sizes: true, scales: true, projections: true, age: 56, ageAnatomy: true };
  const model = prepareBodyModel(source, { ...flags, attachments: true });
  assert([1, 67, 68].map(id => model.frames[0][id][0]).join() === "40,30,70", "Age rules broke the native two-pass pipeline");
  assert(model.projectionStats.base === 1 && model.projectionStats.added === 2, "Wrong pass counts");
  const base = prepareBodyModel(source, flags);
  assert(base.frames[0][1][0] === 50 && base.projectionStats.excluded === 2, "Disabled attachments still received projections");
  source.attachments.balls[0].addGroup = 1;
  let message = "";
  try { prepareBodyModel(source, { ...flags, attachments: true }); } catch (error) { message = error.message; }
  assert(message.includes("inactive attachment groups"), "Age rules bypassed unsupported-group validation");
});
test("age Project Ball validates all metadata but old profiles remain independent of juvenile projections", () => {
  const row = { anchor: 0, target: 1, percent: 100 };
  for (const rows of [undefined, [null], [{ ...row, target: 67 }], [{ ...row, anchor: -1 }],
    [{ ...row, percent: .5 }], [{ ...row, percent: 2147483648 }], Array(513).fill(row)]) {
    const source = ageProjectionBody([row], rows);
    let message = "";
    try { prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch (error) { message = error.message; }
    assert(message.includes("Project Ball"), "Invalid age projection metadata accepted while projection was off");
    for (const age of [null, 12, 100]) {
      const model = prepareBodyModel(source, { sizes: true, scales: true, projections: true, age });
      assert(model.projections === source.projections && !model.ageAnatomyStats, "Old profile inspected juvenile metadata");
    }
  }
  for (const changed of [[{ ...row, percent: 90 }], [{ ...row, anchor: 1 }], []]) {
    const source = ageProjectionBody([row], [row]);
    source.ageScales.anatomy.adult.projections = changed;
    let message = "";
    try { prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch (error) { message = error.message; }
    assert(message.includes("does not match the adult rows"), "Adult projection disagreement was accepted");
  }
  const source = ageProjectionBody(Array(511).fill(row), Array(512).fill(row));
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true });
  assert(model.projections.length === 512 && model.ageAnatomyStats.projections.juvenileOnly === 1,
    "Valid maximum-length lists were unioned or truncated");
});
test("age Move matches target and reference rather than row number and retains unmatched rows", () => {
  const source = ageMoveBody([
    { target: 1, reference: 0, offset: [10, 0, 0] },
    { target: 1, reference: 1, offset: [20, 0, 0] },
    { target: 2, reference: 2, offset: [5, 0, 0] },
  ], [
    { target: 1, reference: 1, offset: [40, 0, 0] },
    { target: 1, reference: 0, offset: [0, 0, 0] },
    { target: 3, reference: 3, offset: [7, -3, 1] },
  ]);
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true });
  assert(model.moves.map(row => row.offset[0]).join() === "5,30,5,7" &&
    model.moves.map(row => row.reference).join() === "0,1,2,3", "Move matching/order or unmatched policy is incorrect");
  assert(JSON.stringify(model.ageAnatomyStats.moves) === JSON.stringify({ matched: 2, adultOnly: 1, juvenileOnly: 1 }),
    "Age Move statistics are incorrect");
  assert(JSON.stringify(source) === before, "Move averaging mutated source rows");
});
test("age Move preserves adult duplicates, first juvenile matches and juvenile-only duplicates at every age", () => {
  const source = ageMoveBody([
    { target: 1, reference: 0, offset: [10, 0, 0] },
    { target: 1, reference: 0, offset: [20, 0, 0] },
  ], [
    { target: 1, reference: 0, offset: [30, 0, 0] },
    { target: 1, reference: 0, offset: [99, 0, 0] },
    { target: 3, reference: 3, offset: [5, 0, 0] },
    { target: 3, reference: 3, offset: [7, 0, 0] },
  ]);
  for (const [age, expected] of [[0, "30,30,5,7"], [12, "30,30,5,7"], [56, "20,25,5,7"], [100, "10,20,5,7"]]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    assert(model.moves.map(row => row.offset[0]).join() === expected, `Native duplicate semantics lost at ${age}`);
    assert(model.limitations.some(text => text.includes("even at age 100")), "Native endpoint difference was not disclosed");
  }
});
test("empty age Move lists retain the other endpoint without fading and signed-short interpolation rounds natively", () => {
  const row = { target: 1, reference: 0, offset: [-32768, 32767, 0] };
  for (const [adult, juvenile] of [[[row], []], [[], [row]], [[], []]]) {
    const source = ageMoveBody(adult, juvenile);
    const model = prepareBodyModel(source, { sizes: true, scales: true, age: 100, ageAnatomy: true });
    assert(JSON.stringify(model.moves) === JSON.stringify([...adult, ...juvenile]), "Unmatched endpoint faded away");
  }
  const source = ageMoveBody([row], [{ ...row, offset: [32767, -32768, 0] }]);
  assert(prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true }).moves[0].offset.join() === "-1,0,0",
    "Move interpolation used reversed rounding");
});
test("age Move replaces prototype shifts even with all geometry toggles off and supports rotated comparison", () => {
  const source = ageMoveBody([{ target: 1, reference: 0, offset: [10, 0, 0] }],
    [{ target: 1, reference: 0, offset: [20, 0, 0] }]);
  source.rawFrames[0][1] = [100, 0, 0];
  source.frames = source.rawFrames.map(frame => frame.map(point => [...point]));
  source.frames.forEach(frame => { frame[1][0] += 10; });
  source.frameRotations[0][0] = [0, 64, 0];
  const flags = { sizes: true, scales: true, age: 56, ageAnatomy: true };
  const fixed = prepareBodyModel(source, flags);
  assert(fixed.frames[0][1][0] === 44 && !fixed.moveStats, "Blended fixed Move was omitted or added twice");
  const manual = { ...source, moves: [{ target: 1, reference: 0, offset: [15, 0, 0] }],
    scales: { points: 99, balls: 103 } };
  assert(JSON.stringify(prepareBodyModel(source, { ...flags, moves: true }).frames) ===
    JSON.stringify(prepareBodyModel(manual, { sizes: true, scales: true, moves: true }).frames),
    "Rotated age Move used the wrong stage or reference");
});
test("age Move validates both lists, adult agreement and the combined preview limit", () => {
  for (const mutate of [
    source => { source.ageScales.anatomy.juvenile.moves = null; },
    source => { source.ageScales.anatomy.adult.moves = [{ target: 1, reference: 0, offset: [1, 0, 0] }]; },
    source => { source.ageScales.anatomy.juvenile.moves = [{ target: 67, reference: 0, offset: [0, 0, 0] }]; },
    source => { source.ageScales.anatomy.juvenile.moves = [{ target: 0, reference: 0, offset: [32768, 0, 0] }]; },
  ]) {
    const source = ageAnatomyBody(); mutate(source);
    let rejected = false;
    try { prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch { rejected = true; }
    assert(rejected, "Invalid age Move metadata accepted");
  }
  const source = ageMoveBody(Array.from({ length: 512 }, () => ({ target: 0, reference: 0, offset: [0, 0, 0] })),
    [{ target: 1, reference: 1, offset: [0, 0, 0] }]);
  let message = "";
  try { prepareBodyModel(source, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch (error) { message = error.message; }
  assert(message.includes("union exceeds the 512-rule"), "Oversized native union was silently truncated");
});
test("age Thin/Fat zero-fills missing entries and resolves duplicate rows before interpolating", () => {
  const source = ageAnatomyBody();
  source.sizing.thinFat = source.ageScales.anatomy.adult.thinFat = [
    { ball: 0, thin: -15, fat: 18 }, { ball: 1, thin: -4, fat: 8 },
  ];
  source.ageScales.anatomy.juvenile.thinFat = [{ ball: 1, thin: -6, fat: 4 }, { ball: 1, thin: -8, fat: 2 }];
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true, fatness: 25 });
  assert(JSON.stringify(model.sizing.thinFat) === JSON.stringify([
    { ball: 0, thin: -8, fat: 9 }, { ball: 1, thin: -6, fat: 5 },
  ]) && model.ageAnatomyStats.changedThinFat === 2, "Thin/Fat table interpolation or reset semantics are incorrect");
  const neutral = prepareBodyModel(source, { sizes: true, scales: true, age: 56, ageAnatomy: true });
  assert(JSON.stringify(model.frames) === JSON.stringify(neutral.frames), "Fatness changed coordinates");
  assert(JSON.stringify(source) === before, "Thin/Fat interpolation mutated source metadata");
});
test("age Thin/Fat interpolation precedes fatness rounding and respects added-reference exceptions", () => {
  const source = ageAnatomyBody();
  source.scales = source.ageScales.adult = source.ageScales.juvenile = { points: 256, balls: 256 };
  for (const spec of [source.sizing, source.head, source.feet]) spec.baseSizes[0] = 1;
  for (const spec of [source.sizing, source.head, source.feet, source.ageScales.anatomy.adult, source.ageScales.anatomy.juvenile]) {
    spec.sizeOffsets[0] = 0;
  }
  source.sizing.drawSmallBalls = false;
  source.attachments.balls = [
    { ...headBody.attachments.balls[0], parent: 0, sizeReference: 0 },
    { ...headBody.attachments.balls[0], parent: 0, sizeReference: null },
  ];
  setAgeAdded(source);
  source.ageScales.anatomy.juvenile.thinFat = [
    { ball: 0, thin: 0, fat: 2 }, { ball: 67, thin: 0, fat: 200 }, { ball: 68, thin: 0, fat: 200 },
  ];
  const model = prepareBodyModel(source, { sizes: true, scales: true, attachments: true, age: 56, ageAnatomy: true, fatness: 75 });
  assert(model.frameRadii[0][0] === 1 && model.frameRadii[0][67] === 5 && model.frameRadii[0][68] === 27,
    "Fatness was interpolated after adjustment or a referenced added ball used its own Thin/Fat offset");
  const neutral = prepareBodyModel(source, { sizes: true, scales: true, attachments: true, age: 56, ageAnatomy: true });
  assert(neutral.frameRadii[0][0] === 0, "Neutral fatness applied a juvenile offset");
});
test("age Thin/Fat retains signed product overflow at juvenile ages and rejects invalid endpoint metadata", () => {
  const source = ageAnatomyBody();
  source.ageScales.anatomy.juvenile.thinFat = [{ ball: 0, thin: 2147483647, fat: 2147483647 }];
  for (const age of [0, 12]) {
    const model = prepareBodyModel(source, { sizes: true, scales: true, age, ageAnatomy: true });
    assert(model.sizing.thinFat[0].thin === -1 && model.sizing.thinFat[0].fat === -1, "Native endpoint product overflow skipped");
  }
  for (const rows of [null, [{ ball: 67, thin: 0, fat: 0 }], [{ ball: 0, thin: .5, fat: 0 }],
    [{ ball: 0, thin: 0, fat: 2147483648 }]]) {
    const bad = ageAnatomyBody(); bad.ageScales.anatomy.juvenile.thinFat = rows;
    let rejected = false;
    try { prepareBodyModel(bad, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch { rejected = true; }
    assert(rejected, "Invalid age Thin/Fat metadata accepted");
  }
  const mismatch = ageAnatomyBody();
  mismatch.ageScales.anatomy.adult.thinFat = [{ ball: 0, thin: -1, fat: 1 }];
  let message = "";
  try { prepareBodyModel(mismatch, { sizes: true, scales: true, age: 12, ageAnatomy: true }); } catch (error) { message = error.message; }
  assert(message.includes("does not match the adult tables"), "Adult Thin/Fat disagreement accepted");
});
test("resolved size overrides compose with BHD enlargement, fatness, frame deltas and added references", () => {
  const source = sizingBody();
  source.sizing = { ...source.sizing, sizeOffsets: [0, -5],
    thinFat: [{ ball: 1, thin: -7, fat: 13 }, { ball: 2, thin: -100, fat: 100 }],
    changes: [[{ ball: 1, delta: 3 }], []] };
  source.head = { ...source.head, sizeOffsets: [0, -5] };
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], sizeValue: 8 }] };
  source.scales = { points: 110, balls: 130 };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, fatness: 100 });
  assert(model.frameRadii[0].join() === "8,12,16" && model.frameRadii[1].join() === "8,12,16",
    "Override replaced BHD diameter, added to the old offset or changed referenced own-size arithmetic");
  const thin = prepareBodyModel(source, { sizes: true, head: true, attachments: true, fatness: 0 });
  assert(thin.frameRadii[0].join() === "16,15,23" && thin.frameRadii[1].join() === "16,14,22",
    "Thin/Fat did not use the replaced offset or referenced ball used its own Thin/Fat row");
  assert(JSON.stringify(source) === before, "Resolved overrides mutated the source");
});
test("resolved negative added size overrides remain signed and do not turn inactive groups visible", () => {
  const source = sizingBody();
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], sizeValue: -10, sizeReference: null }] };
  assert(prepareBodyModel(source, { attachments: true, sizes: true }).frameRadii[0][2] === 0,
    "Negative own-size override was treated as an absent value");
  source.attachments.balls[0] = { ...source.attachments.balls[0], sizeValue: 40, addGroup: 1, visible: false };
  const inactive = prepareBodyModel(source, { attachments: true, sizes: true });
  assert(inactive.frameRadii[0][2] === 0 && inactive.frames[0][2].every(value => value === 0x5000),
    "Override activated a hidden group");
});
test("native age scales use the juvenile threshold, adult-based interpolation and early offsets", () => {
  for (const [age, points, balls, weight, offset] of [
    [0, 63, 72, 100, -24], [6, 75, 84, 100, -12], [11, 85, 94, 100, -2],
    [12, 87, 96, 100, 0], [13, 88, 97, 99, 0], [30, 92, 99, 80, 0],
    [56, 99, 103, 50, 0], [99, 110, 110, 2, 0], [100, 110, 110, 0, 0],
  ]) {
    const model = prepareBodyModel(ageBody(), { sizes: true, scales: true, age });
    assert(model.scaleStats.points === points && model.scaleStats.balls === balls &&
      model.ageStats.juvenileWeight === weight && model.ageStats.earlyOffset === offset, `Wrong age curve at ${age}`);
  }
});
test("age-adjusted factors drive coordinates and pre-quantization radii without mutating adult metadata", () => {
  const source = { ...ageBody(), frames: [[[257, -257, 256], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 0 });
  assert(model.frames[0][0].join() === "63,-64,63" && model.frameRadii[0].join() === "4,5",
    "Age affected only statistics or scaled already-quantized radii");
  assert(JSON.stringify(source) === before &&
    JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Age changed source or rotations");
});
test("age 100 is identical to the adult scale profile while disabled age needs no juvenile metadata", () => {
  const source = ageBody();
  const old = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true });
  const grown = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, age: 100 });
  assert(JSON.stringify(old.frames) === JSON.stringify(grown.frames) &&
    JSON.stringify(old.frameRadii) === JSON.stringify(grown.frameRadii) && !old.ageStats, "Adult compatibility changed");
  source.ageScales = null;
  assert(prepareBodyModel(source) === source &&
    prepareBodyModel(source, { sizes: true, scales: true }).scaleStats.points === 110, "Unused age metadata became mandatory");
});
test("age scale interpolation retains signed product overflow even at the juvenile endpoint", () => {
  const source = { ...sizingBody(), scales: { points: 0, balls: 130 },
    ageScales: { adult: { points: 0, balls: 130 }, juvenile: { points: 2147483647, balls: 130 } } };
  assert(prepareBodyModel(source, { sizes: true, scales: true, age: 12 }).scaleStats.points === -1 &&
    prepareBodyModel(source, { sizes: true, scales: true, age: 0 }).scaleStats.points === -25,
    "Juvenile endpoint bypassed native imul overflow");
});
test("age scales do not assume juvenile point factors are smaller than adult factors", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 130 },
    ageScales: { adult: { points: 100, balls: 130 }, juvenile: { points: 105, balls: 115 } } };
  const model = prepareBodyModel(source, { sizes: true, scales: true, age: 56 });
  assert(model.scaleStats.points === 102 && model.scaleStats.balls === 123, "Growth incorrectly forced monotonic enlargement");
});
test("age scales compose with adult head enlargement, fatness and added size references", () => {
  const source = ageBody();
  source.sizing.thinFat = [{ ball: 1, thin: -7, fat: 13 }];
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, fatness: 100, age: 0 });
  assert(model.frameRadii[0].join() === "4,8,9", "Age factor applied at the wrong sizing stage");
  assert(model.headStats.sizePercent === 130 && model.sizeStats.fatness === 100, "Scale-only profile changed adult anatomy");
});
test("age validates its parameter, profile dependency and endpoint metadata", () => {
  for (const age of [-1, 101, .5, NaN, false, "12"]) {
    let message = "";
    try { prepareBodyModel(ageBody(), { sizes: true, scales: true, age }); } catch (error) { message = error.message; }
    assert(message.includes("integer from 0 through 100"), "Invalid native age accepted");
  }
  for (const flags of [{}, { sizes: true }, { scales: true }]) {
    let message = "";
    try { prepareBodyModel(ageBody(), { ...flags, age: 12 }); } catch (error) { message = error.message; }
    assert(message.includes("Age scales require"), "Age silently ignored without its required profile");
  }
  for (const ageScales of [null, {}, { adult: { points: 111, balls: 110 }, juvenile: { points: 87, balls: 96 } },
    { adult: { points: 110, balls: 110 }, juvenile: { points: .5, balls: 96 } },
    { adult: { points: 110, balls: 110 }, juvenile: { points: 87, balls: 2147483648 } }]) {
    let rejected = false;
    try { prepareBodyModel({ ...ageBody(), ageScales }, { sizes: true, scales: true, age: 12 }); } catch { rejected = true; }
    assert(rejected, "Invalid or mismatched age endpoint metadata accepted");
  }
});
test("native fatness uses two endpoint curves with subtraction after signed division", () => {
  const source = sizingBody();
  source.sizing.baseSizes[0] = 33;
  source.sizing.thinFat = [{ ball: 0, thin: -15, fat: 18 }];
  const before = JSON.stringify(source);
  for (const [fatness, expected] of [[0, 9], [1, 9], [25, 12], [49, 16], [50, 16], [51, 17], [75, 21], [100, 25]]) {
    const model = prepareBodyModel(source, { sizes: true, fatness });
    assert(model.frameRadii[0].join() === `${expected},18` && model.sizeStats.fatness === fatness,
      `Wrong native Thin/Fat subtraction or rounding at ${fatness}`);
    assert(JSON.stringify(model.frames) === JSON.stringify(source.frames) &&
      JSON.stringify(model.frameRotations) === JSON.stringify(source.frameRotations), "Fatness moved geometry or rotations");
  }
  assert(JSON.stringify(source) === before, "Fatness accumulated offsets in source metadata");
});
test("neutral fatness preserves old models without requiring Thin/Fat metadata", () => {
  const source = sizingBody();
  source.sizing.thinFat = null;
  assert(prepareBodyModel(source) === source, "Default opt-out changed");
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0].join() === "16,18", "Neutral compatibility lost");
  source.sizing.thinFat = [{ ball: 0, thin: -2147483648, fat: 2147483647 }];
  assert(prepareBodyModel(source, { sizes: true, fatness: 50 }).frameRadii[0][0] === 16,
    "Neutral branch evaluated an overflowing endpoint product");
});
test("fatness endpoint products overflow before signed division", () => {
  const source = sizingBody();
  source.sizing.thinFat = [{ ball: 0, thin: -2147483648, fat: 2147483647 }];
  assert(prepareBodyModel(source, { sizes: true, fatness: 75 }).frameRadii[0][0] === 64 &&
    prepareBodyModel(source, { sizes: true, fatness: 25 }).frameRadii[0][0] === 0, "Native imul overflow lost");
});
test("fatness precedes frame changes and breed factors without enlarging the offsets", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 175 } };
  source.sizing.thinFat = [{ ball: 1, thin: -7, fat: 13 }, { ball: 2, thin: -100, fat: 300 }];
  source.sizing.changes[0] = [{ ball: 1, delta: 5 }, { ball: 1, delta: 3 }];
  const model = prepareBodyModel(source, { sizes: true, scales: true, head: true, attachments: true, fatness: 100 });
  assert(model.frameRadii[0].join() === "10,20,22" && model.frameRadii[1].join() === "10,19,21",
    "Fatness was enlarged with BHD sizes, applied after scale, accumulated, or leaked into referenced own size");
});
test("unreferenced added balls use their own fatness while references replace it", () => {
  for (const [group, reference, expected] of [[0, null, 17], [0, 1, 27], [1, null, 0], [1, 1, 23]]) {
    const source = sizingBody();
    source.sizing.thinFat = [{ ball: 1, thin: 0, fat: 10 }, { ball: 2, thin: 0, fat: 30 }];
    source.attachments = { ...source.attachments, balls: [
      { ...source.attachments.balls[0], addGroup: group, visible: group === 0, sizeReference: reference },
    ] };
    const model = prepareBodyModel(source, { sizes: true, attachments: true, fatness: 100 });
    assert(model.frameRadii[0][2] === expected, "Wrong active/inactive or referenced added fatness");
    if (group) assert(!model.balls[2].visible && model.frames[0][2].join() === "20480,20480,20480", "Fatness activated group");
  }
});
test("Thin/Fat duplicates overwrite and excluded added rows do not change base balls", () => {
  const source = sizingBody();
  source.sizing.thinFat = [{ ball: 0, thin: -10, fat: 30 }, { ball: 0, thin: 0, fat: 0 },
    { ball: 2, thin: -100, fat: 100 }];
  assert(prepareBodyModel(source, { sizes: true, fatness: 100 }).frameRadii[0].join() === "16,18",
    "Duplicate records accumulated or excluded additions changed base radii");
  source.sizing.thinFat = [];
  assert(prepareBodyModel(source, { sizes: true, fatness: 0 }).frameRadii[0].join() === "16,18", "Missing rows were not zero");
});
test("fatness validates its bounded parameter and native sizing dependency", () => {
  for (const fatness of [-1, 101, 1.5, NaN, Infinity, "50", null]) {
    let message = "";
    try { prepareBodyModel(sizingBody(), { sizes: true, fatness }); } catch (error) { message = error.message; }
    assert(message.includes("integer from 0 through 100"), "Invalid fatness accepted");
  }
  let message = "";
  try { prepareBodyModel(sizingBody(), { fatness: 0 }); } catch (error) { message = error.message; }
  assert(message.includes("requires native frame sizing"), "Non-neutral fatness silently ignored without sizing");
});
test("non-neutral fatness rejects malformed Thin/Fat metadata", () => {
  for (const thinFat of [undefined, null, {}, [null], [{ ball: 3, thin: 0, fat: 0 }],
    [{ ball: -1, thin: 0, fat: 0 }], [{ ball: 0, thin: .5, fat: 0 }],
    [{ ball: 0, thin: 0, fat: 2147483648 }], [{ ball: 0, thin: 0, fat: NaN }],
    Array(513).fill({ ball: 0, thin: 0, fat: 0 })]) {
    const source = sizingBody();
    source.sizing.thinFat = thinFat;
    let rejected = false;
    try { prepareBodyModel(source, { sizes: true, fatness: 75 }); } catch { rejected = true; }
    assert(rejected, "Malformed Thin/Fat data accepted");
  }
});
test("breed default scaling uses separate /256 coordinate and ball factors", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 130 },
    frames: [[[257, -257, 3], [0, 0, 0]], [[-3, 3, 256], [0, 0, 0]]] };
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true, scales: true });
  assert(model.frames[0][0].join() === "100,-101,1" && model.frames[1][0].join() === "-2,1,100",
    "Point factors used percentages or truncation instead of signed shifts");
  assert(model.frameRadii[0].join() === "8,9" && model.sizeStats.scale === 130 &&
    model.scaleStats.points === 100, "Ball factor applied after quantizing radius or confused with point factor");
  assert(JSON.stringify(source) === before, "Scaling mutated source");
});
test("neutral scale profile remains unchanged and does not require breed metadata", () => {
  const source = { ...sizingBody(), scales: null };
  assert(prepareBodyModel(source) === source, "Opt-out identity changed");
  const neutral = prepareBodyModel(source, { sizes: true });
  const explicit = prepareBodyModel({ ...source, scales: { points: 256, balls: 256 } }, { sizes: true, scales: true });
  assert(JSON.stringify(neutral.frames) === JSON.stringify(explicit.frames) &&
    JSON.stringify(neutral.frameRadii) === JSON.stringify(explicit.frameRadii) &&
    neutral.sizeStats.scale === 256 && !neutral.scaleStats, "Neutral arithmetic changed");
});
test("breed point scaling preserves signed product overflow and short storage", () => {
  for (const [factor, point, expected] of [[512, 32767, -2], [2147483647, 2, -1],
    [-256, 3, -3], [0, 123, 0], [-2147483648, 1, 0]]) {
    const source = { ...sizingBody(), scales: { points: factor, balls: 256 },
      frames: [[[point, point, point], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] };
    assert(prepareBodyModel(source, { sizes: true, scales: true }).frames[0][0].every(value => value === expected),
      "Native fixed-point coordinate overflow or storage changed");
  }
});
test("breed scaling runs after Move, both projection passes and added parent offsets", () => {
  const source = { ...sizingBody(), moves: headBody.moves, scales: { points: 100, balls: 130 },
    projections: [{ anchor: 0, target: 1, percent: 125 }, { anchor: 1, target: 2, percent: 80 }] };
  const options = { head: true, moves: true, attachments: true, projections: true, sizes: true };
  const neutral = prepareBodyModel(source, options);
  const model = prepareBodyModel(source, { ...options, scales: true });
  const expected = neutral.frames.map(frame => frame.map(point => point.map(value => (Math.imul(value, 100) >> 8) << 16 >> 16)));
  assert(JSON.stringify(model.frames) === JSON.stringify(expected), "Scaling ran before native geometry stages");
  assert(JSON.stringify(model.frameRotations) === JSON.stringify(neutral.frameRotations), "Uniform scale changed rotations");
  assert(model.frameRadii[0].join() === "8,11,13", "Head and added reference did not use original diameters");
});
test("breed ball factors apply to deltas and referenced own sizes before final clamping", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 128 } };
  source.sizing.baseSizes[0] = 600;
  source.sizing.changes[1] = [{ ball: 0, delta: -4 }];
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], sizeValue: -200, sizeReference: 0 }] };
  const model = prepareBodyModel(source, { sizes: true, scales: true, attachments: true });
  assert(model.frameRadii[0].join() === "64,9,50" && model.frameRadii[1].join() === "64,9,49",
    "Breed sizes were scaled after clamping or lost the full own-size offset");
});
test("zero and negative breed ball factors retain native small-ball correction order", () => {
  for (const balls of [0, -1, 2147483647]) {
    const source = { ...sizingBody(), scales: { points: 256, balls } };
    source.sizing.baseSizes = [2, 0];
    source.sizing.sizeOffsets = [0, 0];
    assert(prepareBodyModel(source, { sizes: true, scales: true }).frameRadii[0].join() === "1,0",
      "Small-ball correction lost after signed factor multiplication");
    source.sizing.drawSmallBalls = false;
    assert(prepareBodyModel(source, { sizes: true, scales: true }).frameRadii[0].join() === "0,0",
      "Disabled correction still forced a visible ball");
  }
});
test("breed scaling leaves inactive attachment sentinel coordinates hidden and unscaled", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 130 } };
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], visible: false, addGroup: 1 }] };
  const model = prepareBodyModel(source, { sizes: true, scales: true, attachments: true });
  assert(model.frames.every(frame => frame[2].join() === "20480,20480,20480") &&
    !model.balls[2].visible && model.frameRadii[0][2] === 9, "Scaling moved or activated an inactive group");
});
test("breed sizing multiplies odd original diameters before any radius quantization", () => {
  const source = { ...sizingBody(), scales: { points: 100, balls: 175 } };
  source.sizing.baseSizes = [3, 5];
  source.sizing.sizeOffsets = [0, 0];
  source.sizing.drawSmallBalls = false;
  assert(prepareBodyModel(source, { sizes: true, scales: true }).frameRadii[0].join() === "1,1",
    "Breed factor multiplied already-quantized neutral radii");
});
test("breed scaling composes disjoint head and feet sizes before dynamic changes", () => {
  const source = extremityBody();
  source.scales = { points: 150, balls: 175 };
  source.head = { ...source.feet, pivot: 24, balls: [9] };
  source.sizing = { baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets],
    drawSmallBalls: true, changes: [[{ ball: 9, delta: 3 }, { ball: 19, delta: 3 }], []] };
  const model = prepareBodyModel(source, { head: true, feet: true, sizes: true, scales: true });
  assert(model.frameRadii[0][9] === 16 && model.frameRadii[0][19] === 16 &&
    model.frameRadii[0][0] === 12 && model.frameRadii[1][19] === 15, "Breed scale reset or doubled enlargement");
});
test("breed scales reject invalid metadata, unsupported coordinates and missing native sizing", () => {
  for (const scales of [undefined, null, {}, { points: 100 }, { points: .5, balls: 130 },
    { points: 100, balls: NaN }, { points: 2147483648, balls: 130 }, { points: 100, balls: -2147483649 }]) {
    let rejected = false;
    try { prepareBodyModel({ ...sizingBody(), scales }, { sizes: true, scales: true }); } catch { rejected = true; }
    assert(rejected, "Invalid breed factors accepted");
  }
  for (const sizes of [false, true]) {
    const source = { ...sizingBody(), scales: { points: 100, balls: 130 },
      frames: [[[32768, 0, 0], [0, 0, 0]], [[0, 0, 0], [0, 0, 0]]] };
    let rejected = false;
    try { prepareBodyModel(source, { sizes, scales: true }); } catch { rejected = true; }
    assert(rejected, "Missing sizing or non-short input accepted");
  }
});
test("native frame sizes quantize odd diameters, retain small positive balls and clamp radii", () => {
  const source = sizingBody();
  source.sizing.baseSizes = [1, 200];
  source.sizing.sizeOffsets = [0, 0];
  let model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii[0].join() === "1,64", "Minimum radius or native upper clamp lost");
  source.sizing.drawSmallBalls = false;
  model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii[0].join() === "0,64", "Draw Small Balls off did not allow zero");
  source.sizing.baseSizes = [0, 31];
  source.sizing.sizeOffsets = [0, 0];
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0].join() === "0,15", "Native half-size truncation incorrect");
});
test("BDT size records overwrite original diameters and reset on each frame", () => {
  const source = sizingBody();
  source.sizing.changes[0] = [{ ball: 1, delta: 5 }, { ball: 1, delta: -3 }];
  const model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii.map(frame => frame[1]).join() === "16,18", "Duplicate or later-frame size records accumulated");
  assert(model.sizeStats.records === 2 && model.sizeStats.scale === 256, "Sizing statistics lost");
});
test("native frame deltas use negative original diameters rather than clamped preview radii", () => {
  const source = sizingBody();
  source.balls = [source.balls[0], { ...source.balls[1], radius: 0 }];
  source.sizing.sizeOffsets[1] = -40;
  source.sizing.changes[1] = [{ ball: 1, delta: 11 }];
  const model = prepareBodyModel(source, { sizes: true });
  assert(model.frameRadii.map(frame => frame[1]).join() === "0,1", "Negative baseline was lost before animation change");
});
test("added native sizes use full own offsets for references but half sizes without references", () => {
  for (const [sizeValue, reference, expected] of [[4, 1, 22], [-4, 1, 14], [-1, 1, 17], [4, null, 2]]) {
    const source = sizingBody();
    source.attachments = { ...source.attachments,
      balls: [{ ...source.attachments.balls[0], sizeValue, sizeReference: reference }] };
    const model = prepareBodyModel(source, { sizes: true, attachments: true });
    assert(model.frameRadii[0][2] === expected, "Added native offset interpreted as a diameter delta");
  }
});
test("native added references use unclamped signed-short base radii before final clamping", () => {
  for (const [size, offset, own, baseRadius, addedRadius] of [
    [200, 0, -50, 64, 50], [0, -10, 10, 0, 5], [32767, 32767, 1, 64, 0],
  ]) {
    const source = sizingBody();
    source.sizing.baseSizes[0] = size;
    source.sizing.sizeOffsets[0] = offset;
    source.attachments = { ...source.attachments,
      balls: [{ ...source.attachments.balls[0], sizeValue: own, sizeReference: 0 }] };
    const model = prepareBodyModel(source, { sizes: true, attachments: true });
    assert(model.frameRadii[0][0] === baseRadius && model.frameRadii[0][2] === addedRadius,
      "Reference used clamped radius or omitted signed-short wrapping");
  }
});
test("neutral native sizing retains fixed-point product overflow and small-ball correction order", () => {
  const source = sizingBody();
  source.sizing.baseSizes[0] = 0;
  source.sizing.sizeOffsets[0] = 8388608;
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0][0] === 1, "Positive-size correction ran before signed product");
  source.sizing.drawSmallBalls = false;
  assert(prepareBodyModel(source, { sizes: true }).frameRadii[0][0] === 0, "Native signed-short storage was omitted");
});
test("frame sizing follows head BHD enlargement, breed offsets and dynamic base references without changing geometry", () => {
  const source = sizingBody();
  source.sizing.changes[0] = [{ ball: 1, delta: 1 }];
  const before = JSON.stringify(source);
  const legacy = prepareBodyModel(source, { head: true, attachments: true, moves: true });
  const model = prepareBodyModel(source, { sizes: true, head: true, attachments: true, moves: true });
  assert(model.frameRadii[0].join() === "16,23,27" && model.frameRadii[1].join() === "16,22,26",
    "Head/offset/frame delta/reference order wrong");
  assert(JSON.stringify(model.frames) === JSON.stringify(legacy.frames) &&
    JSON.stringify(model.frameRotations) === JSON.stringify(legacy.frameRotations), "Sizing changed coordinates or rotation bytes");
  assert(JSON.stringify(source) === before && prepareBodyModel(source) === source, "Sizing mutated input or changed opt-out");
});
test("native frame sizing composes head and foot membership without double enlargement", () => {
  const source = extremityBody();
  source.head = { ...source.feet, pivot: 24, balls: [9] };
  source.sizing = { baseSizes: [...source.feet.baseSizes], sizeOffsets: [...source.feet.sizeOffsets],
    drawSmallBalls: true, changes: [[{ ball: 9, delta: 1 }, { ball: 19, delta: 1 }], []] };
  const model = prepareBodyModel(source, { head: true, feet: true, sizes: true });
  assert(model.frameRadii[0][9] === 23 && model.frameRadii[0][19] === 23 &&
    model.frameRadii[0][0] === 18 && model.frameRadii[1][19] === 22, "Head/feet sizing was reset or applied twice");
});
test("inactive attachment groups keep zero own native size even when their references change", () => {
  const source = sizingBody();
  source.attachments = { ...source.attachments,
    balls: [{ ...source.attachments.balls[0], visible: false, addGroup: 1, sizeValue: 100 }] };
  const model = prepareBodyModel(source, { attachments: true, sizes: true });
  assert(!model.balls[2].visible && model.frameRadii[0][2] === 18, "Inactive group used its active own size");
  assert(model.frames[0][2].join() === "20480,20480,20480", "Sizing activated hidden attachment geometry");
});
test("native sizing metadata rejects invalid flags, sizes, records and added references", () => {
  const source = sizingBody();
  for (const change of [
    { sizing: undefined },
    ...[{ drawSmallBalls: 1 }, { baseSizes: [32] }, { baseSizes: [32, 32768] }, { sizeOffsets: [0, .5] },
      { sizeOffsets: [0, 2147483648] }, { changes: [] }, { changes: [null, []] },
      { changes: [[{ ball: 2, delta: 0 }], []] }, { changes: [[{ ball: 1, delta: 32768 }], []] },
      { changes: [[{ ball: 1, delta: .5 }], []] }, { changes: [[null], []] },
      { changes: [Array(3).fill({ ball: 1, delta: 0 }), []] }].map(sizing => ({ sizing: { ...source.sizing, ...sizing } })),
    ...[{ sizeValue: .5 }, { sizeReference: 2 }, { sizeReference: undefined }].map(added =>
      ({ attachments: { ...source.attachments, balls: [{ ...source.attachments.balls[0], ...added }] } })),
  ]) {
    let rejected = false;
    try { prepareBodyModel({ ...source, ...change }, { sizes: true, attachments: true }); } catch { rejected = true; }
    assert(rejected, "Invalid native size metadata accepted");
  }
  let rejected = false;
  try { prepareBodyModel({ ...source, sizing: { ...source.sizing, baseSizes: [32, 32] } }, { sizes: true, head: true }); }
  catch { rejected = true; }
  assert(rejected, "Conflicting BHD metadata accepted");
});
test("per-frame radius payloads must be bounded integers and align with every frame and ball", () => {
  const source = sizingBody();
  for (const frameRadii of [null, [], [[1, 2]], [[1], [1, 2]], [[1, 65], [1, 2]],
    [[1, -1], [1, 2]], [[1, .5], [1, 2]], [[1, NaN], [1, 2]]]) {
    let rejected = false;
    try { bodyTextureRequests({ ...source, frameRadii }); } catch { rejected = true; }
    assert(rejected, "Invalid per-frame radius matrix accepted");
  }
});
test("texture orientation carries state across changing sampling diameters", () => {
  const rotations = [[0, 64, 0], [0, -128, 0], [0, -64, 0], [0, 0, 0], [0, 64, 0], [0, -128, 0]];
  const trace = rawOrientationTrace(rotations, 32, 32, [128, 32, 64, 16, 128, 32]);
  assert(trace.map(frame => frame.horizontal).join() === "64,128,192,256,320,128", "Changing diameter reset accumulated angles");
  assert(trace[4].placement.horizontal === 64 &&
    trace.map(frame => frame.placement.x).join() === "128,144,192,152,128,144", "Texture wrapping used a stale diameter");
});
test("zero-radius frames freeze native texture basis and angles until the ball reappears", () => {
  const rotations = [[0, 32, 0], [0, 64, 0], [0, 96, 0], [0, -128, 0]];
  const trace = rawOrientationTrace(rotations, 32, 32, [64, 0, 32, 0]);
  const visible = rawOrientationTrace([rotations[0], rotations[2]], 32, 32, [64, 32]);
  assert(JSON.stringify(trace[2]) === JSON.stringify(visible[1]) && trace[2].deltaX === 64, "Zero frame advanced previous basis");
  assert(trace[1].placement === null && trace[1].horizontal === trace[0].horizontal &&
    trace[3].placement === null && trace[3].horizontal === trace[2].horizontal, "Zero frame sampled/rebased texture");
  for (const diameters of [[64], [64, -1], [64, 129], [64, .5]]) {
    let rejected = false;
    try { rawOrientationTrace(rotations.slice(0, 2), 32, 32, diameters); } catch { rejected = true; }
    assert(rejected, "Invalid per-frame sampling diameter accepted");
  }
});
test("balls appearing after frame zero require textures and use current radii in both drawing modes", () => {
  const source = sizingBody();
  source.balls = [{ ...source.balls[0], visible: false }, source.balls[1]];
  source.sizing.baseSizes = [0, 0];
  source.sizing.sizeOffsets = [0, 0];
  source.sizing.changes[1] = [{ ball: 1, delta: 20 }];
  const before = JSON.stringify(source);
  const model = prepareBodyModel(source, { sizes: true });
  assert(model.balls[1].radius === 0 && bodyTextureRequests(model).has("0:65"), "Future-visible coat was not requested");
  let missing = false;
  try { new BaseTexturePreview(model, new Map()); } catch { missing = true; }
  assert(missing, "Missing future-visible texture silently ignored");
  const preview = new BaseTexturePreview(model, new Map([["0:65", textureFixture]]));
  assert(preview.traces.get(1).diameters.join() === "0,15", "Texture diameter did not follow frame radii");
  const ctx = new OffscreenCanvas(256, 256).getContext("2d", { willReadFrequently: true });
  for (const textured of [true, false]) {
    preview.draw(ctx, 0, textured);
    assert(!ctx.getImageData(0, 0, 256, 256).data.some((value, index) => index % 4 === 3 && value > 48),
      "Zero-size frame drew a ball rather than only the prototype shadow");
    preview.draw(ctx, 1, textured);
    const first = ctx.getImageData(0, 0, 256, 256).data;
    assert(first.some((value, index) => index % 4 === 3 && value > 48), "Positive-size frame stayed invisible");
    if (textured) assert(preview.images.get(1).width === 15, "Sampled wrong image diameter");
    preview.draw(ctx, 0, textured);
    preview.draw(ctx, 1, textured);
    const again = ctx.getImageData(0, 0, 256, 256).data;
    assert(first.every((value, index) => value === again[index]), "Size scrubbing was nondeterministic");
  }
  assert(JSON.stringify(source) === before, "Dynamic sizing/drawing mutated source");
});

const neutralActorRotation = { yaw: 0, pitch: 0, roll: 0, tilt: 0 };
function actorRotationReference(point, rotation) {
  const round = value => Math.sign(value) * Math.floor(Math.abs(value) + .5);
  const values = point.map(BigInt);
  for (const [first, second, angle] of [[0, 2, rotation.yaw], [0, 1, rotation.pitch],
    [1, 2, rotation.roll], [1, 2, rotation.tilt]]) {
    if (angle === 0) continue;
    const c = BigInt(round(Math.cos(angle * Math.PI / 128) * 256));
    const s = BigInt(round(Math.sin(angle * Math.PI / 128) * 256));
    const a = values[first], b = values[second];
    values[first] = BigInt.asIntN(32, c * a + s * b) >> 8n;
    values[second] = BigInt.asIntN(32, c * b - s * a) >> 8n;
  }
  return values.map(Number);
}
test("actor transforms preserve four ordered fixed-point stages and signed arithmetic", () => {
  const angles = [-128, -64, -1, 0, 1, 32, 128];
  const points = [[10, 20, 30], [-1, -32768, 32767], [0x7fffffff, -0x80000000, 12345]];
  for (const yaw of angles) for (const pitch of angles) for (const roll of angles) for (const tilt of angles) {
    const rotation = { yaw, pitch, roll, tilt };
    for (const point of points) assert(rotateNativeActorPoint(point, rotation).join() ===
      actorRotationReference(point, rotation).join(), "Actor stage order, product wrapping or arithmetic shifts differ");
  }
  assert(rotateNativeActorPoint([10, 20, 30], { yaw: 64, pitch: 64, roll: 64, tilt: 64 }).join() === "20,30,10",
    "Actor rotation reused head order or lost the separate final tilt");
});
test("actor basis follows raw and head rotations and preserves hidden-frame texture history", () => {
  const actor = { yaw: 32, pitch: 16, roll: -8, tilt: 3 }, raw = [1, 2, 3], head = [4, 5, 6];
  assert(JSON.stringify(rotationBasis(raw, head, actor)) === JSON.stringify(
    rotationBasis(raw, head).map(point => actorRotationReference(point, actor))),
    "Actor coat basis was applied before raw/head transforms");
  const rotations = [[0, 0, 0], raw, raw], actors = [actor, neutralActorRotation, actor];
  const trace = rawOrientationTrace(rotations, 32, 32, [0, 64, 64], null, null, actors);
  const visible = rawOrientationTrace(rotations.slice(1), 32, 32, [64, 64], null, null, actors.slice(1));
  assert(trace[0].placement === null && JSON.stringify(trace.slice(1)) === JSON.stringify(visible),
    "An invisible actor pose advanced stored coat orientation");
  const plain = rawOrientationTrace(rotations, 32, 32, 64);
  const neutral = rawOrientationTrace(rotations, 32, 32, 64, null, null, rotations.map(() => neutralActorRotation));
  assert(JSON.stringify(plain) === JSON.stringify(neutral.map(({ actorRotation, ...frame }) => frame)),
    "Neutral actor rotations changed existing texture offsets");
  trace[2].actorRotation.yaw = 0;
  assert(actor.yaw === 32, "Texture trace aliases caller actor metadata");
});
test("prepared actor rotation follows head and point scale before final short storage", () => {
  const source = structuredClone(sizingBody());
  source.scales = { points: 512, balls: 256 };
  source.frames[0][0] = [32767, 0, -32768];
  const actor = { yaw: 32, pitch: 16, roll: -8, tilt: 3 };
  const actors = source.frames.map(() => actor), before = JSON.stringify(source);
  const prepared = prepareBodyModel(source, { sizes: true, scales: true, actorRotations: actors });
  const expected = actorRotationReference([65534, 0, -65536], actor).map(value => (value << 16) >> 16);
  assert(prepared.frames[0][0].join() === expected.join(),
    "Scaled coordinates were stored as shorts before actor rotation");
  const headSource = lookGeometryModel(), head = [[64, 16, -8]];
  const headOnly = prepareBodyModel(headSource, { headRotations: head });
  const both = prepareBodyModel(headSource, { headRotations: head, actorRotations: [actor] });
  assert(JSON.stringify(both.frames[0]) === JSON.stringify(headOnly.frames[0].map(point =>
    actorRotationReference(point, actor).map(value => (value << 16) >> 16))),
    "Actor rotation moved the head pivot in the wrong phase");
  assert(JSON.stringify(source) === before && prepared.actorRotationFrames[0] !== actor &&
    prepared.actorRotationFrames[0] !== prepared.actorRotationFrames[1],
    "Actor preparation mutated input or shared snapshot objects");
});
test("group timelines rotate active geometry before depth ordering and retain rotated inactive Z", () => {
  const { model, input } = groupTimelineFixture();
  const plain = prepareNativeGroupTimeline(model, input).model;
  const actor = { yaw: 32, pitch: 16, roll: -8, tilt: 3 };
  const prepared = prepareNativeGroupTimeline(model, { ...input,
    frames: input.frames.map(frame => ({ ...frame, actorRotation: actor })) }).model;
  for (let frame = 0; frame < prepared.frames.length; frame++) {
    const active = prepared.nativeDepthOrder.activeCounts[frame];
    for (let ball = 0; ball < active; ball++) {
      if (ball >= model.baseBallCount && prepared.frameAddedActivity[frame][ball - model.baseBallCount] <= 0) {
        assert(prepared.frames[frame][ball].join() === `20480,20480,${prepared.frames[frame][ball - 1][2]}`,
          "Inactive group failed to retain the rotated preceding Z");
      } else {
        assert(prepared.frames[frame][ball].join() === actorRotationReference(plain.frames[frame][ball], actor).join(),
          "Group actor rotation omitted active cached geometry");
      }
    }
    for (let ball = active; ball < model.balls.length; ball++) assert(
      prepared.frames[frame][ball].join() === plain.frames[frame][ball].join(), "Actor rotation touched unvisited scratch slots");
  }
  assert(prepared.nativeDepthOrder.frames.some((order, frame) =>
    order.join() !== plain.nativeDepthOrder.frames[frame].join()), "Depth order ignored rotated group geometry");
  assert(prepared.actorRotationFrames[0] !== actor, "Group actor metadata aliases its caller");
});
test("actor turns feed paintball projection and eye bases without acting as a preview camera", () => {
  const actor = { ...neutralActorRotation, pitch: 64 };
  const mark = { parentExtent: 21, sizePercent: 50, direction: [1, 2, -3], project: false };
  const base = nativePaintballGeometry(mark), turned = nativePaintballGeometry({ ...mark, actorRotation: actor });
  assert(turned.point.join() === actorRotationReference(base.point, actor).join(),
    "Paintball direction did not rotate with its parent");
  const pose = eyelidPose(neutralEyes, [0, 0, 0], [0, 0, 0], null, null, actor);
  assert(JSON.stringify(pose) === JSON.stringify(eyelidPose(neutralEyes, [0, 0, 64], [0, 0, 64])),
    "Actor XY rotation did not reach both eye bases before averaging");
  assert(nativePaintballGeometry({ ...paintGeometryFixture, actorRotation: { ...neutralActorRotation, yaw: 128 } }) === null,
    "Actor rotation failed to cull a back-facing projected marking");
});
test("prepared actor materials render eyes coats lines paint and replay with native shade and order", () => {
  const source = depthOrderModel();
  source.balls = source.balls.map(ball => ({ ...ball, visible: true, texture: 0 }));
  source.frames = source.frames.map((_, frame) =>
    [[-16, -10, -4], [-8, -12, -3], [16, 10, 5 + frame], [8, -12, -3], [-7, -11, -4], [9, -11, -4]]);
  source.lines = [{ start: 0, end: 2, color: "#ff0000", colorIndex: 10, textureBall: 0, fuzz: 0,
    leftColor: null, rightColor: null, startWidth: 1, endWidth: 1, extra: [-2] }];
  source.paintballs = [{ ...paintMaterial, ball: 0, sizePercent: 50 }];
  const actors = [neutralActorRotation, { yaw: 24, pitch: 16, roll: -8, tilt: 3 }, neutralActorRotation];
  const before = JSON.stringify(source);
  const model = prepareNativeDepthOrder(prepareNativeShading(prepareBodyModel(source, { actorRotations: actors }), 10));
  const pixels = new Map([...bodyTextureRequests(model, { lineCoats: true, paintballs: true, eyePass: true })]
    .map(([key]) => [key, lineTextureFixture]));
  const preview = new BaseTexturePreview(model, pixels,
    { fur: paintLookup, lineFur: new NativeLineFuzzLookup(() => 4), paintballs: true, eyelids: neutralEyes });
  const context = new OffscreenCanvas(160, 120).getContext("2d", { willReadFrequently: true });
  const read = () => context.getImageData(0, 0, 160, 120).data;
  preview.draw(context, 0, true); const first = read();
  preview.draw(context, 1, true); const turned = read();
  assert(turned.some((value, index) => value !== first[index]) &&
    preview.lineSurfaces.size === 1 && preview.eyeImages.size === 2 && preview.paintballStats.markings > 0,
    "Combined actor rendering lost native surfaces or did not move visible pixels");
  assert(JSON.stringify(preview.eyelids.poses[1]) === JSON.stringify(
    eyelidPose(neutralEyes, [0, 0, 0], [0, 0, 0], null, null, actors[1])),
    "Body preview omitted actor eye orientation");
  assert(preview.traces.get(0).trace[1].actorRotation.yaw === 24 &&
    model.nativeShading.states.length === 3 && model.nativeDepthOrder.frames.length === 3,
    "Actor metadata did not reach coats, shading or order");
  preview.draw(context, 1, false); preview.draw(context, 0, true);
  const replay = read();
  assert(first.every((value, index) => value === replay[index]) && JSON.stringify(source) === before,
    "Actor replay or flat/textured toggling mutated output or source");
});
test("swing controller BallState pitch and roll rotate prepared coordinates instead of only state", () => {
  const { state, input } = swingPrimaryUpdateFixture();
  new DataView(state.ballState.buffer).setInt32(0x48, 64, true);
  new DataView(state.ballState.buffer).setInt32(0x44, -64, true);
  const updated = stepNativePrimaryUpdate(state, input), view = new DataView(updated.state.ballState.buffer);
  const actor = { yaw: view.getInt32(0x40, true), pitch: view.getInt32(0x48, true),
    roll: view.getInt32(0x44, true), tilt: view.getInt32(0x4c, true) };
  const source = lookGeometryModel(), prepared = prepareBodyModel(source, { actorRotations: [actor] });
  assert(actor.pitch === 54 && actor.roll === -54 && prepared.frames[0][1].join() !== source.frames[0][1].join() &&
    prepared.frames[0][1].join() === actorRotationReference(source.frames[0][1], actor).join(),
    "Swing controller outputs were ignored, swapped or interpreted as head/camera angles");
});
test("actor transforms reject missing fields, partial timelines and conflicting motion without fallback", () => {
  const source = lookGeometryModel(), actor = neutralActorRotation;
  const prepared = prepareBodyModel(source, { actorRotations: [actor] });
  const { model, input } = groupTimelineFixture();
  const calls = [
    ...[{}, null, { ...actor, tilt: undefined }, { ...actor, pitch: 129 }, { ...actor, roll: .5 }]
      .map(rotation => () => rotateNativeActorPoint([0, 0, 0], rotation)),
    () => rotateNativeActorPoint([0x80000000, 0, 0], actor),
    () => rotateNativeActorPoint(new Array(3), actor),
    ...[[], new Array(1), [actor, actor]].map(actorRotations => () => prepareBodyModel(source, { actorRotations })),
    () => rawOrientationTrace([[0, 0, 0]], 32, 32, 64, null, null, new Array(1)),
    () => prepareBodyModel(prepared, { actorRotations: [actor] }),
    () => prepareBodyModel({ ...source, motionFrames: [{ yaw: 0 }] }, { actorRotations: [actor] }),
    () => prepareTraceModel(prepared, {}),
    () => bodyTextureRequests({ ...prepared, frameGlueBalls: [null] }),
    () => nativePaintballGeometry({ ...paintGeometryFixture, actorYaw: 1, actorRotation: actor }),
    () => preparePaintballFrames({ ...prepared, motionFrames: [{ yaw: 0 }] }),
    () => prepareNativeGroupTimeline(model, { ...input, frames: input.frames.map((frame, index) =>
      index === 0 ? { ...frame, actorRotation: actor } : frame) }),
  ];
  for (const [index, call] of calls.entries()) {
    let error;
    try { call(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Malformed or duplicate actor transform ${index} succeeded`);
  }
});

test("native actor tilt uses the raw forward vector and signed side-distance correction", () => {
  assert([0, 32, 64, 96, 128].map(yaw => nativeActorTilt(-7, yaw, null)).join() === "-13,-10,-7,-10,-13",
    "Native tilt baseline or sign of the side-distance correction differs");
  assert(nativeActorTilt(-7, 0, [0, 64, 0]) === -7 &&
    nativeActorTilt(-7, 0, [0, -64, 0]) === -7 &&
    nativeActorTilt(-7, 0, [64, 0, 0]) === -13 &&
    nativeActorTilt(-7, 64, [0, 64, 0]) === -13,
    "Tilt used XYZ points, a head basis, the wrong raw-byte order or an undefined degenerate heading");
  assert(rotateRawPoint([0, 0, 100], [-64, 7, -33]).join() === "11,-98,12" &&
    nativeActorTilt(-7, -85, [-64, 7, -33]) === -7,
    "Tilt used a unit/256-scale basis instead of the quantized 100-unit vector or rounded heading too late");
  for (const base of [-0x80000000, -7, 7, 0x7fffffff]) {
    for (let yaw = -512; yaw <= 512; yaw++) {
      const angle = normalizePetzAngle(yaw), distance = Math.abs(angle > 0 ? 64 - angle : angle + 64);
      const high = BigInt.asIntN(32, BigInt(distance) * -1717986919n >> 32n);
      const shifted = high >> 2n, correction = shifted + (shifted < 0n ? 1n : 0n);
      const expected = Number(BigInt.asIntN(32, BigInt(base) + correction));
      assert(nativeActorTilt(base, yaw, null) === expected, "Native signed multiply/shift tilt correction differs");
    }
  }
  for (const yaw of [-0x80000000, 0x7fffffff]) {
    assert(nativeActorTilt(-7, yaw, [0, 64, 0]) === nativeActorTilt(-7, (yaw + 64) | 0, null),
      "Reference heading addition did not wrap before normalization");
  }
});
test("native tilt zero-base gate bypasses unused yaw and reference inputs without masking invalid active inputs", () => {
  assert(nativeActorTilt(0) === 0, "Disabled native tilt evaluated unused inputs");
  for (const args of [[undefined, 0, null], [NaN, 0, null], [-7, undefined, null], [-7, 0],
    [-7, 0, [0, 128, 0]], [-7, 0, new Array(3)], [-7, .5, null]]) {
    let error;
    try { nativeActorTilt(...args); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Invalid active tilt metadata silently fell back to neutral");
  }
});
test("auto tilt resolves before scaled actor geometry and every material receives only resolved snapshots", () => {
  const source = structuredClone(sizingBody());
  source.actorTilt = { base: -7, referenceBall: 0 };
  source.frameRotations[0][0] = [0, 64, 0];
  source.frameRotations[1][0] = [0, 0, 0];
  source.scales = { points: 512, balls: 256 };
  const requested = source.frames.map(() => ({ yaw: 0, pitch: 16, roll: -8, tilt: "auto" }));
  const before = JSON.stringify({ source, requested });
  const automatic = prepareBodyModel(source, { sizes: true, scales: true, actorRotations: requested });
  const explicit = prepareBodyModel(source, { sizes: true, scales: true,
    actorRotations: requested.map((rotation, index) => ({ ...rotation, tilt: index ? -13 : -7 })) });
  assert(JSON.stringify(automatic) === JSON.stringify(explicit) &&
    automatic.actorRotationFrames.map(rotation => rotation.tilt).join() === "-7,-13",
    "Auto tilt was derived from a scaled/head-transformed basis or applied after geometry");
  assert(JSON.stringify({ source, requested }) === before, "Auto tilt rewrote its request or source");
  const preview = new BaseTexturePreview(automatic, new Map([["0:65", textureFixture]]));
  assert([...preview.traces.values()].every(value =>
    value.trace.every(frame => Number.isInteger(frame.actorRotation.tilt))),
    "Unresolved auto tilt reached texture orientation");
});
test("explicit tilt skips reference metadata and disabled auto tilt skips reference lookup", () => {
  const source = lookGeometryModel();
  Object.defineProperty(source, "actorTilt", { get: () => { throw new Error("Explicit tilt queried metadata"); } });
  assert(prepareBodyModel(source, { actorRotations: [neutralActorRotation] }).actorRotationFrames[0].tilt === 0,
    "Explicit tilt was rederived");
  const disabled = { ...source, actorTilt: { base: 0 } };
  Object.defineProperty(disabled.actorTilt, "referenceBall", { get: () => { throw new Error("Disabled tilt queried key"); } });
  assert(prepareBodyModel(disabled, { actorRotations: [{ ...neutralActorRotation, tilt: "auto" }] })
    .actorRotationFrames[0].tilt === 0, "Zero-base tilt failed to bypass reference lookup");
  for (const referenceBall of [-1, -0x80000000]) {
    const model = { ...source, actorTilt: { base: -7, referenceBall } };
    assert(prepareBodyModel(model, { actorRotations: [{ ...neutralActorRotation, tilt: "auto" }] })
      .actorRotationFrames[0].tilt === -13, "Negative key did not use yaw alone");
  }
});
test("group auto tilt uses the current raw pose and retains explicit forced tilt frames", () => {
  const { model, input } = groupTimelineFixture();
  model.actorTilt = { base: -7, referenceBall: 0 };
  const frames = input.frames.map((frame, index) => ({ ...frame,
    pose: { ...frame.pose, rotations: frame.pose.rotations.map((rotation, ball) => ball === 0 ? [0, 64, 0] : rotation) },
    actorRotation: { ...neutralActorRotation, tilt: index === 1 ? 5 : "auto" } }));
  const automatic = prepareNativeGroupTimeline(model, { ...input, frames }).model;
  const explicit = prepareNativeGroupTimeline(model, { ...input,
    frames: frames.map((frame, index) => ({ ...frame, actorRotation: { ...neutralActorRotation, tilt: index === 1 ? 5 : -7 } })) }).model;
  assert(JSON.stringify(automatic) === JSON.stringify(explicit), "Group tilt used stale model rotations or lost forced tilt");
});
test("auto tilt rejects unresolved references and unsafe outputs instead of guessing", () => {
  const source = lookGeometryModel(), requested = [{ ...neutralActorRotation, tilt: "auto" }];
  for (const actorTilt of [undefined, {}, { base: -7 }, { base: -7, referenceBall: 3 },
    { base: -7, referenceBall: .5 }, { base: 0x7fffffff, referenceBall: -1 }]) {
    let error;
    try { prepareBodyModel({ ...source, actorTilt }, { actorRotations: requested }); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Incomplete automatic tilt or out-of-range resolved rotation was accepted");
  }
  for (const call of [
    () => rotateNativeActorPoint([0, 0, 0], requested[0]),
    () => rawOrientationTrace([[0, 0, 0]], 32, 32, 64, null, null, requested),
    () => bodyTextureRequests({ ...source, actorRotationFrames: requested }),
  ]) {
    let error;
    try { call(); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Unresolved auto tilt escaped into a prepared rendering API");
  }
});

const neutralCoordinateTransform = { scaleOffsets: [0, 0, 0], auxiliaryRotation: neutralActorRotation };
function coordinateTransformReference(point, scale, transform, actor = neutralActorRotation) {
  const scaled = point.map((value, axis) => Number(BigInt.asIntN(32, BigInt(value) *
    BigInt.asIntN(32, BigInt(scale) + BigInt(transform.scaleOffsets[axis]))) >> 8n));
  return actorRotationReference(actorRotationReference(scaled, transform.auxiliaryRotation), actor);
}
test("coordinate modifiers wrap per-axis factor additions and products before ordered auxiliary and actor rotations", () => {
  const auxiliaryRotation = { yaw: 31, pitch: -17, roll: 9, tilt: -5 };
  const actor = { yaw: -23, pitch: 11, roll: -19, tilt: 7 };
  for (const point of [[32767, -32768, -1], [13, -29, 47], [0, 0, 0]]) {
    for (const scale of [-0x80000000, -257, 0, 256, 512, 0x7fffffff]) {
      for (const scaleOffsets of [[0, 0, 0], [33, -67, 129], [0x7fffffff, -0x80000000, -1]]) {
        const transform = { scaleOffsets, auxiliaryRotation };
        assert(transformNativeActorPoint(point, scale, transform, actor).join() ===
          coordinateTransformReference(point, scale, transform, actor).join(),
          "Coordinate factor wrapping, arithmetic shifts or rotation order differs");
      }
    }
  }
  const transform = { scaleOffsets: [64, -128, 512], auxiliaryRotation };
  const expected = coordinateTransformReference([32767, -32768, 19], 512, transform, actor);
  const reversed = coordinateTransformReference([32767, -32768, 19], 512,
    { ...transform, auxiliaryRotation: actor }, auxiliaryRotation);
  assert(expected.join() !== reversed.join(), "Fixture does not distinguish auxiliary-before-primary order");
  assert(transformNativeActorPoint([10, -10, 30], 256).join() === "10,-10,30", "Omitted modifiers changed defaults");
});
test("prepared coordinate modifiers follow head geometry and age scale without changing radii or raw tilt references", () => {
  const source = structuredClone(sizingBody());
  source.scales = { points: 512, balls: 256 };
  const transform = { scaleOffsets: [128, -64, 257], auxiliaryRotation: { yaw: 32, pitch: -16, roll: 8, tilt: 3 } };
  source.actorTilt = { base: -7, referenceBall: 0 };
  source.frames[0][0] = [32767, -32768, 17];
  const before = JSON.stringify(source);
  const actors = source.frames.map(() => ({ yaw: 24, pitch: 8, roll: -16, tilt: "auto" }));
  const options = { sizes: true, scales: true, actorRotations: actors };
  const plain = prepareBodyModel(source, options);
  const prepared = prepareBodyModel(source, { ...options, coordinateTransforms: source.frames.map(() => transform) });
  for (let frame = 0; frame < source.frames.length; frame++) {
    for (let ball = 0; ball < source.baseBallCount; ball++) {
      assert(prepared.frames[frame][ball].join() === coordinateTransformReference(source.frames[frame][ball],
        prepared.scaleStats.points, transform, plain.actorRotationFrames[frame]).map(value => (value << 16) >> 16).join(),
        "Modifiers were applied after short storage or did not reach prepared coordinates");
    }
  }
  assert(JSON.stringify(prepared.frameRadii) === JSON.stringify(plain.frameRadii) &&
    JSON.stringify(prepared.actorRotationFrames) === JSON.stringify(plain.actorRotationFrames),
    "Coordinate-only modifiers changed radii or automatic tilt");
  const neutral = prepareBodyModel(source, { ...options, coordinateTransforms: source.frames.map(() => neutralCoordinateTransform) });
  assert(JSON.stringify(neutral.frames) === JSON.stringify(plain.frames), "Neutral modifiers changed prepared defaults");
  const headSource = lookGeometryModel(), headRotations = [[32, -16, 8]];
  const headOnly = prepareBodyModel(headSource, { headRotations });
  const both = prepareBodyModel(headSource, { headRotations, coordinateTransforms: [transform] });
  assert(JSON.stringify(both.frames[0]) === JSON.stringify(headOnly.frames[0].map(point =>
    coordinateTransformReference(point, 256, transform).map(value => (value << 16) >> 16))),
    "Coordinate modifiers ran before the native head-pivot transform");
  const ageSource = { ...source, ageScales: { adult: source.scales, juvenile: { points: 128, balls: 128 } } };
  const aged = prepareBodyModel(ageSource, { sizes: true, scales: true, age: 25,
    coordinateTransforms: source.frames.map(() => transform) });
  assert(aged.frames[0][0].join() === coordinateTransformReference(source.frames[0][0],
    aged.scaleStats.points, transform).map(value => (value << 16) >> 16).join(), "Offsets replaced the age-dependent point factor");
  prepared.coordinateTransformFrames[0].scaleOffsets[0] = 0;
  prepared.coordinateTransformFrames[0].auxiliaryRotation.yaw = 0;
  assert(transform.scaleOffsets[0] === 128 && transform.auxiliaryRotation.yaw === 32 &&
    prepared.coordinateTransformFrames[1].scaleOffsets[0] === 128, "Prepared snapshots alias caller or sibling frames");
  assert(JSON.stringify(source) === before, "Coordinate preparation mutated its source");
});
test("group coordinate modifiers preserve inactive Z history and untouched tails before depth sorting", () => {
  const { model, input } = groupTimelineFixture();
  const before = JSON.stringify({ model, input });
  const raw = prepareNativeGroupTimeline(model, { ...input, frames: input.frames.map(frame => ({ ...frame, pointScale: 256 })) }).model;
  const transform = { scaleOffsets: [128, -65, 256], auxiliaryRotation: { yaw: 96, pitch: 16, roll: -8, tilt: 4 } };
  const actor = { yaw: 24, pitch: -16, roll: 8, tilt: -3 };
  const prepared = prepareNativeGroupTimeline(model, { ...input, frames: input.frames.map(frame =>
    ({ ...frame, coordinateTransform: transform, actorRotation: actor })) }).model;
  for (let frame = 0; frame < prepared.frames.length; frame++) {
    const active = prepared.nativeDepthOrder.activeCounts[frame];
    for (let ball = 0; ball < active; ball++) {
      const expected = ball >= model.baseBallCount && prepared.frameAddedActivity[frame][ball - model.baseBallCount] <= 0
        ? [0x5000, 0x5000, prepared.frames[frame][ball - 1][2]]
        : coordinateTransformReference(raw.frames[frame][ball], input.frames[frame].pointScale, transform, actor)
          .map(value => (value << 16) >> 16);
      assert(prepared.frames[frame][ball].join() === expected.join(), "Group modifier stage or inactive depth local differs");
    }
    for (let ball = active; ball < model.balls.length; ball++) assert(
      prepared.frames[frame][ball].join() === raw.frames[frame][ball].join(), "Coordinate modifiers touched an unvisited tail");
  }
  assert(prepared.nativeDepthOrder.frames.some((order, frame) => order.join() !== raw.nativeDepthOrder.frames[frame].join()),
    "Group ordering ignored transformed coordinates");
  assert(JSON.stringify(prepared.frameRadii) === JSON.stringify(raw.frameRadii) &&
    JSON.stringify({ model, input }) === before, "Modifiers changed group radii or caller snapshots");
  prepared.coordinateTransformFrames[0].scaleOffsets[0] = 0;
  assert(transform.scaleOffsets[0] === 128 && prepared.coordinateTransformFrames[1].scaleOffsets[0] === 128,
    "Group modifier snapshots alias caller or sibling frames");
});
test("coordinate-only modifiers move material centers but leave coat eye and paint direction bases unchanged", () => {
  const source = depthOrderModel();
  source.balls = source.balls.map(ball => ({ ...ball, visible: true, texture: 0 }));
  source.frames = source.frames.map(() => [[-16, -10, -4], [-8, -12, -3], [16, 10, 5], [8, -12, -3], [-7, -11, -4], [9, -11, -4]]);
  source.lines = [{ start: 0, end: 2, color: "#ff0000", colorIndex: 10, textureBall: 0, fuzz: 0,
    leftColor: null, rightColor: null, startWidth: 1, endWidth: 1, extra: [-2] }];
  source.paintballs = [{ ...paintMaterial, ball: 0, sizePercent: 50 }];
  const before = JSON.stringify(source), actors = source.frames.map(() => ({ yaw: 24, pitch: 16, roll: -8, tilt: 3 }));
  const plain = prepareBodyModel(source, { actorRotations: actors });
  const modified = prepareBodyModel(source, { actorRotations: actors, coordinateTransforms: source.frames.map((_, frame) =>
    ({ scaleOffsets: [128, -64, 64], auxiliaryRotation: { yaw: frame ? 32 : -32, pitch: 16, roll: -8, tilt: 3 } })) });
  assert(JSON.stringify(preparePaintballFrames(plain)) === JSON.stringify(preparePaintballFrames(modified)),
    "Coordinate-only transforms leaked into paintball direction/extent");
  const models = [plain, modified].map(model => prepareNativeDepthOrder(prepareNativeShading(model, 10)));
  const pixels = new Map(models.flatMap(model => [...bodyTextureRequests(model,
    { lineCoats: true, paintballs: true, eyePass: true })]).map(([key]) => [key, lineTextureFixture]));
  const [original, preview] = models.map(model => new BaseTexturePreview(model, pixels,
    { fur: paintLookup, lineFur: new NativeLineFuzzLookup(() => 4), paintballs: true, eyelids: neutralEyes }));
  assert(JSON.stringify([...original.traces]) === JSON.stringify([...preview.traces]) &&
    JSON.stringify(original.eyelids.poses) === JSON.stringify(preview.eyelids.poses),
    "Coordinate-only transforms leaked into coat or eye orientation bases");
  const context = new OffscreenCanvas(160, 120).getContext("2d", { willReadFrequently: true });
  const read = () => context.getImageData(0, 0, 160, 120).data;
  original.draw(context, 0, true); const baseline = read();
  preview.draw(context, 0, true); const first = read();
  assert(first.some((value, index) => value !== baseline[index]) &&
    preview.lineSurfaces.size === 1 && preview.eyeImages.size === 2 && preview.paintballStats.markings > 0,
    "Coordinate modifiers lost surfaces or failed to move rendered pixels");
  preview.draw(context, 1, true); preview.draw(context, 0, false); preview.draw(context, 0, true);
  const replay = read();
  assert(first.every((value, index) => value === replay[index]) && JSON.stringify(source) === before,
    "Coordinate-modified material replay changed output or mutated its source");
});
test("Fudger scale-offset and auxiliary channels reach prepared geometry in native field order", () => {
  const { state, input } = fudgerActorFixture();
  input.field2d5c = 2;
  for (const [channel, target] of [[14, 128], [15, -64], [16, 256], [39, 32], [40, 16], [41, -8]]) {
    state.channels[channel] = steppingFudger({ forceTarget: true, target });
  }
  const before = JSON.stringify(state), result = stepNativeFudgers(state, input);
  const view = new DataView(result.state.ballState.buffer);
  const transform = { scaleOffsets: [8, 12, 16].map(offset => view.getInt32(offset, true)),
    auxiliaryRotation: { yaw: view.getInt32(0xa4, true), pitch: view.getInt32(0xac, true),
      roll: view.getInt32(0xa8, true), tilt: view.getInt32(0xb0, true) } };
  const source = sizingBody();
  source.scales = { points: view.getInt32(0x14, true), balls: view.getInt32(0x3c, true) };
  const prepared = prepareBodyModel(source, { sizes: true, scales: true, coordinateTransforms: source.frames.map(() => transform) });
  assert(transform.scaleOffsets.join() === "128,-64,256" && JSON.stringify(transform.auxiliaryRotation) ===
    JSON.stringify({ yaw: 32, pitch: 16, roll: -8, tilt: 0 }), "Controller-to-coordinate field order differs");
  assert(prepared.frames[0][0].join() === coordinateTransformReference(source.frames[0][0],
    source.scales.points, transform).map(value => (value << 16) >> 16).join() &&
    JSON.stringify(state) === before, "Fudger geometry ignored modifiers or mutated caller state");
});
test("coordinate modifier contracts reject partial malformed duplicate and legacy mixed timelines", () => {
  const source = lookGeometryModel(), transform = neutralCoordinateTransform;
  const prepared = prepareBodyModel(source, { coordinateTransforms: [transform] });
  const paintSource = sizingBody();
  paintSource.balls = paintSource.balls.map(ball => ({ ...ball, fuzz: 0 }));
  const paintPrepared = prepareBodyModel(paintSource, { sizes: true,
    coordinateTransforms: paintSource.frames.map(() => transform) });
  assert(preparePaintballFrames(paintPrepared).length === paintSource.frames.length,
    "Coordinate-only paint preparation requires a primary actor timeline");
  const { model, input } = groupTimelineFixture();
  const calls = [
    ...[{}, [], { scaleOffsets: [0, 0, 0] }, { ...transform, scaleOffsets: new Array(3) },
      { ...transform, scaleOffsets: [0x80000000, 0, 0] }, { ...transform, scaleOffsets: [0, .5, 0] },
      { ...transform, auxiliaryRotation: { ...neutralActorRotation, tilt: "auto" } },
      { ...transform, auxiliaryRotation: { ...neutralActorRotation, yaw: 129 } }]
      .map(invalid => () => prepareBodyModel(source, { coordinateTransforms: [invalid] })),
    ...[[], new Array(1), [transform, transform]].map(coordinateTransforms => () => prepareBodyModel(source, { coordinateTransforms })),
    () => transformNativeActorPoint([32768, 0, 0], 256, transform),
    () => transformNativeActorPoint([0, 0, 0], 0x80000000, transform),
    () => prepareBodyModel(prepared),
    () => prepareBodyModel({ ...source, motionFrames: [{ yaw: 0 }] }, { coordinateTransforms: [transform] }),
    () => prepareTraceModel(prepared, {}),
    () => bodyTextureRequests({ ...prepared, coordinateTransformFrames: new Array(1) }),
    () => bodyTextureRequests({ ...prepared, frameGlueBalls: [null] }),
    () => preparePaintballFrames({ ...paintPrepared, motionFrames: paintSource.frames.map(() => ({ yaw: 0 })) }),
    () => preparePaintballFrames({ ...paintPrepared, coordinateTransformFrames: new Array(paintSource.frames.length) }),
    () => prepareNativeGroupTimeline({ ...model, coordinateTransformFrames: input.frames.map(() => transform) }, input),
    () => prepareNativeGroupTimeline(model, { ...input, frames: input.frames.map((frame, index) =>
      index ? frame : { ...frame, coordinateTransform: transform }) }),
  ];
  for (const [index, call] of calls.entries()) {
    let error;
    try { call(); } catch (caught) { error = caught; }
    assert(error instanceof Error, `Invalid coordinate transform ${index} succeeded`);
  }
});

function ballStateGeometryFixture() {
  const { model, input } = groupTimelineFixture();
  model.actorTilt = { base: -7, referenceBall: 0 };
  const frames = input.frames.map((snapshot, index) => {
    const state = new Uint8Array(0x134), view = new DataView(state.buffer);
    for (const [offset, value] of [[8, 128], [12, -64], [16, 64], [0x14, snapshot.pointScale],
      [0x3c, snapshot.sizing.scale], [0x40, 64], [0x48, 16], [0x44, -8], [0x4c, 41],
      [0xa4, 32], [0xac, -16], [0xa8, 8], [0xb0, 3], [0x104, 12345]]) view.setInt32(offset, value, true);
    snapshot.headRotation.forEach((angle, axis) => view.setInt32(0x54 + axis * 4, angle, true));
    state[0x50] = index % 2 ? 0xff : 0;
    state[0x133] = 0xaf;
    const { pointScale, headRotation, sizing, ...frame } = snapshot;
    const { scale, ...sizes } = sizing;
    return { ...frame, sizing: sizes, ballState: state };
  });
  return { model, input: { ...input, frames } };
}
test("BallState transform reader preserves signed fields byte-view offsets and nonboolean force flags", () => {
  const backing = new Uint8Array(0x160), state = backing.subarray(7, 7 + 0x134);
  const view = new DataView(state.buffer, state.byteOffset, state.byteLength);
  const fields = [[8, -0x80000000], [12, -33], [16, 0x7fffffff], [0x14, -257], [0x3c, 512],
    [0x40, -128], [0x48, 17], [0x44, -19], [0x4c, 999],
    [0x54, 11], [0x58, -12], [0x5c, 13], [0xa4, 31], [0xac, -32], [0xa8, 33], [0xb0, -34]];
  for (const [offset, value] of fields) view.setInt32(offset, value, true);
  state[0x50] = 0x80;
  const before = backing.slice(), result = readNativeTransformState(state);
  assert(JSON.stringify(result) === JSON.stringify({
    pointScale: -257, ballScale: 512, headRotation: [11, -12, 13],
    actorRotation: { yaw: -128, pitch: 17, roll: -19, tilt: 999 }, forceTilt: true,
    coordinateTransform: { scaleOffsets: [-0x80000000, -33, 0x7fffffff],
      auxiliaryRotation: { yaw: 31, pitch: -32, roll: 33, tilt: -34 } },
  }), "Transform field mapping, sign extension or force-byte interpretation differs");
  result.headRotation[0] = 0; result.coordinateTransform.scaleOffsets[0] = 0;
  assert(backing.every((value, index) => value === before[index]), "Transform reader aliases or rewrites source bytes");
  state[0x50] = 0;
  assert(!readNativeTransformState(state).forceTilt, "Zero force byte did not select automatic tilt");
});
test("BallState geometry bridge matches explicit group snapshots and writes only automatic tilt into detached states", () => {
  const { model, input } = ballStateGeometryFixture(), before = JSON.stringify({ model, input });
  const explicit = groupTimelineFixture();
  const expected = prepareNativeGroupTimeline(model, { ...explicit.input,
    frames: explicit.input.frames.map((frame, index) => ({ ...frame,
      actorRotation: { yaw: 64, pitch: 16, roll: -8, tilt: index % 2 ? 41 : -7 },
      coordinateTransform: { scaleOffsets: [128, -64, 64], auxiliaryRotation: { yaw: 32, pitch: -16, roll: 8, tilt: 3 } },
    })) });
  const result = prepareNativeBallStateTimeline(model, input);
  assert(JSON.stringify(result.model) === JSON.stringify(expected.model) &&
    JSON.stringify(result.state) === JSON.stringify(expected.state) &&
    JSON.stringify(result.geometry) === JSON.stringify(expected.geometry),
    "BallState bridge diverged from explicit head/scale/actor/group preparation");
  result.ballStates.forEach((state, frame) => {
    assert(new DataView(state.buffer).getInt32(0x4c, true) === (frame % 2 ? 41 : -7),
      "Forced tilt was recalculated or automatic tilt was not written back");
    assert(state !== input.frames[frame].ballState && state.every((value, index) =>
      (index >= 0x4c && index < 0x50) || value === input.frames[frame].ballState[index]),
      "Bridge rewrote fields outside tilt or returned caller-owned state");
  });
  result.ballStates[0][8] = 0;
  assert(JSON.stringify({ model, input }) === before && result.ballStates[1][8] === 128,
    "Geometry bridge mutated input or shared per-frame storage");
});
test("BallState geometry bridge feeds native cache misses and preserves pre-generation tilt keys", () => {
  const { model, input } = ballStateGeometryFixture();
  const single = { ...model, frames: [model.frames[0]], frameRotations: [model.frameRotations[0]], frameRadii: [model.frameRadii[0]] };
  const state = new Uint8Array(input.frames[0].ballState), cache = new NativeFrameBoundsCache();
  let calls = 0;
  const compute = working => {
    calls++;
    const result = prepareNativeBallStateTimeline(single, { ...input, frames: [{ ...input.frames[0], ballState: working }] });
    const bounds = nativeFrameBounds(result.model, 0).computed;
    working.set(result.ballStates[0]);
    return { bounds, points: result.model.frames[0] };
  };
  const first = cache.queryGeometry(state, compute), second = cache.queryGeometry(state, compute);
  const third = cache.queryGeometry(state, compute);
  assert(!first.cacheHit && !second.cacheHit && third.cacheHit && calls === 2 &&
    new DataView(state.buffer).getInt32(0x4c, true) === -7 &&
    JSON.stringify(first.points) === JSON.stringify(third.points),
    "Cache did not retain the pre-generation key or resolved tilt changed geometry on replay");
  ["left", "top", "right", "bottom"].forEach((field, index) =>
    assert(new DataView(state.buffer).getInt32(0x104 + index * 4, true) === third.bounds[field],
      "Cache failed to publish computed bounds into the working state"));
  new DataView(state.buffer).setInt32(0x10, 512, true);
  const changed = cache.queryGeometry(state, compute);
  assert(!changed.cacheHit && calls === 3 && JSON.stringify(changed.points) !== JSON.stringify(third.points),
    "Changed BallState scale offsets reused stale Cartesian geometry");
  cache.invalidate();
  assert(!cache.queryGeometry(state, compute).cacheHit && calls === 4, "Explicit owner invalidation failed");
});
test("Fudger outputs reach BallState geometry without manual transform extraction", () => {
  const { state, input } = fudgerActorFixture();
  input.field2d5c = 2;
  for (const [channel, target] of [[0, 64], [1, 16], [2, -8], [14, 128], [15, -64], [16, 64],
    [39, 32], [40, -16], [41, 8]]) state.channels[channel] = steppingFudger({ forceTarget: true, target });
  const stepped = stepNativeFudgers(state, input), fixture = ballStateGeometryFixture();
  const source = groupTimelineFixture();
  const single = { ...fixture.model, frames: [fixture.model.frames[0]],
    frameRotations: [fixture.model.frameRotations[0]], frameRadii: [fixture.model.frameRadii[0]] };
  const result = prepareNativeBallStateTimeline(single, { ...fixture.input,
    frames: [{ ...fixture.input.frames[0], ballState: stepped.state.ballState }] });
  const expected = prepareNativeGroupTimeline(single, { ...source.input, frames: [{
    ...source.input.frames[0], pointScale: 100, sizing: { ...source.input.frames[0].sizing, scale: 130 },
    actorRotation: { yaw: 64, pitch: 16, roll: -8, tilt: -7 },
    coordinateTransform: { scaleOffsets: [128, -64, 64], auxiliaryRotation: { yaw: 32, pitch: -16, roll: 8, tilt: 0 } },
  }] });
  assert(JSON.stringify(result.model) === JSON.stringify(expected.model),
    "Controller state failed to drive primary/auxiliary rotation, point or ball scaling");
});
test("BallState geometry rejects ambiguous overrides and invalid later frames without committing caller state", () => {
  for (const mutate of [
    input => { input.frames = new Array(1); },
    input => { input.frames[0].ballState = new Uint8Array(0x133); },
    input => { input.frames[0].pointScale = 256; },
    input => { input.frames[0].headRotation = undefined; },
    input => { input.frames[0].actorRotation = neutralActorRotation; },
    input => { input.frames[0].coordinateTransform = neutralCoordinateTransform; },
    input => { input.frames[0].sizing.scale = 256; },
    input => { input.frames.at(-1).ballState[0x50] = 1;
      new DataView(input.frames.at(-1).ballState.buffer).setInt32(0x4c, 999, true); },
  ]) {
    const { model, input } = ballStateGeometryFixture();
    mutate(input);
    const before = JSON.stringify({ model, input });
    let error;
    try { prepareNativeBallStateTimeline(model, input); } catch (caught) { error = caught; }
    assert(error instanceof Error && JSON.stringify({ model, input }) === before,
      "Invalid BallState timeline succeeded or partially committed into caller state");
  }
  const { model, input } = ballStateGeometryFixture();
  new DataView(input.frames[0].ballState.buffer).setInt32(0x4c, 999, true);
  assert(prepareNativeBallStateTimeline(model, input).model.actorRotationFrames[0].tilt === -7,
    "Automatic tilt validated the unused stored tilt instead of replacing it");
  delete model.actorTilt;
  input.frames.forEach(frame => { frame.ballState[0x50] = 2;
    new DataView(frame.ballState.buffer).setInt32(0x4c, 0, true); });
  assert(prepareNativeBallStateTimeline(model, input).model.actorRotationFrames.every(rotation => rotation.tilt === 0),
    "Forced tilt unnecessarily required automatic-tilt metadata");
});

function stateEyeSizeFixture() {
  const fixture=ballStateGeometryFixture();
  fixture.model.balls=fixture.model.balls.map((ball,index)=>index<fixture.model.baseBallCount
    ? {...ball,visible:true,omitted:false} : ball);
  fixture.input.eyeSizesFromState=true;
  fixture.input.frames=fixture.input.frames.map(frame=>{
    const {eyeOffsets,...sizing}=frame.sizing;
    return {...frame,sizing};
  });
  return fixture;
}
test("native eye-size state reader uses right then left low words and honors byte-view offsets", () => {
  const {model}=groupTimelineFixture(),storage=new Uint8Array(0x150),state=storage.subarray(5,5+0x134);
  const view=new DataView(state.buffer,state.byteOffset,state.byteLength);
  view.setUint32(0x6c,0x1234ffff,true);view.setUint32(0x68,0xabcd8000,true);
  const before=storage.slice(),offsets=readNativeEyeSizeOffsets(model,state);
  assert(JSON.stringify(offsets)===JSON.stringify([{ball:model.eyes.right.ball,delta:-1},{ball:model.eyes.left.ball,delta:-32768}]),
    "Eye-size word width, side order or subarray addressing differs");
  offsets[0].delta=0;
  assert(storage.every((value,index)=>value===before[index]),"Eye-size reader mutated source state");
  const absent={...model,eyes:{right:{ball:-1},left:{ball:-0x80000000}}};
  assert(readNativeEyeSizeOffsets(absent,state).map(row=>row.ball).join()==="-1,-2147483648",
    "Absent native eye keys were replaced with real balls");
  for(const invalid of [{...model,eyes:{}},{...model,eyes:{...model.eyes,left:{ball:model.baseBallCount}}},
    {...model,eyes:{...model.eyes,right:{ball:.5}}}]) {
    let rejected=false;
    try {readNativeEyeSizeOffsets(invalid,state);} catch(error) {rejected=error instanceof Error;}
    assert(rejected,"Invalid native eye-size metadata was accepted");
  }
  const fixture=cachedRadiusFixture();
  view.setInt32(0x6c,32767,true);view.setInt32(0x68,1,true);
  const shared={baseBallCount:2,eyes:{right:{ball:0},left:{ball:0}}};
  const radii=stepNativeFrameRadii(fixture.definitions,fixture.geometry,{...fixture.frame,
    eyeOffsets:readNativeEyeSizeOffsets(shared,state)}).radii;
  assert(radii[0]===0,"Shared eye keys did not add sequential signed words before final clamping");
});
test("state-derived eye sizes precede reference inheritance and clamp without changing coordinates or default offsets", () => {
  const {model,input}=stateEyeSizeFixture(),right=model.eyes.right.ball,left=model.eyes.left.ball;
  model.attachments.balls[1].sizeReference=right;
  input.geometry.diameters[1]=-20;
  input.frames.forEach(frame=>{
    const view=new DataView(frame.ballState.buffer);
    view.setInt32(0x6c,70,true);view.setInt32(0x68,-10,true);
  });
  const before=JSON.stringify({model,input}),prepared=prepareNativeBallStateTimeline(model,input);
  const baseline=prepareNativeBallStateTimeline(model,{...input,eyeSizesFromState:false,
    frames:input.frames.map(frame=>({...frame,sizing:{...frame.sizing,
      eyeOffsets:[{ball:-1,delta:0},{ball:-1,delta:0}]}}))});
  assert(prepared.model.frameRadii[0][right]===64 && prepared.model.frameRadii[0][left]===0 &&
    prepared.model.frameRadii[0][7]===56,"Eye size was scaled, clamped too soon, swapped or omitted from reference inheritance");
  assert(baseline.model.frameRadii[0][right]===6 && baseline.model.frameRadii[0][left]===6 &&
    prepared.model.frameRadii[0][model.eyes.right.iris]===6 &&
    JSON.stringify(prepared.model.frames)===JSON.stringify(baseline.model.frames),
    "Opt-out changed or eye offsets affected iris radii/coordinates");
  assert(JSON.stringify({model,input})===before &&
    new DataView(prepared.ballStates[0].buffer).getInt32(0x6c,true)===70,
    "Eye-size preparation mutated caller data or rewrote size fields");
});
test("eye-size BallState changes invalidate cached bounds while high words leave rendered sizes unchanged", () => {
  const {model,input}=stateEyeSizeFixture();
  model.frames=model.frames.slice(0,1);model.frameRotations=model.frameRotations.slice(0,1);
  model.frameRadii=model.frameRadii.slice(0,1);input.frames=input.frames.slice(0,1);
  const state=new Uint8Array(input.frames[0].ballState),view=new DataView(state.buffer);
  state[0x50]=1;
  const cache=new NativeFrameBoundsCache();let calls=0;
  const compute=working=>{
    calls++;
    const result=prepareNativeBallStateTimeline(model,{...input,frames:[{...input.frames[0],ballState:working}]});
    const bounds=nativeFrameBounds(result.model,0).computed;
    working.set(result.ballStates[0]);
    return {bounds,points:result.model.frames[0]};
  };
  const first=cache.queryGeometry(state,compute);
  view.setInt32(0x6c,20,true);
  const grown=cache.queryGeometry(state,compute);
  assert(!grown.cacheHit && JSON.stringify(grown.bounds)!==JSON.stringify(first.bounds) &&
    JSON.stringify(grown.points)===JSON.stringify(first.points),"Eye-size change failed to update bounds independently of coordinates");
  view.setInt32(0x6c,0x12340014,true);
  const upper=cache.queryGeometry(state,compute),hit=cache.queryGeometry(state,compute);
  assert(!upper.cacheHit && hit.cacheHit && calls===3 &&
    JSON.stringify(upper.bounds)===JSON.stringify(grown.bounds),"Unused size high words affected pixels or escaped the native full-byte cache key");
});
test("eye-size Fudger outputs reach radius records and native eye pixels through the state bridge", () => {
  const {state,input:controls}=fudgerActorFixture();
  state.channels[19]=steppingFudger({forceTarget:true,target:4});
  state.channels[20]=steppingFudger({forceTarget:true,target:-2});
  const stepped=stepNativeFudgers(state,controls),{model,input}=stateEyeSizeFixture();
  const right=model.eyes.right.ball,left=model.eyes.left.ball;
  input.frames=input.frames.map(frame=>({...frame,ballState:stepped.state.ballState,
    sizing:{...frame.sizing,changes:[{ball:right,delta:8}]}}));
  const prepared=prepareNativeBallStateTimeline(model,input).model;
  assert(prepared.frameRadii.every(frame=>frame[right]===9 && frame[left]===1),
    "Channels 19/20 did not apply eye deltas after frame-size record replacement");
  const preview=new BaseTexturePreview(prepared,new Map(),{fur:paintLookup,eyelids:neutralEyes});
  const context=new OffscreenCanvas(160,120).getContext("2d");
  const read=()=>context.getImageData(0,0,160,120).data;
  preview.draw(context,0,true);const first=read();
  assert(preview.eyeImages.get(right).image.width===18 && preview.eyeImages.get(left).image.width===2,
    "Native eye composition ignored state-derived radii");
  preview.draw(context,1,false);preview.draw(context,0,true);const replay=read();
  assert(first.every((value,index)=>value===replay[index]),"State-sized eye replay changed pixels");
});
test("state-derived eye sizing rejects conflicting offsets and malformed options without partial writes", () => {
  for(const mutate of [
    input=>{input.eyeSizesFromState=null;},
    input=>{input.eyeSizesFromState=1;},
    input=>{input.frames[0].sizing.eyeOffsets=undefined;},
    input=>{input.frames.at(-1).sizing.eyeOffsets=[{ball:-1,delta:0},{ball:-1,delta:0}];},
  ]) {
    const {model,input}=stateEyeSizeFixture();
    mutate(input);
    const before=JSON.stringify({model,input});let rejected=false;
    try {prepareNativeBallStateTimeline(model,input);} catch(error) {rejected=error instanceof Error;}
    assert(rejected && JSON.stringify({model,input})===before,"Invalid eye-size input succeeded or partially changed caller state");
  }
});

function eyeStatePlaybackFixture() {
  const {model,input}=stateEyeSizeFixture();
  model.eyes.lidColor="#0000ff";
  for(const side of ["left","right"]) model.eyes[side].irisColor="#00ff00";
  input.frames=input.frames.map((frame,index)=>{
    const mode=index%3;
    return {...frame,ballState:withNativeLookState(frame.ballState,{
      ...readNativeLookState(frame.ballState),
      eyelids:{leftClosure:mode===0?-50:mode===1?150:30,rightClosure:mode===0?-10:mode===1?135:40,
        leftSlant:7,rightSlant:-11},
      gaze:mode===2?{mode:1,x:3,y:-2}:{mode:mode===0?0:2,x:-0x80000000,y:0x7fffffff},
    })};
  });
  return prepareNativeBallStateTimeline(model,input);
}
test("BallState eye playback matches decoded timelines through open closed and aimed native pixels", () => {
  const {model,ballStates}=eyeStatePlaybackFixture(),before=JSON.stringify({model,ballStates});
  const looks=ballStates.map(readNativeLookState);
  const explicit=new BaseTexturePreview(model,new Map(),{fur:paintLookup,
    eyelids:looks.map(look=>look.eyelids),gaze:looks.map(look=>look.gaze)});
  const preview=new BaseTexturePreview(model,new Map(),{fur:paintLookup,eyeBallStates:ballStates});
  assert(JSON.stringify(preview.eyelids)===JSON.stringify(explicit.eyelids),
    "State eye decoding changed orientation, head/actor composition or gaze mode");
  const context=new OffscreenCanvas(160,120).getContext("2d");
  const read=()=>context.getImageData(0,0,160,120).data;
  for(const frame of [0,1,2,7,0]) {
    explicit.draw(context,frame,true);const expected=read();
    preview.draw(context,frame,true);const actual=read();
    assert(actual.every((value,index)=>value===expected[index]),"State-driven eye frame differs from explicit decoded rendering");
    if(frame===0 || frame===1) {
      const image=preview.eyeImages.get(model.eyes.right.ball).image;
      const data=image.getContext("2d").getImageData(0,0,image.width,image.height).data;
      const blue=Array.from({length:data.length/4},(_,pixel)=>pixel*4)
        .filter(at=>data[at]===0 && data[at+1]===0 && data[at+2]===255 && data[at+3]===255).length;
      assert(frame===0?blue===0:blue>0,"Stored closure overshoot did not render an open/closed eye");
    }
    preview.draw(context,frame,false);preview.draw(context,frame,true);const replay=read();
    assert(actual.every((value,index)=>value===replay[index]),"State eye replay or flat/textured toggle changed pixels");
  }
  assert(JSON.stringify({model,ballStates})===before,"Eye playback mutated geometry or BallState snapshots");
});
test("BallState eye playback snapshots byte views and supports the baseline eye raster without retaining mutable state", () => {
  const {model,ballStates}=eyeStatePlaybackFixture(),{nativeDepthOrder,...baseline}=model;
  const storage=new Uint8Array(0x150),view=storage.subarray(7,7+0x134);
  view.set(ballStates[0]);
  const packets=[view,...ballStates.slice(1)];
  const preview=new BaseTexturePreview(baseline,new Map(),{eyeBallStates:packets});
  const eyes=JSON.stringify(preview.eyelids);
  view.fill(0xff);
  packets[1]=new Uint8Array(0x134);
  assert(JSON.stringify(preview.eyelids)===eyes,"Eye playback retained caller-owned state views or timeline slots");
  const context=new OffscreenCanvas(160,120).getContext("2d");
  preview.draw(context,0,true);
  assert(preview.eyeImages.get(model.eyes.right.ball).image!==null,
    "BallState eye playback incorrectly required native surfaces when depth ordering was disabled");
});
test("BallState eye playback enables native iris coat and paint skipping before texture loading", () => {
  const {model,ballStates}=eyeStatePlaybackFixture(),iris=model.eyes.right.iris;
  model.balls=model.balls.map((ball,index)=>index===iris?{...ball,texture:98,colorIndex:65}:ball);
  model.paintballs=[{...paintMaterial,ball:iris,texture:99}];
  const preview=new BaseTexturePreview(model,new Map(),{fur:paintLookup,paintballs:true,eyeBallStates:ballStates});
  preview.draw(new OffscreenCanvas(160,120).getContext("2d"),0,true);
  assert(!preview.traces.has(iris) && preview.paintballs.byBall.size===0 && preview.paintballStats.markings===0,
    "State-driven eyes requested or drew unused iris textures");
});
test("Fudger expression and iris outputs render through BallState eye playback rather than targets", () => {
  const {state,input}=fudgerActorFixture();
  for(const [channel,target] of [[6,100],[7,0],[8,-9],[9,13],[10,2],[11,-3]]) {
    state.channels[channel]=steppingFudger({forceTarget:true,target});
  }
  new DataView(state.ballState.buffer).setInt32(0x88,1,true);
  const stepped=stepNativeFudgers(state,input),fixture=stateEyeSizeFixture();
  fixture.input.frames=fixture.input.frames.map(frame=>({...frame,ballState:stepped.state.ballState}));
  const {model,ballStates}=prepareNativeBallStateTimeline(fixture.model,fixture.input);
  const preview=new BaseTexturePreview(model,new Map(),{fur:paintLookup,eyeBallStates:ballStates});
  assert(preview.eyelids.poses.every(pose=>pose.right.closure===100 && pose.left.closure===0),
    "Controller right/left closure fields were swapped or ignored");
  const right=model.eyes.right;
  for(let frame=0;frame<model.frames.length;frame++) assert(
    preview.eyelids.offsets[frame].right.join()===[model.frames[frame][right.iris][0]-model.frames[frame][right.ball][0]+2,
      model.frames[frame][right.iris][1]-model.frames[frame][right.ball][1]-3].join(),
    "Controller iris outputs were replaced by center or target values");
  state.channels[6].target=0;
  assert(preview.eyelids.poses[0].right.closure===100,"A later controller target rewrote prepared eye output");
});
test("BallState eye playback rejects incomplete conflicting or unsupported timelines before rendering", () => {
  const {model,ballStates}=eyeStatePlaybackFixture();
  const options=[
    {eyeBallStates:[]},{eyeBallStates:new Array(ballStates.length)},
    {eyeBallStates:[new Uint8Array(0x133),...ballStates.slice(1)]},
    {eyeBallStates:ballStates,eyelids:neutralEyes},{eyeBallStates:ballStates,gaze:{mode:0}},
    ...[[0x60,129],[0x88,3],[0x88,1,0x80,32768]].map(fields=>{
      const frames=ballStates.map(state=>new Uint8Array(state)),view=new DataView(frames.at(-1).buffer);
      for(let i=0;i<fields.length;i+=2) view.setInt32(fields[i],fields[i+1],true);
      return {eyeBallStates:frames};
    }),
  ];
  for(const option of options) {
    const before=JSON.stringify(option);let rejected=false;
    try {new BaseTexturePreview(model,new Map(),{fur:paintLookup,...option});} catch(error) {rejected=error instanceof Error;}
    assert(rejected && JSON.stringify(option)===before,"Malformed eye playback succeeded or mutated input");
  }
});

const failed = results.filter((line) => line.startsWith("FAIL")).length;
document.getElementById("results").textContent = `${results.join("\n")}\n\n${results.length - failed} passed; ${failed} failed`;
document.body.dataset.testStatus = failed ? "failed" : "passed";
if (failed) throw new Error(`${failed} renderer regression tests failed`);
