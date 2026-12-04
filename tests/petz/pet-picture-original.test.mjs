import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {BUILT_PET_REQUIRED,nativeBuiltPetAvailable,nativeSavedPetWorldPython,nativeBunnyLooksSource} from './native-built-pet-fixture.js';
import {createNativeResourceModuleRegistry,createNativeStartupResourcesFromPayload} from '../../web/petz/native-texture-resources.js';
import {createBrowserPetEditorPreview} from '../../web/petz/browser-pet-editor-tool.js';
import {nativeBunnyLooksPacket} from '../../web/petz/native-bunny-looks.js';
import {createPreviewModels} from '../../web/petz/editor/preview-model.js';
import {encodePhotoRgbaPng} from '../../web/shared/browser-photo-encoding.js';
import {petAppearance,previewSource,breedRow,loadClip,clipRenderer,drawFrames,speciesResource,headShot,frameClip,rankClips,compatibleClips,
 DEFAULT_ANIMATIONS} from '../../tools/petz/pet_picture/render.mjs';
import {drawSet,setContract,writeSetFolder,SET} from '../../tools/petz/pet_picture/set.mjs';
import {contractValid} from '../../tools/petz/pet_picture/service.mjs';
import {openBundleBreeds} from '../../tools/petz/pet_picture/bundle.mjs';
import {encodeAnimatedGif} from '../../tools/petz/pet_picture/gif.mjs';
import {installSoftwareCanvas,opaqueColours,binaryAlpha,enlargementFactor,enlargeRgba} from '../../tools/petz/pet_picture/canvas.mjs';

// The pet pictures of the rehoming bot (tools/petz/pet_picture) with the game's own resources: pets built by role
// through the port's adoption (tests/petz/build-test-pets.mjs, one process a pet, so that no saved-pet world stays in
// this one), each drawn by the editor's preview from its saved bytes with its breed's packet from the asset tree
// (server/petz/native_texture_resources.py, the Bunny's with its look textures), posed by its head shot (render.mjs
// headShot) at the game's size on a transparent background: the still, the frame the head shot names, and the
// animation, its skeleton's default clip (render.mjs DEFAULT_ANIMATIONS) with one blink. What is checked: every pixel
// drawn or transparent, the pet's balls covered by the drawing in every frame (render.mjs frameCoverage), no more
// colours than a GIF holds, a size of a pet, a still wider than tall (standing on four legs, seen from three quarters),
// the white bunny's coat in the colours the game reads its texture in, the same pixels for the same fur seed, the
// built bundle drawing as the asset tree does, and a post's set for a pet of each skeleton (set.mjs drawSet). The
// measures are the tests' diagnostics. PETZ_PET_PICTURE_OUT, a folder, also gets each pet's pictures and measures
// (named by role); without it nothing is written.
// Needs the imported originals and the project Python, as every pet built by role does.
installSoftwareCanvas();
const root=fileURLToPath(new URL('../..',import.meta.url)),available=nativeBuiltPetAvailable();
const out=process.env.PETZ_PET_PICTURE_OUT?resolve(process.env.PETZ_PET_PICTURE_OUT):null;
const BUNDLE=join(process.env.PETZ_ASSETS_DIR||join(root,'build','resources','petz'),'native-application');
// The roles and how a test names them.
const ROLES={maleCat:'male cat',maleDog:'male dog',boar:'male pig',buck:'male bunny',newCalico:'female kitten (age 12)',newScottie:'male puppy (age 12)'};

