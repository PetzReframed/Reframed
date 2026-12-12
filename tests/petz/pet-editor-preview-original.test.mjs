import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {builtPetBytes,BUILT_PET_REQUIRED,nativeBuiltPetAvailable,nativeSavedPetWorldPython} from './native-built-pet-fixture.js';
import {inspectPetAppearance} from '../../web/petz/pet-save.js';
import {decodeLnzText,encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {createPreviewModels} from '../../web/petz/editor/preview-model.js';
import {createNativeResourceModuleRegistry,createNativeStartupResourcesFromPayload} from '../../web/petz/native-texture-resources.js';
import {createBrowserPetEditorPreview} from '../../web/petz/browser-pet-editor-tool.js';
import {createBrowserPetEditorOptions} from '../../web/petz/browser-pet-editor-options.js';
import {individualRenderer} from '../../web/petz/individual-model.js';
import {projectModel} from '../../web/shared/renderer.js';
import {rotateNativeActorPoint} from '../../web/shared/texture-orientation.js';
import {ballManipulation,groupManipulation,groupMovement,groupLayout,screenMovement} from '../../web/petz/editor/ball-editor.js';
import {viewRounding} from '../../web/petz/editor/view-basis.js';

// Tools > Editor: the visual editor's preview made in the browser (editor/preview-model.js) from the game's own breed
// resource packets, against the server's assembly of the same pets (server/petz/assets.py individual_model and
// server/petz/textures.py TextureLibrary.individual, which the development page /pets draws). Pets are built by role:
// the male cat, the male dog, the male pig and the male bunny (the pig and the bunny of a home with adoptable pigs and
// bunnies on). Every field the client makes must equal the server's (the script-motion
// fields and optional native passes the client leaves out are not compared), the raw frames the native cache restores
// must equal the server's decoded ones, and the coat tiles must come from the same indexed sources and remaps.
// The drag tests run the visual editor's drags on a real model, as visual-editor.js measures them: a ball moved and
// resized, a group moved, rotated and scaled, each landing where the drag put it, and the edited definition, assembled
// again from its bytes, drawing the ball where the drag's own model drew it; at the front view and under a pitched
// view, whose frames are the front view's turned as the game turns an actor.
// Needs the imported originals and the project Python, as every pet built by role does.
globalThis.ImageData??=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};
const root=fileURLToPath(new URL('../..',import.meta.url));
const available=nativeBuiltPetAvailable();
// The server's model and texture sources for each job, and the breed's startup packet the game loads.
function server(jobs){
 const script=['import json,sys','from server.petz.import_assets import load_project_assets','from server.petz.textures import TextureLibrary',
  'from server.petz.native_texture_resources import native_startup_resource_packet','store=load_project_assets();library=TextureLibrary(store);out=[]',
  'for job in json.load(sys.stdin):',
  ' breed=next(key for key,(species,path) in store.breeds.items() if path.name.lower()==job["file"].lower())',
  ' model,rows=store.individual_model(breed,job["adult"],job["juvenile"],job["animation"])',
  ' textures=library.individual(breed,rows,model)',
  ' for item in textures: item.pop("png")',
  ' out.append({"model":model,"textures":textures,"packet":native_startup_resource_packet(store,breed)})',
  'print(json.dumps(out))'].join('\n');
 const result=spawnSync(nativeSavedPetWorldPython,['-c',script],{cwd:root,input:JSON.stringify(jobs),encoding:'utf8',maxBuffer:1024*1024*1024});
 assert.equal(result.status,0,result.stderr);
 return JSON.parse(result.stdout);
}
// The game's side for one breed packet, as browser-native-application.js builds it, and the editor's loader over it.
async function gameFor(packet){
 const registry=createNativeResourceModuleRegistry();
 const provider=await createNativeStartupResourcesFromPayload({payload:packet,breedId:packet.breedId,moduleRegistry:registry});
 const options=createBrowserPetEditorOptions({runtimeSnapshot:()=>({state:'initialized',phase:2}),run:async operation=>operation(),
  tool:{breeds:()=>[],make:async()=>null,adopt:async()=>null,replace:async()=>null},pets:async()=>[],preview:createBrowserPetEditorPreview({breeds:[{provider}],registry})});
 return{registry,breed:options.preview().breeds[0],models:createPreviewModels(request=>options.preview(request))};
}
async function petDefinitions(role){
 const bytes=await builtPetBytes(role),inspection=inspectPetAppearance(bytes);
 const text=stage=>{const {offset,byteLength}=inspection.appearance[stage];return decodeLnzText(bytes.subarray(offset,offset+byteLength));};
 return{species:inspection.species,breedName:inspection.breedName,adult:text('adult'),juvenile:text('juvenile')};
}
// Fields the client assembles; the server adds script-motion fields and optional native passes (and its own words).
const SERVER_ONLY=new Set(['defaultGlueBall','headRotation','frameComposition','shading','actorTilt','depthOrder','frameHeadings','limitations']);
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'
 ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const comparable=model=>canonical(JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(model).filter(([key])=>!SERVER_ONLY.has(key))))));