function builtPet(role,directory){
 const result=spawnSync(process.execPath,[fileURLToPath(new URL('./build-test-pets.mjs',import.meta.url)),directory,role],
  {cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});
 assert.equal(result.status,0,result.stderr||String(result.error));
 const [made]=JSON.parse(result.stdout.trim().split('\n').at(-1));
 return new Uint8Array(readFileSync(made.file));
}
// The breed packets the game loads its pets from, made from the asset tree, for breed files named "<breed>.<cat|dog>".
function breedPackets(files){
 const script=['import json,sys','from server.petz.import_assets import load_project_assets',
  'from server.petz.native_texture_resources import native_startup_resource_packet','store=load_project_assets();out=[]',
  'for file in json.load(sys.stdin):',' breed=next(key for key,(species,path) in store.breeds.items() if path.name.lower()==file.lower())',
  ' out.append(native_startup_resource_packet(store,breed))','print(json.dumps(out))'].join('\n');
 const result=spawnSync(nativeSavedPetWorldPython,['-c',script],{cwd:root,input:JSON.stringify(files),encoding:'utf8',maxBuffer:1024*1024*1024});
 assert.equal(result.status,0,result.stderr);
 return JSON.parse(result.stdout);
}
let ready=null;
const setup=()=>ready??=(async()=>{
 const directory=mkdtempSync(join(tmpdir(),'pet-picture-')),pets={};
 try{for(const role of Object.keys(ROLES))pets[role]=builtPet(role,directory);}finally{rmSync(directory,{recursive:true,force:true});}
 const looks=Object.fromEntries(Object.entries(pets).map(([role,bytes])=>[role,petAppearance(bytes)]));
 const files=[...new Set(Object.values(looks).map(look=>`${look.breedName}.${look.species}`))];
 const registry=createNativeResourceModuleRegistry(),breeds=[],reader=createBrowserPetEditorPreview({breeds,registry});
 for(const packet of breedPackets(files)){
  const bunny=packet.modules[0].container==='Catz/Bunny.cat';
  breeds.push({provider:await createNativeStartupResourcesFromPayload({payload:bunny?nativeBunnyLooksPacket(packet,nativeBunnyLooksSource()):packet,breedId:packet.breedId,moduleRegistry:registry})});
 }
 return{pets,looks,reader,models:createPreviewModels(previewSource(reader))};
})();
// The pet posed by its head shot (render.mjs headShot), or seen from the front as the editor shows it, in one of its
// clips: frames(count) chooses the frames drawn of the clip's count, blink(count) the frame at which the eyes close
// once, or null.
async function picture(models,reader,breed,appearance,clip,frames,{furSeed=1,blink=()=>null,front=false}={}){
 const start=performance.now(),loaded=await loadClip({models,breed,appearance,clip}),loadMs=performance.now()-start,count=loaded.base.frames.length;
 const master=speciesResource(reader,breed)('LNZ',`${appearance.species.toUpperCase()}MASTER`);
 const renderer=clipRenderer(loaded,appearance,{pose:front?null:headShot(appearance),blink:blink(count),furSeed,master});
 try{return{...drawFrames(renderer,frames(count)),loadMs,clipFrames:count,palette:loaded.base.palette};}finally{renderer.dispose();}
}
// The still, the frame the head shot names; the animation, the skeleton's default clip, at most 80 frames, one blink in
// their middle.
async function stillOf(models,reader,breed,appearance,options){
 const at=frameClip(speciesResource(reader,breed),appearance.species,headShot(appearance).frame);
 return picture(models,reader,breed,appearance,at.clip,()=>[at.frame],options);
}
const animationOf=(models,reader,breed,appearance)=>picture(models,reader,breed,appearance,DEFAULT_ANIMATIONS[appearance.species],
 count=>Array.from({length:Math.min(count,80)},(_,frame)=>frame),{blink:count=>Math.floor(Math.min(count,80)/2)});
const ms=value=>Math.round(value*10)/10,thousandths=value=>Math.round(value*1000)/1000;
// The least share of the pet's balls a frame of a drawing may cover. A drawn ball covers its core whole whatever its
// fur (render.mjs frameCoverage), so a drawn pet covers all of it; a frame that covers less than this is mostly
// transparent, as when a coat draws nothing.
const COVERED=.9;

for(const [role,label] of Object.entries(ROLES)){
 test(`the ${label} built by role is drawn standing as in its head shot, on a transparent background at the game's size, in colours a GIF holds`,{skip:!available&&BUILT_PET_REQUIRED},async context=>{
  const {looks,reader,models}=await setup(),appearance=looks[role],breed=breedRow(reader,appearance),number=DEFAULT_ANIMATIONS[appearance.species];
  assert.ok(breed,`the ${appearance.species} breed of the pet is held`);
  // The Bunny's definitions have no [Head Shot]; every other breed's has one, which the pet's saved definition keeps.
  const shot=headShot(appearance);
  assert.equal(shot.source,role==='buck'?'species':'definition','the pet\'s own head shot, else its skeleton\'s');
  const still=await stillOf(models,reader,breed,appearance),clip=await animationOf(models,reader,breed,appearance);
  for(const drawn of [still,clip]){
   assert.ok(binaryAlpha(drawn.frames),'every pixel drawn or transparent');
   assert.deepEqual([drawn.clipped,drawn.fills,drawn.clips],[false,drawn.frames.length,0],'one skipped fill a frame, the shadow');
   const least=Math.min(...drawn.coverage);
   assert.ok(least>=COVERED,`the drawing covers ${thousandths(least)} of the pet's balls in the frame that covers least (frame ${drawn.coverage.indexOf(least)})`);
  }
  assert.ok(still.width>=16&&still.height>=16&&still.width<=512&&still.height<=512,`a pet's size: ${still.width} x ${still.height}`);
  // Standing on four legs and seen from three quarters, a pet shows its length: the still is wider than tall. A bunny's
  // ears stand about as high as its body is long, so its turn shows as a still wider than the same frame from the front.
  if(role!=='buck')assert.ok(still.width>still.height,`standing on four legs, seen from three quarters, the still is wider than tall: ${still.width} x ${still.height}`);
  else{
   const front=await stillOf(models,reader,breed,appearance,{front:true});
   assert.ok(still.width>front.width,`turned, the bunny is wider than from the front: ${still.width} and ${front.width} pixels`);
  }
  const colours=opaqueColours(clip.frames).size;
  assert.ok(colours>=2&&colours<=255,`${colours} colours`);
  const stillFactor=enlargementFactor(still.width,still.height),png=encodePhotoRgbaPng(still.width,still.height,still.frames[0]);
  const largeStill=encodePhotoRgbaPng(still.width*stillFactor,still.height*stillFactor,enlargeRgba(still.frames[0],still.width,still.height,stillFactor));
  const factor=enlargementFactor(clip.width,clip.height),gif=encodeAnimatedGif({width:clip.width,height:clip.height,frames:clip.frames});
  const large=encodeAnimatedGif({width:clip.width*factor,height:clip.height*factor,frames:clip.frames.map(data=>enlargeRgba(data,clip.width,clip.height,factor))});
  assert.equal(String.fromCharCode(...gif.subarray(0,6)),'GIF89a');
  const sorted=[...clip.times].sort((a,b)=>a-b),measures={role,breed:appearance.breedName,species:appearance.species,age:appearance.age,fatness:appearance.fatness,
   headShot:{source:shot.source,frame:shot.frame,body:shot.actorRotation,head:shot.headRotation,eyelids:shot.eyelids},
   clip:number,ballBounds:still.ballBounds,still:[still.width,still.height],animation:[clip.width,clip.height],clipFrames:clip.clipFrames,framesDrawn:clip.frames.length,colours,
   coverage:{still:thousandths(still.coverage[0]),clip:thousandths(Math.min(...clip.coverage))},
   loadMs:ms(still.loadMs),drawMs:{median:ms(sorted[Math.floor(sorted.length/2)]),max:ms(sorted.at(-1))},
   bytes:{png:png.length,[`png-x${stillFactor}`]:largeStill.length,gif:gif.length,[`gif-x${factor}`]:large.length},
   memoryMiB:Math.round(process.memoryUsage().rss/1048576)};
  context.diagnostic(JSON.stringify(measures));
  if(out){
   mkdirSync(out,{recursive:true});
   writeFileSync(join(out,`${role}-still.png`),png);writeFileSync(join(out,`${role}-still-x${stillFactor}.png`),largeStill);
   writeFileSync(join(out,`${role}-clip-${number}.gif`),gif);writeFileSync(join(out,`${role}-clip-${number}-x${factor}.gif`),large);
   writeFileSync(join(out,`${role}.json`),JSON.stringify(measures,null,1)+'\n');
  }
 });
}

// The male bunny is a white bunny. Its coat texture, COTTONWHITE, has a colour table of its own: its specks are pixel
// 64 there, a pale grey that the game reads as palette 11 (editor/preview-model.js previewTextureSources), which the
// coat's shades keep among the greys of 10 to 19. Read raw, the specks took the orange of the palette's 60 to 69, a
// colour no part of a white bunny has.
test('the male bunny\'s white coat is drawn with pale grey specks, as the game reads its texture',{skip:!available&&BUILT_PET_REQUIRED},async()=>{
 const {looks,reader,models}=await setup(),appearance=looks.buck,still=await stillOf(models,reader,breedRow(reader,appearance),appearance);
 const orange=new Set(still.palette.slice(60,70)),colours=[...opaqueColours(still.frames)].map(value=>`#${value.toString(16).padStart(6,'0')}`);
 assert.deepEqual(colours.filter(colour=>orange.has(colour)),[],'no colour of the palette\'s 60 to 69');
});