const decoded=text=>Uint8Array.from(Buffer.from(text,'base64'));

test('the client preview equals the server\'s for pets built by role: model, raw frames and coat sources',{skip:!available&&BUILT_PET_REQUIRED},async()=>{
 const pets={maleCat:await petDefinitions('maleCat'),maleDog:await petDefinitions('maleDog'),boar:await petDefinitions('boar')};
 // Saved appearance (both definitions), and the selected definition alone as the editor previews it for table edits.
 // The bunny is not compared: its look textures come in their own packet, and the server's assembly (textures.py)
 // finds no BMP resource for them, so the server cannot build its preview.
 const jobs=[['maleCat',0,'saved'],['maleCat',1,'definition'],['maleDog',0,'saved'],['maleDog',2,'definition'],['boar',0,'saved']].map(([role,animation,mode])=>{
  const pet=pets[role];
  return{role,file:`${pet.breedName}.${pet.species}`,adult:pet.adult,juvenile:mode==='saved'?pet.juvenile:pet.adult,animation};
 });
 const answers=server(jobs.map(({file,adult,juvenile,animation})=>({file,adult,juvenile,animation})));
 for(const [index,job] of jobs.entries()){
  const label=`${job.role} clip ${job.animation}`,{model,textures,packet}=answers[index];
  const game=await gameFor(packet);
  assert.equal(game.breed.name.toLowerCase(),pets[job.role].breedName.toLowerCase(),`${label}: the game lists the pet's breed by its file name`);
  const loaded=await game.models.load({breed:game.breed,adult:job.adult,juvenile:job.juvenile,animation:job.animation});
  assert.deepEqual(comparable(loaded.base),comparable(model),`${label}: the model`);
  assert.deepEqual([...loaded.pixels.keys()].sort(),textures.map(item=>item.key).sort(),`${label}: the coat tiles`);
  for(const item of textures.filter(row=>row.source)){
   const source=loaded.textureSources.get(Number(item.key.split(':')[0]));
   assert.deepEqual([source.width,source.height],[item.source.width,item.source.height],`${label} ${item.key}`);
   assert.deepEqual(source.indices,decoded(item.source.indices),`${label} ${item.key}: indices`);
   assert.deepEqual(source.remaps,decoded(item.source.remaps),`${label} ${item.key}: remaps`);
  }
  assert.equal(game.registry.diagnostics().outstandingLoads,0,`${label}: every copy freed`);
  const drawn=individualRenderer({...loaded.base},loaded.pixels,100,50,null,{eyelids:null});
  try{assert.equal(drawn.model.balls.length,model.baseBallCount+model.attachments.balls.length,`${label}: drawn`);}finally{drawn.dispose();}
 }
});