test('the same fur seed draws the male cat with the same pixels, another seed with other fur',{skip:!available&&BUILT_PET_REQUIRED},async()=>{
 const {looks,reader,models}=await setup(),appearance=looks.maleCat,breed=breedRow(reader,appearance);
 const once=await stillOf(models,reader,breed,appearance),again=await stillOf(models,reader,breed,appearance),other=await stillOf(models,reader,breed,appearance,{furSeed:2});
 assert.deepEqual(again.frames,once.frames);assert.notDeepEqual(other.frames,once.frames);
});

test('the game\'s built bundle draws the male cat as the asset tree\'s packet does',
 {skip:(!available&&BUILT_PET_REQUIRED)||(!existsSync(join(BUNDLE,'manifest.json'))&&'The built bundle (build/resources/petz, or PETZ_ASSETS_DIR) required')},async()=>{
 const {looks,reader,models}=await setup(),appearance=looks.maleCat,bundle=await openBundleBreeds(BUNDLE),breed=await bundle.breedFor(appearance);
 assert.deepEqual(breed,breedRow(reader,appearance),'the same breed row');
 const tree=await stillOf(models,reader,breedRow(reader,appearance),appearance);
 const built=await stillOf(createPreviewModels(previewSource(bundle.reader)),bundle.reader,breed,appearance);
 assert.deepEqual(built.frames,tree.frames,'a bundle built from this asset tree gives the same pixels');
});

// A post's set (set.mjs drawSet) for one pet of each skeleton, at most three animations to keep the test short. The
// rule's examples, from the ranking of the species' own raw frames: the cat skeleton's 91 and the dog's 427, the
// defaults, are compatible with the still; the cat skeleton's 427 (6 frames of the head alone, a twitch) is not.
const pngSize=bytes=>{const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);return[view.getUint32(16),view.getUint32(20)];};
const gifSize=bytes=>{const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);return[view.getUint16(6,true),view.getUint16(8,true)];};
for(const role of ['maleCat','maleDog']){
 test(`the ${ROLES[role]}'s set for a post: the still, then compatible animations, the default first, framed alike, within the budget`,{skip:!available&&BUILT_PET_REQUIRED},async context=>{
  const {looks,reader,models}=await setup(),appearance=looks[role],breed=breedRow(reader,appearance),species=appearance.species;
  const ranking=rankClips(speciesResource(reader,breed),species),compatible=compatibleClips(ranking).map(row=>row.clip);
  assert.ok(compatible.includes(DEFAULT_ANIMATIONS[species]),`the ${species} skeleton's default clip is compatible`);
  if(species==='cat')assert.ok(!compatible.includes(427),`the cat skeleton's 427 is not: ${JSON.stringify(ranking[427])}`);
  const set=await drawSet({models,reader,breed,appearance,ranking,size:3});
  assert.equal(set.compatible,compatible.length);
  assert.ok(set.animations.length>=1&&set.animations.length<=3,`${set.animations.length} animations`);
  assert.equal(set.animations[0].clip,DEFAULT_ANIMATIONS[species],'the default clip first');
  for(const animation of set.animations){
   assert.ok(compatible.includes(animation.clip)&&animation.coverage>=SET.coverage&&animation.colours<=255,JSON.stringify({...animation,gif:undefined}));
   assert.equal(animation.durationMs,animation.frames*50);
  }
  // One framing: the still and every animation are as wide and as high as the set's frame.
  assert.deepEqual([pngSize(set.still.png),...set.animations.map(animation=>gifSize(animation.gif))],
   Array(set.animations.length+1).fill([set.framing.width,set.framing.height]));
  assert.ok(set.bytes<=SET.bytes,`${set.bytes} bytes`);
  assert.ok(set.rejected.every(item=>['clipped','coverage','colours','bounds','side','error','file-bytes','budget','cap'].includes(item.reason)));
  assert.ok(set.rejected.some(item=>item.reason==='cap'),'more compatible clips than the set takes');
  assert.ok(contractValid(setContract(set),{...SET,size:3}),'set.json as the rehoming bot reads it, within the limits of a posted file');
  context.diagnostic(JSON.stringify({role,compatible:compatible.length,framing:set.framing,bytes:set.bytes,
   animations:set.animations.map(({gif,...animation})=>animation),rejected:set.rejected.filter(item=>item.reason!=='cap')}));
  if(out){
   const dir=join(out,`${role}-set`);
   mkdirSync(dir,{recursive:true});
   await writeSetFolder(dir,set);
  }
 });
}