// The male cat's definition and the game's side for its breed packet, made once for the drag tests.
let maleCat=null;
async function maleCatEditor(){
 if(!maleCat){
  const pet=await petDefinitions('maleCat');
  const [{packet}]=server([{file:`${pet.breedName}.${pet.species}`,adult:pet.adult,juvenile:pet.adult,animation:0}]);
  maleCat={pet,game:await gameFor(packet)};
 }
 return maleCat;
}
// The drags at one view, as visual-editor.js makes them: every renderer turned to the view (individualRenderer
// actorRotation) and drawn at camera angle 0, the group gestures given the view, and the editor's tolerances widened by
// what the view's turn rounds down (view-basis.js viewRounding, nothing at the front view).
async function drags(rotation){
 const {pet,game}=await maleCatEditor();
 // The selected definition alone, age 100 and fatness 50: the editor's mode for table edits.
 const load=async text=>game.models.load({breed:game.breed,adult:text,juvenile:text,animation:0});
 const loaded=await load(pet.adult),base=loaded.base,bytes=encodeLnzText(pet.adult),frame=0,viewScale=1,slack=viewRounding(rotation);
 const renderers=[],make=(model,actorRotation)=>{const renderer=individualRenderer({...model},loaded.pixels,100,50,null,{eyelids:null,actorRotation});renderers.push(renderer);return renderer;};
 const draw=model=>make(model,rotation);
 try{
  const preview=draw(base),at=(renderer,id,scale=viewScale)=>projectModel(renderer.model,0,0,scale,frame)[id];
  // The view's frames are the unturned ones turned by rotateNativeActorPoint; inactive added balls keep their marker.
  const flat=make(base,null);
  preview.model.frames.forEach((points,index)=>points.forEach((point,ball)=>assert.deepEqual(point,
   ball>=base.baseBallCount&&flat.model.balls[ball].addGroup!==0?flat.model.frames[index][ball]
    :rotateNativeActorPoint(flat.model.frames[index][ball],rotation).map(value=>(value<<16)>>16),`frame ${index}, ball ${ball}`)));
  assert.deepEqual(preview.model.frameRadii,flat.model.frameRadii,'the view changes no radius');
  const projected=new Set(base.projections.flatMap(rule=>[rule.anchor,rule.target]));
  const free=Array.from({length:base.baseBallCount},(_,id)=>id).filter(id=>base.balls[id].visible&&!base.balls[id].whiskerTip&&
   !projected.has(id)&&preview.model.frameRadii[frame][id]>0);
  assert.ok(free.length>=3,'balls a drag can move freely');
  // One ball moved: the basis measured from probe renderers, as visual-editor.js singleGesture measures it.
  const id=free[0],move=ballManipulation(bytes,base,id,'move'),origin=at(preview,id);
  const basis=move.values.map((value,axis)=>{
   const probe=[...move.values],step=value>32735?-32:32;probe[axis]+=step;
   const point=at(draw(move.model(probe)),id);return[(point.x-origin.x)/step,(point.y-origin.y)/step];
  });
  const delta=screenMovement(basis,12,-7),values=move.values.map((value,axis)=>Math.round(value+delta[axis]));
  const moved=at(draw(move.model(values)),id);
  assert.ok(Math.hypot(moved.x-origin.x-12,moved.y-origin.y+7)<=3+slack*viewScale,`ball ${id} follows the drag: ${JSON.stringify([origin,moved])}`);
  // Committed: the definition with the new Move row, assembled again, draws the ball where the drag's model drew it.
  const committed=await load(decodeLnzText(move.bytes(values))),again=at(draw(committed.base),id);
  assert.ok(Math.abs(again.x-moved.x)<.01&&Math.abs(again.y-moved.y)<.01,`the committed move draws the same: ${JSON.stringify([moved,again])}`);
  // One ball resized: a larger native size draws a larger ball.
  const resize=ballManipulation(bytes,base,id,'resize'),grown=draw(resize.model([resize.values[0]+8]));
  assert.ok(grown.model.frameRadii[frame][id]>preview.model.frameRadii[frame][id],`ball ${id} grows`);
  // A group moved: every selected ball travels with the drag (the editor's rule: within 3 pixels at this scale).
  const ids=free.slice(0,3),group=groupManipulation(bytes,base,ids,'move'),scale=viewScale*preview.model.scaleStats.points/256;
  const step=groupMovement(base,ids,frame,rotation,scale,ids[0])(15,10);
  const shifted=group.values.map((row,index)=>row.map((value,axis)=>Math.round(value+step.offsets[index][axis])));
  const start=projectModel(preview.model,0,0,viewScale,frame),end=projectModel(draw(group.model(shifted)).model,0,0,viewScale,frame);
  for(const ball of ids){
   assert.ok(Math.hypot(end[ball].x-start[ball].x-step.screen[0],end[ball].y-start[ball].y-step.screen[1])<=Math.max(3,viewScale*3)+slack*viewScale,`ball ${ball} moves with the group`);
  }
  // The group rotated about its centre and scaled: each ball reaches its target (the editor's tolerance).
  for(const [kind,amount] of [['rotate',20],['scale',1.1]]){
   const result=groupLayout(base,preview.model,ids,frame,ids[0],'center',rotation).transform(kind,amount,'screen');
   const laid=draw(group.model(group.values.map((row,index)=>row.map((value,axis)=>Math.round(value+result.offsets[index][axis])))));
   const tolerance=Math.max(3,laid.model.scaleStats.points/256*3)+slack;
   ids.forEach((ball,index)=>assert.ok(Math.hypot(...laid.model.frames[frame][ball].map((value,axis)=>value-result.targets[index][axis]))<=tolerance,`${kind}: ball ${ball}`));
  }
 }finally{for(const renderer of renderers)renderer.dispose();}
}

test('the visual editor\'s drags on the male cat land where they were dragged, and the committed bytes draw the same',{skip:!available&&BUILT_PET_REQUIRED},
 ()=>drags({yaw:0,pitch:0,roll:0,tilt:0}));
// The pitch turns the pet in the picture's plane (the native XY stage), by 24/256 of a turn.
test('under a pitched view the male cat\'s frames are the front view\'s turned, and its drags land where they were dragged',{skip:!available&&BUILT_PET_REQUIRED},
 ()=>drags({yaw:0,pitch:24,roll:0,tilt:0}));
